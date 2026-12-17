# 机场洞察（jichangdongcha.blog）

> 面向中文读者的网络中转与代理服务观察站 — **2026–2027年机场推荐**、品牌数据库、套餐研究、线路图鉴、IP 类型知识、代理协议百科与多平台客户端指南。

## 技术栈

- **框架**：Astro 5 + TypeScript（纯静态生成 `output: "static"`）
- **全文检索**：Pagefind（支持 `Ctrl+K` 快捷弹窗与 `/search/` 独立页）
- **视觉体系**：湖蓝（`#48B6C5` / `#167C8B` / `#BCE6E8`）× 落日橙（`#F28A4B` / `#FFC18E`），地理观测站 × 旅行地图编辑部原创排版
- **部署目标**：GitHub + Cloudflare Pages

## 常用命令

```bash
npm install          # 安装依赖
npm run dev          # 本地开发预览
npm run check        # Astro TypeScript 类型与内容 Schema 校验
npm run build        # 静态构建 + Pagefind 全文索引 + Sitemap 与索引台账生成
npm run preview      # 本地预览 dist/
npm run audit        # 自动化 SEO、内链、结构化数据、Alt 与文件完整性验收
npm run wordcount    # 统计全站文章有效中文字符数
```

## 扩展机场品牌数据库

品牌档案以独立 JSON 文件存放于 `src/data/airports/<slug>.json`。新增品牌时：

1. 按现有 schema 创建新的 JSON 文件，并放置对应徽章 SVG 至 `public/images/brands/<slug>.svg`。
2. 在 `src/content/articles/review-<slug>.md` 编写独立深度评测（可选）。
3. 运行 `npm run build && npm run audit`，首页目录、品牌数据库、独立详情页、排行榜、套餐研究中心、Pagefind 索引与 Sitemap 将全部自动更新。

## Cloudflare Pages 部署参数

- **Production branch**：`main`
- **Build command**：`npm run build`
- **Build output directory**：`dist`
- **Node.js version**：`22`（通过 `NODE_VERSION=22` 环境变量指定）
