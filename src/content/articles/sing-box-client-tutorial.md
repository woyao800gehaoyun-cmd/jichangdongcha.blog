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
readingMinutes: 12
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

**sing-box** 是一款采用 Go 语言编写的现代化通用代理平台，以模块化 JSON 配置、极低的内存占用以及广泛的协议兼容性著称。在 Linux 环境下部署 sing-box 客户端的核心流程包含四个步骤：通过官方可信软件源或发布页安装程序；理解并编写（或导入）结构化的 JSON 配置文件；使用内置 `check` 子命令完成语法校验；通过 `systemd` 将其托管为后台常驻服务，并根据使用场景选择 **本地混合端口（Mixed）** 或 **TUN 虚拟网卡透明路由**。

如果你希望在 Linux 桌面使用开箱即用的图形客户端，或者想先了解终端环境变量的配置方法，建议先阅读 [Linux 机场客户端指南](/articles/linux-airport-client-guide/) 或返回 [Linux 客户端频道](/clients/linux/)。本篇教程聚焦于 sing-box 的原生命令行配置与服务运维。

## 第一步：安装 sing-box 与核验版本

为了确保程序纯净并便于后续安全更新，**推荐优先使用 sing-box 官方提供的软件源（APT / RPM）或发行版官方仓库**。以下以常见的安装方式为例（具体源地址与密钥命令请随时以 sing-box 官方安装文档 `sing-box.sagernet.org` 最新说明为准）：

### 方式 A：通过官方包管理器安装（推荐）

对于 Debian / Ubuntu 用户，参考官方文档导入 SagerNet 官方 GPG 密钥并添加 APT 仓库后，即可执行标准安装：

```bash
sudo apt-get update
sudo apt-get install sing-box
```

对于 Arch Linux 用户，可以直接从 `extra` 官方仓库安装：

```bash
sudo pacman -S sing-box
```

通过包管理器安装的最大优势在于，它通常会自动为你创建 `/etc/sing-box/` 配置目录以及预置好的 `systemd` 服务单元文件，省去大量手工配置。

### 方式 B：手动下载官方二进制文件

如果你使用的是其他发行版或离线环境，可以前往 GitHub 的 `SagerNet/sing-box` Releases 页面，下载对应架构的预编译压缩包（例如常见 64 位桌面与服务器选 `linux-amd64`，树莓派等 64 位 ARM 设备选 `linux-arm64`），解压后将 `sing-box` 可执行文件放入 `/usr/local/bin/` 并赋予执行权限。

### 核验安装与版本号

安装完成后，运行以下命令确认程序正常工作并记下版本号：

```bash
sing-box version
```

> 重要提醒：sing-box 的配置语法在版本演进中非常注重规范化（例如 1.11 与 1.12 系列对 `route` 动作与旧版数据库字段做出了清理与调整）。在查阅任何配置示例时，**务必核对你的本地版本与当前官方文档是否一致**。

## 第二步：拆解 sing-box JSON 配置框架

sing-box 原生采用标准 JSON 文件作为配置载体（默认路径通常为 `/etc/sing-box/config.json`）。一个完整且清晰的客户端配置通常由六个顶级对象组成：

| 顶级字段 | 核心职责 | 常见关键内容 |
| :--- | :--- | :--- |
| `log` | 日志控制 | 日志级别（`info`、`warn`、`error`、`debug`）与时间戳开关 |
| `dns` | 域名解析引擎 | 远程与本地 DNS 服务器列表、DNS 分流规则与默认策略 |
| `inbounds` | 入站流量监听 | 本机流量如何进入 sing-box（如 `mixed` 混合端口、`tun` 虚拟网卡） |
| `outbounds` | 出站流量去向 | 代理服务器节点（如 VLESS/Trojan/SS 等占位配置）、`direct` 直连 |
| `route` | 路由与分流规则 | 流量嗅探、DNS 劫持、私有 IP 放行、规则集（`rule_set`）与兜底出口 |
| `experimental` | 扩展与缓存（可选） | 规则集缓存（`cache_file`）、兼容 Clash 的 Web 控制面板 API（`clash_api`） |

### 最小化本地混合端口配置示例（新手推荐起点）

在初次上手或在远程 SSH 服务器上部署时，**强烈建议先从 `mixed`（同时支持 HTTP 与 SOCKS5 的本地监听端口）开始**，而非直接开启 TUN 模式。下面是一个用于演示结构框架的示例（包含占位符节点与简化规则，请根据你的实际订阅参数与官方文档微调）：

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
        "domain_suffix": [".cn", "corp.example.com"],
        "server": "local"
      }
    ],
    "final": "remote"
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
        "domain_suffix": [".cn", "corp.example.com"],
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

**核心字段解读**：
- **`listen: "127.0.0.1"`**：仅允许本机回环地址连接代理端口，这是最安全的默认设置。**切勿在带有公网 IP 的服务器上随意将其改为 `0.0.0.0`**，否则可能沦为开放代理。
- **`auto_detect_interface: true`**：自动绑定系统的默认物理出站网卡，在后续开启 TUN 模式时用于彻底防止流量回环死循环。
- **`ip_is_private: true`**：新版 sing-box 提供的便捷匹配器，自动涵盖所有局域网私有 IP 网段（`10.0.0.0/8`、`172.16.0.0/12`、`192.168.0.0/16`、`127.0.0.0/8` 等），避免影响本地服务访问。
- **`rule_set`（规则集进阶）**：上述示例仅列出了简单的 `.cn` 后缀作为演示。在生产与日常使用中，如果服务商提供了原生 sing-box 订阅，通常会在 `route.rule_set` 中引用编译好的 `.srs` 二进制规则集（体积小、加载快、内存占用极低），并在 `experimental.cache_file` 中开启持久化缓存。
- **兼容性提示**：如果你的 sing-box 版本低于 1.11，`action: "sniff"` 与 `action: "hijack-dns"` 语法尚未引入，需改用 `inbounds` 中的 `sniff: true` 以及 `dns-out` 出站；若你的版本为 1.12 及以上，请同时留意 `dns.servers` 新版结构体格式（以 `sing-box check` 提示为准）。

## 第三步：语法校验与前台试运行

JSON 格式对标点极其严格（例如**不支持标准注释**、**对象或数组末尾不能有多余的逗号**）。在启动后台服务前，务必养成先校验的习惯：

1. **检查配置文件语法**：
   ```bash
   sudo sing-box check -c /etc/sing-box/config.json
   ```
   如果命令行没有任何输出且返回状态码为 `0`，说明配置完全合法。如果出现 `FATAL` 或 `WARN`（废弃字段提醒），请根据提示的精确行号与字段名进行修正。

2. **格式化排版（可选）**：
   ```bash
   sudo sing-box format -c /etc/sing-box/config.json -w
   ```
   该命令会自动统一缩进与换行，方便阅读。

3. **前台试运行测试**：
   ```bash
   sudo sing-box run -c /etc/sing-box/config.json
   ```
   观察终端输出，确认 `started` 字样出现且无端口占用报错。随后另开一个终端窗口，通过环境变量测试代理连通性：
   ```bash
   curl -x http://127.0.0.1:7890 -I https://www.example.com
   ```
   确认返回正常的 HTTP 状态码后，回到第一个终端按 `Ctrl+C` 停止前台进程。

## 第四步：使用 systemd 托管为后台服务

为了实现开机自启、崩溃自动拉起与统一的日志管理，我们需要通过 `systemd` 托管 sing-box。如果你是通过官方包管理器安装的，可以先运行 `systemctl status sing-box` 查看是否已存在预置服务文件；若是手动安装二进制文件，可创建 `/etc/systemd/system/sing-box.service`：

```ini
[Unit]
Description=sing-box service
Documentation=https://sing-box.sagernet.org
After=network.target nss-lookup.target network-online.target

[Service]
CapabilityBoundingSet=CAP_NET_ADMIN CAP_NET_BIND_SERVICE CAP_SYS_PTRACE CAP_DAC_READ_SEARCH
AmbientCapabilities=CAP_NET_ADMIN CAP_NET_BIND_SERVICE CAP_SYS_PTRACE CAP_DAC_READ_SEARCH
ExecStart=/usr/local/bin/sing-box -D /var/lib/sing-box -C /etc/sing-box run
ExecReload=/bin/kill -HUP $MAINPID
Restart=on-failure
RestartSec=10s
LimitNOFILE=infinity

[Install]
WantedBy=multi-user.target
```

> 说明：
> - 若你的 `sing-box` 安装在 `/usr/bin/sing-box`，请相应修改 `ExecStart` 路径。
> - `-D /var/lib/sing-box` 指定工作目录（用于存放缓存数据库，需提前执行 `sudo mkdir -p /var/lib/sing-box`）；`-C /etc/sing-box` 表示自动读取该目录下的所有 `.json` 配置文件并合并加载（如果目录里只有 `config.json`，则会直接加载它；注意不要在目录里遗留旧的 `.json` 备份文件，以免发生冲突）。
> - `CAP_NET_ADMIN` 等 Linux Capabilities 用于按需授予创建 TUN 网卡与路由表的能力。如果**仅使用 `mixed` 本地端口且无需 TUN**，还可以进一步收紧权限并使用独立的非特权系统用户运行。

### 启动服务与常用运维命令

保存单元文件后，依次执行以下命令启用并启动服务：

```bash
# 重新加载 systemd 配置
sudo systemctl daemon-reload

# 设置开机自启并立即启动
sudo systemctl enable --now sing-box

# 查看当前运行状态
sudo systemctl status sing-box

# 实时追踪运行日志（按 Ctrl+C 退出查看）
sudo journalctl -u sing-box -f
```

日后修改了 `config.json` 后，先执行 `sudo sing-box check -c /etc/sing-box/config.json` 确认无误，再执行 `sudo systemctl restart sing-box` 即可平滑应用更改。

## 第五步：配置 TUN 路由（桌面透明代理进阶）

如果你在 **个人 Linux 桌面机** 上希望所有应用程序（包括终端、GUI 软件和 UDP 流量）都自动经过 sing-box 分流，而无需逐个设置环境变量，可以在 `inbounds` 数组中追加一个 `tun` 入站：

```json
{
  "type": "tun",
  "tag": "tun-in",
  "interface_name": "sing-tun0",
  "address": [
    "172.19.0.1/30"
  ],
  "mtu": 9000,
  "auto_route": true,
  "strict_route": false,
  "route_exclude_address": [
    "192.168.0.0/16",
    "10.0.0.0/8",
    "172.16.0.0/12"
  ],
  "stack": "system"
}
```

### 关键参数与防断连注意事项

1. **`auto_route: true`**：自动向 Linux 内核路由表注入规则，将默认流量引导至虚拟网卡 `sing-tun0`。
2. **`strict_route` 谨慎开启**：设置为 `true` 会启用更严格的路由策略以防止某些 DNS 泄漏，但在部分带有 Docker 网桥、VPN 客户端或复杂多网卡的 Linux 主机上，容易导致本地容器互访或 SSH 入站连接异常。初次启用建议设为 `false`，稳定后再按需测试。
3. **`route_exclude_address`**：显式排除常见的局域网私有网段，确保你可以正常访问路由器、打印机、局域网 NAS 或其他内部主机。
4. **`stack` 协议栈选择**：通常 `system`（使用操作系统原生网络栈）性能最佳、CPU 占用最低；若遇到特定网络环境兼容性问题，可尝试切换为 `mixed`（TCP 走 system，UDP 走 gvisor）或 `gvisor`。
5. **与 `systemd-resolved` 协同**：现代 Ubuntu 与 Fedora 默认使用 `systemd-resolved` 管理 `/etc/resolv.conf`（监听 `127.0.0.53`）。当开启 TUN 且 `route` 中配置了 `protocol: dns -> hijack-dns` 后，sing-box 会自动拦截并处理经过隧道的 DNS 查询。如果发现域名解析变慢或失败，请检查 `dns.servers` 中的本地 DNS 是否可达，并确保 `local` DNS 的 `detour` 指向了 `direct`。
6. **远程 SSH 服务器警示**：再次强调，**不要在没有带外救援控制台（VNC）的生产云服务器或远程主机上贸然开启 `auto_route` 与 `strict_route`**。若必须在远程主机上调试 TUN，请务必在 `route_exclude_address` 中排除你的管理源 IP 网段。

## 第六步：多节点策略组与可视化控制面板

上面的最小化配置仅演示了单个出站节点，但在实际使用中，服务商提供的订阅通常包含十几个甚至数十个不同地区的服务器节点。为了避免每次切换节点都要手动修改配置文件并重启服务，你可以在配置中引入**策略组出站**与**本地控制面板接口**。

### 常见策略组类型说明

在出站列表中，最常搭配使用的是以下两种逻辑出站类型：

- **手动选择组（`selector`）**：允许你把多个具体节点标签放进同一个分组中，并指定一个默认选中的节点。程序运行时，可以通过外部控制接口随时无缝切换当前激活的节点，无需中断其他正在进行的连接。
- **自动测速组（`urltest`）**：由内核按照设定的时间间隔，自动向指定的连通性检测地址发起请求，并挑选出当前响应延迟最低的节点。为了避免网络轻微抖动导致节点频繁来回切换，建议配合**容差阈值（`tolerance`）**参数使用，例如仅当新节点比当前节点快出五十毫秒以上时才触发切换；同时，测速间隔不宜设置过短，通常保持在三分钟至十分钟之间即可兼顾灵敏度与系统资源开销。

你还可以将自动测速组嵌套进手动选择组中，这样在日常使用时既可以选中“自动测速”省心托管，也可以在需要固定出口地区时手动切到某个具体节点，操作体验与桌面端图形客户端基本一致。

### 启用控制面板接口与安全注意事项

如果你习惯在浏览器里直观地查看实时连接日志、当前命中规则以及切换策略组节点，可以在配置文件的扩展区块中启用兼容控制接口（`clash_api`），并将其监听地址严格限制在本机回环地址（例如 `127.0.0.1:9090`），同时设置一段足够复杂的访问密钥（`secret`）。随后，你可以在本机浏览器中打开兼容的开源网页控制面板（例如本地部署的静态面板），填入本机地址与密钥，就能获得完整的图形化监控界面。

> 安全提示：如果这是部署在局域网或远程服务器上的服务，**切勿在未设置高强度密钥的情况下将控制接口暴露给外部网络**。需要远程查看面板时，同样推荐通过安全外壳协议的端口转发功能映射到本地浏览器访问。

## 第七步：订阅更新、安全备份与版本升级维护

与自带定时更新按钮的图形客户端不同，纯命令行部署的维护工作需要更加严谨的流程，以防止一次损坏的远程下载直接导致整机服务中断。

### 安全的配置文件更新习惯

如果你使用的是服务商提供的原生托管订阅链接，切忌直接用下载命令覆盖正在运行的主配置文件。更稳妥的做法遵循“**先下载、再校验、最后原子替换并重启**”的三步原则：

1. 将最新的订阅内容先下载到一个临时文件（例如 `/tmp/sing-box-new.json`）。
2. 使用内置校验命令对临时文件执行完整语法检查，确认没有任何致命报错，并顺手核对一下文件大小是否正常（避免因服务器故障下载到一份空白文件或错误网页）。
3. 校验通过后，先将当前正常运行的旧配置复制一份作为备份（注意**不要**将 `.json` 后缀的备份文件留在 `/etc/sing-box/` 目录下，因为 `-C` 参数会尝试加载该目录内所有同名后缀的文件，从而引发字段重复冲突；应将备份改为 `.bak` 后缀或存放在其他备份目录中）。
4. 最后用临时文件替换主配置，并重启系统服务。若发现新配置引发异常，只需把备份文件还原回去即可秒级回滚。

### 版本升级与权限最小化

当官方发布新版本并修复安全漏洞或新增协议支持时，通过包管理器安装的用户可以直接执行常规系统更新命令完成升级。在每次跨次版本号升级（例如从旧大版本升级到新大版本）之前，建议先浏览官方发布说明中的**变更日志与迁移指南**，并在终端留意是否存在字段废弃警告。提前在空闲时间按提示将旧语法迁移至新版标准，可以避免后续版本彻底移除旧字段时导致服务意外启动失败。

此外，在多人共用的主机上，务必注意保护主配置文件的读写权限。由于配置文件中直接保存了节点的连接密码或身份令牌，建议将其所有权与权限收紧（例如仅允许管理员或运行该服务的专用系统账号读取），防止其他普通本地用户随意翻阅或篡改你的代理凭证。

## 常见报错与快速排查清单

| 报错现象 / 日志提示 | 高概率原因 | 建议处理步骤 |
| :--- | :--- | :--- |
| `invalid character` 或 JSON 解析失败 | 配置文件中混入了注释、缺少引号、或末尾多出逗号 | 运行 `sing-box check -c /etc/sing-box/config.json` 定位精确行号并修正 |
| `bind: address already in use` | 监听端口（如 `7890`）已被其他代理程序或旧进程占用 | 使用 `ss -tulpn \| grep 7890` 查找占用进程，更换端口或停止冲突服务 |
| `operation not permitted`（开启 TUN 时） | 运行用户缺少 `CAP_NET_ADMIN` 权限或 `/dev/net/tun` 设备不可用 | 确认通过带有 `CAP_NET_ADMIN` 的 `systemd` 服务运行；在容器/VPS 中检查 `ls -l /dev/net/tun` |
| 启动正常但所有域名无法解析 | `dns` 区块配置错误、本地 DNS 被拦截、或缺少 DNS 劫持规则 | 检查 `journalctl -u sing-box` 日志；确认 `local` DNS 可直连且 `hijack-dns` 规则位于 `route.rules` 前列 |
| 开启 TUN 后 Docker 容器无法联网 | `strict_route: true` 或未在 `route_exclude_address` 排除 Docker 网段 | 将 `strict_route` 改为 `false`，并将 Docker 网桥网段（通常为 `172.17.0.0/16`）加入排除列表 |

如果你在管理订阅、排查节点连通性或了解其他平台工具时需要更多帮助，可以前往 [故障排查中心](/troubleshooting/) 与 [使用教程中心](/tutorials/)，也可以继续探索 [Android 客户端](/clients/android/) 与 [iOS 客户端](/clients/ios/) 专题。
