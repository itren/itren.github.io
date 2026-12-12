#!/usr/bin/env node
/**
 * Export historical PV/UV counts from Busuanzi (https://busuanzi.ibruce.info)
 * and map old Hexo `/posts/:abbrlink/` URLs to Aliyun ESA EdgeKV keys (`blog_views`).
 *
 * Usage:
 *   node scripts/export-busuanzi.mjs
 *
 * Output:
 *   busuanzi-export.json  (key-value pairs ready to import into Aliyun ESA EdgeKV "blog_views")
 */
import { writeFileSync } from 'node:fs';

const SITE_ORIGIN = 'https://www.itgrocery.cn';
const BUSUANZI_URL = 'https://busuanzi.ibruce.info/busuanzi?jsonpCallback=cb';

// Mapping from old Hexo abbrlink -> new Astro EdgeKV key
const OLD_TO_NEW = [
  ['63f49a7a', 'page:post_2017_presto-introduction'],
  ['fa36cdd2', 'page:post_2017_presto-0-157-source-compile'],
  ['d597af32', 'page:post_2017_presto-0-157-standalone-deploy'],
  ['1fabf0d6', 'page:post_2017_kettle-1-introduction'],
  ['2bf00b60', 'page:post_2017_kettle-2-extract-insert-model'],
  ['5b5172f5', 'page:post_2017_kettle-3-distributed-architecture'],
  ['d99010b6', 'page:post_2017_presto-partition-target-directory-exists'],
  ['445dd1c3', 'page:post_2017_java-jsch-remote-shell'],
  ['a7895520', 'page:post_2017_presto-oracle-connector-plugin'],
  ['5e88c976', 'page:post_2018_mybatis-3-4-1-no-param-annotation'],
  ['65881337', 'page:post_2018_mybatis-param-name-source-analysis'],
  ['7c60969f', 'page:post_2018_idea-code-and-method-comments'],
  ['40d1f839', 'page:post_2018_maven-multi-module-version-update'],
  ['29c290be', 'page:post_2018_maven-deploy-local-jar'],
  ['1ec2949', 'page:post_2019_dubbo-filter-loading-process'],
  ['9900b865', 'page:post_2019_hbase-swappiness-zero'],
  ['b5e784b3', 'page:post_2019_windows10-delete-user-folder'],
  ['b493a330', 'page:post_2019_jdk-dynamic-proxy-exception-handling'],
  ['684bb6fe', 'page:post_2019_caddy-disguise-ssr-traffic'],
  ['5cd9d108', 'page:post_2019_hk-paypal-via-aliyun-intl'],
  ['67d118b2', 'page:post_2019_aliyun-accelerate-hexo-blog'],
  ['3398c822', 'page:post_2019_optimize-hexo-seo'],
  ['7a6c0275', 'page:post_2019_dubbo-admin-consumer-page-crash'],
  ['8c479faa', 'page:post_2020_shanghai-mobile-8-yuan-plan'],
  ['99c08147', 'page:post_2020_canal-admin-cluster-setup'],
  ['b0b90e54', 'page:post_2020_markdown-cjk-spacing-notes'],
  ['de7d807b', 'page:post_2020_full-chain-stress-test-practice'],
  ['f9c08d5a', 'page:post_2020_macos-big-sur-apollo-config-root'],
  ['3d7cfa16', 'page:post_2020_mysql-locks-summary'],
  ['31d89820', 'page:post_2020_common-services-docker-deploy'],
  ['aab0d980', 'page:post_2021_centos7-install-mysql-5-7'],
];

async function queryBusuanzi(referer) {
  const res = await fetch(BUSUANZI_URL, {
    headers: { Referer: referer },
    signal: AbortSignal.timeout(10000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const text = await res.text();
  const match = text.match(/cb\((\{[\s\S]*?\})\)/);
  if (!match) throw new Error(`Unexpected response: ${text.slice(0, 120)}`);
  return JSON.parse(match[1]);
}

async function main() {
  console.log('Checking Busuanzi availability...');
  const home = await queryBusuanzi(`${SITE_ORIGIN}/`);
  const kvExport = {
    'site:pv': String(home.site_pv ?? 0),
    'site:uv': String(home.site_uv ?? 0),
    'page:home': String(home.page_pv ?? 0),
  };
  console.log(`Site PV=${kvExport['site:pv']}, UV=${kvExport['site:uv']}`);

  const about = await queryBusuanzi(`${SITE_ORIGIN}/about/`);
  kvExport['page:about'] = String(about.page_pv ?? 0);

  for (const [abbrlink, kvKey] of OLD_TO_NEW) {
    const referer = `${SITE_ORIGIN}/posts/${abbrlink}/`;
    try {
      const data = await queryBusuanzi(referer);
      kvExport[kvKey] = String(data.page_pv ?? 0);
      console.log(`  ${kvKey} = ${kvExport[kvKey]} (from /posts/${abbrlink}/)`);
    } catch (err) {
      console.warn(`  FAILED ${referer}: ${err.message}`);
    }
    await new Promise((r) => setTimeout(r, 300));
  }

  writeFileSync('busuanzi-export.json', JSON.stringify(kvExport, null, 2) + '\n', 'utf8');
  console.log('Saved busuanzi-export.json');
}

main().catch((err) => {
  console.error('Export failed (Busuanzi may currently be down):', err.message);
  process.exit(1);
});
