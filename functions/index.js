/**
 * Aliyun ESA Pages Edge Function: lightweight PV/UV counter backed by EdgeKV.
 *
 * Prerequisites in Aliyun ESA console:
 *   1. Create an EdgeKV namespace named "blog_views"
 *   2. Bind / deploy this Pages project (esa.jsonc routes /api/* here)
 */

const KV_NAMESPACE = 'blog_views';
const UV_COOKIE_NAME = 'itgrocery_uv';

function normalizePathKey(rawPath) {
  const cleaned = String(rawPath || '/')
    .split('?')[0]
    .split('#')[0]
    .replace(/^\/+|\/+$/g, '')
    .replace(/[^a-zA-Z0-9/_-]/g, '_')
    .replace(/\/+/g, '_');
  return cleaned ? `page:${cleaned}` : 'page:home';
}

function parseCount(val) {
  const n = Number.parseInt(String(val ?? '0'), 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

function hasUvCookie(request) {
  const cookie = request.headers.get('cookie') || '';
  return cookie.split(';').some((part) => part.trim().startsWith(`${UV_COOKIE_NAME}=1`));
}

function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extraHeaders,
    },
  });
}

async function handleViews(request, url) {
  const path = url.searchParams.get('path') || '/';
  const pageKey = normalizePathKey(path);
  const shouldIncrement = request.method === 'POST';

  if (typeof EdgeKV === 'undefined') {
    return jsonResponse({ sitePv: null, siteUv: null, pagePv: null, error: 'EdgeKV unavailable' });
  }

  try {
    const kv = new EdgeKV({ namespace: KV_NAMESPACE });
    const [rawSitePv, rawSiteUv, rawPagePv] = await Promise.all([
      kv.get('site:pv', { type: 'text' }),
      kv.get('site:uv', { type: 'text' }),
      kv.get(pageKey, { type: 'text' }),
    ]);

    let sitePv = parseCount(rawSitePv);
    let siteUv = parseCount(rawSiteUv);
    let pagePv = parseCount(rawPagePv);
    const extraHeaders = {};

    if (shouldIncrement) {
      sitePv += 1;
      pagePv += 1;
      const writes = [
        kv.put('site:pv', String(sitePv)),
        kv.put(pageKey, String(pagePv)),
      ];

      if (!hasUvCookie(request)) {
        siteUv += 1;
        writes.push(kv.put('site:uv', String(siteUv)));
        extraHeaders['Set-Cookie'] = `${UV_COOKIE_NAME}=1; Path=/; Max-Age=31536000; SameSite=Lax; Secure`;
      }

      await Promise.all(writes);
    }

    return jsonResponse({ sitePv, siteUv, pagePv }, 200, extraHeaders);
  } catch (err) {
    return jsonResponse({
      sitePv: null,
      siteUv: null,
      pagePv: null,
      error: err instanceof Error ? err.message : String(err),
    });
  }
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/api/views') {
      if (request.method === 'GET' || request.method === 'POST') {
        return handleViews(request, url);
      }
      return jsonResponse({ error: 'Method not allowed' }, 405);
    }
    return new Response('Not Found', { status: 404 });
  },
};
