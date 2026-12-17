---
title: "常见机场协议比较：SS、SSR、VMess、VLESS、Trojan与sing-box全景对照"
seoTitle: "常见机场协议比较：SS/SSR/V2Ray/VLESS/Trojan对照｜机场洞察"
description: "全景横向对比Shadowsocks（SS）、ShadowsocksR（SSR）、VMess、VLESS、Trojan五大主流代理协议，以及通用内核sing-box的生态定位。涵盖核心架构、加密与TLS机制、开销、回落防探测、场景决策树、常见误区及全平台客户端支持矩阵，提供客观选型参考。"
category: "protocols"
categoryLabel: "协议百科"
cluster: "协议知识"
primaryKeyword: "机场协议比较"
secondaryKeywords:
  - "SS与VMess区别"
  - "Trojan与VLESS对比"
  - "代理协议对比表"
  - "sing-box定位"
  - "机场协议怎么选"
directAnswer: "在常见机场协议中，不存在单一「速度最快或绝对不可阻断」的终极方案：SS（AEAD/2022）以极低开销和最广兼容称雄于中转与专线场景；SSR属于长期停更的遗留协议，不建议作为主力；VMess（AEAD）凭借深厚生态适配各类传输层与CDN，但存在双重加密与时钟依赖；Trojan直接复用标准TLS与网页回落，兼顾稳健与高兼容性；VLESS（含XTLS-Vision与REALITY）剥离协议层加密，代表当前轻量化与隐蔽演进前沿；而sing-box并非单一协议，而是统筹上述现代协议的新一代通用代理内核。"
readingMinutes: 14
publishedAt: "2026-12-17"
updatedAt: "2026-12-17"
author: "机场洞察编辑部"
articleCode: "PRO-07"
featured: true
schemaType: "Article"
faqs:
  - question: "机场协议怎么选？是不是协议越新速度就一定越快？"
    answer: "不是。实际网速、延迟与晚高峰稳定性主要由底层物理线路（如直连、BGP中转、IPLC/IEPL专线）、跨网带宽拥塞与出口服务器负载决定。协议主要影响加解密CPU开销、握手次数、对特殊网络环境的穿透适应性以及客户端兼容性。在同等中转线路下，经典的SS AEAD甚至可能比需要TLS握手的新协议延迟更低。"
  - question: "Trojan和VLESS（TLS/REALITY）在日常使用中该怎么取舍？"
    answer: "如果追求「几乎所有老新客户端开箱即用、导入省心」，尤其是需要兼容更新保守的iOS工具或旧版路由器，Trojan是更稳妥的选择；如果你的全平台设备均已升级至支持最新Xray、sing-box或mihomo内核的客户端，且更看重消除嵌套TLS特征（Vision）或免自有域名证书（REALITY）等前沿能力，则可以优先考虑VLESS。"
  - question: "同一个机场同时提供SS、VMess和Trojan节点，我应该优先连哪一个？"
    answer: "如果这些节点共享相同的国内中转或专线入口，优先看当前客户端兼容度与设备负载：低配路由器或老旧手机可选SS AEAD以降低CPU占用；若身处校园网、企业内网或酒店Wi-Fi等可能限制非常规端口的环境，基于标准TLS（尤其443端口）的Trojan或VMess+WS+TLS通常具有更好的连通适应性。"
  - question: "除了这几个协议，Hysteria2和TUIC在机场协议里处于什么位置？"
    answer: "Hysteria2和TUIC属于基于UDP/QUIC的新一代代理协议，与本文重点对比的TCP/TLS系协议形成互补。它们在高丢包直连环境下表现较为突出，但同样容易受运营商针对UDP的限速（QoS）策略影响。目前它们多作为现代机场的补充节点出现，需依赖sing-box或mihomo等现代内核运行。"
relatedSlugs:
  - "shadowsocks-ss-airport-guide"
  - "v2ray-airport-guide"
  - "trojan-airport-guide"
  - "vless-protocol-guide"
  - "sing-box-complete-guide"
references:
  - label: "Shadowsocks 官方文档与 SIP 规范索引"
    url: "https://shadowsocks.org/doc/what-is-shadowsocks.html"
  - label: "Project V / V2Fly 官方文档：协议概览"
    url: "https://www.v2fly.org/developer/protocols/vmess.html"
  - label: "Trojan 官方文档：协议规范"
    url: "https://trojan-gfw.github.io/trojan/protocol"
  - label: "Xray-core 官方文档：VLESS 与 XTLS 说明"
    url: "https://xtls.github.io/config/outbounds/vless.html"
  - label: "sing-box 官方文档：通用代理平台"
    url: "https://sing-box.sagernet.org/"
---

打开任何一家机场的订阅说明或参数表，读者往往会被一连串英文缩写包围：`SS`、`SSR`、`VMess`、`VLESS`、`Trojan`，有时还会夹杂着 `V2Ray`、`Xray`、`mihomo` 与 `sing-box`。**在做任何机场协议比较之前，最关键的一步是区分「通信协议」与「软件内核」**。

前五者（SS、SSR、VMess、VLESS、Trojan）属于 **通信协议**，规定了数据包如何鉴权、加密、封装以及在客户端和服务端之间对话；而 **`sing-box`（以及 V2Ray/Xray、mihomo）属于代理内核平台**，是负责运行、调度和组合这些协议的底层引擎。把它们放在同一张全景图里对照，不是因为 sing-box 替代了某一个具体协议，而是因为它作为新一代通用平台，决定了我们在今天该如何同时驾驭这些新旧协议。本篇是 [协议百科总览](/protocols/) 的核心导览文章，每个协议的技术细节均可点击对应专篇深入查阅。

## 十年演进脉络：代理协议如何一步步走向今天？

如果把十余年的代理协议发展史压缩成一条逻辑主线，你会发现它本质上是围绕 **「保密性 → 完整性认证 → 真实协议复用 → 消除冗余与特征整形」** 四个阶段层层递进的：

1. **极简加密阶段（2012–2016）**：以早期 [Shadowsocks（SS）](/articles/shadowsocks-ss-airport-guide/) 为代表，将 SOCKS5 拆分并在公网段套上流加密。随后分叉出的 [ShadowsocksR（SSR）](/articles/shadowsocksr-ssr-airport-guide/) 尝试通过内置自研协议插件与浅层 HTTP/TLS 模拟混淆来弥补早期缺陷。
2. **模块化与认证加密阶段（2015–2019）**：一方面，原版 SS 通过 SIP 规范全面转向 **AEAD** 认证加密，修补了密文篡改漏洞；另一方面，[V2Ray 与 VMess](/articles/v2ray-airport-guide/) 确立了「入站—路由—传输层—出站」的模块化架构，支持通过 WebSocket + TLS 接入反向代理与 CDN，并最终升级为 VMess AEAD（`alterId = 0`）。
3. **真实 TLS 复用与去重阶段（2019–2021）**：[Trojan](/articles/trojan-airport-guide/) 提出「不再发明混淆，直接运行在标准 TLS 之上，并对非法探测回落至真实网页」；紧接着，[VLESS](/articles/vless-protocol-guide/) 在 V2Ray/Xray 生态中彻底剥离了协议层加密，消除了双重加密开销。
4. **前沿特征整形与内核大一统（2022–至今）**：SS 推出 `Shadowsocks 2022`（SIP022）补齐时间戳与原生多用户；VLESS 衍生出 `XTLS-Vision` 流控（缓解 TLS 嵌套 TLS 特征）与 `REALITY`（免自有域名与证书借用真实站点）；基于 UDP/QUIC 的 `Hysteria2` 与 `TUIC` 作为补充方案兴起；而 [sing-box](/articles/sing-box-complete-guide/) 与 `mihomo` 则承担起在单个内核内统一调度全套现代协议的重任。

## 全景核心参数对照表

下表将五大协议与通用内核 `sing-box` 放在同一套工程标尺下进行横向对比，便于快速定位各自的能力边界：

| 对比维度 | SS (AEAD / 2022) | SSR | VMess (AEAD) | Trojan | VLESS | sing-box（内核） |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| 真实定位 | 轻量加密代理协议 | 早期 SS 社区分支（遗留协议） | V2Ray 原生全功能协议 | 基于标准 TLS 的极简协议 | 轻量无状态现代协议 | 通用代理平台与底层引擎 |
| 当前维护状态 | 活跃（SIP022） | 已停更（2017 年起） | 活跃（v2fly/Xray 维护） | 规范稳定（各内核内置） | 极其活跃（Xray 主导） | 极其活跃（快速迭代） |
| 协议层自带加密 | 有（核心 AEAD） | 有（多为淘汰流加密） | 有（可设 `auto`/`none`） | 无（依赖外层 TLS） | 无（`encryption=none`） | 取决于所运行的出站协议 |
| 外层 TLS / 伪装 | 无原生（靠插件） | 内置浅层规则模拟 | 可选（TCP/WS/gRPC+TLS） | 强制标准 TLS（含 1.3） | 强依赖 TLS 或 REALITY | 统一提供 TLS / uTLS / REALITY |
| 双重加密开销 | 无（裸传输） | 无（裸传输） | 配合 TLS 时存在 | 无（仅单层 TLS） | 无（仅单层 TLS） | 取决于协议，内核自身开销极低 |
| 身份认证方式 | 密码 / 固定 PSK | 密码 + 协议参数 | UUID + UTC 时间戳 | 密码 `SHA-224` 哈希 | UUID（支持 Protobuf 扩展） | 支持全套主流协议认证 |
| 系统时间同步 | 传统否；2022 是 | 部分协议插件依赖 | 强依赖（≤ 90 秒） | 否（证书有效即可） | 否（证书有效即可） | 取决于所连协议要求 |
| 主动探测回落 | 无 | 无 | 需靠前端 Web 反向代理 | 原生核心支持 | 原生支持（按路径/ALPN） | 服务端原生支持多协议回落 |
| 域名与证书依赖 | 不需要 | 不需要 | 启用 TLS 时需要 | 必须具备域名与证书 | TLS 需要；REALITY 免自备 | 取决于所部署协议 |
| 协议头与 CPU 开销 | 极低 | 中等（视插件而定） | 偏高 | 低 | 极低（支持 Vision 流控） | 极低（`.srs` 规则集省内存） |
| 典型订阅格式 | `ss://` / YAML | `ssr://` | `vmess://` / YAML | `trojan://` / YAML | `vless://` / YAML | 原生结构化 JSON |
| 2026–2027 推荐度 | ★★★★★（中转主力） | ★☆☆☆☆（不建议主力） | ★★★★☆（稳健兼容） | ★★★★★（均衡主力） | ★★★★★（前沿主力） | ★★★★★（核心引擎） |

## 深度维度拆解：它们在四个关键点上如何分胜负？

### 1. 加密开销与设备功耗

如果把同一条高速宽带接到性能有限的家用硬路由或老旧手机上，协议开销的差异会非常直观：

- **最轻量**：`SS AEAD / 2022` 在中转专线场景下完全省去了 TLS 握手与记录层封装，单核转发效率通常最高。在缺少 `AES-NI` 硬件指令集的设备上，选用 `ChaCha20-IETF-Poly1305` 能显著减轻处理器负担。
- **次轻量**：`Trojan` 与 `VLESS + TLS` 剥离了协议层自身加密，虽然多了一层 TLS 1.3 的非对称握手与对称传输开销，但在现代支持 `AES-NI` 的电脑和手机上几乎难以察觉；`VLESS + XTLS-Vision` 在处理内层 HTTPS 流量时更能减少多余的内部流控拷贝。
- **偏重**：`VMess + WS + TLS` 同时存在外层 TLS、WebSocket 帧封装与内层 VMess 指令头及 AEAD 加密。在日常浏览网页时差距微乎其微，但在长时间跑满高带宽下载或低端路由器转发时，CPU 占用率通常高于前两者。

### 2. 流量外观与主动探测应对

不同协议在面对复杂网络环境与深度包检测（DPI）时，采取的策略截然不同：

- **高熵值随机流路线**：裸奔的 `SS AEAD`、`SS 2022` 与 `VMess + TCP` 不呈现任何常见明文协议握手特征，在链路中表现为随机字节流。这种设计在中转与专线内部隧道里极其高效，但在纯公网直连环境下缺乏常规协议外壳的掩护，容易遭遇针对全加密流量的启发式识别策略。
- **浅层报文模拟路线**：`SSR`（如 `tls1.2_ticket_auth`）与 `SS + simple-obfs` 试图通过拼凑固定格式的伪造报文头来蒙混过关。由于没有真实证书和规范 TLS 状态机，这类方案在现代检测机制面前已基本失去优势。
- **真实协议复用路线**：`Trojan`、`VMess/VLESS + WS/gRPC + TLS` 以及 `VLESS + REALITY` 直接借助互联网最核心的 HTTPS（TLS）基础设施。其中 `Trojan` 与 `VLESS + TLS` 依赖管理员自备域名、证书及后端真实网页回落；而 `VLESS + REALITY` 则更进一步，允许直接借用外部合规知名网站的真实 TLS 证书链与指纹，将非法探测透明转发给原站，并配合 `XTLS-Vision` 缓解「TLS 嵌套 TLS」的包长统计特征。

需要反复强调的是：**没有任何协议能提供「100% 绝对不被封锁」的承诺**。即便使用了最前沿的 `VLESS + Vision + REALITY`，一旦服务器 IP 声誉受损、被借用目标站点配置失当、客户端 `uTLS` 指纹异常或短时间内出现极端异常的并发滥用，连接依然可能受限。

### 3. 时钟敏感度与日常排障门槛

在日常使用中，普通用户遇到的「节点连不上」，有相当一部分源自协议本身的隐性前提：

- **严格时钟同步**：`VMess`（通常误差 ≤ 90 秒）、`Shadowsocks 2022`（通常误差 ≤ 30 秒）以及部分 `SSR` 认证插件都将 UTC 时间戳作为核心校验条件。电脑主板电池没电、双系统（Windows/Linux）时间错乱或虚拟机休眠恢复后，都会立刻导致这类协议断连。
- **无严苛秒级时钟依赖**：传统 `SS AEAD`、`Trojan` 与 `VLESS` 不依赖秒级时间戳认证（TLS 仅要求设备日期落在证书有效期的大致区间内），日常容错率更高。
- **参数复杂度**：`SS` 仅需 4 个基础字段；`Trojan` 约 4–5 个；`VMess` 涉及 `alterId`、加密方式、传输层、路径、Host、SNI；而 `VLESS + REALITY` 则进一步引入了 `flow`、`fingerprint`、`publicKey (pbk)` 与 `shortId (sid)`。好在借助机场的一键订阅导入，绝大多数用户无需手动录入这些字段；若导入异常，可查阅 [机场订阅导入教程](/articles/airport-subscription-import-guide/)。

### 4. 底层线路与协议的「黄金搭配」

协议从来不是孤立存在的，它必须与底层线路拓扑相匹配（关于不同线路的详细定义，请阅读 [线路图鉴总览](/routes/)）：

- **IPLC / IEPL 专线与优质 BGP 中转**：跨境段已由内部隧道或优质运营商线路承托，边缘协议的首要目标是 **低开销、低延迟与高兼容**。最佳搭配通常是 **`SS AEAD / 2022`** 或 **`Trojan`**（配合高位端口转发）。延伸阅读：[中转线路指南](/articles/relay-airport-guide/)、[IPLC 与 IEPL 对比](/articles/iplc-vs-iepl-routes/)。
- **纯公网直连（普通或优化 VPS）**：流量直接暴露于跨网公网链路中，此时 **标准 TLS 外壳与回落防御** 权重上升。主流搭配为 **`VLESS + TCP + XTLS-Vision + REALITY`** 或 **`Trojan + TLS`**；在丢包率较高的直连线路上，部分服务商也会补充基于 UDP/QUIC 的 `Hysteria2` 或 `TUIC`。
- **套用 CDN 隐藏源站 IP**：CDN 边缘节点需要能解密并转发应用层流量，因此无法直接使用裸 SS 或 REALITY。此时标准搭配是 **`VLESS + WS/gRPC + TLS`** 或 **`VMess + WS/gRPC + TLS`**（部分情况下也使用 `Trojan + WS + TLS`）。

## 场景化选型指南：按需对号入座

面对机场提供的多种协议选项，你可以直接对照以下五类典型场景做决策：

1. **「我买的是中转/专线机场，只求全设备省心、稳定、不断流」**
   优先选择 **SS AEAD**（或确认客户端支持后的 **SS 2022**）与 **Trojan**。两者兼容度极高，几乎不会出现客户端导入报错，且无严苛时钟漂移烦恼（传统 SS AEAD 与 Trojan）。
2. **「我经常在校园网、公司内网或严格管控的酒店 Wi-Fi 下使用」**
   优先选择基于标准 **TLS（尤其是 443 端口）** 的 **Trojan**、**VLESS + TLS/REALITY** 或 **VMess + WS + TLS**。这类流量外观更贴近常规 HTTPS 网页访问，在仅放行 80/443 端口或对非常规高熵流敏感的局域网环境下连通适应性更好。
3. **「我用的是老旧硬路由、低配 ARM 设备或内存紧张的嵌入式固件」**
   优先选择 **SS AEAD（`chacha20-ietf-poly1305`）**；如果设备支持较新的 OpenWrt 插件，内核层面可优先考虑内存控制优秀的 **sing-box**（配合 `.srs` 规则集）或轻量配置的 **mihomo**，尽量避开双重加密的 `VMess + WS + TLS`。
4. **「我追求前沿协议体验，或者自己手头有直连节点需要混合调度」**
   优先选择 **VLESS（Vision + REALITY）** 作为核心协议，并在客户端层面统一迁移至 **sing-box**（如官方 SFA/SFI/SFM、Hiddify）或 **Xray-core / mihomo**（如 V2RayN、Clash Verge Rev），从而顺带获得对 Hysteria2、TUIC 等补充协议的原生支持。
5. **「我手头还有老机场的 SSR 订阅，能继续用吗？」**
   若仅作为极偶尔的备用或受限于无法刷机的老旧路由器，可暂时保留；但只要同一服务商提供了 SS AEAD、VMess、Trojan 或 VLESS 节点，强烈建议尽快完成切换，避免未来升级客户端（尤其是转向 sing-box 等新内核）后出现全面不兼容。

## 常见误区集中澄清

1. **误区一：「盲目迷信单一协议参数，忽略底层线路与商家口碑。」**
   这是新手选购机场时最容易踩的坑。一个跑在严重拥堵的普通直连线路上的 `VLESS + REALITY` 节点，在晚高峰的丢包率和打开速度，依然可能远不如一个跑在优质 BGP 中转或专线上的普通 `SS AEAD` 节点。**选机场先看线路架构、负载口碑与退款/核验透明度，再看协议是否现代且兼容你的设备。**
2. **误区二：「把 `V2Ray`、`Clash`、`sing-box` 当成可以直接互相比较网速的协议。」**
   这三者都是软件平台或内核，而非通信协议。你在 Clash Verge（mihomo 内核）和 V2RayN（Xray-core 内核）里连接同一个 Trojan 节点，走的是完全相同的物理网络路径和协议格式，网速差异在绝大多数情况下可以忽略不计。
3. **误区三：「认为 `SSR` 是 `SS` 的升级版，或者认为 `VLESS` 的 `encryption=none` 是明文不安全。」**
   事实恰好相反：现代 `SS`（AEAD / 2022）在安全性与标准化程度上全面超越停更多年的 `SSR`；而 `VLESS` 将 `encryption` 设为 `none` 是为了避免与外层 TLS/REALITY 产生双重加密，规范部署下依然具备严密的现代加密保护。
4. **误区四：「以为 `Hysteria2` 或 `mKCP` 能彻底取代 TCP 系协议。」**
   基于 UDP 的协议虽然能通过激进的拥塞控制或前向纠错在丢包链路下提升响应，但在部分运营商宽带或严格企业网络中，UDP 流量本身极易遭遇高优先级限速（QoS）甚至彻底丢弃。因此，基于 TCP/TLS 的 `SS`、`Trojan`、`VMess` 与 `VLESS` 依然是跨网络环境最稳健的基石，UDP 系协议更适合作为特定场景下的高效补充。

## 全平台主流客户端支持总矩阵

为了方便你对照自己手头的设备一次性确认兼容性，下表汇总了七款代表性工具对全部核心协议与 `sing-box` 原生配置的支持情况。各平台下载指引与入门教程请访问 [多平台客户端中心](/clients/)。

| 客户端 / 平台 | 适用系统 | `SS` (`AEAD`/`2022`) | `SSR` | `VMess` (`AEAD`) | `Trojan` | `VLESS` (含 `REALITY`) | `Hy2` / `TUIC` | 原生 `JSON` |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| [Clash Verge](/articles/clash-verge-tutorial/) | 桌面三端 | 完整 / 完整 | 支持 | 完整 | 完整 | 完整 | 完整 | 不支持 |
| [V2RayN](/articles/v2rayn-airport-tutorial/) | 桌面三端 | 完整 / 完整 | 有限 | 完整 | 完整 | 完整 | 支持（多内核） | 支持（可选） |
| [Shadowrocket](/articles/shadowrocket-tutorial/) | 苹果移动与桌面 | 完整 / 完整 | 完整 | 完整 | 完整 | 完整 | 完整 | 不支持 |
| [Quantumult X](/articles/quantumult-x-tutorial/) | 苹果移动与桌面 | 完整 / 视版本 | 完整 | 完整 | 完整 | 保守 / 视版本 | 有限 / 视版本 | 不支持 |
| [Stash](/articles/stash-tutorial/) | 苹果全端 | 完整 / 完整 | 支持 | 完整 | 完整 | 完整 | 完整 | 不支持 |
| [v2rayNG](/articles/v2rayng-tutorial/) | 安卓 | 完整 / 完整 | 有限 | 完整 | 完整 | 完整 | 支持（新版） | 不以此为主 |
| [sing-box 官方端](/articles/sing-box-complete-guide/) | 全平台 | 完整 / 完整 | 已移除 | 完整 | 完整 | 完整 | 完整 | 完整原生支持 |

*注：各客户端功能随版本迭代持续演进。表中的 `Clash Verge` 指代现行活跃维护的 mihomo（Clash Meta）内核分支（如 Clash Verge Rev）；若仍在使用早已停止维护的原版 Clash（如旧版 Clash for Windows 原版内核），则无法支持 SS 2022、VLESS、REALITY 及 Hysteria2。*

## 多协议日常切换与故障排除心法

对于同时订阅了一家或两家服务商的普通用户而言，懂得在日常使用中合理切换协议，往往比一味追求某一个「全能节点」更有效。网络环境本身是动态变化的：家庭宽带在晚高峰可能出现跨网拥塞，手机在无线局域网与蜂窝数据之间切换时可能引发连接重置，出差入住酒店或接入陌生办公网络时又可能碰到严格的端口策略。

面对这些波动，你可以遵循一套简单的分层排查思路：

1. **先区分是「单节点异常」还是「全协议中断」**：如果只是某一个地区的节点无法打开网页，但同一订阅下的其他地区同协议节点正常，问题通常出在单个出口服务器维护或中转负载波动，直接切换节点即可，无需折腾协议设置。
2. **跨协议交叉验证**：如果同一地区的高位端口节点全部超时，不妨切换至标准四四三端口的传输层安全协议节点进行测试。倘若前者全部不通而后者恢复正常，大概率是当前所处的局域网或运营商限制了非常规端口或特定流量特征。
3. **检查本地环境三要素**：在怀疑机场跑路或协议失效之前，先确认本地设备系统时间是否自动同步（避免触发严格时间校验失败）、客户端内核是否长时间未更新（避免遗漏新协议字段）、以及本地是否同时开启了多个冲突的代理工具或虚拟网卡。如果仍无法定位，可以查阅 [机场连接失败排查指南](/articles/airport-connection-failed-troubleshooting/) 与 [机场订阅失效排查指南](/articles/airport-subscription-expired-troubleshooting/) 获取完整步骤。

## 总结与延伸阅读

回顾整套协议生态，你会发现 **「够用、现代、与线路和客户端匹配」** 永远优于盲目追逐最新名词：

- 如果你刚入门，优先把 `SS AEAD`、`VMess AEAD` 与 `Trojan` 作为认知基石，并在全平台部署一款持续维护的现代客户端（如 Clash Verge Rev、V2RayN、Shadowrocket、Stash 或 v2rayNG）。
- 如果你已经遇到特定痛点（例如导入新协议报错、路由器内存紧张、或想深入了解免证书直连原理），可以按需点击下方专篇深入阅读，并在遇到连接异常时配合 [机场连接失败排查指南](/articles/airport-connection-failed-troubleshooting/) 定位问题。

**协议百科专篇导航：**
- [SS 机场指南：Shadowsocks 协议原理、AEAD 加密演进与客户端兼容](/articles/shadowsocks-ss-airport-guide/)
- [SSR 机场指南：ShadowsocksR 历史背景、协议混淆与当前兼容性现状](/articles/shadowsocksr-ssr-airport-guide/)
- [V2Ray 机场指南：VMess 协议结构、传输层组合与多平台生态](/articles/v2ray-airport-guide/)
- [Trojan 机场指南：基于 TLS 传输的设计思路、回落机制与适用场景](/articles/trojan-airport-guide/)
- [VLESS 协议指南：轻量化设计、XTLS/REALITY 概念与 VMess 对比](/articles/vless-protocol-guide/)
- [sing-box 完整指南：通用代理内核架构、多协议支持与配置体系](/articles/sing-box-complete-guide/)
