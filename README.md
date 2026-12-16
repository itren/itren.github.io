# IT 杂货铺

个人技术博客 [www.itgrocery.cn](https://www.itgrocery.cn) 的源代码仓库，基于 [Astro](https://astro.build/) 与 [astro-theme-chapter](https://github.com/AndyWang505/astro-theme-chapter) 主题构建，部署在**阿里云边缘安全加速（ESA）Pages**。

## 特性

- **长文阅读体验**：`##` 标题自动编号并生成吸顶联动目录、阅读进度条、系列文章导航、明暗双色主题（浅色 / Tokyo Night 深色）与 Swup 无刷新切页。
- **中文排版与性能**：全站简体中文界面，自托管 `Noto Sans SC` + `JetBrains Mono` 字体；文章图片统一按年份本地归档，构建时由 `sharp` 自动压缩为 WebP。
- **内置功能**：
  - 本地全文/标题搜索（`⌘/Ctrl + K`）、归档年度主题图表、RSS 与 Sitemap
  - **评论系统**：基于 GitHub Discussions 的 [Giscus](https://giscus.app/zh-CN)（自动同步明暗主题与 Swup 切页）
  - **访问统计**：基于阿里云 ESA 边缘函数与 `EdgeKV` 的轻量级 PV / UV 统计（`/api/views`）
  - **广告支持**：Google AdSense（本地开发模式自动隐藏，线上未填充时自动折叠）
  - **写作工作流**：使用 Orca 机器人辅助生成初稿，Visual Studio Code 本地管理与精修

## 目录结构

```text
├── esa.jsonc               # 阿里云 ESA Pages 构建与边缘函数路由配置
├── .pages.yml              # Pages CMS 在线后台配置
├── functions/
│   └── index.js            # 阿里云 ESA 边缘函数（/api/views PV/UV 统计）
├── public/                 # 静态资源（favicon、avatar、ads.txt、beian.png）
├── scripts/
│   └── esa-kv.mjs          # 阿里云 ESA EdgeKV（blog_views）日常备份与运维脚本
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

### 2. 日常写作流程

1. 借助 Orca 机器人梳理提纲并生成文章初稿与规范的 Frontmatter；
2. 在 Visual Studio Code 中管理整个仓库，进行内容精修、补充截图并本地运行 `npm run dev` 预览、`npm test` 校验；
3. 确认无误后提交并推送至 `astro` 分支触发自动构建上线。

## 部署（阿里云 ESA Pages）

推送代码到 `astro` 分支后，阿里云 ESA Pages 会自动读取 [esa.jsonc](esa.jsonc) 完成构建与发布：

1. 在 ESA 控制台 **边缘计算 → 函数和 Pages** 关联本仓库 `astro` 分支（Node.js 版本选择 `22+`）。
2. 在 **边缘计算 → 边缘 KV** 中创建名为 `blog_views` 的命名空间以启用 PV/UV 访问量统计。
3. 绑定自定义域名 `www.itgrocery.cn`，并在站点规则中配置根域名 `itgrocery.cn` 301 重定向至 `https://www.itgrocery.cn$uri`。

### EdgeKV 访问量数据运维

仓库内置零依赖脚本 [scripts/esa-kv.mjs](scripts/esa-kv.mjs)，可通过阿里云 ESA OpenAPI 管理 `blog_views` 数据（需先设置 `ALIBABA_CLOUD_ACCESS_KEY_ID` 与 `ALIBABA_CLOUD_ACCESS_KEY_SECRET`）：

```bash
# 查看所有 Key（支持 --prefix 过滤）
node scripts/esa-kv.mjs list --prefix page:post_

# 读写或删除单个/多个 Key
node scripts/esa-kv.mjs get site:pv
node scripts/esa-kv.mjs set page:home 100
node scripts/esa-kv.mjs delete key1 key2

# 全量导出备份 / 批量恢复（import 默认仅预览，加 --apply 才会写入）
node scripts/esa-kv.mjs export /tmp/blog-views-backup.json
node scripts/esa-kv.mjs import /tmp/blog-views-backup.json --apply
```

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
