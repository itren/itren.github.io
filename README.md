# IT杂货铺

个人技术博客 [www.itgrocery.cn](https://www.itgrocery.cn) 的源代码仓库，基于 [Astro](https://astro.build/) 与 [astro-theme-chapter](https://github.com/AndyWang505/astro-theme-chapter) 主题构建，部署在**阿里云边缘安全加速（ESA）Pages**。

## 特性

- **长文阅读体验**：`##` 标题自动编号并生成吸顶联动目录、阅读进度条、系列文章导航、明暗双色主题（浅色 / Tokyo Night 深色）与 Swup 无刷新切页。
- **中文排版与性能**：全站简体中文界面，自托管 `Noto Sans SC` + `JetBrains Mono` 字体；文章图片统一按年份本地归档，构建时由 `sharp` 自动压缩为 WebP。
- **内置功能**：
  - 本地全文/标题搜索（`⌘/Ctrl + K`）、归档年度主题图表、RSS 与 Sitemap
  - **评论系统**：基于 GitHub Discussions 的 [Giscus](https://giscus.app/zh-CN)（自动同步明暗主题与 Swup 切页）
  - **访问统计**：基于阿里云 ESA 边缘函数与 `EdgeKV` 的轻量级 PV / UV 统计（`/api/views`）
  - **广告支持**：Google AdSense（本地开发模式自动隐藏，线上未填充时自动折叠）
  - **多端写作**：兼容 Obsidian Vault 本地维护与 [Pages CMS](https://pagescms.org/) 在线后台

## 目录结构

```text
├── esa.jsonc               # 阿里云 ESA Pages 构建与边缘函数路由配置
├── .pages.yml              # Pages CMS 在线后台配置
├── functions/
│   └── index.js            # 阿里云 ESA 边缘函数（/api/views PV/UV 统计）
├── public/                 # 静态资源（favicon、avatar、ads.txt、beian.png）
├── scripts/
│   └── export-busuanzi.mjs # 不蒜子历史访问量导出脚本
└── src/
    ├── config/
    │   ├── site.ts         # 站点信息、分类/标签白名单、系列、AdSense、Giscus、备案配置
    │   └── ui.ts           # 全站简体中文界面文案
    ├── content/
    │   ├── blog/<年份>/     # 按年份归档的 Markdown 文章与 media/ 图片目录
    │   └── about.md        # 关于页面正文
    ├── content.config.ts   # 内容集合校验与中文文件名自动 Slug 生成规则
    └── ...
```

## 本地开发

环境要求：**Node.js >= 22.23.4**

```bash
# 安装依赖
npm install

# 启动本地开发服务器（http://localhost:4321）
npm run dev

# 启动并允许局域网设备访问
npm run dev -- --host

# 运行校验测试（分类/标签白名单、设计 Token、样式规则）
npm test

# 类型检查并构建静态产物到 dist/
npm run build

# 本地预览生产构建产物
npm run preview
```

## 写作与维护

### 1. 新增文章

在 `src/content/blog/<年份>/` 目录下新建中文 `.md` 文件（例如 `src/content/blog/2026/我的新文章.md`），顶部填写 Frontmatter：

```yaml
---
title: '文章标题'
slug: 'optional-english-slug' # 可选，留空则自动生成 8 位短 Hash 作为 URL
description: '文章摘要，展示在列表、搜索和分享卡片中。'
pubDate: '2026-12-13T12:00:00+08:00'
category: 'Java 与微服务'
tags: ['mybatis']
isDraft: false # 可选，设为 true 时仅在 npm run dev 下可见
---
```

- **分类与标签白名单**：`category` 需在 [src/config/site.ts](src/config/site.ts) 的 `ARCHIVE_THEMES` 中，`tags`（1～3 个）需在 `ALLOWED_TAGS` 中；新增标签前请先登记到 `site.ts`。
- **图片存放**：放在同年份目录下的 `media/` 文件夹，使用相对路径 `![](./media/xxx.jpg)` 引用，构建时自动转换为 WebP。

### 2. 使用 Obsidian 维护

直接将 `src/content/blog/` 作为独立 Vault 打开即可（`.obsidian/` 已加入 `.gitignore`）。建议在 Obsidian 的 **设置 → 文件与链接** 中配置：
- 关闭「使用 Wiki 链接」
- 内部链接类型选择「基于当前笔记的相对路径」
- 附件默认存放路径选择「当前文件所在文件夹下的子文件夹」，文件夹名填 `media`

## 部署（阿里云 ESA Pages）

推送代码到 `astro` 分支后，阿里云 ESA Pages 会自动读取 [esa.jsonc](esa.jsonc) 完成构建与发布：

1. 在 ESA 控制台 **边缘计算 → 函数和 Pages** 关联本仓库 `astro` 分支（Node.js 版本选择 `22+`）。
2. 在 **边缘计算 → 边缘 KV** 中创建名为 `blog_views` 的命名空间以启用 PV/UV 访问量统计。
3. 绑定自定义域名 `www.itgrocery.cn`，并在站点规则中配置根域名 `itgrocery.cn` 301 重定向至 `https://www.itgrocery.cn$uri`。

## 同步上游主题更新

```bash
# 首次添加上游主题仓库
git remote add theme https://github.com/AndyWang505/astro-theme-chapter.git

# 拉取并合并更新
git fetch theme
git checkout -b update-theme
git merge theme/main --allow-unrelated-histories
```

## 致谢与协议

- 框架与主题：[Astro](https://astro.build/) & [astro-theme-chapter](https://github.com/AndyWang505/astro-theme-chapter)
- 博客文章内容采用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/) 许可协议，代码部分遵循 [MIT](LICENSE) 协议。
