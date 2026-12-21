// 站点配置：IT 杂货铺
export const SITE_CONFIG = {
  title: 'IT 杂货铺',
  description: '程序员👨‍💻杂记 · 技术、人、生活',
  author: 'itren(香农)',
  url: 'https://www.itgrocery.cn',
  /**
   * IANA time zone for post dates. Set explicitly so local and CI builds render identical dates.
   */
  timeZone: 'Asia/Shanghai' as string | undefined,
} as const;

// Default images (files in public/)
export const IMAGES = {
  /** Fallback social card for pages without a cover image. */
  defaultBlog: '/og-default.png',
  defaultAvatar: '/avatar.png',
} as const;

// Legacy exports for backward compatibility
export const SITE_TITLE = SITE_CONFIG.title;
export const SITE_DESCRIPTION = SITE_CONFIG.description;
export const DEFAULT_BLOG_IMAGE = IMAGES.defaultBlog;
export const DEFAULT_AVATAR = IMAGES.defaultAvatar;

// Author block. Leave a link empty ('') to hide it.
export const AUTHOR = {
  name: 'itren(香农)',
  role: 'Java 工程师 · 技术、人、生活',
  bio: '程序员👨‍💻杂记，记录 Java 生态、大数据、中间件与折腾笔记。',
  avatar: IMAGES.defaultAvatar,
  links: {
    github: 'https://github.com/itren',
    x: '',
    email: '',
    rss: '/rss.xml',
  },
} as const;

// Site footer.
export const FOOTER: {
  /** Name after the ©. */
  owner: string;
  /** First year of the site, shown as "2017–2026". Leave undefined to show only the current year. */
  startYear?: number;
  /** License for your posts, shown on the right. Set to null to hide it. */
  license: { name: string; url: string } | null;
  /** Show "Built with Astro & Chapter". */
  showCredit: boolean;
  /** ICP and public security filing info. */
  beian?: {
    icp: string;
    icpUrl: string;
    gonganNum: string;
    gonganUrl: string;
    gonganIcon: string;
  };
} = {
  owner: SITE_CONFIG.author,
  startYear: 2017,
  license: { name: 'CC BY-NC-SA 4.0', url: 'https://creativecommons.org/licenses/by-nc-sa/4.0/' },
  showCredit: true,
  beian: {
    icp: '鄂ICP备17022212号-1',
    icpUrl: 'https://beian.miit.gov.cn/',
    gonganNum: '鄂公网安备42098102000038号',
    gonganUrl: 'https://beian.mps.gov.cn/#/query/webSearch?code=42098102000038',
    gonganIcon: '/images/beian.png',
  },
};

/**
 * Google Search Console site verification token. Leave empty ('') to omit.
 */
export const GOOGLE_SITE_VERIFICATION = 'gPAd8WR7xJQLWpd6cd2iiFSwhIArS4lvjaV9oi-QahM';

/**
 * Google Analytics 4 configuration.
 */
export const GOOGLE_ANALYTICS = {
  enabled: true,
  measurementId: 'G-7YDLVNZND8',
} as const;

/**
 * Google AdSense configuration.
 */
export const ADSENSE = {
  enabled: true,
  client: 'ca-pub-1876891583962196',
  slots: {
    sidebar: '9161595375',
    postBottom: '6848430839',
  },
} as const;

/**
 * Giscus comments configuration.
 * Fill in `repoId` and `categoryId` from https://giscus.app/zh-CN and set `enabled: true` to activate.
 */
export const GISCUS = {
  enabled: true,
  repo: 'itren/itren.github.io',
  repoId: 'MDEwOlJlcG9zaXRvcnkyMjc5NzMzNzI=',
  category: 'Announcements',
  categoryId: 'DIC_kwDODZaY_M4DNTT0',
  mapping: 'og:title',
  lang: 'zh-CN',
} as const;

/**
 * Archive overview: posts grouped into themes for the yearly chart.
 * Order is also the chart's colour slot order (keep it; it is part of the colour-blind safety).
 */
export const ARCHIVE_THEMES: readonly { name: string; tags?: readonly string[]; categories?: readonly string[] }[] = [
  { name: '大数据与存储', categories: ['大数据与存储'] },
  { name: 'Java 与微服务', categories: ['Java 与微服务'] },
  { name: '效率与工具', categories: ['效率与工具'] },
  { name: '建站与折腾', categories: ['建站与折腾'] },
  { name: '网络与生活', categories: ['网络与生活'] },
];

/** Tags treated as article series, in priority order. */
export const SITE_SERIES: readonly string[] = ['presto', 'kettle', 'mybatis', 'maven'];

/** Every tag a post may use. Add a tag here before using it in a post; a test enforces this. */
export const ALLOWED_TAGS = {
  tech: [
    'presto',
    'kettle',
    'hbase',
    'canal',
    'canal-admin',
    'mysql',
    'mybatis',
    'dubbo',
    'dubbo-admin',
    'dynamic-proxy',
    'shell',
    'regexp',
    'docker',
    'maven',
    'apollo',
    'astro',
    'hexo',
    'markdown',
    'caddy',
  ],
  topic: [
    'full-chain',
    'idea',
    'macOS',
    'windows',
    'aliyun',
    'ssr',
    'paypal',
    'mobile',
  ],
} as const;
