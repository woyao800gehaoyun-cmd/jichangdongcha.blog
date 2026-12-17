# Bing Webmaster Tools 与 IndexNow 接入操作手册（jichangdongcha.blog）

> **重要合规与缺失文件声明**：
> 1. 在本次建站检查期间，当前工作区 `d:\Users\asus\Desktop\博客\jichangdongcha.blog\` 初始为空，**未找到用户提及的 `00bing.txt` 文件**（亦未在父目录、桌面或下载目录中检出）。本站已严格按照用户在建设指令第十节列出的 **全部 30 条 Bing SEO 验收要求** 及 [Bing Webmaster Guidelines](https://www.bing.com/webmasters/help/bing-webmaster-guidelines-30fba23a) 执行；如 `00bing.txt` 包含额外自定义条款，请补充上传后复核。
> 2. 当前环境未绑定用户的 Bing Webmaster Tools / Google Search Console / Cloudflare / GitHub 账号授权，因此本文档为**上线前就绪方案与人工接入指引**，**不声称**已完成站点验证、推送或收录。

## 1. Bing Webmaster Tools 站点验证

1. 部署至 Cloudflare Pages 并绑定正式域名 `https://jichangdongcha.blog/`。
2. 登录 [Bing Webmaster Tools](https://www.bing.com/webmasters/)，选择「添加网站」，输入 `https://jichangdongcha.blog/`。
3. 验证方式二选一：
   - **DNS TXT 验证（推荐）**：在 Cloudflare DNS 面板添加 Bing 提供的 TXT 记录。
   - **HTML Meta 验证**：将 `<meta name="msvalidate.01" content="YOUR_BING_CODE" />` 写入 `src/layouts/BaseLayout.astro` 预留注释位并重新构建部署。
4. 验证通过后，在「站点地图」提交：`https://jichangdongcha.blog/sitemap.xml`。

## 2. IndexNow 配置与使用

- **专属密钥文件**：`public/c4e7b2a91d6f48039b5e2c7a1f8d3e60.txt`（构建后访问路径：`https://jichangdongcha.blog/c4e7b2a91d6f48039b5e2c7a1f8d3e60.txt`）。
- **配置文件**：`scripts/indexing/indexnow.config.json`（仅维护脚本读取，未打包至前端 JS）。支持通过环境变量 `INDEXNOW_KEY` 覆盖。
- **防重复提交机制**：`scripts/indexing/indexnow-submit.mjs` 会比对 `dist/` 对应 HTML 的 SHA-256 摘要，与 `seo/indexing-log/indexnow-state.json` 一致的 URL 将自动跳过。
- **示例命令**（仅在新增、实质更新或删除页面后执行）：
  ```bash
  # 演练模式（不发网络请求）
  node scripts/indexing/indexnow-submit.mjs --dry-run https://jichangdongcha.blog/
  # 正式推送
  node scripts/indexing/indexnow-submit.mjs https://jichangdongcha.blog/ https://jichangdongcha.blog/articles/2026-2027-airport-recommendations/
  ```
- **提交日志**：自动追加至 `seo/indexing-log/indexnow-submissions.jsonl`。

## 3. 索引与排名认知边界

- IndexNow 返回 HTTP 200/202 **仅代表通知已接收，不代表已收录**。
- Sitemap 存在且无报错 **不代表已收录或已获得排名**。
- `seo/indexing-log/indexing-registry.csv` 中未查证的 Bing/Google 状态一律保持 `未知`，不得填报虚假数据。
