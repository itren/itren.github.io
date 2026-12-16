#!/usr/bin/env node
/**
 * Lightweight CLI for maintaining Aliyun ESA EdgeKV data (default namespace: "blog_views").
 * Zero external dependencies — uses Node.js built-in crypto & fetch with ACS3-HMAC-SHA256 signing.
 *
 * Credentials (environment variables):
 *   ALIBABA_CLOUD_ACCESS_KEY_ID     (or ALIYUN_ACCESS_KEY_ID)
 *   ALIBABA_CLOUD_ACCESS_KEY_SECRET (or ALIYUN_ACCESS_KEY_SECRET)
 *   ALIBABA_CLOUD_SECURITY_TOKEN    (optional, for STS temporary credentials)
 *
 * Usage:
 *   node scripts/esa-kv.mjs list [--prefix page:post_]
 *   node scripts/esa-kv.mjs get <key>
 *   node scripts/esa-kv.mjs set <key> <value> [--ttl <seconds>]
 *   node scripts/esa-kv.mjs delete <key1> [key2 ...]
 *   node scripts/esa-kv.mjs export <out.json> [--prefix <prefix>]
 *   node scripts/esa-kv.mjs import <in.json> [--apply]
 *
 * Global options:
 *   --namespace <name>   EdgeKV namespace (default: blog_views, or ALIYUN_ESA_KV_NAMESPACE)
 *   --endpoint <host>    ESA OpenAPI endpoint (default: esa.cn-hangzhou.aliyuncs.com, or ALIYUN_ESA_ENDPOINT)
 *   --delay <ms>         Delay between GetKv requests during export (default: 280)
 *   -h, --help           Show help
 */

import crypto from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const DEFAULT_NAMESPACE = process.env.ALIYUN_ESA_KV_NAMESPACE || 'blog_views';
const DEFAULT_ENDPOINT = process.env.ALIYUN_ESA_ENDPOINT || 'esa.cn-hangzhou.aliyuncs.com';
const DEFAULT_DELAY_MS = 280;
const ESA_API_VERSION = '2024-09-10';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function printHelp() {
  console.log(`Aliyun ESA EdgeKV CLI (namespace default: ${DEFAULT_NAMESPACE})

Commands:
  list [--prefix <str>]                List all keys in the namespace
  get <key>                            Read the value of a key
  set <key> <value> [--ttl <seconds>]  Create or update a key
  delete <key1> [key2 ...]             Delete one or more keys
  export <out.json> [--prefix <str>]   Export all matching key-value pairs to JSON
  import <in.json> [--apply]           Batch import key-value pairs from JSON (dry-run unless --apply)

Global options:
  --namespace <name>   EdgeKV namespace (default: ${DEFAULT_NAMESPACE})
  --endpoint <host>    OpenAPI endpoint (default: ${DEFAULT_ENDPOINT})
  --delay <ms>         Delay between GetKv calls during export (default: ${DEFAULT_DELAY_MS})
  -h, --help           Show this help

Environment variables:
  ALIBABA_CLOUD_ACCESS_KEY_ID / ALIYUN_ACCESS_KEY_ID
  ALIBABA_CLOUD_ACCESS_KEY_SECRET / ALIYUN_ACCESS_KEY_SECRET
  ALIBABA_CLOUD_SECURITY_TOKEN / ALIYUN_SECURITY_TOKEN (optional)`);
}

function parseCli(argv) {
  const opts = {
    namespace: DEFAULT_NAMESPACE,
    endpoint: DEFAULT_ENDPOINT,
    delay: DEFAULT_DELAY_MS,
    prefix: undefined,
    ttl: undefined,
    apply: false,
    help: false,
  };
  const positional = [];

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    switch (arg) {
      case '--namespace':
        opts.namespace = argv[++i];
        break;
      case '--endpoint':
        opts.endpoint = argv[++i];
        break;
      case '--delay':
        opts.delay = Math.max(0, Number.parseInt(argv[++i], 10) || 0);
        break;
      case '--prefix':
        opts.prefix = argv[++i];
        break;
      case '--ttl': {
        const ttl = Number.parseInt(argv[++i], 10);
        if (!Number.isFinite(ttl) || ttl <= 0) {
          throw new Error('--ttl must be a positive integer (seconds)');
        }
        opts.ttl = ttl;
        break;
      }
      case '--apply':
        opts.apply = true;
        break;
      case '--dry-run':
        opts.apply = false;
        break;
      case '-h':
      case '--help':
        opts.help = true;
        break;
      default:
        if (arg.startsWith('-')) {
          throw new Error(`Unknown option: ${arg}`);
        }
        positional.push(arg);
    }
  }

  return { command: positional[0], args: positional.slice(1), opts };
}

// ---------- Aliyun OpenAPI ACS3-HMAC-SHA256 client ----------

function requireCredentials() {
  const accessKeyId =
    process.env.ALIBABA_CLOUD_ACCESS_KEY_ID || process.env.ALIYUN_ACCESS_KEY_ID || '';
  const accessKeySecret =
    process.env.ALIBABA_CLOUD_ACCESS_KEY_SECRET || process.env.ALIYUN_ACCESS_KEY_SECRET || '';
  const securityToken =
    process.env.ALIBABA_CLOUD_SECURITY_TOKEN || process.env.ALIYUN_SECURITY_TOKEN || '';

  if (!accessKeyId || !accessKeySecret) {
    throw new Error(
      'Missing Aliyun credentials. Set ALIBABA_CLOUD_ACCESS_KEY_ID and ALIBABA_CLOUD_ACCESS_KEY_SECRET.',
    );
  }
  return { accessKeyId, accessKeySecret, securityToken };
}

function sha256Hex(data) {
  return crypto.createHash('sha256').update(data, 'utf8').digest('hex');
}

function percentEncode(str) {
  return encodeURIComponent(String(str))
    .replace(/!/g, '%21')
    .replace(/\*/g, '%2A')
    .replace(/'/g, '%27')
    .replace(/\(/g, '%28')
    .replace(/\)/g, '%29');
}

function buildCanonicalQuery(params) {
  return Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== null && params[k] !== '')
    .sort()
    .map((k) => `${percentEncode(k)}=${percentEncode(params[k])}`)
    .join('&');
}

async function callEsaApi({ endpoint, action, method, query = {}, formData = null, creds }) {
  const maxAttempts = 6;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    const upperMethod = method.toUpperCase();
    const canonicalQuery = buildCanonicalQuery(query);
    const body =
      formData && Object.keys(formData).length > 0
        ? Object.entries(formData)
            .filter(([, v]) => v !== undefined && v !== null)
            .map(([k, v]) => `${percentEncode(k)}=${percentEncode(v)}`)
            .join('&')
        : '';

    const hashedPayload = sha256Hex(body);
    const timestamp = new Date().toISOString().replace(/\.\d{3}Z$/, 'Z');
    const nonce = crypto.randomUUID();

    const headersToSign = {
      host: endpoint,
      'x-acs-action': action,
      'x-acs-version': ESA_API_VERSION,
      'x-acs-date': timestamp,
      'x-acs-signature-nonce': nonce,
      'x-acs-content-sha256': hashedPayload,
    };

    if (body) {
      headersToSign['content-type'] = 'application/x-www-form-urlencoded';
    }
    if (creds.securityToken) {
      headersToSign['x-acs-security-token'] = creds.securityToken;
    }

    const sortedHeaderKeys = Object.keys(headersToSign).sort();
    const canonicalHeaders = sortedHeaderKeys
      .map((k) => `${k}:${String(headersToSign[k]).trim()}\n`)
      .join('');
    const signedHeaders = sortedHeaderKeys.join(';');

    const canonicalRequest = [
      upperMethod,
      '/',
      canonicalQuery,
      canonicalHeaders,
      signedHeaders,
      hashedPayload,
    ].join('\n');

    const stringToSign = `ACS3-HMAC-SHA256\n${sha256Hex(canonicalRequest)}`;
    const signature = crypto
      .createHmac('sha256', creds.accessKeySecret)
      .update(stringToSign, 'utf8')
      .digest('hex');

    const authorization = `ACS3-HMAC-SHA256 Credential=${creds.accessKeyId},SignedHeaders=${signedHeaders},Signature=${signature}`;
    const url = `https://${endpoint}/${canonicalQuery ? `?${canonicalQuery}` : ''}`;

    const res = await fetch(url, {
      method: upperMethod,
      headers: {
        ...headersToSign,
        Authorization: authorization,
      },
      body: body || undefined,
      signal: AbortSignal.timeout(20000),
    });

    const text = await res.text();
    let json;
    try {
      json = JSON.parse(text);
    } catch {
      throw new Error(`ESA ${action} HTTP ${res.status}: ${text.slice(0, 300)}`);
    }

    if (res.ok) {
      return json;
    }

    const code = String(json.Code || `HTTP_${res.status}`);
    const msg = json.Message || text.slice(0, 300);
    const isRetryable =
      res.status === 429 ||
      res.status >= 500 ||
      code.startsWith('Throttling') ||
      code === 'ServiceUnavailable';

    if (isRetryable && attempt < maxAttempts) {
      const waitMs = 600 * Math.pow(2, attempt - 1);
      process.stderr.write(
        `\n  [${action}] ${code}, retrying in ${waitMs}ms (attempt ${attempt}/${maxAttempts})...\n`,
      );
      await sleep(waitMs);
      continue;
    }

    const err = new Error(`ESA ${action} failed [${code}]: ${msg}`);
    err.code = code;
    err.status = res.status;
    throw err;
  }
}

// ---------- KV operations ----------

async function listAllKvs({ endpoint, namespace, prefix, creds }) {
  const items = [];
  let pageNumber = 1;
  const pageSize = 100;

  while (true) {
    const data = await callEsaApi({
      endpoint,
      action: 'ListKvs',
      method: 'GET',
      query: { Namespace: namespace, PageNumber: pageNumber, PageSize: pageSize, Prefix: prefix },
      creds,
    });
    const batch = Array.isArray(data.Keys) ? data.Keys : [];
    for (const item of batch) {
      items.push({ name: item.Name, updateTime: item.UpdateTime || '' });
    }
    if (batch.length < pageSize || items.length >= (data.TotalCount ?? 0)) {
      break;
    }
    pageNumber += 1;
  }
  return items;
}

async function getKv({ endpoint, namespace, key, creds }) {
  try {
    const data = await callEsaApi({
      endpoint,
      action: 'GetKv',
      method: 'GET',
      query: { Namespace: namespace, Key: key },
      creds,
    });
    return data.Value ?? null;
  } catch (err) {
    if (
      err.status === 404 ||
      String(err.code || '').includes('NotFound') ||
      String(err.message || '').includes('not exist')
    ) {
      return null;
    }
    throw err;
  }
}

async function putKv({ endpoint, namespace, key, value, ttl, creds }) {
  return callEsaApi({
    endpoint,
    action: 'PutKv',
    method: 'POST',
    query: { Namespace: namespace, Key: key, ExpirationTtl: ttl },
    formData: { Value: String(value) },
    creds,
  });
}

async function deleteKv({ endpoint, namespace, key, creds }) {
  return callEsaApi({
    endpoint,
    action: 'DeleteKv',
    method: 'GET',
    query: { Namespace: namespace, Key: key },
    creds,
  });
}

async function batchDeleteKv({ endpoint, namespace, keys, creds }) {
  return callEsaApi({
    endpoint,
    action: 'BatchDeleteKv',
    method: 'POST',
    query: { Namespace: namespace },
    formData: { Keys: JSON.stringify(keys) },
    creds,
  });
}

async function batchPutKv({ endpoint, namespace, kvList, creds }) {
  return callEsaApi({
    endpoint,
    action: 'BatchPutKv',
    method: 'POST',
    query: { Namespace: namespace },
    formData: { KvList: JSON.stringify(kvList) },
    creds,
  });
}

// ---------- Subcommands ----------

async function cmdList(opts, creds) {
  const items = await listAllKvs({
    endpoint: opts.endpoint,
    namespace: opts.namespace,
    prefix: opts.prefix,
    creds,
  });
  items.sort((a, b) => a.name.localeCompare(b.name));
  console.log(`Namespace: ${opts.namespace} (${items.length} keys)`);
  for (const item of items) {
    console.log(`${item.updateTime.padEnd(22)} ${item.name}`);
  }
}

async function cmdGet(args, opts, creds) {
  const [key] = args;
  if (!key) throw new Error('Usage: esa-kv.mjs get <key>');
  const value = await getKv({ endpoint: opts.endpoint, namespace: opts.namespace, key, creds });
  if (value === null) {
    console.error(`Key not found: ${key}`);
    process.exit(1);
  }
  console.log(value);
}

async function cmdSet(args, opts, creds) {
  const [key, value] = args;
  if (!key || value === undefined) throw new Error('Usage: esa-kv.mjs set <key> <value> [--ttl <sec>]');
  const res = await putKv({
    endpoint: opts.endpoint,
    namespace: opts.namespace,
    key,
    value,
    ttl: opts.ttl,
    creds,
  });
  console.log(`Updated ${key} = ${value} (RequestId: ${res.RequestId})`);
}

async function cmdDelete(args, opts, creds) {
  if (args.length === 0) throw new Error('Usage: esa-kv.mjs delete <key1> [key2 ...]');
  if (args.length === 1) {
    const res = await deleteKv({
      endpoint: opts.endpoint,
      namespace: opts.namespace,
      key: args[0],
      creds,
    });
    console.log(`Deleted ${args[0]} (RequestId: ${res.RequestId})`);
    return;
  }

  const chunkSize = 200;
  let totalOk = 0;
  const allFailed = [];
  for (let i = 0; i < args.length; i += chunkSize) {
    const chunk = args.slice(i, i + chunkSize);
    const res = await batchDeleteKv({
      endpoint: opts.endpoint,
      namespace: opts.namespace,
      keys: chunk,
      creds,
    });
    totalOk += Array.isArray(res.SuccessKeys) ? res.SuccessKeys.length : 0;
    if (Array.isArray(res.FailKeys)) allFailed.push(...res.FailKeys);
    if (i + chunkSize < args.length) await sleep(opts.delay);
  }
  console.log(`Deleted ${totalOk} / ${args.length} keys.`);
  if (allFailed.length > 0) {
    console.error('Failed keys:', allFailed);
    process.exit(1);
  }
}

async function cmdExport(args, opts, creds) {
  const [outPath] = args;
  if (!outPath) throw new Error('Usage: esa-kv.mjs export <out.json> [--prefix <str>]');

  console.log(`Listing keys in "${opts.namespace}" (${opts.endpoint})...`);
  const items = await listAllKvs({
    endpoint: opts.endpoint,
    namespace: opts.namespace,
    prefix: opts.prefix,
    creds,
  });
  items.sort((a, b) => a.name.localeCompare(b.name));
  console.log(`Found ${items.length} keys. Exporting values...`);

  const result = {};
  for (let i = 0; i < items.length; i += 1) {
    const key = items[i].name;
    result[key] = await getKv({ endpoint: opts.endpoint, namespace: opts.namespace, key, creds });
    process.stdout.write(`\r  Fetched ${i + 1}/${items.length} keys...`);
    if (i + 1 < items.length && opts.delay > 0) await sleep(opts.delay);
  }
  if (items.length > 0) process.stdout.write('\n');

  writeFileSync(outPath, JSON.stringify(result, null, 2) + '\n', 'utf8');
  console.log(`Saved ${Object.keys(result).length} keys to ${outPath}`);
}

async function cmdImport(args, opts, creds) {
  const [inPath] = args;
  if (!inPath) throw new Error('Usage: esa-kv.mjs import <in.json> [--apply]');

  const raw = JSON.parse(readFileSync(inPath, 'utf8'));
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Input JSON must be a flat { "key": "value" } object.');
  }

  const kvList = Object.entries(raw)
    .filter(([, value]) => value !== null && value !== undefined)
    .map(([Key, value]) => ({ Key, Value: String(value) }));

  console.log(
    `Loaded ${kvList.length} entries from ${inPath} -> namespace "${opts.namespace}" (${opts.apply ? 'APPLY' : 'DRY-RUN'})`,
  );
  for (const item of kvList.slice(0, 20)) {
    console.log(`  ${item.Key} = ${item.Value}`);
  }
  if (kvList.length > 20) {
    console.log(`  ... and ${kvList.length - 20} more keys`);
  }

  if (!opts.apply) {
    console.log('Dry-run complete. Pass --apply to write to ESA EdgeKV.');
    return;
  }

  const chunkSize = 200;
  let totalOk = 0;
  const allFailed = [];
  for (let i = 0; i < kvList.length; i += chunkSize) {
    const chunk = kvList.slice(i, i + chunkSize);
    const res = await batchPutKv({
      endpoint: opts.endpoint,
      namespace: opts.namespace,
      kvList: chunk,
      creds,
    });
    totalOk += Array.isArray(res.SuccessKeys) ? res.SuccessKeys.length : 0;
    if (Array.isArray(res.FailKeys)) allFailed.push(...res.FailKeys);
    if (i + chunkSize < kvList.length) await sleep(opts.delay);
  }
  console.log(`Imported ${totalOk} / ${kvList.length} keys.`);
  if (allFailed.length > 0) {
    console.error('Failed keys:', allFailed);
    process.exit(1);
  }
}

async function main() {
  const { command, args, opts } = parseCli(process.argv.slice(2));
  if (opts.help || !command) {
    printHelp();
    process.exit(opts.help ? 0 : 1);
  }

  const creds = command === 'import' && !opts.apply ? null : requireCredentials();

  switch (command) {
    case 'list':
      await cmdList(opts, creds);
      break;
    case 'get':
      await cmdGet(args, opts, creds);
      break;
    case 'set':
      await cmdSet(args, opts, creds);
      break;
    case 'delete':
    case 'del':
    case 'rm':
      await cmdDelete(args, opts, creds);
      break;
    case 'export':
    case 'backup':
      await cmdExport(args, opts, creds);
      break;
    case 'import':
    case 'restore':
      await cmdImport(args, opts, creds);
      break;
    default:
      throw new Error(`Unknown command: ${command}`);
  }
}

main().catch((err) => {
  console.error('Error:', err.message);
  process.exit(1);
});
