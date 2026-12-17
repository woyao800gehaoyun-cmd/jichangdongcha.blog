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
readingMinutes: 23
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
  - question: "sing-box的远程.srs规则集第一次启动时下载失败怎么办？"
    answer: "这通常是因为download_detour形成了「鸡生蛋」的死锁：规则集文件本身托管在外部仓库，若不指定经由代理节点下载就会在直连环境超时；若指定了依赖规则集才能解析的策略组，又可能触发DNS循环。规范做法是给远程rule-set显式设置一个可靠的代理出口作为download_detour，或在初次部署时配合local本地缓存与镜像源。"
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

在翻看机场订阅列表或浏览新版代理工具时，**sing-box** 与 **sing-box机场** 这两个词的出现频率越来越高。为了避免从一开始就建立错位的认知，必须先把它的真实身份说清楚：**`sing-box` 并不是一种新的加密代理协议，而是一个使用 Go 语言编写的现代「通用代理平台（The universal proxy platform）」与底层网络内核**。日常语境下的「sing-box 机场」，指的是在后台直接输出 sing-box 原生 JSON 订阅配置、或重点部署了 sing-box 擅长运行的新协议（如 VLESS-REALITY、Hysteria2、TUIC）的代理服务。

如果你把代理协议比作不同国家的语言，那 `sing-box` 就是一位精通十几国语言、还自带高效日程表和调度室的同声传译官。你依然需要通过具体的协议（比如 Shadowsocks、Trojan 或 VLESS）和远程服务器对话，但具体怎么接管电脑和手机的流量、怎么解析域名、哪条网页走直连、哪条流量走代理、怎么在内存紧张的设备上不闪退，全归 `sing-box` 管。

想看清它在整个生态里的位置，可以配合阅读 [协议百科总览](/protocols/) 与 [常见机场协议全景对照](/articles/proxy-protocols-comparison/)。

## 跨平台内核演进：为什么会有 sing-box？

在 2022 年 sing-box 诞生之前，代理内核生态长期处于一种「各自为战、互不兼容」的割裂状态：

- **V2Ray 与 Xray-core 阵营**：擅长协议创新与模块化传输，尤其是 VMess、VLESS、XTLS 和 REALITY 全是从这里长出来的。但它最初的配置哲学面向客户端图形界面生成，手写和阅读不如规则系直观；对于 `WireGuard`、`Hysteria`、`TUIC` 以及 Clash 生态庞大的远程规则集，支持一直比较分散。
- **Clash 与 mihomo（Clash Meta）阵营**：原版 `Clash` 凭借极其顺手的 YAML 规则分流、策略组体系和机场一键订阅生态，几乎统治了普通用户的桌面端。但在 2023 年底原版停止维护后，整个生态由社区分支 `Clash Meta`（后更名为 `mihomo`）接棒，既要背负历史 YAML 语法的兼容包袱，又要火速补齐 SS 2022、VLESS、REALITY、Hysteria2 等新协议。
- **独立小内核阵营**：`Hysteria`、`TUIC`、`NaiveProxy`、`shadowsocks-rust` 各自只专精自己的协议，每个人手里都攥着一个独立的二进制程序。

这给客户端开发者和重度用户带来了巨大的折磨。早期在 Android 或 Windows 上，如果你想同时用一条 VLESS 节点和一条 Hysteria2 节点，客户端往往得在后台塞进好几个不同的核心程序，要么同时拉起多个进程占双份内存，要么切节点时干脆销毁旧进程重启新进程，连接当场断开。更别提不同平台之间：电脑用 Clash、手机用 V2Ray 衍生端、路由器用另一套脚本，光是同步一份分流规则就能让人头大。

2022 年，知名开发者 nekohasekai（SagerNet 项目发起人）决定从零重写，推出了 `sing-box`。它的野心很直接：不再把别人的开源代码东拼西凑，而是用统一的接口抽象和自研底层网络组件（如 `sing` 基础库、`sing-tun`、`sing-dns`、`sing-mux`），把所有主流现代协议、DNS 解析、虚拟网卡（TUN）接管与路由引擎，全部揉进 **单一、纯净、高性能的统一内核** 里。

## 架构哲学：单一内核的工程红利

从软件工程角度看，sing-box 的优雅不在于「堆了多少功能」，而在于它把代理软件的整条生命周期彻底规范化了。

### 1. 告别多内核外挂，共享内存与连接池

在 sing-box 里，不同协议的节点不再是互不相识的独立进程，而是同一个内存空间里的不同 `outbound`（出站）对象实例。它们共享同一套连接池、同一套 DNS 缓存、同一套 TLS 与 `uTLS` 指纹库，以及同一套路由分流引擎。

你可以轻轻松松在一份配置文件里搭出这样的组合：日常浏览网页走 `Trojan`，大流量高速下载分流走 `SS 2022`，访问公司或家里内网走 `WireGuard`，晚高峰备用出口留给 `Hysteria2`，甚至把特定流量先经由机场节点转发、再套一层 `WireGuard` 落地出口。所有动作都在同一个进程内无缝调度，切换节点时不需要重启内核，也不会出现端口冲突。

### 2. 深度解析：inbound、dns、route、outbound 四大模块协同

很多新手看 sing-box 的 JSON 配置文件之所以发晕，是因为把它当成了一堆互不相关的开关。其实，只要跟着一条普通的网络请求走完整个生命周期，**`inbounds`、`dns`、`route`、`outbounds`** 这四大模块是怎么配合的，瞬间就能豁然开朗。

假设你在手机上打开浏览器，输入了一个境外网站的域名，并且你的客户端开启了 `TUN` 虚拟网卡模式：

1. **第一站：`inbounds`（入站接管）**
   系统把浏览器发出的 DNS 查询包（UDP 53 端口）和随后的 TCP/UDP 数据包，统统塞进 sing-box 创建的 `tun` 虚拟网卡里（如果你用的是传统系统代理模式，则是塞进 `mixed` 混合代理端口）。入站模块只干一件事：把流量稳稳接住，打上自己的标签（比如 `tun-in`），并记录来源进程、协议和端口等元数据，然后交给下一棒。
2. **第二站：`route`（规则路由前置动作）**
   在较新的 sing-box 架构（1.11 及以后）里，路由引擎不再只是最后才负责指路，它还承担了前置动作调度。数据包刚进来时，路由规则会先按顺序检查：
   - 遇到 `protocol: dns` 或目标端口为 53 的请求，立刻触发 `action: hijack-dns`（劫持 DNS），把包直接转交给内部的 `dns` 模块处理，防止它漏到不该去的地方。
   - 遇到普通 TCP/TLS 或 HTTP 连接（尤其是 `TUN` 模式下只看得到目标 IP、看不到域名的包），触发 `action: sniff`（协议嗅探），从 TLS 握手的 `SNI` 字段或 HTTP 的 `Host` 头里把真实域名还原出来，贴回连接元数据里。
3. **第三站：`dns`（域名解析与防污染闭环）**
   `dns` 模块收到查询后，会对照 `dns.rules` 判断该用哪一台上游 DNS 服务器。比如：命中「国内域名规则集」的，交给国内直连的 `DoH` / `UDP` 服务器，并且显式指定这条解析流量走 `direct`（直连）出口；其余境外域名，交给 `DoH` / `DoT` 加密服务器，或者在启用 `FakeIP` 模式时，直接返回一个 `198.18.0.0/15` 网段的虚假保留 IP，连等待远程 DNS 往返的时间都省掉了。
   这里最容易踩的坑是 **DNS 解析死循环**（也叫「鸡生蛋」问题）：假如你在 `dns` 里配了一个远程加密服务器，地址写的是域名（例如 `dns.google`），那 sing-box 在联系它之前，总得先把 `dns.google` 解析成 IP 吧？如果此时 `dns` 模块又试图用自己去解析自己，或者发往这台服务器的流量走错了出口，整个网络就会直接卡死。因此，规范配置里一定会把用于引导（Bootstrap）的国内直连 DNS 写成纯 IP 地址，并在新版中通过 `default_domain_resolver` 明确指定「用来解析服务器域名和节点域名的默认解析器」。
4. **第四站：`route`（正式分流裁决）与 `outbounds`（出站封装）**
   有了真实域名（来自嗅探、FakeIP 还原或代理请求）和/或解析出来的 IP 地址后，路由引擎继续往下匹配 `route.rules`。你可以按 `rule_set`（规则集）、`domain_suffix`（域名后缀）、`ip_cidr`（IP 段）、`port`（端口）、`process_name`（进程名）甚至 `network`（TCP/UDP）做精细化裁决：
   - 命中广告规则集 → 触发 `action: reject`（直接拦截）。
   - 命中私有局域网或国内直连规则集 → 发给 `direct` 出站。
   - 命中流媒体或 AI 服务规则集 → 发给专门的 `selector` 策略组（比如指定某个地区节点）。
   - 全部没命中 → 走 `route.final` 指定的默认兜底出口（通常是你的主力代理组）。
   最后，被选中的 `outbound` 模块接过数据，按该节点的协议（比如 VLESS-REALITY 或 SS 2022）完成加密封装，发往远程服务器。

顺带提一下 **`FakeIP` 和普通 `Redir-Host`（真实 IP）** 在这套协同里的区别。用真实 IP 解析时，每次打开境外网站，客户端往往得先等一轮 DNS 查询结果，而且为了判断该 IP 属于国内还是国外，有时还不得不触发一次远程解析；而 `FakeIP` 就像给你发了一张「临时取餐号」，客户端先秒返回一个假 IP 让浏览器立刻发起连接，等流量进了 `route` 和 `outbound`，再把真实域名连同请求一起交给远程节点去解析。这样不仅打开网页首包更快、从根源杜绝本地 DNS 泄漏，还能省掉大量无效的本地 IP 查表。它的唯一小缺点是：如果你在 `FakeIP` 模式下用 `ping` 命令测境外网站，看到的会是 `198.18.x.x` 这种假地址（延迟永远是 1 毫秒，没有实际参考价值），而且重启客户端后如果没配 `experimental.cache_file` 持久化映射表，浏览器里缓存的旧连接可能会短暂报错。

### 3. DNS 分流与闭环：三个最容易踩的实战坑

在实际维护 sing-box 配置时，十个「能连上节点但网页打不开、或者国内 App 变慢」的故障里，至少有七个出在 `dns` 模块。理解下面三个细节，能帮你省下大量抓耳挠腮的时间：

- **国内网站被解析到海外节点（CDN 调度漂移）**：很多大厂服务（比如苹果应用商店、Steam 下载、部分云盘和游戏更新服务器）同时在国内和海外部署了内容分发网络。如果你在 `dns.rules` 里没把 `geosite-cn` 或相关国内规则集指给国内直连 DNS，而是全部丢给了境外加密 DNS 去查，境外服务器会以为你在美国或新加坡，顺手返回一个海外下载节点 IP。结果哪怕你路由规则写了「国内直连」，流量还是得绕道太平洋去拉文件，速度直接腰斩。遇到部分跨境混合域名时，还可以通过给远程 DNS 合理配置 `client_subnet`（EDNS 客户端子网提示），减少解析漂移。
- **残缺 IPv6 网络拖慢首包速度（`strategy` 策略）**：现在很多家庭宽带和手机蜂窝网已经分配了 IPv6 地址，但部分地区的 IPv6 国际出口绕路严重，或者你的路由器开启了 IPv6 却没有正确放行回程路由。如果 `dns` 模块默认同时请求 A（IPv4）和 AAAA（IPv6）记录，客户端可能会傻傻地等一条根本通不了的 IPv6 连接超时，再回退到 IPv4，体感上就是「每个网页都要卡顿三五秒才刷出来」。遇到这种情况，在 `dns` 顶级或对应规则里明确设置 `"strategy": "prefer_ipv4"`（优先 IPv4）甚至 `"ipv4_only"`（仅 IPv4），往往瞬间丝滑。
- **不要把 `dns` 里的分流和 `route` 里的分流写成两套互相打架的逻辑**：`dns.rules` 管的是「问谁要 IP」，`route.rules` 管的是「拿到 IP 或域名后把包发给谁」。如果某个小众域名在 `dns.rules` 里走了 `FakeIP`，可在 `route.rules` 里却被你误写成 `direct`（直连），那么 `direct` 出口就会试图去直连一个 `198.18.x.x` 的假地址，连接直接报废。因此写规则时务必坚持一个铁律：**凡是 `route` 里走直连的域名分类，在 `dns.rules` 里也必须对应分配给真实 IP 解析器（直连 DNS），绝不能交给 `FakeIP`。**

## 二进制规则集 `.srs` 深度拆解

聊 sing-box，绝对绕不开它的 **`.srs`（sing-box rule-set）二进制规则集**。很多朋友之所以在 iOS 上放弃老内核、或者在 128MB 内存的 OpenWrt 软路由上转投 `sing-box`，头号原因就是它。

过去，代理内核（包括早期的 V2Ray、Xray 以及老版 Clash/sing-box）普遍依赖两个庞大的全量数据库文件：`geoip.dat` 和 `geosite.dat`。这两个文件虽然省事，却藏着一个极其致命的开销问题——**无论你配置文件里只用到其中三条规则，内核在启动或加载时，往往需要把几十兆的整套 Protobuf 数据库反序列化进内存里，峰值内存占用轻松飙到上百兆。**

在 16GB 内存的电脑上，一百兆根本不值一提；可换到苹果手机上情况就完全变了。iOS 系统对后台运行的 `NetworkExtension`（网络扩展，也就是所有代理软件真正干活的进程）划了一条极其严苛的 **50MB 内存红线**。只要你导入的规则多一点、同时开了 `geosite`、`geoip` 和几万条去广告规则，内核在后台稍微一抖动，触发 iOS 的内存杀手（OOM），代理就会无声无息地闪退断网。低配家用路由器（很多只有 128MB 或 256MB 内存）也面临一模一样的困境。

`.srs` 正是为了彻底干掉这两个「内存巨兽」而生的。它的设计思路非常干净：

- **按需拆分，用多少载多少**：不再把全世界所有网站的域名塞进一个大包里，而是拆分成 `geosite-cn.srs`、`geoip-cn.srs`、`geosite-geolocation-!cn.srs`、`geosite-openai.srs`、`geosite-netflix.srs` 等独立的小文件。你的配置文件里只写了国内直连和常用分类，内核就只加载那几百 KB 的文件。
- **预编译二进制索引**：`.srs` 不是纯文本，而是提前用 `sing-box rule-set compile` 编译好的紧凑二进制格式。域名后缀会压缩成高效的字典树（Trie），IP 段会合并整理成紧凑的 CIDR 区间集合，并经过 zlib 等方式压缩。内核启动时无需逐行解析几十万行文本或正则表达式，加载速度极快，常驻内存占用能比传统 `.dat` 方案压低数倍。
- **支持远程异步更新与本地缓存**：在 `route.rule_set` 里，你可以把规则源写成 `type: "remote"`，直接填入托管链接，并设置 `update_interval`（比如每 1 天或 3 天更新一次）。只要开启了 `experimental.cache_file`，sing-box 就会把下载好的 `.srs` 缓存在本地数据库（如 `cache.db`）里，下次启动直接秒读缓存，更新动作完全在后台异步悄悄完成，不会卡住你的联网。

实际配置 `.srs` 时，有三个很实用的细节要留意：

1. **避免 `download_detour` 死锁**：绝大多数开源 `.srs` 规则集托管在 GitHub 上。在不少网络环境下，直连 GitHub 非常慢甚至超时。因此一定要给远程 `rule_set` 显式配置 `download_detour`（比如指向你的代理策略组）。反过来，如果某个规则集托管在国内镜像，就别傻傻地绕道代理去下。
2. **慎用海量纯文本正则表达式**：`.srs` 对 `domain_suffix`（后缀匹配）和 `ip_cidr`（IP 匹配）优化到了极致，但如果某份第三方规则集里塞了成千上万条复杂的 `domain_regex`（正则表达式），匹配时的 CPU 和内存开销依然会明显上升。iOS 和软路由用户尽量选用社区维护规范、以 `suffix` 和 `cidr` 为主的规则集。
3. **配合 `cache_file` 实现状态持久化**：`cache.db` 不仅存了 `.srs` 规则集缓存，还存了你在面板里手动选中的 `selector` 节点、以及 `FakeIP` 的域名映射表。没开 `cache_file` 的话，每次重启客户端都要重新下载所有远程规则集，万一当时网络波动，整份配置就会启动失败。

## TUN 虚拟网卡、系统代理与透明代理怎么选？

在 `inbounds` 里，sing-box 提供了好几种接管本地流量的方式。很多用户分不清什么时候该开「系统代理」，什么时候该开「TUN 模式」，这里直接说结论：

- **混合端口系统代理（`mixed`）**：在本地开一个端口（比如 `7890` 或 `2080`），同时支持 HTTP 和 SOCKS5 协议。它最省电、不改动系统底层网卡，也基本不会和内网工具打架。缺点是它**只对乖乖遵守系统代理设置的软件有效**——比如主流浏览器通常没问题，但命令行终端（`git`、`curl`、包管理器）、部分桌面客户端、Steam/外服游戏以及绝大多数 UWP 应用，经常会直接无视系统代理。
- **TUN 虚拟网卡（`tun`）**：在操作系统里虚拟出一张网卡，配合 `auto_route: true` 修改系统路由表，把整台设备（包括所有命令行、游戏、不认系统代理的 App，以及 UDP 流量）统一抓进 sing-box 里。iOS 和 Android 客户端默认就是靠这一套机制工作的。
  在 sing-box 的 `tun` 配置里，有个很关键的参数叫 **`stack`（网络协议栈）**，有三种常见选项：
  - `system`：依赖操作系统自带的 TCP/IP 协议栈处理流量，性能最好、吞吐最高，但在部分 Windows 防火墙或特殊路由环境下可能出现兼容性小毛病。
  - `gvisor`：完全在用户态用 Go 语言模拟的独立 TCP/IP 协议栈，兼容性最好、隔离最干净，几乎不挑系统环境，只是在跑几百兆甚至千兆满速下载时 CPU 占用会比 `system` 高一些。
  - `mixed`（默认推荐）：折中方案——TCP 走高性能的 `system` 栈，UDP 走兼容性更好的 `gvisor` 栈。对绝大多数 Windows、macOS、Linux 和手机用户来说，直接用 `mixed` 是最省心的。
- **Linux 透明代理（`tproxy` / `redirect`）**：主要用在 OpenWrt 软路由或 Linux 网关上，配合 `nftables` 或 `iptables` 规则在内核层直接拦截局域网里所有设备（电视、游戏机、智能家居）的流量。其中 `redirect` 只支持 TCP，而 `tproxy` 同时支持 TCP 和 UDP，也是现代路由器网关的首选。

在移动端开启 `TUN` 模式时，还有两个小参数偶尔会救命：一个是 **`strict_route`**，开启后能更彻底地防止部分系统流量绕过虚拟网卡造成 DNS 泄漏，但在某些局域网环境里可能导致无法访问本地打印机或路由器后台，遇到时关掉它或把局域网网段放进 `route_exclude_address` 即可；另一个是 **`mtu`**，如果发现某些网页打不开或大文件传输卡住（常见于 PPPoE 拨号、蜂窝网络或叠了 WireGuard 隧道），把默认 MTU 适当调低一点（比如从 `9000` 降到 `1500` 或 `1280`–`1400`）往往立竿见影。

## 多协议全景支持：兼收并蓄与果断断舍离

`sing-box` 在协议支持上展现出「**对现代协议积极跟进，对遗留协议果断精简**」的鲜明态度：

- **经典主流协议**：完整支持 [Shadowsocks](/articles/shadowsocks-ss-airport-guide/)（含认证加密与 `Shadowsocks 2022` 多用户规范）、[VMess](/articles/v2ray-airport-guide/)（现代认证加密模式）、[Trojan](/articles/trojan-airport-guide/)（含常见扩展传输）以及 [VLESS](/articles/vless-protocol-guide/)（含 `XTLS-Vision` 流控与 `REALITY` 传输）。
- **新一代数据报与多路复用协议**：原生集成 `Hysteria`、`Hysteria2` 与 `TUIC`。这类协议基于无连接数据报与 QUIC 架构，在高丢包环境下通过主动拥塞控制算法与极速握手改善连接响应，成为许多现代机场补充节点的重要组成部分。
- **传统虚拟专用网与隧道协议**：原生支持 `WireGuard`（常用于接入外部加密隧道、Cloudflare WARP 或企业组网）、`Tailscale`（新版已作为独立 `endpoints` 支持）、`SSH`、`Tor`（需特定编译标签）、`ShadowTLS`、`SOCKS`、`HTTP`、`AnyTLS` 等。
- **果断移除的历史包袱**：出于安全与代码整洁度考量，官方早在 1.6 版本便移除了长期停更且依赖弱流加密的 [ShadowsocksR](/articles/shadowsocksr-ssr-airport-guide/) 出站支持，并严格限制传统不安全的旧加密方法。

## 策略组、链式代理与多协议编排

有了这么全的协议库，sing-box 在节点编排上的玩法非常丰富，核心依赖下面几个组件：

1. **策略组（`selector` 与 `urltest`）**：`selector` 让你在图形界面或网页控制面板里手动切换节点；`urltest` 则会定时向测试链接发请求，自动挑选延迟最低的节点。实际用的时候，建议把 `urltest` 的测速间隔（`interval`）设得宽松一点（比如 3 到 10 分钟），并且加上合理的 `tolerance`（容差，比如 `50` 到 `100` 毫秒），别让客户端因为十几毫秒的正常网络抖动就频繁切节点，把网页登录态都切丢了。
2. **链式代理（`detour`）**：这是进阶用户最爱的功能。只要在节点 B 的配置里写上 `"detour": "节点A的标签"`，所有发往节点 B 的流量就会先经过节点 A 转发。最常见的实战场景就是「机场中转节点（节点 A，负责把跨网链路拉稳拉快）+ 干净的独立落地节点或 WireGuard/WARP（节点 B，负责提供更纯净的出口 IP）」。不过要小心，千万别让两个节点互相 `detour` 指向对方，否则会形成死循环。
3. **多路复用（`sing-mux`）**：支持 `smux`、`yamux` 和 `h2mux` 三种模式，可以在单条 TCP 连接里并发传输多个小请求，减少频繁握手的延迟。但在日常机场使用中，**千万别盲目全局开启 Mux**：一是 `VLESS + XTLS-Vision` 明确禁止搭配 Mux；二是 `Hysteria2` 和 `TUIC` 基于 QUIC 自身已经原生多路复用，套一层反而画蛇添足；三是如果机场服务端没开对应的多路复用支持，或者线路丢包率高，开了反而容易触发严重的队头阻塞。
4. **外部控制面板（`clash_api`）**：很多人误以为 `clash_api` 是 Clash 专属的。其实 sing-box 在 `experimental` 里原生兼容了这套控制接口。只要把 `external_controller` 和 `external_ui` 配好，你在软路由或无界面 Linux 服务器上跑着 sing-box，就能直接用浏览器打开 `Metacubexd`、`Yacd` 或 `Zashboard` 面板，像用桌面客户端一样点选节点、看实时流量、查连接日志和测速。

## 配置体系概览与版本迁移避坑指南（1.8 → 1.11 → 1.12+）

与 Clash 生态采用的 YAML 缩进语法不同，sing-box 的原生配置文件是一个严格符合标准的 **JSON** 文档（不支持随意写注释，哪怕末尾多了一个逗号都会报错），核心由六大顶级区块构成：

- `log`：控制日志级别（如 `info`、`warn`、`error`）与输出路径。
- `dns`：定义多组上游 DNS 服务器、分流规则、解析策略（如 `prefer_ipv4`）以及 `fakeip` 地址池。
- `inbounds`：声明本地监听入口（如 `mixed` 端口或 `tun` 网卡）。
- `endpoints`：新版（1.11/1.12+）引入的独立区块，用于承载 `wireguard`、`tailscale` 这类兼具入站与出站性质的端点。
- `outbounds`：列出所有代理节点、策略组（`selector`/`urltest`）以及内置的 `direct` 动作。
- `route`：编写路由规则与 `rule_set` 远程/本地规则源引用，指定 `final` 默认兜底出口与 `default_domain_resolver`。
- `experimental`：配置缓存文件（`cache_file`）以及外部控制面板 API（`clash_api`）。

如果说 sing-box 有什么最让普通用户头疼的「脾气」，那一定是 **极其果断的版本语法变更**。开发者非常推崇架构整洁，宁愿在次版本里干脆废除旧字段，也不愿背着一堆历史兼容代码越滚越臃肿。下面这张演进表，基本涵盖了 2024 到 2026 年大家最常撞上的迁移节点：

| 版本里程碑 | 核心语法变化 | 如果沿用老配置会发生什么？ | 迁移与应对建议 |
| :--- | :--- | :--- | :--- |
| **1.8.x** | 正式引入 `rule_set`（`.srs`），宣布废弃传统 `geoip` 与 `geosite` 数据库字段。 | 老配置出现大量废弃警告；到 1.12+ 后彻底移除报错。 | 全面改用 `route.rule_set` 与 `dns` 中的 `rule_set` 引用，配合 `cache_file`。 |
| **1.10.x** | 优化 `tun` 网卡参数（如 `address` 数组合并替代旧 `inet4_address`/`inet6_address`）。 | 提示旧地址字段已废弃，但在过渡期内仍兼容。 | 尽量合并为 `"address": ["172.19.0.1/30", "fdfe:dcba:9876::1/126"]` 格式。 |
| **1.11.x** | 重构路由动作体系：在 `route.rules` 中引入 `action: "sniff"`、`action: "hijack-dns"`、`action: "reject"`，逐步取代入站里的 `sniff` 开关和特殊的 `dns`/`block` 出站。 | 日志疯狂刷屏 `deprecated` 提示，提示将在 1.13 移除旧写法。 | 删掉独立的 `dns` 和 `block` 出站，把嗅探和 DNS 劫持写进 `route.rules` 最前面。 |
| **1.12.x** | 大幅重构 `dns.servers` 格式（显式声明 `type` 如 `udp`/`https`/`tls`/`fakeip`，取代旧 `address` 混合字符串）；移除旧版 `geoip`/`geosite`；新增 `route.default_domain_resolver`；将 `wireguard` 移至 `endpoints`。 | **最容易直接报错无法启动！** 老旧机场订阅或两年前的模板大概率直接挂掉。 | 升级前务必核对机场订阅是否已更新到 1.12+ 模板；若未更新，先暂缓升级官方客户端。 |

给你一个极其救命的实用小技巧：**在 iOS（App Store）或 Android 上使用官方 SFI/SFA 客户端时，尽量关掉它的自动更新，或者在点更新前先扫一眼更新日志和机场公告。** 一旦你的手速比机场更新订阅模板的速度快，客户端从 1.10 跳到 1.12，原本好好的配置文件可能瞬间报错罢工。在桌面端或 Linux 命令行上，也可以临时通过环境变量 `ENABLE_DEPRECATED_...` 开启部分兼容过渡开关，但在移动官方端里往往只能等模板更新或自己替换转换规则。

### 从 Clash YAML 迁往 sing-box JSON 的思维对照

如果你以前一直习惯用 Clash 或 `mihomo`，第一次打开 sing-box 的配置文件可能会觉得「怎么哪儿哪儿都不一样」。其实两者的核心概念是一一对应的，只是命名和格式更偏向软件工程的严谨规范。下面这张对照表能帮你五分钟完成思维切换：

| Clash / `mihomo` (YAML) | `sing-box` (JSON，新版规范) | 一句话说明 |
| :--- | :--- | :--- |
| `mixed-port` | `inbounds` 中的 `type: "mixed"` | 把本地监听端口收进统一的入站对象数组里。 |
| `tun` | `inbounds` 中的 `type: "tun"` | 同样作为标准入站之一，便于与多个端口并存。 |
| `proxies` | `outbounds` 中的各协议节点 | 所有代理节点、直连（`direct`）都平级放在出站列表里。 |
| `proxy-groups` | `outbounds` 中的 `selector` / `urltest` | 策略组本身也是一种出站对象，可以互相嵌套引用。 |
| `rule-providers` | `route.rule_set` | 用来声明本地或远程 `.srs` 二进制规则集源。 |
| `rules` | `route.rules` | 顺序匹配；新版还把嗅探和 DNS 劫持写成了前置 `action`。 |
| `MATCH,Proxy` | `route.final` | 所有规则都没命中时的默认兜底出口。 |
| `dns.fake-ip-filter` | `dns.rules` 分流至真实 DNS | 不再单开过滤列表，直接通过 DNS 规则决定谁不走 `FakeIP`。 |
| `external-controller` / `secret` | `experimental.clash_api` | 兼容同一套外部网页控制面板协议（如 Metacubexd）。 |

这种「一切皆入站/出站」的统一抽象，刚开始写 JSON 时确实比 YAML 稍微啰嗦几行，但等配置规模大起来——比如同时挂三个机场、两套 WireGuard 落地和十几个远程规则集——你会发现它的结构极其清晰，几乎没有含糊不清的隐式优先级。

## 三大现代内核横向对比：sing-box vs. mihomo vs. Xray-core

对于普通读者而言，理清目前代理生态中最核心的三个开源内核之间的定位差异，比背诵几十个协议参数更有价值：

| 对比维度 | `sing-box` | `mihomo` | `Xray-core` |
| :--- | :--- | :--- | :--- |
| 核心定位 | 统一、现代的通用代理平台与内核 | 承接 `Clash` 生态的多协议规则内核 | 专注前沿协议演进的专用内核 |
| 配置文件格式 | 严格 `JSON`（结构严谨，便于程序生成） | `YAML`（可读性强，机场订阅生态最成熟） | `JSON`（延续传统体系，偏重图形端生成） |
| 规则集机制 | 原生二进制 `.srs`（低内存、按需加载） | 完整支持 `.mrs` 二进制规则与经典远程规则 | 传统全量地理数据库与路由规则 |
| 协议覆盖广度 | 极广（覆盖主流现代协议与隧道） | 极广（覆盖绝大多数协议，保留旧分支兼容） | 专注核心（对部分新数据报协议支持较晚） |
| 前沿流控与传输 | 积极跟进标准（支持 `Vision` 与 `REALITY`） | 积极跟进（支持 `Vision` 与 `REALITY`） | 源头与发源地（最新流控、REALITY 与 XHTTP 最先落地） |
| 内存占用与轻量化 | 极佳（对移动沙盒与软路由尤为友好） | 良好（启用 `.mrs` 后内存控制显著改善） | 良好（默认配置下体积与开销均衡） |
| 机场订阅普及度 | 快速上升（部分现代面板已原生支持下发） | 绝对主流（绝大多数机场默认提供该格式） | 常见（多通过通用链接配合客户端使用） |
| 语法向后兼容性 | 较严格（迭代快，会定期废弃旧字段） | 较好（注重兼容历史旧版配置文件） | 较好（核心结构长期保持稳定） |

用一句话总结三者的性格：**`Xray-core` 是冲在最前面的协议实验室，`mihomo` 是最懂机场用户和 YAML 规则的稳健管家，`sing-box` 则是想把全平台统一到一套干净标准里的极客架构师。** 它们并不存在谁彻底消灭谁的关系，很多现代图形客户端（比如 `V2RayN`、`NekoBox`）干脆把它们全都装进工具箱里，让你按需切换。

## 内存调优与端侧运维实战

如果你打算把 `sing-box` 跑在资源比较紧张的设备上，下面这几招能立竿见影地压低内存和故障率：

- **iOS（SFI）与 Apple TV（SFT）守住 50MB 红线**：
  1. 彻底告别旧 `geosite.dat`，全部换 `.srs` 规则集，且只订阅你真正需要的 4–6 个核心分类（比如国内直连、非国内、广告拦截、流媒体/AI），不要贪多把几十个去广告合集全勾上。
  2. 在 `dns` 配置里关闭不必要的 `independent_cache`（除非你确实有跨服务器精细缓存隔离需求），减少内存里的重复 DNS 记录表。
  3. 日常把 `log.level` 设为 `warn` 或 `error`，不要长期开着 `debug` 刷日志，既省电又省内存。
  4. 如果你的机场订阅里有上百个节点，而且全都塞进了多个高频率 `urltest` 组里，定期并发测速也会推高瞬时内存，适当拉长 `interval` 或精简无用测速组会稳得多。
- **OpenWrt 软路由实战**：
  在 OpenWrt 上，原生基于 `sing-box` 的 `homeproxy` 插件非常轻量，界面干净且直接原生调用 `.srs` 和 `nftables`。对于只有 128MB 内存的硬路由，尽量把 `.srs` 缓存目录指向持久化的闪存空间或足够宽裕的 `/tmp`（注意监控剩余内存），同时避免在路由器上同时开启多个互不相关的代理插件争夺 53 端口和防火墙规则。
- **桌面端怎么挑壳子**：
  如果你习惯像以前用 Clash 一样点点鼠标，桌面端并不一定非要手敲命令行。`V2RayN` 可以直接把 sing-box 设为可选核心；`GUI.for.SingBox` 和 `Hiddify` 则是围绕 sing-box 打造的跨平台图形外壳；macOS 用户还能直接用官方的 `SFM`，享受和 iOS/Apple TV 完全一致的配置体验。

## 机场订阅适配与实战核验

目前市面上绝大多数机场后台默认下发的还是 `Clash YAML` 订阅和通用节点链接（Base64），**原生提供且紧跟最新版本语法的 `sing-box JSON` 订阅** 正在普及，但还远谈不上「家家都有」。

如果你手头的机场还没有提供新版 sing-box 订阅，通常有三条路可走：一是直接用 `Clash Verge Rev`（`mihomo` 内核）或 `Shadowrocket`，没必要为了用 sing-box 而给自己找麻烦；二是使用支持 sing-box 模板的 **客户端内置解析**（比如 `V2RayN`、`Hiddify`、`NekoBox` 都能直接导入机场的通用 Base64 链接，然后由客户端在本地自动帮你拼装成合法的 sing-box JSON 配置，彻底免去版本语法打架的烦恼）；三是借助自己信任或自建的订阅转换器（如 `sub-store` 等工具）套用最新社区模板生成 JSON。

当你订阅里同时混配了多种协议（比如 SS 2022 + Trojan + VLESS-REALITY + Hysteria2）时，sing-box 的优势就能完全发挥出来：你可以在 `outbounds` 里把 TCP 系节点和 QUIC/UDP 系节点分成两个独立的 `selector` 或 `urltest` 组，平时日常办公走稳定的 TCP 组，遇到高丢包或需要大流量下载时再手动切到 Hysteria2 组，既不互相干扰，又都在同一个进程里毫秒级切换。

在具体评估服务商时，切记先看线路稳定性与协议/订阅适配度。本站重点关注的六家品牌按当前综合排序依次为：**光年梯（#1）**、**极连云（#2）**、**边缘节点（#3）**、**快狸（#4）**、**速界（#5）**、**可信云（#6）**。需要明确说明的是，以上各品牌当前实际在售套餐的协议清单以及是否直接提供最新版 `sing-box` 原生 JSON 订阅均**待核验**，建议在选购前先查看各品牌最新评测说明或直接核实后台订阅入口。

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
   三者目前处于长期并存、各有侧重的健康生态格局中。`mihomo` 依托庞大的 Clash YAML 订阅体系依然是绝大多数普通机场用户的首选；`Xray-core` 始终是 VLESS、XTLS 与新一代传输层的技术策源地；而 `sing-box` 则是跨协议融合与轻量化通用平台的代表。
4. **误区四：「在 sing-box 里开了 FakeIP，ping 境外网站只有 1 毫秒，说明线路飞快。」**
   那只是 `FakeIP` 分配器在本机给你返回的虚拟地址（通常是 `198.18.x.x`），你 ping 的其实是自己电脑的虚拟网卡，数据包根本没出国。想测真实延迟，请看客户端里的 `urltest`（HTTP/URL 延迟测试）或实际打开网页、测速网站的吞吐表现。

## 常见日志报错与故障速查表

sing-box 的错误日志其实非常诚实，通常第一眼就会告诉你哪个字段、哪一行出了问题。下面是日常最常碰到的六类报错及其对应解法：

| 日志关键词或异常现象 | 背后最常见的原因 | 优先处理步骤 |
| :--- | :--- | :--- |
| `deprecated` / `unknown field` | 客户端内核版本高于配置文件模板版本（最常见于 1.11 → 1.12 升级）。 | 核对内核版本号与模板版本；更新机场订阅或参考官方迁移文档替换旧字段。 |
| `download rule-set ... timeout` | 远程 `.srs` 托管在外部仓库，未设置 `download_detour` 或代理节点不可用。 | 给该规则集显式指定可用代理出口作为 `download_detour`，并确认开启了 `cache_file`。 |
| `invalid short_id` / `missing fingerprint` | `VLESS-REALITY` 节点的 `short_id` 为奇数位十六进制，或未指定 `uTLS` 指纹。 | 把 `short_id` 改为偶数位，并在客户端模板中补上 `utls.fingerprint`（如 `chrome`）。 |
| `dns` 查询全部 `i/o timeout` 或死循环 | 上游加密 DNS 写了域名却没配纯 IP 引导解析器，或直连域名误入 `FakeIP`。 | 检查 `route.default_domain_resolver` 是否指向纯 IP 直连 DNS；核对 `dns.rules` 顺序。 |
| `operation not permitted`（开启 TUN 时） | 桌面端缺少管理员/root 权限，无法创建虚拟网卡和修改系统路由表。 | Windows 以管理员身份运行；macOS/Linux 授予 `CAP_NET_ADMIN` 或启用服务模式。 |
| iOS 后台无故断连、重新打开才恢复 | 规则集过多或大量正则规则触发了 `NetworkExtension` 50MB 内存上限（OOM）。 | 精简 `.srs` 数量、移除超大纯文本去广告列表、关闭 `debug` 日志并拉长 `urltest` 间隔。 |

## 主流客户端生态关系矩阵

由于 sing-box 本身是内核，下表重点说明主流客户端对 **sing-box 引擎** 及其 **原生 JSON 配置** 的兼容与调用关系。更多客户端教程请查阅 [多平台客户端中心](/clients/)。

| 客户端 | 适用平台 | 是否使用 sing-box 内核 | 原生 JSON 订阅支持 | 生态定位与备注 |
| :--- | :--- | :--- | :--- | :--- |
| [Clash Verge](/articles/clash-verge-tutorial/) | 桌面三端 | 否（使用 `mihomo`） | 不支持 | 专注 `Clash YAML` 订阅体系；虽不运行该内核，但能支持绝大多数相同的底层协议。 |
| [V2RayN](/articles/v2rayn-airport-tutorial/) | 桌面三端 | 是（可选核心） | 支持（可自定义配置） | 经典多内核外壳，允许在设置中为不同协议指定调用不同底层内核，也支持自动生成配置。 |
| [Shadowrocket](/articles/shadowrocket-tutorial/) | 苹果移动与桌面 | 否（自研闭源核心） | 不支持原生格式 | 兼容绝大多数现代协议节点，通常通过通用订阅或节点链接直接导入。 |
| [Quantumult X](/articles/quantumult-x-tutorial/) | 苹果移动与桌面 | 否（自研闭源核心） | 不支持原生格式 | 使用专属文本配置格式；协议覆盖偏传统，不适合直接承接依赖新内核语法的订阅。 |
| [Stash](/articles/stash-tutorial/) | 苹果全端 | 否（兼容核心） | 不支持原生格式 | 基于 `Clash YAML` 规范，适合导入机场提供的通用规则订阅而非专属结构文件。 |
| [v2rayNG](/articles/v2rayng-tutorial/) | 安卓 | 部分/辅助支持 | 不以原生订阅为主 | 默认主力为 `Xray-core`，近年部分版本与衍生分支则全面依托该通用内核。 |
| 官方端（`SFA`/`SFI`/`SFM`/`SFT`） | 全平台 | 是（原生） | 完整支持 | 官方维护的纯净客户端，原生解析结构化订阅；注意保持客户端版本与订阅语法版本一致。 |

## 总结与核验建议

sing-box 代表了代理软件从「单协议碎片化工具」迈向「统一标准化平台」的工程方向。对于喜欢折腾多协议混合、使用 Apple TV 或 iOS 等内存敏感设备、或者希望借助 `.srs` 规则集打造精细化分流体系的用户而言，它是非常值得投入时间了解的现代内核。

如果你刚接触 sing-box，建议避开「从零手写全套 JSON」的高门槛，优先选两条省心路径：

1. **用图形化多内核壳子过渡**：先在 `V2RayN`、`Hiddify` 或 `NekoBox` 里直接导入机场通用订阅，让软件自动帮你处理底层 JSON 生成和版本兼容。
2. **用官方端配成熟模板**：确认机场后台已经提供对应版本的原生 sing-box 订阅，或使用自己熟悉的订阅转换工具生成后再导入 `SFA`/`SFI`/`SFM`/`SFT`，并记得关掉自动大版本更新以防语法突然脱节。

如果你目前只用常见的单一协议订阅，继续留在顺手的 `Clash Verge` 或 `Shadowrocket` 上完全没问题，不必为了追新强行迁移。遇到导入报错或无法上网时，先翻日志核对内核版本号，再结合 [机场连接失败排查指南](/articles/airport-connection-failed-troubleshooting/) 定位问题。最后，想把前文所有协议与内核放进同一张全景图里做最终选型，请直接前往 [常见机场协议全景对照](/articles/proxy-protocols-comparison/)。
