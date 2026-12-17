---
title: "sing-box客户端教程：JSON配置框架、systemd托管与TUN路由"
seoTitle: "sing-box客户端教程：配置结构与Linux服务托管｜机场洞察"
description: "本篇sing-box客户端教程面向Linux用户与开发者，详细演示官方软件源安装与版本核验流程，拆解sing-box JSON配置的log、dns、inbounds、outbounds与route核心框架，提供systemd后台服务托管示例与TUN路由防失联配置建议。"
category: "linux"
categoryLabel: "Linux"
cluster: "Linux客户端"
primaryKeyword: "sing-box客户端教程"
secondaryKeywords:
  - "sing-box JSON配置"
  - "sing-box systemd托管"
  - "sing-box TUN路由"
  - "Linux sing-box安装"
  - "sing-box规则集配置"
directAnswer: "在Linux上部署sing-box客户端可分为四步：第一，通过官方APT/RPM仓库或GitHub Releases安装sing-box二进制程序并核验版本；第二，在/etc/sing-box/config.json中编写包含log、dns、inbounds、outbounds、route的JSON配置框架（或导入服务商提供的原生sing-box订阅）；第三，使用sing-box check命令校验语法无误；第四，通过systemd服务单元设置开机自启与日志托管，并按需在本地桌面启用TUN路由或仅开放本地混合代理端口。"
readingMinutes: 24
publishedAt: "2026-12-17"
updatedAt: "2026-12-17"
author: "机场洞察编辑部"
articleCode: "LNX-02"
featured: false
schemaType: "HowTo"
faqs:
  - question: "为什么把旧教程里的sing-box配置文件复制过来后，运行check提示报错或废弃警告？"
    answer: "sing-box处于快速迭代周期，部分大版本（如1.11及后续版本）对路由和DNS语法进行了重构与清理，例如逐步淘汰旧版内联的geosite/geoip数据库字段，改为推荐使用二进制rule_set（规则集），并将部分嗅探（sniff）和DNS劫持从入站字段迁移至路由规则的action动作中。因此请务必先运行sing-box version确认当前版本号，并对照官方文档与sing-box check的输出提示调整语法。"
  - question: "sing-box支持像Clash那样直接导入YAML订阅链接吗？"
    answer: "原生sing-box内核仅解析JSON格式的配置文件，不支持直接读取Clash YAML或Base64通用订阅。你可以优先向服务商后台获取专门导出的sing-box JSON订阅链接；如果服务商仅提供其他格式，则需要借助可信的开源本地转换工具（如在受控环境中运行转换模板）将其生成为标准JSON文件后再加载。"
  - question: "使用systemd运行sing-box后，如何查看实时运行日志和报错原因？"
    answer: "无需手动翻找分散的文本日志文件，systemd的journald会自动接管标准输出与错误输出。运行sudo journalctl -u sing-box -f即可实时追踪最新日志；若服务启动失败，可运行sudo journalctl -u sing-box -n 50 --no-pager查看最近50行报错详情，通常能迅速定位JSON语法错误、端口冲突或权限不足。"
  - question: "在Linux桌面开启sing-box的TUN模式后，为什么无法访问本地局域网设备或出现断网？"
    answer: "最常见的原因有两个：一是route区块中未开启auto_detect_interface: true，导致代理出站流量在发送时错误地循环回流进TUN虚拟网卡形成死循环；二是未在路由规则或route_exclude_address中放行私有局域网网段（如192.168.0.0/16、10.0.0.0/8）。同时，如果系统运行着systemd-resolved，请留意本地DNS解析是否正常。"
relatedSlugs:
  - "linux-airport-client-guide"
  - "sing-box-complete-guide"
  - "android-airport-client-guide"
  - "ios-airport-client-guide"
  - "airport-connection-failed-troubleshooting"
references:
  - label: "SagerNet/sing-box 官方完整文档"
    url: "https://sing-box.sagernet.org/"
  - label: "sing-box 官方配置结构（Configuration）说明"
    url: "https://sing-box.sagernet.org/configuration/"
  - label: "sing-box 官方 Linux 安装与包管理器指南"
    url: "https://sing-box.sagernet.org/installation/package-manager/"
  - label: "SagerNet/sing-box GitHub 开源仓库"
    url: "https://github.com/SagerNet/sing-box"
---

如果你在 Linux 上用过一阵子图形代理客户端，往往会萌生一个念头：能不能把臃肿的桌面窗口扔掉，换一个内存只占二三十兆、配置纯文本可版本化、又能老老实实交给 `systemd` 托管的纯命令行内核？**sing-box** 正是目前最契合这个目标的现代化通用代理平台。

它采用 Go 语言编写，以单一二进制文件交付，几乎囊括了当前所有主流代理协议，并且把规则集做成了极轻量的二进制格式（`.srs`），在低配树莓派、小内存云主机和日常 Linux 开发机上都表现得极其利落。不过，sing-box 也有一个让新手头疼的性格：**它对 JSON 语法极其严格，而且版本迭代非常果断**。如果你随便从两年前的博客里抄一份配置贴进去，八成会被满屏的 `FATAL` 或 `WARN` 挡在门外。

这篇文章不玩虚的，直接带你走完一套能在生产环境和主力桌面长期稳跑的 **sing-box 客户端教程**：从官方软件源安装与版本核验开始，逐层拆解 JSON 配置框架与多文件模块化拆分，接着讲解语法校验、前台试运行、`systemd` 最小权限托管与资源限制，重点剖析 TUN 透明路由与远程 SSH 防失联策略，最后补齐策略组、远程控制面板安全转发以及原子化订阅自动更新脚本。如果你更倾向于开箱即用的图形客户端，或者想先补齐 `apt`/`dnf`/`git`/`docker` 的独立代理设置，可以先看 [Linux 机场客户端指南](/articles/linux-airport-client-guide/) 或返回 [Linux 客户端频道](/clients/linux/)。

## 第一步：区分场景与安装 sing-box

动手之前，先明确你这台机器是**桌面发行版**还是**无头服务器**。在 Ubuntu、Fedora、Arch 桌面机上，你可以安心启用 TUN 虚拟网卡，让浏览器、终端、聊天软件全部透明分流；但在没有显示器的远程云服务器上，**强烈建议先只开一个绑定在 `127.0.0.1` 的本地混合端口**，等彻底摸清路由规则、备好救援手段后，再决定是否真的需要 TUN。

从底层运维视角看，桌面发行版与无头服务器的差异远不止“有没有显示器”这么简单。桌面版通常由图形化的网络管理服务与本地存根解析器协同工作，插拔网线、切换无线热点、休眠唤醒都是高频动作，因此代理内核必须能动态感知默认物理出口网卡的变化；而无头服务器往往采用不同的网络配置栈——例如服务器版 Ubuntu 普遍通过 `netplan` 调用 `systemd-networkd`，经典 Debian 仍大量保留 `/etc/network/interfaces`，云服务器还额外叠了一层 `cloud-init` 初始化脚本，一旦重启就可能覆盖你手工修改过的域名解析文件。此外，无头服务器的内存与磁盘预算往往紧绷，且全靠远程安全外壳协议维持联系，一次轻率的路由改动就会把你自己锁在门外，所以部署节奏必须遵循“先本地端口验证、再服务托管加固、最后按需开启虚拟网卡”的递进顺序。

不同桌面发行版自身也有值得提前留意的脾气。Ubuntu 与 Debian 系的软件包更新偏稳健，使用官方软件源几乎零阻力；Fedora 与 RHEL 系（含 Rocky Linux、AlmaLinux）默认开启强制访问控制机制 SELinux，防火墙也采用区域化的 `firewalld`，如果你跳过了官方软件包而手动把二进制文件拷进 `/usr/local/bin/`，系统服务启动时可能会因为缺少正确的安全上下文而被静默拦截，需要提前运行 `restorecon -v /usr/local/bin/sing-box` 或用 `chcon` 修正标签；Arch Linux 与 Manjaro 系则是滚动更新的典型代表，内核版本极新、虚拟网卡与现代协议栈性能出色，但也意味着每次全系统更新都可能顺手把 sing-box 推进到下一个次版本号，必须养成升级后立即校验配置的习惯。

### 1. 优先通过官方包管理器安装

为了让后续安全升级顺滑无痛，**首选 sing-box 官方提供的软件源（APT / RPM）或发行版官方仓库**。通过包管理器安装通常会顺手为你建好 `/etc/sing-box/` 配置目录以及标准 `systemd` 单元文件，省去大量手工活。

- **Debian / Ubuntu 系**：前往 sing-box 官方安装文档 `sing-box.sagernet.org/installation/package-manager/`，按最新命令导入 SagerNet 官方 GPG 密钥并添加 APT 仓库源，然后执行：
  ```bash
  sudo apt-get update
  sudo apt-get install sing-box
  ```
- **Fedora / RHEL / openSUSE 系**：同样按官方文档启用官方 RPM / DNF 仓库后，使用 `sudo dnf install sing-box` 安装。在 Fedora 上，通过官方包安装的二进制位于 `/usr/bin/sing-box`，能自动获得正确的 SELinux 文件上下文，避免手工放到 `/usr/local/bin/` 后被安全策略拦截。
- **Arch Linux / Manjaro 系**：官方 `extra` 仓库已经直接收录了 `sing-box`，一行命令即可搞定：
  ```bash
  sudo pacman -S sing-box
  ```
  需要提醒 Arch 用户一句：滚动更新经常会在你执行 `pacman -Syu` 时把 sing-box 升到新的次版本号，升级完如果发现服务没起来，立刻查日志看是不是配置里某个旧字段被移除了。

### 2. 手动下载官方二进制（适合离线或精简系统）

如果遇到没有对应软件源的小众发行版，或处于受限的离线环境，可以前往 GitHub 的 `SagerNet/sing-box` Releases 页面，挑对 CPU 架构下载预编译压缩包：常见的 Intel/AMD 64 位电脑与云服务器选 `linux-amd64`，树莓派、Apple Silicon 虚拟机或 ARM 云主机选 `linux-arm64`。解压后把 `sing-box` 放入 `/usr/local/bin/` 并赋予可执行权限：

```bash
sudo install -m 755 sing-box /usr/local/bin/sing-box
sudo mkdir -p /etc/sing-box /var/lib/sing-box
```

下载完毕后，养成用 `sha256sum` 比对官方校验文件的习惯，不要去运行论坛里来历不明的一键安装脚本。

### 3. 核验版本与必知的语法代际差异

装完后第一条必跑命令是：

```bash
sing-box version
```

你会看到版本号、Go 编译版本、系统架构以及编译时启用的 `Tags`（注意确认里面包含 `with_gvisor`、`with_utls`、`with_clash_api`、`with_quic`、`with_wireguard`、`with_ech` 等常用特性，官方包默认都已打全）。如果你是从某些小众第三方仓库或精简路由固件里拿到的二进制文件，偶尔会遇到作者为了压缩体积而裁剪掉某些编译标签的情况——比如少了 `with_gvisor`，你在 TUN 配置里写 `stack: "gvisor"` 或 `mixed` 就会直接报错；少了 `with_quic`，则无法使用基于 UDP 的 Hysteria2 或 TUIC 节点；少了 `with_clash_api`，自然也就没法开启本地网页控制面板接口。遇到“明明语法对着官方文档抄的，却提示不支持该类型”时，第一时间回头核对 `sing-box version` 里的 `Tags` 列表，往往能一眼破案。**务必记住你的版本号**，因为 sing-box 近几个版本的语法变动非常关键：

1. **1.8 至 1.11 之间**：官方彻底弃用了过去把几十兆 `geosite.db` / `geoip.db` 直接塞进内存的做法，全面转向按需加载的轻量二进制 **规则集（`rule_set`，后缀 `.srs`）**。
2. **1.11 版本的路由动作重构**：过去写在 `inbounds` 里的 `sniff: true`、以及用来拦截 DNS 查询的 `type: "dns"` 出站和用来丢弃流量的 `type: "block"` 出站，统一迁移到了 `route.rules` 的 **`action` 字段**（例如 `action: "sniff"`、`action: "hijack-dns"`、`action: "reject"`）。
3. **1.12 及后续版本的 DNS 与解析器细化**：`dns.servers` 进一步规范为带 `type` 字段的结构体写法，并引入 `default_domain_resolver` 来明确指定“用哪个 DNS 去解析代理服务器自身的域名”，避免循环依赖。

另外，sing-box 原生**只认 JSON**，不能直接喂给它 Clash YAML。好在目前排名靠前的主流服务商（如综合口碑领先的**光年梯**、**极连云**、**边缘节点**，以及各具特色的**快狸**、**速界**、**可信云**）大多在用户后台提供了原生 sing-box 订阅模板，或者支持通过客户端请求头自动下发适配后的 JSON 配置。如果你手头只有 Clash YAML 或 Base64 订阅，则需要通过自己可控的本地开源工具（如 `sub-store` 或 `sing-box` 转换脚本）转换成 JSON 后再放入 `/etc/sing-box/`。

## 第二步：拆解 sing-box JSON 配置框架与模块化拆分

sing-box 的默认配置路径通常是 `/etc/sing-box/config.json`。无论一份配置多复杂，顶层结构都离不开这六个核心对象：

| 顶级字段 | 核心职责 | 常见关键内容 |
| :--- | :--- | :--- |
| `log` | 日志控制 | 日志级别（`info`、`warn`、`error`、`debug`）与时间戳开关 |
| `dns` | 域名解析引擎 | 远程与本地 DNS 服务器列表、DNS 分流规则与默认策略 |
| `inbounds` | 入站流量监听 | 本机流量如何进入 sing-box（如 `mixed` 混合端口、`tun` 虚拟网卡） |
| `outbounds` | 出站流量去向 | 代理服务器节点、策略组（`selector`/`urltest`）、`direct` 直连 |
| `route` | 路由与分流规则 | 流量嗅探、DNS 劫持、私有 IP 放行、规则集（`rule_set`）与兜底出口 |
| `experimental` | 扩展与缓存（可选） | 规则集缓存（`cache_file`）、兼容 Clash 的控制面板接口（`clash_api`） |

### 1. 最小化本地混合端口配置示例（1.11 风格起手式）

初次上手或在远程无头服务器上部署，**强烈建议先从下面这份仅开放 `mixed`（同时兼容 HTTP 与 SOCKS5）本地端口的配置起步**。所有域名与凭证均为 `example.com` 占位符，请替换为你的真实节点参数（如果你的版本是 1.12+，运行 `sing-box check` 时若提示 DNS 结构体或 `default_domain_resolver` 废弃警告，按终端提示与官方文档微调即可）：

```json
{
  "log": {
    "level": "info",
    "timestamp": true
  },
  "dns": {
    "servers": [
      {
        "tag": "remote",
        "address": "https://1.1.1.1/dns-query",
        "detour": "proxy"
      },
      {
        "tag": "local",
        "address": "223.5.5.5",
        "detour": "direct"
      }
    ],
    "rules": [
      {
        "clash_mode": "direct",
        "server": "local"
      },
      {
        "domain_suffix": [".cn", "internal.example.com"],
        "server": "local"
      }
    ],
    "final": "remote",
    "strategy": "ipv4_only"
  },
  "inbounds": [
    {
      "type": "mixed",
      "tag": "mixed-in",
      "listen": "127.0.0.1",
      "listen_port": 7890
    }
  ],
  "outbounds": [
    {
      "type": "trojan",
      "tag": "proxy",
      "server": "node.example.com",
      "server_port": 443,
      "password": "replace-with-your-password",
      "tls": {
        "enabled": true,
        "server_name": "node.example.com"
      }
    },
    {
      "type": "direct",
      "tag": "direct"
    }
  ],
  "route": {
    "auto_detect_interface": true,
    "rules": [
      {
        "action": "sniff"
      },
      {
        "protocol": "dns",
        "action": "hijack-dns"
      },
      {
        "ip_is_private": true,
        "outbound": "direct"
      },
      {
        "domain_suffix": [".cn", "internal.example.com"],
        "outbound": "direct"
      }
    ],
    "final": "proxy"
  },
  "experimental": {
    "cache_file": {
      "enabled": true,
      "path": "/var/lib/sing-box/cache.db"
    }
  }
}
```

### 2. 关键设计细节拆解

别光顾着复制，理解下面四个关键设计能帮你省掉一半排障时间：

- **死守 `listen: "127.0.0.1"`**：仅允许本机回环地址连接代理端口。**绝不要在带有公网 IP 的服务器上顺手改成 `0.0.0.0`**，否则整台机器会瞬间变成公开免费代理，不到半小时就会被扫爆。
- **避免 DNS 解析死循环**：上面 `dns.servers` 里，`local` 的 `address` 写的是纯 IP（`223.5.5.5`）且 `detour` 指向 `direct`；如果把 `local` 写成域名形式（如 `https://dns.example.com/dns-query`），sing-box 就必须先解析 `dns.example.com`，却又不知道该找谁解析。在 1.11/1.12 中，还要留意**代理节点自身域名（`node.example.com`）必须走直连 DNS 解析**（在 1.12 中通过 `route.default_domain_resolver` 指定），否则会陷入“为了连代理节点，先要通过代理节点去查节点 IP”的鸡生蛋僵局。
- **`strategy: "ipv4_only"` 与 IPv6**：如果你的宽带或云服务器没有正常的 IPv6 出口，显式加上 `ipv4_only` 能避免程序苦等 IPv6 连接超时后再回退 IPv4，网页首屏打开速度会明显快一截。
- **RealIP 与 FakeIP 的取舍**：上面的示例使用的是经典的真实 IP 解析模式（RealIP）。在本地混合端口模式下，RealIP 非常稳健且不会干扰 `dig`/`nslookup` 的调试结果。如果你在桌面端开启 TUN 并追求极致的防 DNS 泄漏和低延迟，可以引入 `fakeip` 服务器（分配 `198.18.0.0/15` 虚拟网段）并在 `cache_file` 中开启 `store_fakeip: true`。但注意：**FakeIP 偶尔会和部分公司内网客户端、游戏反作弊或硬编码校验 IP 的工具冲突**，日常如果不确定，先用 RealIP 跑稳，确有需要再切 FakeIP。
- **DNS 缓存隔离与反向映射**：当你同时配置了本地和远程两套 DNS 服务器时，建议在 `dns` 区块下开启 `independent_cache: true`。这样不同 DNS 服务器的解析结果会各自独立缓存，避免某次你从直连模式临时切到规则模式后，程序依然拿着刚才本地缓存的错误 IP 去连代理节点。另外，如果你希望在控制面板的实时连接日志里看到清晰的域名而不是冷冰冰的 IP 地址（尤其是在未开启 FakeIP 时），可以开启 `reverse_mapping: true`，内核会记住最近解析过的域名与 IP 对应关系并回填到日志里。
- **从 1.11 迈向 1.12 的平滑心态**：如果你的环境已经升级到 1.12 及以上版本，你会发现官方将 `dns.servers` 的写法从单一 `address` 字符串拆分成了更显式的 `type`、`server`、`server_port` 字段（例如 `type: "https"`、`server: "1.1.1.1"`），同时建议把“解析节点自身域名”的职责统一收口到 `route.default_domain_resolver`。遇到 `sing-box check` 弹出黄色 `WARN` 时不必恐慌，它只是提前打招呼；你完全可以一边让服务继续稳跑，一边对照官方文档把旧字段逐个替换掉，避免等到下一个大版本彻底移除旧字段时手忙脚乱。
- **传输层与多路复用小提示**：在 `outbounds` 节点配置中，除非服务商明确支持并在原生订阅里主动下发了 `multiplex`（多路复用），否则**不要自己盲目给所有节点硬加多路复用**——服务端没开的话会直接握手失败，而且在丢包率较高的弱网环境下，强开多路复用反而可能引发队头阻塞，让所有标签页一起卡顿。对于本身基于 UDP 的 Hysteria2 或 TUIC 节点，更不需要套多路复用，它们底层协议已经原生支持高效并发。

### 3. 进阶：引入 `.srs` 二进制规则集（`rule_set`）

上面的示例只写了 `.cn` 后缀作为演示。真实使用中，你可以在 `route` 区块下加入 `rule_set` 数组，引用本地编译好或远程托管的 `.srs` 二进制规则集（例如按国家 IP、直连域名、广告域名拆分）：

```json
"rule_set": [
  {
    "tag": "geosite-private",
    "type": "remote",
    "format": "binary",
    "url": "https://rules.example.com/geosite-private.srs",
    "download_detour": "proxy",
    "update_interval": "7d"
  }
]
```

然后在 `route.rules` 里直接写 `{"rule_set": ["geosite-private"], "outbound": "direct"}` 即可。记得**一定要同时开启 `experimental.cache_file`**，这样规则集下载一次就会缓存在本地 `cache.db` 里，下次重启服务时就算暂时断网也能秒速加载，不用傻等远程下载。

如果你所在的公司或实验室有一批内部域名和私有网段，不想把它们暴露给外部公共托管仓库，也可以自己维护一份纯文本的 JSON 源规则文件（例如按 `version: 2` 或 `3` 编写 `domain_suffix` 与 `ip_cidr`），然后用 sing-box 自带的编译器把它压成 `.srs` 二进制文件：

```bash
sing-box rule-set compile --output /etc/sing-box/rules/corp.srs /etc/sing-box/rules/corp.json
```

编译后的本地规则集在 `route.rule_set` 里将 `type` 设为 `local`、`path` 指向对应路径即可。相比在 `route.rules` 里直接堆几千条明文规则，二进制 `.srs` 的启动加载速度几乎是瞬时的，内存占用也能压低一个数量级。在日常编写 `route.rules` 时，还要时刻牢记**从上到下、首次命中即停止**的铁律：流量嗅探（`action: "sniff"`）与域名解析劫持（`action: "hijack-dns"`）永远排在最前面；紧接着是私有网段直连（`ip_is_private: true`）以及明确的内部直连域名；再往下是按业务拆分的规则集（例如广告拦截、直连域名、直连 IP、特定地区分流）；最后才是兜底的 `final`。如果某天你发现一条新加的直连规则死活不生效，九成是因为它被排在了一条范围更宽泛的代理规则或 `IP-CIDR` 规则后面，流量还没走到它面前就被截胡了。

### 4. 模块化拆分：善用 `-C` 目录合并

当你把几百条自定义规则、几十个节点和一堆 DNS 策略全塞进一个 `config.json` 时，文件动辄几千行，改一个逗号都要找半天。sing-box 的 `-C /etc/sing-box` 参数支持**自动读取目录下所有 `.json` 文件并按文件名字母顺序合并**。你可以像运维 Nginx 一样把它拆得清清爽爽：

- `00-log.json`：只放 `log` 配置
- `01-dns.json`：只放 `dns` 配置
- `02-inbounds.json`：只放 `mixed` 与 `tun` 入站
- `03-outbounds.json`：放节点与策略组（甚至可以由自动更新脚本单独覆盖这一份！）
- `04-route.json`：放你的个人分流规则与 `rule_set`
- `05-experimental.json`：放 `cache_file` 与 `clash_api`

**唯一要记住的坑**：因为 `-C` 会吞掉目录里**所有** `.json` 结尾的文件，**千万不要在 `/etc/sing-box/` 下面保存 `config.json.old` 以外的诸如 `config-backup.json` 之类的备份文件**，否则它会把两个文件里的同名字典合并在一起，直接报标签重复错误。如果你想确认合并后的最终效果长什么样，可以用官方内置命令导出合并结果查看：

```bash
sudo sing-box merge /tmp/merged-debug.json -C /etc/sing-box
```

## 第三步：语法校验、格式化与前台试运行

JSON 标准极其死板：**不支持 `//` 或 `/* */` 注释，所有键名必须用双引号包裹，对象或数组的最后一个元素后面绝对不能多出一个逗号**。每次改完配置，先过这三道关，再考虑交给后台服务：

1. **语法与语义校验**：
   ```bash
   sudo sing-box check -c /etc/sing-box/config.json
   # 如果采用了目录拆分，改用：
   sudo sing-box check -C /etc/sing-box
   ```
   没有任何报错输出且退出码为 `0`（可用 `echo $?` 验证）才算过关。如果出现 `FATAL`，它会精确指出哪一行、哪个字段出了错；如果出现 `WARN`，通常是提醒某个字段将在未来版本移除，建议趁早按提示改掉。

2. **自动格式化排版（可选）**：
   ```bash
   sudo sing-box format -c /etc/sing-box/config.json -w
   ```
   它会自动帮你把混乱的缩进统一成标准两空格，方便后续 `git diff` 比对。

3. **前台试运行与连通性验证**：
   ```bash
   sudo sing-box run -c /etc/sing-box/config.json
   ```
   盯着终端输出，看到 `sing-box started` 字样且没有端口占用或权限报错后，**另开一个终端窗口**，分别测试 HTTP 代理与 `socks5h`（远程解析域名）是否畅通：
   ```bash
   curl -x http://127.0.0.1:7890 -I https://www.example.com
   curl -x socks5h://127.0.0.1:7890 -I https://www.example.com
   ```
   确认返回正常的 `HTTP/2 200`（或目标站点的正常状态码），同时观察第一个终端里的实时日志是否准确命中了你预期的 `proxy` 或 `direct` 出站。验证完毕后，回到第一个终端按 `Ctrl+C` 停止前台进程。

如果这是一台无头服务器，你现在其实就已经可以把 `http_proxy`、`https_proxy` 和 `all_proxy` 指向 `127.0.0.1:7890` 开始干活了。

### 4. 让常用终端工具与包管理器顺畅对接混合端口

在不开 TUN 模式的前提下，不同 Linux 工具对代理的读取习惯各不相同。先把这套速查规律记牢，就能把绝大多数无头服务器的日常需求覆盖干净：

- **常规命令行与大小写约定**：在 `~/.bashrc` 或 `~/.zshrc` 中同时导出小写与大写的 `http_proxy`、`https_proxy`、`all_proxy` 和 `no_proxy`。`https_proxy` 的值依然以 `http://127.0.0.1:7890` 开头（它代表通过 HTTP 代理的隧道模式转发加密请求）；`all_proxy` 务必写成 `socks5h://127.0.0.1:7890` 而不是 `socks5://`，末尾的字母 `h` 会把域名解析一并交给 sing-box 处理，避免本机解析失败或绕开域名分流规则。`no_proxy` 里记得放进 `localhost,127.0.0.1,::1,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16,169.254.169.254`。
- **提权命令与 `apt` / `dnf`**：执行 `sudo` 时系统默认会清空当前用户的环境变量。想让 Debian/Ubuntu 的 `apt` 走代理，最稳妥的做法是在 `/etc/apt/apt.conf.d/95proxies` 里写入 `Acquire::http::Proxy` 与 `Acquire::https::Proxy`，并对不需要代理的国内镜像源单独写 `"DIRECT"`；Fedora/RHEL 的 `dnf` 则可在 `/etc/dnf/dnf.conf` 或单个 `.repo` 文件里添加 `proxy=http://127.0.0.1:7890`。
- **`pip` 与 `npm`**：Python 的 `pip` 如果读到 `socks5h://` 却没装额外依赖会直接报错，给它走 HTTP 混合端口最省心；Node.js 的 `npm` 与 `pnpm` 也更推荐通过 HTTP 端口，若曾用 `npm config set` 写死过旧端口，排障时务必用 `npm config list` 确认没有残留冲突。
- **`git` 的双协议差异**：HTTPS 仓库建议按域名定向设置 `git config --global http.https://git.example.com.proxy http://127.0.0.1:7890`，避免误伤公司内网仓库；而 SSH 协议（`git@git.example.com:...`）完全不认 HTTP 环境变量，需要在 `~/.ssh/config` 中通过 `ProxyCommand nc -X connect -x 127.0.0.1:7890 %h %p` 把流量封装出去。
- **`docker` 的三层隔离**：拉取镜像是由后台 `dockerd` 守护进程执行的，它不读你的 Shell 变量，必须用 `sudo systemctl edit docker.service` 注入代理环境变量并重启服务；而容器内部与 `docker build` 构建阶段需要另外通过 `~/.docker/config.json`（注意容器内 `127.0.0.1` 是容器自己，不能直接填它）或 `--build-arg` 传入。更完整的逐项配置示例可直接查阅 [Linux 机场客户端指南](/articles/linux-airport-client-guide/)。

## 第四步：使用 systemd 托管、安全加固与资源运维

通过官方包管理器安装时，系统通常已经在 `/lib/systemd/system/sing-box.service` 预置了服务文件。你可以先用 `systemctl cat sing-box` 看看它长什么样。如果是手动安装，或者你希望按生产标准进一步收紧权限与内存上限，建议在 `/etc/systemd/system/sing-box.service`（或在官方包基础上用 `sudo systemctl edit sing-box` 创建覆盖片段）配置如下内容：

```ini
[Unit]
Description=sing-box service
Documentation=https://sing-box.sagernet.org
After=network-online.target nss-lookup.target
Wants=network-online.target

[Service]
Type=simple
# 使用独立的非特权系统账号，避免直接以 root 身份运行
User=sing-box
Group=sing-box

# 按需授予最小能力集：如果仅用 mixed 本地端口且不开启 TUN，可将下面两行整行删除
CapabilityBoundingSet=CAP_NET_ADMIN CAP_NET_BIND_SERVICE CAP_SYS_PTRACE CAP_DAC_READ_SEARCH
AmbientCapabilities=CAP_NET_ADMIN CAP_NET_BIND_SERVICE CAP_SYS_PTRACE CAP_DAC_READ_SEARCH

# 启动前先自动校验配置语法，防止误操作把正常服务重启挂掉
ExecStartPre=/usr/bin/sing-box check -C /etc/sing-box
ExecStart=/usr/bin/sing-box -D /var/lib/sing-box -C /etc/sing-box run
ExecReload=/bin/kill -HUP $MAINPID

# 崩溃自动拉起与冷却保护
Restart=on-failure
RestartSec=10s
StartLimitIntervalSec=300
StartLimitBurst=5

# 沙盒加固与文件权限隔离
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/var/lib/sing-box
StateDirectory=sing-box

# 资源上限保护（尤其适合 512MB/1GB 轻量云服务器）
LimitNOFILE=65535
MemoryHigh=200M
MemoryMax=384M
CPUQuota=100%
TasksMax=512

[Install]
WantedBy=multi-user.target
```

> 路径提醒：如果你是手动下载二进制放进 `/usr/local/bin/sing-box`，记得把上面 `ExecStartPre` 和 `ExecStart` 里的 `/usr/bin/sing-box` 改成对应路径。另外，`-C` 模式要求 `/etc/sing-box/` 下的文件对 `sing-box` 用户可读。

### 1. 创建专用账号并收紧凭证权限

配置文件里明文存着你的节点密码或 UUID，千万不要让同机其他普通用户 `cat` 到。启动前先执行：

```bash
sudo useradd --system --no-create-home --shell /usr/sbin/nologin sing-box
sudo chown -R root:sing-box /etc/sing-box
sudo chmod 750 /etc/sing-box
sudo chmod 640 /etc/sing-box/*.json
sudo chown -R sing-box:sing-box /var/lib/sing-box
sudo chmod 750 /var/lib/sing-box
```

这种 `root:sing-box` 配合 `640` 的权限组合非常巧妙：`sing-box` 进程只能**读取**配置而不能**篡改**配置，其他普通用户连目录都进不去，只有管理员 `root` 能修改它。

### 2. 启动服务与 `journalctl` 日志排障

```bash
# 重载 unit 文件
sudo systemctl daemon-reload

# 设置开机自启并立即启动
sudo systemctl enable --now sing-box

# 检查运行状态与内存占用
sudo systemctl status sing-box

# 实时追踪日志（按 Ctrl+C 退出）
sudo journalctl -u sing-box -f

# 仅查看最近 50 行报错或警告，跳过海量常规连接记录
sudo journalctl -u sing-box -p warning..emerg -n 50 --no-pager

# 按时间区间排查昨夜异常
sudo journalctl -u sing-box --since "2 hours ago"
```

注意：**调试阶段如果把 `log.level` 改成了 `debug`，调通后一定要立刻改回 `info` 或 `warn`**。同时建议在 `/etc/systemd/journald.conf.d/limit.conf` 中设置 `SystemMaxUse=200M` 并重启 `systemd-journald`，防止长期积累的日志悄悄把小硬盘撑爆。

## 第五步：TUN 透明路由与远程 SSH 防失联策略

在 **个人 Linux 桌面机** 上，如果你想彻底告别给每个软件配环境变量的繁琐，让终端、浏览器、Electron 软件和 UDP 流量全盘接受分流，只需在 `inbounds` 数组中追加一个 `tun` 入站即可：

```json
{
  "type": "tun",
  "tag": "tun-in",
  "interface_name": "sing-tun0",
  "address": [
    "172.19.0.1/30"
  ],
  "mtu": 1500,
  "auto_route": true,
  "strict_route": false,
  "route_exclude_address": [
    "192.168.0.0/16",
    "10.0.0.0/8",
    "172.16.0.0/12",
    "169.254.0.0/16",
    "100.64.0.0/10"
  ],
  "stack": "mixed"
}
```

### 1. 关键参数怎么选？

- **`mtu` 别盲目填 `9000`**：很多教程会顺手抄 `mtu: 9000`（巨型帧）以追求纯本地吞吐，但如果你走的是普通家用宽带（PPPoE）、校园网、或者叠加了 WireGuard/Tailscale 等二层隧道，过大的 MTU 在某些环境下反而可能引发分片异常或特定网站加载卡死。日常稳妥首选 `1500` 或 `1400`，确认本地网络栈完全支持后再试 `9000`。
- **`stack` 协议栈对比**：
  - `system`：直接调用操作系统原生 TCP/IP 协议栈，吞吐最高、CPU 占用最低，但在部分带有复杂防火墙规则的 Linux 发行版上偶发 UDP 兼容性问题。
  - `gvisor`：完全在用户态用 Go 实现的协议栈，兼容性最好、极少受宿主机防火墙干扰，但高带宽下 CPU 占用略高。
  - `mixed`：TCP 走 `system`，UDP 走 `gvisor`，兼顾了下载速度与 UDP 游戏/视频通话的稳定性，是桌面端的万金油选择。
- **`auto_route` 与 `strict_route`**：`auto_route: true` 会让 sing-box 自动往内核插入策略路由表，接管默认流量。`strict_route` 在初次启用时**务必保持 `false`**；设为 `true` 虽然能更严密地兜底防止某些应用的 DNS 泄漏，但极易和 Docker 网桥、KVM/libvirt 虚拟机或远程 SSH 入站连接打架。
- **`route_exclude_address` 必须涵盖这些网段**：除了传统的三大私有网段（`10.0.0.0/8`、`172.16.0.0/12`、`192.168.0.0/16`），顺手加上 **`169.254.0.0/16`**（云服务器元数据服务与链路本地地址）和 **`100.64.0.0/10`**（运营商级 NAT 及 Tailscale/ZeroTier 组网常用网段）。如果你同时在跑 Docker，默认网桥 `172.17.0.0/16` 已经包含在 `172.16.0.0/12` 中，但如果你自定义了非私有网段给容器，也要记得单独排除。

### 2. 远程 SSH 服务器开启 TUN 的防失联实战

再次强调：**在没有带外救援控制台（VNC）的云服务器上，能用 `mixed` 本地端口就别开 TUN**。如果业务确实逼着你在远程主机上开 TUN，请按以下三步把保险锁死：

1. **排除管理源 IP 并检查策略路由**：如果你从固定公网 IP（例如 `203.0.113.10`）连这台机器，直接把 `"203.0.113.10/32"` 写进 `route_exclude_address`。如果你的本地是动态 IP，启动前先检查内核的反向路径过滤（`rp_filter`），把它调成宽松模式 `2`，避免因非对称路由被内核静默丢包：
   ```bash
   sudo sysctl -w net.ipv4.conf.all.rp_filter=2
   sudo sysctl -w net.ipv4.conf.default.rp_filter=2
   ```
   启动 TUN 后，在终端运行 `ip rule show` 和 `ip route show table all`，你会看到 sing-box 插入的专属策略路由规则（带有 `fwmark` 或 `suppress_prefixlength` 标记，用来确保发往本机直连子网和已标记的物理出口流量不绕进 `sing-tun0`）。如果发现你的 SSH 回包（来自 22 端口）依然被卷进虚拟网卡，需要用 `iptables`/`nftables` 给 `sport 22` 打上与 sing-box 匹配的放行标记，或单独建一张路由表通过物理网关 `eth0` 回送。

2. **挂上 3 分钟自动回滚定时炸弹**：在执行 `systemctl restart sing-box` 之前，先下达一条定时停止命令。哪怕下一秒 SSH 彻底失联，喝杯水等 3 分钟，系统会自动把 `sing-box` 停掉、把路由表还给你：
   ```bash
   sudo systemd-run --on-active=3min --unit=sb-rollback /usr/bin/systemctl stop sing-box
   sudo systemctl restart sing-box
   ```
   如果另开一个终端能正常新建 SSH 连接，且 `curl` 走代理也正常，赶紧把回滚定时器停掉：
   ```bash
   sudo systemctl stop sb-rollback.timer
   ```

3. **确认 `systemd-resolved` 协同正常**：开启 TUN 且在 `route.rules` 中保留 `protocol: dns -> hijack-dns` 后，现代 Ubuntu/Fedora 的 `systemd-resolved`（监听 `127.0.0.53`）发出的 DNS 查询会被 sing-box 自动拦截分流。如果发现所有网页突然解析失败，立刻运行 `resolvectl status` 检查上游 DNS，并确认 `sing-box` 配置里的 `local` DNS 的 `detour` 确实是 `direct`。

### 3. 进阶排障：策略路由、容器与双栈共存

把 TUN 跑起来之后，如果你这台 Linux 主机上还同时跑着 Docker 容器、KVM 虚拟机、Tailscale 异地组网，或者开启了 IPv6，迟早会碰到几类看似诡异的“部分网络不通”。理解它们的底层原理后，排查起来其实非常顺手。

- **读懂 `ip rule show` 里的优先级**：Linux 内核按规则编号从小到大依次匹配路由表。编号 `0` 永远是系统保留的 `local` 表（处理发往本机自身 IP 的流量）；编号 `32766` 是传统的 `main` 主路由表。sing-box 开启 `auto_route` 后，会在中间插入几条专属策略规则（通常位于 `9000` 附近），大致逻辑是：凡是带有 sing-box 自身出站防火墙标记（`fwmark`）的数据包，说明已经是“从代理内核发往远程节点”的加密流量了，直接放行去查 `main` 表走物理网卡，避免再次掉进 `sing-tun0` 形成死循环；凡是命中 `route_exclude_address` 的网段，同样绕开虚拟网卡；其余未标记流量才拐进 sing-box 创建的专属路由表，送往 `sing-tun0`。如果某天你在 `ip rule show` 里发现另一款软件插了一条编号更小（优先级更高）的抢占规则，就能立刻锁定冲突源头。
- **与 Docker 和 `libvirt` 共存**：Docker 默认桥接网段 `172.17.0.0/16` 以及 `docker compose` 自动分配的 `172.18.0.0/16` 等子网，全部落在 `172.16.0.0/12` 之内，所以只要你在 `route_exclude_address` 里保留了三大私有网段并把 `strict_route` 设为 `false`，绝大多数容器互访和宿主机端口映射都不会受影响。但如果你遇到容器内部无法访问外网，往往是因为宿主机开启了 `strict_route` 或 `nftables` 转发链拦截了来自虚拟网卡的回包，此时优先排查 `strict_route` 并确认 `net.ipv4.ip_forward=1` 已开启。对于 `libvirt` / KVM 虚拟机常用的 `192.168.122.0/24` 网段，同样受益于 `192.168.0.0/16` 的排除规则。
- **与 Tailscale / WireGuard 并行**：这类点对点组网工具依赖 `100.64.0.0/10` 共享地址空间（Tailscale 的内置 MagicDNS 则是 `100.100.100.100`）。除了在 `route_exclude_address` 中排除 `100.64.0.0/10` 之外，如果你使用 Tailscale 的内网域名（例如 `*.ts.net`），还建议在 sing-box 的 `dns.servers` 里单独添加一条指向 `100.100.100.100`（`detour: "direct"`）的服务器，并在 `dns.rules` 中把 `.ts.net` 后缀导向它，否则 MagicDNS 域名会被 sing-box 截走送去远程公共 DNS，导致解析失败。
- **IPv6 双栈注意事项**：上面的 TUN 示例只给 `sing-tun0` 分配了 IPv4 地址（`172.19.0.1/30`）。如果你的本地网络拥有原生公网 IPv6，浏览器可能会绕过仅接管 IPv4 的虚拟网卡，直接走物理网卡的 IPv6 发出请求（造成“IPv6 泄漏”或部分网站直连超时）。解决方法有两种：要么在 `tun` 的 `address` 数组中补充一个私有 IPv6 地址（如 `"fdfe:dcba:9876::1/126"`），同时在 `route_exclude_address` 中加入链路本地地址 `fe80::/10` 与唯一本地地址 `fc00::/7`，让 sing-box 接管并统一分流 IPv6；要么在确认不需要 IPv6 的机器上，直接在系统或 `dns.strategy` 中维持 `ipv4_only` 并配合防火墙策略阻断未受控的 IPv6 流量。

## 第六步：多节点策略组、精细分流与远程面板端口转发

只配一个节点当然不够用，实际订阅里往往有几十个不同地区的节点。为了不用每次换节点都去改 JSON 重启服务，我们在 `outbounds` 里引入策略组，并在 `experimental` 里打开兼容 Clash 的控制接口。

### 1. 嵌套使用 `selector` 与 `urltest`

把 `urltest`（自动测速组）嵌套进 `selector`（手动选择组）里，是最符合日常习惯的写法：平时挂在 `auto` 上省心托管，需要固定某个地区出口时手动切到具体节点即可。

```json
"outbounds": [
  {
    "type": "selector",
    "tag": "proxy",
    "outbounds": ["auto", "node-hk-1", "node-jp-1", "node-us-1", "direct"],
    "default": "auto",
    "interrupt_exist_connections": false
  },
  {
    "type": "urltest",
    "tag": "auto",
    "outbounds": ["node-hk-1", "node-jp-1", "node-us-1"],
    "url": "https://www.gstatic.com/generate_204",
    "interval": "5m",
    "tolerance": 80,
    "idle_timeout": "30m",
    "interrupt_exist_connections": false
  },
  {
    "type": "trojan",
    "tag": "node-hk-1",
    "server": "hk1.example.com",
    "server_port": 443,
    "password": "replace-with-your-password",
    "tls": { "enabled": true, "server_name": "hk1.example.com" }
  },
  {
    "type": "trojan",
    "tag": "node-jp-1",
    "server": "jp1.example.com",
    "server_port": 443,
    "password": "replace-with-your-password",
    "tls": { "enabled": true, "server_name": "jp1.example.com" }
  },
  {
    "type": "trojan",
    "tag": "node-us-1",
    "server": "us1.example.com",
    "server_port": 443,
    "password": "replace-with-your-password",
    "tls": { "enabled": true, "server_name": "us1.example.com" }
  },
  {
    "type": "direct",
    "tag": "direct"
  }
]
```

**三个实用参数说明**：
- **`tolerance: 80`（容差毫秒数）**：只有当新节点比当前节点快出 80 毫秒以上时才触发切换，防止晚高峰网络轻微抖动导致节点来回横跳。
- **`idle_timeout: "30m"`**：如果机器连续 30 分钟没有任何代理流量，内核会暂停后台定时测速，既省电又避免给服务商测速接口制造无谓请求。
- **`interrupt_exist_connections: false`**：切换节点时**不强行掐断**已经建立的长连接（例如正在下载的大文件或 SSH 会话），只对新发起的连接生效。如果你在排查某个节点故障、希望切换后立刻断开旧连接重连，才把它设为 `true`。

### 2. 开启 `clash_api` 与 SSH 安全端口转发

在 `experimental` 中开启兼容控制接口，就能用成熟的开源网页面板（如 Metacubexd 或 Yacd）像用桌面软件一样点选节点、看实时流量与规则命中记录：

```json
"experimental": {
  "cache_file": {
    "enabled": true,
    "path": "/var/lib/sing-box/cache.db",
    "store_rdrc": true
  },
  "clash_api": {
    "external_controller": "127.0.0.1:9090",
    "secret": "replace-with-a-long-random-secret",
    "default_mode": "rule"
  }
}
```

> **安全红线**：`external_controller` 必须死守 `127.0.0.1:9090`，**绝不要在云服务器上写成 `0.0.0.0:9090` 并放行安全组**！控制接口走的是明文 HTTP，暴露在公网上等于把你的连接日志和路由控制权拱手让人。

当你需要从自己笔记本的浏览器管理远程服务器上的 sing-box 时，在**本地电脑**终端敲一行 SSH 本地端口转发命令：

```bash
ssh -N -L 127.0.0.1:19090:127.0.0.1:9090 user@server.example.com
```

接着在本地浏览器打开你托管或本地部署的网页控制面板，后端地址填 `http://127.0.0.1:19090`，填上上面设置的 `secret` 即可安全操作。整个过程完全走加密的 SSH 隧道，公网不额外开一个端口；看完关掉终端，隧道立刻消失。

### 3. 进阶玩法：链式代理（`detour`）与日常资源观测

如果你有固定出口 IP 的需求（例如某些开发 API、远程后台或特定业务只允许你自己的单一静态 IP 访问，而你本地直连那台自建落地机又太慢），sing-box 实现**链式代理（中转 + 落地）**比传统工具直观得多：不需要写复杂的防火墙转发，只需在“落地节点”的 JSON 对象里加上一行 `"detour": "proxy"`（指向你的主力机场节点或策略组标签），然后把需要固定 IP 的目标域名在 `route.rules` 里路由到这个落地节点即可。流量就会自动先走高速机场节点出境，再从机场节点钻进你的落地机吐出去，既享受了专线速度，又拿到了纯净的固定出口地址。

对于长期挂在后台跑的服务，每隔一两周顺手做一次“健康体检”也很省事：

- **查内存与连接数**：运行 `systemctl status sing-box` 直接看 `Memory:` 和 `Tasks:` 一行；如果怀疑存在文件描述符泄漏或并发过高，用 `sudo ls /proc/$(pidof sing-box)/fd | wc -l` 看当前打开的句柄数，再对比我们在单元文件里设的 `LimitNOFILE=65535`。
- **查监听安全边界**：每次改完 `inbounds` 或 `clash_api`，立刻跑一次 `ss -tulpn | grep -E '7890|9090'`，确认两者的监听地址都是 **`127.0.0.1`**。如果你是在家里局域网软路由或 NAS 上刻意开启了局域网共享（绑定 `0.0.0.0`），务必同时在 `ufw` 或 `firewalld` 里把入站来源严格限制在你自家的私有网段（如 `192.168.1.0/24`），绝不要裸奔对全网开放。
- **查磁盘占用**：跑 `ls -lh /var/lib/sing-box/cache.db` 看看规则集与 FakeIP 缓存库体积是否正常，再用 `journalctl --disk-usage` 确认系统日志没有超出上限。

## 第七步：订阅自动更新、原子替换脚本与版本升级维护

命令行部署最忌讳的一件事，就是在 `cron` 里直接写 `curl -sL "订阅地址" -o /etc/sing-box/config.json && systemctl restart sing-box`。万一某天服务商服务器维护，返回了一个 502 错误网页或者空文件，你这条命令就会把好端端的配置文件一把覆盖成垃圾，然后重启服务直接把自己断网。

### 1. 安全的原子更新脚本

正确的流程必须遵循“**下载到临时文件 → 校验非空与格式 → `sing-box check` 体检 → 备份旧配置到目录外 → 原子替换 → 平滑重载**”。你可以把下面这个脚本保存到 `/usr/local/sbin/update-sing-box-sub.sh`（记得 `chmod 700`，防止里面存的订阅链接被其他用户看到）：

```bash
#!/usr/bin/env bash
set -euo pipefail

SUB_URL="https://sub.example.com/api/v1/client/subscribe?token=replace-with-your-token&flag=sing-box"
CONFIG_FILE="/etc/sing-box/config.json"
BACKUP_DIR="/var/backups/sing-box"
TMP_FILE="$(mktemp /tmp/sing-box-sub.XXXXXX.json)"

# 无论成功还是失败，退出时清理临时文件
trap 'rm -f "$TMP_FILE"' EXIT

mkdir -p "$BACKUP_DIR"

# 1. 下载最新订阅（显式指定直连与超时，避免陷入死循环）
curl --fail --silent --show-error --location \
  --noproxy '*' \
  --connect-timeout 15 --max-time 45 \
  -A "sing-box/1.11.0" \
  "$SUB_URL" -o "$TMP_FILE"

# 2. 基本体积校验（防止下载到空文件或极短报错文本）
FILE_SIZE=$(stat -c%s "$TMP_FILE")
if [ "$FILE_SIZE" -lt 200 ]; then
  echo "错误：下载的订阅文件过小（${FILE_SIZE} 字节），已中止更新。" >&2
  exit 1
fi

# 3. 使用 sing-box 内置命令严格校验 JSON 语法与配置合法性
if ! /usr/bin/sing-box check -c "$TMP_FILE"; then
  echo "错误：新订阅配置校验未通过，保留现有配置不动。" >&2
  exit 1
fi

# 4. 备份当前正常运行的配置到 /etc/sing-box 之外，并改为 .bak 后缀
if [ -f "$CONFIG_FILE" ]; then
  cp -a "$CONFIG_FILE" "${BACKUP_DIR}/config-$(date +%Y%m%d-%H%M%S).bak"
  # 仅保留最近 10 份备份，防止堆积
  ls -1t "${BACKUP_DIR}"/config-*.bak 2>/dev/null | tail -n +11 | xargs -r rm -f
fi

# 5. 设置正确权限并原子替换
chown root:sing-box "$TMP_FILE"
chmod 640 "$TMP_FILE"
mv -f "$TMP_FILE" "$CONFIG_FILE"

# 6. 重载或重启服务
systemctl reload-or-restart sing-box
echo "sing-box 订阅更新成功并已应用。"
```

*(提示：如果订阅域名在你当前网络下无法直连、必须借用当前代理才能拉取，可以把上面脚本里的 `--noproxy '*'` 去掉并加上 `-x http://127.0.0.1:7890`，但请务必注意在所有节点同时失效时这会导致拉取失败。)*

### 2. 用 `systemd.timer` 定时执行

比起传统的 `crontab`，用 `systemd.timer` 能直接复用 `journalctl` 日志，还能加上随机延迟，避免成千上万台机器在每天凌晨零点整同时冲击服务商接口。

创建 `/etc/systemd/system/sing-box-update.service`：

```ini
[Unit]
Description=Update sing-box subscription safely
After=network-online.target

[Service]
Type=oneshot
ExecStart=/usr/local/sbin/update-sing-box-sub.sh
```

创建 `/etc/systemd/system/sing-box-update.timer`（每天执行两次，每次随机抖动 30 分钟）：

```ini
[Unit]
Description=Daily sing-box subscription update timer

[Timer]
OnCalendar=04:00,16:00
RandomizedDelaySec=1800
Persistent=true

[Install]
WantedBy=timers.target
```

执行 `sudo systemctl daemon-reload && sudo systemctl enable --now sing-box-update.timer` 即可生效。日后想手动触发一次测试，跑 `sudo systemctl start sing-box-update.service` 即可。

### 3. 版本升级避坑习惯

在通过 `apt`、`dnf` 或 `pacman` 升级 sing-box 前，尤其是跨次版本号（如从 1.11 升到 1.12）时，先扫一眼官方 GitHub Releases 的变更说明（Migration Guide）。升级完第一时间运行 `sudo sing-box check -C /etc/sing-box`，把所有新冒出来的 `WARN` 废弃提醒记下来并择日清理。如果这是一台绝对不能断线的关键主机，可以在 Debian/Ubuntu 上用 `sudo apt-mark hold sing-box` 暂时锁定已验证稳定的版本，等在测试机上跑通新版本后再放行升级。

### 4. 内置效率工具与安全的订阅转换衔接

除了 `check`、`format` 和 `merge`，sing-box 二进制本身还自带了几条非常顺手的运维子命令，不需要额外装第三方工具。例如给 `clash_api.secret` 生成高强度随机密钥时，直接运行 `sing-box generate rand --hex 24` 就能立刻拿到一段密码学安全的 48 位十六进制随机串，比自己闭着眼睛在键盘上乱敲靠谱得多；排查某些底层网络问题时，`sing-box tools` 下的连通性与解析子命令也能帮你脱离系统环境直接验证内核侧的真实行为。

如果你的服务商暂时只提供 Base64 或 Clash YAML，而你又想在 Linux 上享受 sing-box 的轻量化，**切勿把个人订阅链接直接贴到搜索引擎里找到的陌生在线转换网站**。对方服务器在替你拉取并转换的同时，会完整拿走你的原始订阅令牌与全部节点密码，甚至可能在生成的 JSON 里偷偷塞进恶意出站节点或篡改 DNS。更稳妥的做法是在自己可控的本机或私有 NAS 上用 Docker 部署开源的 `sub-store` 或 `sing-box` 转换模板（仅监听 `127.0.0.1`），并且结合我们前面讲过的 `-C` 目录拆分思路——**让自动更新脚本只负责更新 `03-outbounds.json` 这一份节点与策略组文件**，而你自己精心打磨的 `01-dns.json`、`02-inbounds.json`（含 `route_exclude_address` 防失联排除项）和 `04-route.json`（含公司内网规则）全部纹丝不动。这样既保证了节点随时跟进服务商最新变化，又彻底杜绝了“某次订阅更新把我自己写好的防失联配置覆盖掉”的隐患。

### 5. 休眠唤醒与突发故障的快速恢复思路

在笔记本电脑上长期运行 sing-box 时，最常见的小插曲是合盖休眠几个小时后打开，或者从办公室的有线网切换到咖啡馆的无线热点，突然发现所有网页转圈加载不出来。这通常是因为底层物理网卡切换或休眠期间旧的长连接已经变成“半开僵尸连接”，或者路由器重新分配了内网网关与上游本地 DNS。在 `route` 区块开启 `auto_detect_interface: true` 后，sing-box 会监听系统的 Netlink 路由变化并自动切到新的物理出口；如果偶尔遇到网络切换后本地 DNS 缓存陈旧或僵尸连接迟迟不释放，执行一行 `sudo systemctl reload-or-restart sing-box` 即可在两秒内彻底刷新状态（也可以在桌面端搭配 `NetworkManager` 的 dispatcher 钩子脚本，在网卡重新上线时自动触发一次重载）。

至于无头服务器上的突发灾难恢复，核心在于“保持冷静、按序退回”。如果某次系统内核大版本升级或误改规则导致远程连接异常，登录云厂商的 VNC 网页控制台后，按顺序执行三步：第一步，立刻执行 `sudo systemctl stop sing-box` 并用 `ip rule show` 确认专属策略路由已被清空、主路由表恢复正常；第二步，用 `sudo journalctl -u sing-box -n 80 --no-pager` 读出最后一次崩溃前的真实报错（重点区分是配置文件语法错、规则集下载超时，还是权限被 SELinux 拦截）；第三步，如果确认是新配置引发的问题，直接从 `/var/backups/sing-box/` 目录把最近一份 `.bak` 备份拷回 `/etc/sing-box/config.json`，跑一遍 `sing-box check` 确认无误后再重新拉起。平时把这份三步恢复逻辑记在脑子里，无论面对什么复杂环境，你都能稳稳托底。

此外，如果你计划在多台 Linux 服务器上批量部署相同的 sing-box 框架，建议把 `/etc/sing-box/` 下的非敏感公共模块（`00-log.json`、`01-dns.json`、`02-inbounds.json`、`04-route.json`）纳入私有的 Git 仓库或 Ansible 剧本管理，只将包含真实节点密码的 `03-outbounds.json` 单独加入 `.gitignore` 并通过加密环境变量或本地原子更新脚本下发。这样一来，日后想统一新增一条内部直连规则或调整 DNS 策略时，改一次提交就能安全同步到所有主机，既避免手工复制出错，也彻底杜绝了把个人代理凭证误推送到公开代码仓库的风险。同时建议定期在测试机上跑通新版本内核与规则集，再批量推广到其余主力节点，让整套配置始终保持清晰、可回滚、易维护。

## 第八步：常见报错与快速排查清单

遇到 sing-box 启不来或连不上网，别急着重装，对照下面这张表和 `journalctl` 日志，九成问题三分钟内都能定位：

| 报错现象 / 日志提示 | 高概率原因 | 建议处理步骤 |
| :--- | :--- | :--- |
| `invalid character` 或 JSON 解析失败 | 配置文件里混入了 `//` 注释、少了引号、或末尾多出逗号 | 运行 `sing-box check -c /etc/sing-box/config.json` 定位精确行号并修正 |
| `duplicate outbound/inbound tag` | 使用 `-C` 目录模式时，里面残留了 `.json` 后缀的旧备份文件 | 检查 `ls -la /etc/sing-box/`，把备份文件移走或改名为 `.bak` |
| `bind: address already in use` | 监听端口（如 `7890` 或 `9090`）已被其他程序或旧进程占用 | 运行 `ss -tulpn \| grep 7890` 找出占用进程，更换端口或停掉冲突服务 |
| `operation not permitted`（开启 TUN 时） | 缺少 `CAP_NET_ADMIN` 能力，或精简容器/OpenVZ 未开启 `/dev/net/tun` | 确认 `systemd` 单元授予了 `CAP_NET_ADMIN`；执行 `ls -l /dev/net/tun` 确认设备存在 |
| `permission denied` 读取 `config.json` | 配置文件属组或权限不对，`sing-box` 非特权用户无权读取 | 执行 `chown root:sing-box` 与 `chmod 640 /etc/sing-box/*.json` |
| `unknown field` 或大量 `WARN` 废弃警告 | 复制了旧版（如 1.8/1.10）教程配置，与当前内核版本不匹配 | 运行 `sing-box version` 核对版本，将旧字段迁移至 `rule_set` 与 `action` 语法 |
| 启动正常但所有域名无法解析 | DNS 形成循环依赖、本地 DNS 不可达或缺少 `hijack-dns` 规则 | 确认 `local` DNS 使用纯 IP 且 `detour: "direct"`，并检查 `resolvectl status` |
| 开启 TUN 后 Docker 容器无法联网 | `strict_route: true` 或未排除 Docker 网桥网段 | 将 `strict_route` 设为 `false`，确保 `172.16.0.0/12`（含 `172.17.0.0/16`）在排除列表中 |
| 开启 TUN 后 Tailscale 或内网 VPN 断连 | 虚拟网卡路由抢占了组网网段或 MTU 不兼容 | 将 `100.64.0.0/10` 及内网网段加入 `route_exclude_address`，并将 `mtu` 降至 `1400` 测试 |
| 订阅更新后突然全节点失联 | 服务商返回了报错页或结构变化，或者 `User-Agent` 未被识别 | 检查 `journalctl -u sing-box-update`，核对脚本中的 `-A` 参数，必要时从 `/var/backups/sing-box` 回滚 |

### 部署验收 Checklist（上线前逐项核对）

在把这台 Linux 机器上的 sing-box 交给后台长期无人值守运行前，花一分钟对照这份清单打一遍勾：

- [ ] 已运行 `sing-box version` 确认版本号与 `Tags`（包含 `with_gvisor`、`with_utls`、`with_clash_api` 等），且配置语法与该版本匹配。
- [ ] 已使用 `sing-box check` 校验配置，无任何 `FATAL` 错误，且已留意并规划清理 `WARN` 废弃提醒。
- [ ] 已确认 `mixed` 端口与 `clash_api` 控制接口均绑定在 `127.0.0.1`（如为局域网共享，已通过 `ufw`/`firewalld` 限制私有源网段）。
- [ ] 已为 `clash_api` 设置高强度随机 `secret`，远程访问通过 `ssh -N -L` 端口转发实现。
- [ ] 已创建独立的 `sing-box` 无登录系统账号，配置目录权限已收紧为 `root:sing-box` 与 `640`。
- [ ] 已在 `systemd` 单元中配置 `ExecStartPre` 自动体检、`Restart=on-failure` 以及 `MemoryMax` 内存上限。
- [ ] 已限制 `journald` 日志总大小（如 `200M`），且排障结束后已将 `log.level` 调回 `info` 或 `warn`。
- [ ] 若开启了 TUN 模式，已将私有网段、`169.254.0.0/16` 与 `100.64.0.0/10` 加入 `route_exclude_address`，且远程服务器已验证过回滚定时器与 VNC 救援通道。
- [ ] 自动更新脚本采用“临时下载 → 体积校验 → `sing-box check` → 目录外 `.bak` 备份 → 原子替换”流程，未在 `/etc/sing-box/` 残留 `.json` 备份。
- [ ] 已通过 `curl -x` 与实际业务验证直连与代理分流均符合预期，且未出现 DNS 解析泄漏或回环。

如果你在管理订阅、排查节点连通性或了解其他平台工具时需要更多帮助，可以前往 [故障排查中心](/troubleshooting/) 与 [使用教程中心](/tutorials/)，也可以继续探索 [Android 客户端](/clients/android/) 与 [iOS 客户端](/clients/ios/) 专题。
