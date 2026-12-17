---
title: "sing-box完整指南：通用代理内核架构、多协议支持与配置体系"
seoTitle: "sing-box完整指南：通用代理内核架构与生态定位｜机场洞察"
description: "全面解析sing-box通用代理平台与内核架构，厘清它与具体传输协议的区别。深入拆解其基于Go语言的模块化设计、入站与出站多协议支持（涵盖SS 2022、VLESS、Trojan、Hysteria2等）、DNS与规则集配置体系，以及与mihomo、Xray-core的核心对比和主流客户端生态矩阵。"
category: "protocols"
categoryLabel: "协议百科"
cluster: "协议知识"
primaryKeyword: "sing-box机场"
secondaryKeywords:
  - "sing-box内核"
  - "通用代理平台"
  - "sing-box与mihomo对比"
  - "sing-box配置JSON"
  - "rule-set规则集"
directAnswer: "严格来说，sing-box并不是某一种单独的代理协议，而是一个用Go语言编写的现代「通用代理平台」与核心引擎；日常所称的sing-box机场，是指提供兼容sing-box原生JSON配置或订阅链接的代理服务。它在一个统一、高性能的二进制内核中原生集成了Shadowsocks 2022、VMess、VLESS（含REALITY）、Trojan、Hysteria2、TUIC与WireGuard等绝大多数现代协议，具备严谨的DNS分流、TUN虚拟网卡与二进制规则集（SRS）体系，但配置语法更偏向JSON工程规范，且版本迭代节奏较快。"
readingMinutes: 13
publishedAt: "2026-12-17"
updatedAt: "2026-12-17"
author: "机场洞察编辑部"
articleCode: "PRO-06"
featured: false
schemaType: "Article"
faqs:
  - question: "sing-box和Shadowsocks、VLESS、Trojan是并列关系吗？"
    answer: "不是并列关系，而是「引擎（内核）」与「协议（语言）」的关系。Shadowsocks、VLESS、Trojan是规定数据如何封装传输的通信协议；sing-box则是负责解析、运行和调度这些协议的底层软件内核。一个sing-box客户端可以同时管理来自不同机场的多种协议节点。"
  - question: "为什么很多新客户端（如Hiddify、NekoBox、官方SFA/SFI）都转向了sing-box？"
    answer: "过去客户端开发者如果想同时支持V2Ray的VLESS、Clash的规则体系以及Hysteria的QUIC协议，往往需要在软件里打包多个独立内核并反复切换，内存占用高且难以统一分流。sing-box从零重写了统一的底层网络与协议栈，在单个内核内原生支持绝大多数现代协议，极大降低了跨平台客户端的维护与内存开销。"
  - question: "sing-box配置文件能直接导入Clash Verge或Quantumult X吗？"
    answer: "不能直接导入。sing-box使用结构化的JSON配置文件（包含log、dns、inbounds、outbounds、route等顶级字段），而Clash Verge/Stash使用YAML格式，Quantumult X使用专属INI风格文本格式。用户通常需要通过机场后台选择对应类型的订阅链接，或借助支持sing-box的订阅转换工具完成格式转换。"
  - question: "为什么老版本sing-box的配置文件升级到新版本后有时会报错？"
    answer: "sing-box团队非常重视配置架构的整洁与规范，在主次版本迭代（例如1.8至1.12期间）中会持续淘汰旧字段（如将传统的GeoIP/GeoSite数据库迁移至高效的rule-set规则集，以及移除SSR等遗留协议）。因此在升级官方客户端或内核前，需要留意对应版本的迁移说明，或确认机场订阅端已同步适配新语法。"
relatedSlugs:
  - "vless-protocol-guide"
  - "v2ray-airport-guide"
  - "trojan-airport-guide"
  - "proxy-protocols-comparison"
references:
  - label: "sing-box 官方文档：架构简介与配置规范"
    url: "https://sing-box.sagernet.org/"
  - label: "sing-box 官方文档：迁移指南与版本变更记录"
    url: "https://sing-box.sagernet.org/migration/"
  - label: "mihomo (Clash Meta) 官方文档"
    url: "https://wiki.metacubex.one/"
  - label: "Xray-core 官方文档"
    url: "https://xtls.github.io/"
---

在查看机场订阅列表或浏览新版代理工具时，**sing-box** 与 **sing-box机场** 这两个词的出现频率越来越高。为了避免从一开始就建立错误的认知框架，必须先明确它的真实身份：**`sing-box` 并不是一种新的加密代理协议，而是一个使用 Go 语言编写的现代「通用代理平台（The universal proxy platform）」与底层网络内核**。日常语境下的「sing-box 机场」，指的是在后台直接输出 sing-box 原生 JSON 订阅配置、或重点部署了 sing-box 擅长运行的新协议（如 VLESS-REALITY、Hysteria2、TUIC）的代理服务。

在 2022 年 sing-box 诞生之前，代理内核生态长期处于「多足鼎立、各自为战」的状态：`V2Ray` / `Xray-core` 擅长 VMess 与 VLESS，但在 Clash 规则生态与 `WireGuard`、`Hysteria` 等协议上支持相对分散；原版 `Clash` 擅长 YAML 规则分流与机场订阅生态，却在 2023 年停止维护；而 `Hysteria`、`TUIC`、`NaiveProxy`、`shadowsocks-rust` 各自拥有独立的二进制程序。sing-box 由知名开发者 nekohasekai（SagerNet 项目发起人）从零构建，目标是把所有主流现代协议、DNS 解析、虚拟网卡（TUN）接管与路由引擎整合进 **单一、纯净、高性能的统一内核** 中。你可以配合 [协议百科总览](/protocols/) 与 [常见机场协议全景对照](/articles/proxy-protocols-comparison/) 全面定位它在生态中的坐标。

## 架构哲学：为什么需要「通用代理内核」？

从软件工程角度看，sing-box 并非把多个开源项目的代码简单拼接在一起，而是采用统一的接口抽象与自研底层网络组件（如 `sing` 基础库、`sing-tun`、`sing-dns`、`sing-mux` 等），对代理软件的整个生命周期进行了彻底重构。

### 1. 告别多内核外挂，统一内存与并发管理

在早期的 Android 或桌面客户端中，如果用户想同时使用一个 VLESS 节点和一个 Hysteria2 节点，客户端往往需要后台分别拉起 `xray` 和 `hysteria` 两个独立进程，或者在切换节点时销毁并重启整个内核。这不仅导致连接中断，还会造成可观的内存翻倍占用与端口管理混乱。

sing-box 通过单一二进制文件原生承载全套协议：不同协议的节点在内存中只是不同的 `outbound`（出站）对象实例，它们共享同一套连接池、同一套 DNS 缓存、同一套 TLS/uTLS 指纹库以及同一套路由分流引擎。用户可以在一个配置文件里实现「日常网页走 Trojan、大流量分流走 SS 2022、特定内网走 WireGuard、备用出口走 Hysteria2」，所有流量都在同一个进程内无缝调度。

### 2. 彻底的模块化流水线

任何一条进入 sing-box 的网络请求，都会沿着清晰可控的管道流转：

1. **入站（Inbounds）**：负责接管本地流量。既可以是传统的 `mixed`（HTTP/SOCKS5 混合代理端口），也可以是 `tun`（创建系统级虚拟网卡，透明接管几乎所有不遵循系统代理设置的桌面或移动应用流量），或是供 Linux 路由器使用的 `tproxy` 与 `redirect`。
2. **协议嗅探与 DNS（DNS & Sniffing）**：在规则匹配前，内核可对数据包进行协议嗅探（例如从 TLS 握手的 SNI 字段或 HTTP 请求头中还原真实访问域名），并配合独立的 DNS 模块执行基于规则的域名解析（支持 `DoH`、`DoT`、`DoQ`、`UDP` 等协议以及 `FakeIP` 模式），从源头减少 DNS 污染与泄漏。
3. **路由引擎（Route）**：将解析后的目标域名、IP 段、端口号、入站标签、源进程名（如仅代理某个指定浏览器）与预设的规则集逐条比对，最终决定将该连接导向哪一个出站节点或直接放行（`direct`）、拦截（`block`）。
4. **出站（Outbounds）**：根据路由结果，调用对应的协议模块将数据加密封装并发送至远程服务器；在需要时，还可嵌套使用 `dialer`（如通过链式代理 `detour` 让 A 节点转发 B 节点的流量）。

### 3. 拥抱「二进制规则集（Rule-set / SRS）」

传统代理内核长期依赖庞大的单一数据库文件 `geoip.dat` 与 `geosite.dat`。每当内核启动或执行一次 IP/域名匹配时，都需要在内存中加载数十兆的完整数据结构，这对内存受限的 iOS 系统（iOS 的 `NetworkExtension` 沙盒对后台代理进程的内存上限极其严格，通常仅约 50MB）和低配家用路由器构成了巨大压力。

sing-box 引入了 **Rule-set（规则集）** 架构，允许将庞大的规则库拆分为按需加载的小型文件，并提供经过编译优化的 **`.srs`（sing-box rule-set）二进制格式**。相比纯文本规则或传统全量数据库，`.srs` 支持直接从远程链接定期异步更新，加载速度快、内存占用极低，完美契合了移动平台（尤其是 iOS 端）与嵌入式软路由的资源约束。

## 多协议全景支持：兼收并蓄与果断断舍离

`sing-box` 在协议支持上展现出「**对现代协议积极跟进，对遗留协议果断精简**」的鲜明态度：

- **经典主流协议**：完整支持 [Shadowsocks](/articles/shadowsocks-ss-airport-guide/)（含认证加密与 `Shadowsocks 2022` 多用户规范）、[VMess](/articles/v2ray-airport-guide/)（现代认证加密模式）、[Trojan](/articles/trojan-airport-guide/)（含常见扩展传输）以及 [VLESS](/articles/vless-protocol-guide/)（含 `XTLS-Vision` 流控与 `REALITY` 传输）。
- **新一代数据报与多路复用协议**：原生集成 `Hysteria`、`Hysteria2` 与 `TUIC`。这类协议基于无连接数据报与现代传输层架构，在高丢包环境下通过主动拥塞控制算法与极速握手改善连接响应，成为许多现代机场补充节点的重要组成部分。
- **传统虚拟专用网与隧道协议**：原生支持 `WireGuard`（常用于接入外部加密隧道或企业组网）、`SSH`、`Tor`（需特定编译标签）、`ShadowTLS` 以及 `SOCKS`、`HTTP`、`AnyTLS` 等。
- **果断移除的历史包袱**：出于安全与代码整洁度考量，官方早在一点六版本便移除了长期停更且依赖弱流加密的 [ShadowsocksR](/articles/shadowsocksr-ssr-airport-guide/) 出站支持，并严格限制传统不安全的旧加密方法。

此外，在传输层与策略组方面，sing-box 不仅内置了 `selector`（手动选择节点）、`urltest`（自动测速优选节点）等常见机场策略组，还原生支持 `uTLS` 客户端指纹模拟、`sing-mux` 多路复用（含 `smux`、`yamux`、`h2mux` 协议），以及对 `Clash API`（如供 Yacd、Metacubexd 网页控制面板管理节点）的兼容接口。

## 配置体系概览：JSON 结构与版本演进

与 Clash 生态采用的 YAML 缩进语法不同，sing-box 的原生配置文件是一个严格符合标准的 **JSON** 文档，核心由六大顶级区块构成：

- `log`：控制日志级别（如 `info`、`warn`、`error`）与输出路径。
- `dns`：定义多组上游 DNS 服务器、分流规则、解析策略（如 `prefer_ipv4`）以及 `fakeip` 地址池。
- `inbounds`：声明本地监听入口（如 `mixed` 端口或 `tun` 网卡）。
- `outbounds`：列出所有代理节点、策略组（`selector`/`urltest`）以及内置的 `direct`、`block` 动作。
- `route`：编写路由规则与 `rule_set` 远程/本地规则源引用，指定 `final` 默认兜底出口。
- `experimental`：配置缓存文件（`cache_file`，用于持久化 FakeIP 与选中节点状态）以及外部控制面板 API（`clash_api`）。

在实际排错与日常使用中，用户最常遇到的问题是 **版本语法变更**。由于 sing-box 仍处于高速规范化演进期，开发者会在次版本更新中废除旧的不合理字段。例如：1.8.0 引入 `rule_set` 并宣布废弃旧版 `geoip`/`geosite`；1.11.0 调整了路由动作（`action: sniff/hijack-dns/route`），逐步取代旧版的 `dns` 与 `block` 特殊出站写法；1.12.0 进一步重构了 DNS 服务器配置格式。因此，从网络上复制两年前的 JSON 模板，或把旧版机场订阅直接塞进最新版 sing-box，常常会触发 `deprecated` 警告甚至启动报错。

## 三大现代内核横向对比：sing-box vs. mihomo vs. Xray-core

对于普通读者而言，理清目前代理生态中最核心的三个开源内核之间的定位差异，比背诵几十个协议参数更有价值：

| 对比维度 | `sing-box` | `mihomo` | `Xray-core` |
| :--- | :--- | :--- | :--- |
| 核心定位 | 统一、现代的通用代理平台与内核 | 承接 `Clash` 生态的多协议规则内核 | 专注前沿协议演进的专用内核 |
| 配置文件格式 | 严格 `JSON`（结构严谨，便于程序生成） | `YAML`（可读性强，机场订阅生态最成熟） | `JSON`（延续传统体系，偏重图形端生成） |
| 规则集机制 | 原生二进制 `.srs`（低内存、按需加载） | 完整支持 `.mrs` 二进制规则与经典远程规则 | 传统全量地理数据库与路由规则 |
| 协议覆盖广度 | 极广（覆盖主流现代协议与隧道） | 极广（覆盖绝大多数协议，保留旧分支兼容） | 专注核心（对部分新数据报协议支持较晚） |
| 前沿流控与传输 | 积极跟进标准（支持 `Vision` 与 `REALITY`） | 积极跟进（支持 `Vision` 与 `REALITY`） | 源头与发源地（最新流控与传输最先落地） |
| 内存占用与轻量化 | 极佳（对移动沙盒与软路由尤为友好） | 良好（启用二进制规则后内存控制显著改善） | 良好（默认配置下体积与开销均衡） |
| 机场订阅普及度 | 快速上升（部分现代面板已原生支持下发） | 绝对主流（绝大多数机场默认提供该格式） | 常见（多通过通用链接配合客户端使用） |
| 语法向后兼容性 | 较严格（迭代快，会定期废弃旧字段） | 较好（注重兼容历史旧版配置文件） | 较好（核心结构长期保持稳定） |

## 典型使用场景：谁最适合使用 sing-box？

- **全平台统一内核与极简官方客户端用户**：sing-box 官方团队亲自维护了覆盖全平台的图形化客户端——`SFA`（Android）、`SFI`（iOS）、`SFM`（macOS）与 `SFT`（Apple TV），并可在桌面端直接以命令行或搭配第三方 GUI（如 Hiddify、GUI.for.SingBox）运行。如果你偏好用 **同一套底层引擎和同一份配置文件** 贯通手机、平板、电脑与电视，sing-box 的一致性优势非常突出。
- **使用 Hysteria2 / TUIC / VLESS-REALITY 混合节点的玩家**：当你的订阅同时包含传统 TCP 协议（SS/Trojan/VLESS）与基于 QUIC 的高速补充协议（Hysteria2/TUIC），甚至需要叠挂 Cloudflare WARP（WireGuard）作为链式出口解锁特定网络资源时，sing-box 的单内核原生融合能力能带来极低的运维负担。
- **内存受限的 iOS 设备与嵌入式软路由**：依托 `.srs` 二进制规则集与精简的 Go 运行时内存控制，sing-box 在 iOS 的 `NetworkExtension` 50MB 内存红线下不易因规则过多而发生闪退（OOM）；在 OpenWrt 等软路由上，也已成为 `homeproxy` 等新一代透明代理插件的默认核心。

## 优缺点客观评估

| 维度 | 核心优势 | 主要局限与短板 |
| :--- | :--- | :--- |
| 架构与性能 | 单一内核原生涵盖绝大多数现代协议，`.srs` 规则集内存占用极低，TUN 虚拟网卡表现成熟。 | 相比成熟的 Clash YAML 生态，手动编写和维护纯 JSON 配置文件对新手不够直观。 |
| 协议前瞻性 | 迅速跟进 SS 2022、REALITY、Hysteria2、TUIC、ShadowTLS 等现代协议，无历史包袱。 | 果断移除了 SSR 等遗留协议，无法用于运行仍依赖旧协议的老旧节点或存量订阅。 |
| 生态与官方端 | 官方直接提供覆盖 iOS/Android/macOS/tvOS 的原生应用，且被众多第三方开源 GUI 选作核心。 | 机场原生下发 sing-box 订阅的普及率仍低于 Clash 订阅，常需依赖机场适配或订阅转换器。 |
| 迭代与稳定 | 开发活跃，代码质量与工程规范度高，安全补丁与新特性推送及时。 | 版本间配置语法变更较频繁，升级内核或官方客户端时容易遇到旧字段废弃导致的报错。 |

## 常见误区澄清

1. **误区一：「sing-box 是一种比 VLESS 和 Trojan 更先进的新协议，用它能跑更快。」**
   这是最典型的概念混淆。sing-box 是 **运行协议的内核**，而不是 **协议本身**。你用 sing-box 连接一个普通的 SS 节点，发往网络的依然是标准 Shadowsocks 数据包；它的优势体现在客户端自身的内存占用、多协议融合调度、低开销规则匹配以及现代协议支持度上，而不能突破物理线路本身的带宽与延迟上限。
2. **误区二：「只要是支持 sing-box 的客户端，随便导入一个 JSON 订阅就能用一辈子。」**
   由于 sing-box 严格推进配置标准化，每隔几个次版本就可能出现字段废弃。如果机场后台的订阅模板长期停留在 1.8 或 1.9 时代的写法，而你手机上的 SFI/SFA 通过应用商店自动更新到了 1.12+，就可能出现配置解析失败。遇到此类情况，需先检查日志中的具体废弃提示，并向服务商确认是否已更新订阅模板，或参考 [机场订阅导入教程](/articles/airport-subscription-import-guide/) 借助兼容的转换方案。
3. **误区三：「sing-box 已经彻底取代了 mihomo（Clash Meta）和 Xray-core。」**
   三者目前处于长期并存、各有侧重的健康生态格局中。`mihomo` 依托庞大的 Clash YAML 订阅体系依然是绝大多数普通机场用户的首选；`Xray-core` 始终是 VLESS、XTLS 与新一代传输层的技术策源地；而 `sing-box` 则是跨协议融合与轻量化通用平台的代表。许多主流客户端（如 V2RayN、NekoBox、v2rayNG）甚至允许用户根据实际节点在它们之间自由切换。

## 主流客户端生态关系矩阵

由于 sing-box 本身是内核，下表重点说明主流客户端对 **sing-box 引擎** 及其 **原生 JSON 配置** 的兼容与调用关系。更多客户端教程请查阅 [多平台客户端中心](/clients/)。

| 客户端 | 适用平台 | 是否使用 sing-box 内核 | 原生 JSON 订阅支持 | 生态定位与备注 |
| :--- | :--- | :--- | :--- | :--- |
| [Clash Verge](/articles/clash-verge-tutorial/) | 桌面三端 | 否（使用 `mihomo`） | 不支持 | 专注 `Clash YAML` 订阅体系；虽不运行该内核，但能支持绝大多数相同的底层协议。 |
| [V2RayN](/articles/v2rayn-airport-tutorial/) | 桌面三端 | 是（可选核心） | 支持（可自定义配置） | 经典多内核外壳，允许在设置中为不同协议指定调用不同底层内核。 |
| [Shadowrocket](/articles/shadowrocket-tutorial/) | 苹果移动与桌面 | 否（自研闭源核心） | 不支持原生格式 | 兼容绝大多数现代协议节点，通常通过通用订阅或节点链接直接导入。 |
| [Quantumult X](/articles/quantumult-x-tutorial/) | 苹果移动与桌面 | 否（自研闭源核心） | 不支持原生格式 | 使用专属文本配置格式；协议覆盖偏传统，不适合直接承接依赖新内核语法的订阅。 |
| [Stash](/articles/stash-tutorial/) | 苹果全端 | 否（兼容核心） | 不支持原生格式 | 基于 `Clash YAML` 规范，适合导入机场提供的通用规则订阅而非专属结构文件。 |
| [v2rayNG](/articles/v2rayng-tutorial/) | 安卓 | 部分/辅助支持 | 不以原生订阅为主 | 默认主力为 `Xray-core`，近年部分版本与衍生分支则全面依托该通用内核。 |
| 官方端（`SFA`/`SFI`/`SFM`） | 全平台 | 是（原生） | 完整支持 | 官方维护的纯净客户端，原生解析结构化订阅；注意保持客户端版本与订阅语法版本一致。 |

## 选型与日常维护建议

对于习惯了「复制链接、一键导入、几乎不管版本更新」的普通用户来说，直接上手官方原生客户端的初始适应成本略高于传统规则客户端。你在决定是否全面切换前，可以先检查三个实际条件：第一，你日常依赖的机场后台是否已经提供了专门适配最新版本语法的原生订阅入口；第二，你是否需要同时运行多种跨代际协议（例如把经典协议、免证书传输与基于数据报的新协议混排在同一份分流规则里）；第三，你的主力设备是否属于内存非常敏感的终端（例如长期开启大量分流规则的苹果手机或电视盒子）。

如果你目前只使用常见的单一协议订阅，继续停留在熟悉的 `Clash Verge` 或 `Shadowrocket` 上完全没有问题，不必为了追新而强行迁移；反之，如果你经常折腾跨平台多协议混合配置、注重极低的后台内存占用、或者厌倦了在不同客户端里维护多套互不兼容的规则文件，那么把底层平台统一到这一现代通用内核上，从长期来看能大幅减少重复配置与排障的时间成本。

## 总结与核验建议

sing-box 代表了代理软件从「单协议碎片化工具」迈向「统一标准化平台」的工程方向。对于喜欢尝鲜多协议混合、使用 Apple TV 或 iOS 等内存敏感设备、或者希望借助 `.srs` 规则集打造精细化分流体系的用户而言，它是极其值得投入时间了解的现代内核。

如果你刚接触 sing-box，建议避开「手写全套 JSON」的高门槛，优先从两个低成本路径入手：一是使用原生集成 sing-box 且具备图形化配置的客户端（如 Hiddify、V2RayN 或 NekoBox）；二是直接向机场后台获取经过适配的 sing-box 订阅链接并导入官方端（SFA/SFI/SFM）。若遇到导入报错或无法上网，请优先对照日志核对内核版本号，并结合 [机场连接失败排查指南](/articles/airport-connection-failed-troubleshooting/) 定位问题。最后，如果你希望把前文所有协议与内核放在同一张全景图里做最终选型，请直接前往 [常见机场协议全景对照](/articles/proxy-protocols-comparison/)。
