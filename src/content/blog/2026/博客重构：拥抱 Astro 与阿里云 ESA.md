---
title: '博客重构：拥抱 Astro 与阿里云 ESA'
slug: 'migrate-hexo-to-astro-esa'
description: '记录「IT 杂货铺」从运行多年的 Hexo + NexT + GitHub Pages 全面迁移至 Astro + Chapter 主题与阿里云 ESA Pages 的完整过程，涵盖内容与图片治理、EdgeKV 边缘统计、Giscus 评论及 Orca + VS Code 写作工作流。'
pubDate: '2026-12-16T21:25:00+08:00'
category: '建站与折腾'
tags: ['astro', 'hexo', 'aliyun']
isDraft: false
---

「IT 杂货铺」从 2017 年建站至今，一直运行在 **Hexo + NexT** 这套经典的静态博客方案上。早年我曾写过一篇[《利用阿里云加速 Hexo 静态博客》](/post/2019/aliyun-accelerate-hexo-blog/)，记录了通过 GitHub Actions 自动构建、推送到 GitHub Pages，再套一层阿里云全站加速和 OSS 图床的折腾过程。

这套架构稳定运行了好几年，但随着时间推移，几个痛点越来越明显：

- **技术栈老化**：Hexo 与相关插件的依赖链日渐陈旧，旧的 GitHub Actions 工作流还停留在 Node 12 与 Ubuntu 20.04，每次升级都容易踩依赖冲突的坑。
- **部署链路冗长**：写完文章需要先走 GitHub Actions 构建并推送到 Pages 分支，再由阿里云全站加速回源缓存，链路长且排查缓存问题不够直观。
- **资源分散**：文章图片一部分散落在本地目录，一部分托管在阿里云 OSS，长期维护起来既繁琐又存在额外流量费用和外链失效的风险。
- **外置服务不可控**：旧站阅读统计依赖的 LeanCloud 已宣布将于 2027 年 1 月 12 日正式停服，且应用长期未活跃会被归档；Gitalk 评论依赖 GitHub Issues 且权限范围偏大。

趁着最近有空，索性把整个站点彻底重构了一遍：博客框架从 Hexo 迁移至 **Astro**，托管平台从 GitHub Pages + 全站加速切换为**阿里云边缘安全加速（ESA）Pages**，顺手把内容组织、图片归档、统计评论和写作体验都重新理顺了一遍。这篇文章就用来完整记录这次迁移的方案与细节。

## 新旧架构对比

先用一张表直观对比一下迁移前后的整体架构变化：

| 维度 | 迁移前（旧方案） | 迁移后（新方案） |
| --- | --- | --- |
| 静态框架与主题 | Hexo 6 + NexT 8 | Astro 7 + `astro-theme-chapter` |
| 构建与托管 | GitHub Actions → GitHub Pages → 阿里云全站加速 | 阿里云 ESA Pages（Git 推送自动构建与全球边缘分发） |
| 图片资源 | 本地目录 + 阿里云 OSS 混合 | 按年份本地归档至 `media/`，构建时 `sharp` 自动转 WebP |
| 访问统计 | LeanCloud（`leancloud_visitors`） | 阿里云 ESA 边缘函数 + `EdgeKV` 自建 PV/UV 接口 |
| 评论系统 | Gitalk（GitHub Issues） | Giscus（GitHub Discussions） |
| 写作方式 | 本地编辑器手动维护 | Orca 机器人生成初稿 + Visual Studio Code 管理 |

## 框架选型与主题定制

这次选型没有纠结太久，直接锁定了 **Astro**。相比传统的博客生成器，Astro 默认零冗余客户端 JavaScript，纯静态构建速度极快，同时又有完整的 TypeScript 类型校验与 Content Collections（内容集合）体系，非常契合程序员折腾技术博客的诉求。

主题方面选用了 [astro-theme-chapter](https://github.com/AndyWang505/astro-theme-chapter)，它的设计非常克制且专注于长文阅读体验：

- **长文阅读增强**：正文 `##` 标题自动编号并生成吸顶联动目录，配合顶部阅读进度条与 Swup 无刷新切页，翻阅长篇技术文章非常顺滑。
- **中文排版与明暗主题**：全站切换为简体中文界面，通过 `@fontsource-variable` 自托管 `Noto Sans SC` 与 `JetBrains Mono` 字体，避免第三方字体 CDN 拖慢首屏；内置浅色与 Tokyo Night 深色两套主题。
- **本地搜索与归档图表**：内置 `⌘/Ctrl + K` 本地全文与标题检索，归档页自带按年度和主题维度统计的分布图表。

在主题基础上，我也按自己的阅读习惯做了几项细微定制：

1. **调整正文宽度**：原主题的正文栏在大屏下偏窄，重新调整布局让正文区充分铺开，同时将最大宽度限制在 `1200px`，兼顾代码块的横向展示与长段落的阅读舒适度。
2. **重绘品牌 Favicon**：摒弃了旧站点的图标，重新设计了一套几何风格的 `IT.` 品牌 Favicon 图标集。
3. **保留备案信息**：在页脚完整迁移了 ICP 备案与公安网安备案号及图标。

## 内容迁移、URL 规范与图片本地化

内容迁移是这次改造中最细致的部分，核心目标是**让目录结构对人友好，让 URL 对搜索引擎友好，同时彻底消除外链图片隐患**。

### 按年份归档与中文文件名

旧站点的 31 篇历史文章原本平铺在同一个目录下，时间一长查找起来非常费劲。迁移后统一按年份拆分为 `src/content/blog/<年份>/` 目录，并保留直观的中文文件名，例如：

```text
src/content/blog/
├── 2017/
├── 2018/
├── 2019/
├── 2020/
├── 2021/
└── 2026/
```

为了解决「中文文件名便于本地管理，但不想在浏览器地址栏出现一长串 URL 编码」的矛盾，在 `src/content.config.ts` 中定制了 Content Collection 的 `generateId` 规则：

- 如果文章 Frontmatter 中显式填写了英文 `slug`（例如 `migrate-hexo-to-astro-esa`），则结合年份目录生成语义化路径 `/post/2026/migrate-hexo-to-astro-esa/`。
- 如果留空，英文文件名直接小写复用，中文文件名则对路径做 SHA-256 哈希并截取前 8 位作为短链接。

### 分类与标签白名单校验

以前写 Hexo 时标签比较随意，日积月累容易出现大小写不统一、同义词重复等问题。这次在 `src/config/site.ts` 中收敛出 5 个固定分类（大数据与存储、Java 与微服务、效率与工具、建站与折腾、网络与生活）以及 `ALLOWED_TAGS` 标签白名单，并配套写了 Vitest 单元测试（`npm test`）：

- 每篇文章必须属于 5 大分类之一；
- 每篇文章包含 1～3 个标签，且全部必须在白名单中登记；
- 白名单不允许出现忽略大小写后的重复项。

这样一来，构建或提交前跑一遍测试，就能把拼写错误和分类混乱拦在源头。

### 告别外部 OSS，图片全面本地化

过去把图片放在阿里云 OSS，虽然省了一点仓库体积，但长期来看配置繁琐、还要操心证书续期和防盗链。迁移过程中，我把所有历史文章中引用的阿里云 OSS 图片和旧目录图片全部拉回本地，按年份统一放入对应年份目录下的 `media/` 文件夹，Markdown 中一律使用相对路径引用：

```markdown
![](./media/example.jpg)
```

借助 Astro 内置的图像处理能力与 `sharp`，这些本地图片在构建时会自动压缩并转换为 WebP 格式，既减小了体积、加快了加载速度，又让整座博客的所有资产真正实现了「单仓库完整自包含」。

## 托管升级：阿里云 ESA Pages

托管平台从「GitHub Pages + 阿里云全站加速」一步到位切换到了**阿里云边缘安全加速（ESA）Pages**。相比过去的折腾方式，ESA Pages 的优势非常直接：

- **原生 Git 集成**：在控制台关联仓库的 `astro` 分支并选择 Node.js 22+ 环境，推送代码即自动触发构建与全球边缘节点发布，不再需要自己维护 GitHub Actions 部署脚本和 Access Token。
- **配置即代码**：通过项目根目录的 `esa.jsonc` 统一声明安装命令、构建命令、静态产物目录、404 策略以及边缘函数路由规则：

```jsonc
{
  "name": "itgrocery-blog",
  "entry": "./functions/index.js",
  "installCommand": "npm install",
  "buildCommand": "npm run build",
  "assets": {
    "directory": "./dist",
    "notFoundStrategy": "404Page"
  },
  "edgeFunctionFirst": [
    "/api/*"
  ]
}
```

- **域名与重定向**：绑定自定义域名 `www.itgrocery.cn`，并在 ESA 站点规则中配置根域名 `itgrocery.cn` 301 永久重定向至 `https://www.itgrocery.cn$uri`，避免权重分散。

## 边缘统计、评论、SEO 与广告细节

静态页面搭好之后，剩下的就是把博客周边的动态能力逐一补齐。

### 用 ESA 边缘函数 + EdgeKV 替代 LeanCloud

旧站原本使用 NexT 内置的 **LeanCloud** 阅读量统计（`leancloud_visitors`）。但 LeanCloud 已正式宣布将于 **2027 年 1 月 12 日**停止对外提供服务并销毁留存数据，再加上应用长期未活跃会被自动归档，继续依赖第三方计数服务显然不再稳妥。既然已经用上了 ESA Pages，直接利用它的**边缘函数**和 **EdgeKV** 自建一套轻量级 PV/UV 统计再合适不过。

具体实现非常简洁（位于 `functions/index.js`）：

1. 在 ESA 控制台创建名为 `blog_views` 的 EdgeKV 命名空间。
2. 边缘函数接管 `/api/views` 路由：`GET` 请求读取当前统计值，`POST` 请求累加全站 `site:pv` 与对应页面的 `page:<path>` 计数。
3. UV 统计通过 `itgrocery_uv` Cookie（有效期一年、`SameSite=Lax; Secure`）做轻量去重，首次访问时递增 `site:uv` 并下发 Cookie。

为了保留过去几年积累的阅读数据，我在 LeanCloud 停服前将已归档的旧应用临时恢复，从控制台导出了 `Counter` 表的完整历史记录（31 篇旧文章合计 6.2 万余次阅读）。随后用 Node.js 编写了一次性迁移脚本，通过阿里云 ESA OpenAPI（`ListKvs` / `GetKv` / `BatchPutKv`）将旧的 `/posts/:abbrlink/` 路径一一映射到新的 `page:post_<年份>_<slug>` 键名，并与新站上线后已产生的访问量叠加合并，一次性回灌到了 `blog_views` 命名空间。同时，我也把通用的 EdgeKV 运维能力沉淀成了仓库里的 `scripts/esa-kv.mjs`，支持随时查询、增删和全量导出备份，避免再次遇到数据锁死在第三方平台的问题。

### 评论系统切换为 Giscus

旧站点的 Gitalk 需要创建 GitHub OAuth App，且授权权限偏宽。新站点切换为基于 GitHub Discussions 的 **Giscus**，配置轻量、无侵入，并且做了两处细节优化：

- 自动监听站点的明暗主题切换与 Swup 无刷新路由跳转，保证切换文章或切换深色模式时评论区状态同步刷新；
- 仅在生产环境构建时加载 Giscus，避免本地 `npm run dev` 预览文章时误触发不必要的请求或创建测试 Discussion。

### SEO、GA4 与 AdSense 防空白处理

- **搜索引擎与流量分析**：配置了自动生成的 RSS 与 Sitemap，接入 Google Search Console 站点验证 Meta 标签，以及 Google Analytics 4（GA4）衡量 ID。
- **Google AdSense 优化**：延续了侧边栏和文章底部的广告位，但特别做了两层保护——本地开发模式下完全隐藏广告代码；线上环境在广告尚未填充或被拦截时自动折叠容器，杜绝页面中出现突兀的空白块。

## 写作工作流：Orca 机器人 + Visual Studio Code

博客折腾得再漂亮，最终还是要回归「写起来顺手」。为了降低每次动笔的启动成本，同时保证工程化管理体验，现在的写作流程以 **Orca 机器人 + Visual Studio Code** 为核心：

1. **Orca 机器人生成初稿**：准备写新文章时，先通过 Orca 机器人结合实践记录或仓库变更梳理结构、生成文章初稿，并按约定自动补齐 Frontmatter（标题、摘要、英文 Slug、分类与白名单标签），把最耗精力的「从零起笔」阶段交给 AI 辅助完成。
2. **Visual Studio Code 统一管理与精修**：整个博客仓库直接使用 Visual Studio Code 管理。初稿落盘后，在 VS Code 中进行内容润色、补充个人思考与截图，配合终端运行 `npm run dev` 实时预览排版、`npm test` 校验分类与标签白名单，确认无误后通过 Git 提交推送至 `astro` 分支即可触发 ESA Pages 自动构建上线。

## 写在最后

回过头看，这次从 Hexo 到 Astro + 阿里云 ESA Pages 的迁移，本质上是一次彻底的「减法」与「收口」：

- 去掉了老旧的构建插件链和复杂的回源配置，部署回归 `git push` 即上线；
- 去掉了分散的外部图床和不稳定的第三方计数器，图片与统计全部收归自控；
- 加上了类型检查、分类标签白名单测试与「Orca 初稿 + VS Code 精修」的写作工作流，后续创作与维护成本大幅降低。

站点已经平稳切换上线，这篇迁移记录也算是新博客在 2026 年的开篇之作。如果你也在考虑把老博客从 Hexo 迁到 Astro，希望这份实践笔记能给你一些参考；有任何问题或建议，欢迎在下方评论区交流。
