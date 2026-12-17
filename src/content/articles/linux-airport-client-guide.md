---
title: "Linux机场客户端指南：桌面图形端、命令行服务与环境变量配置"
seoTitle: "Linux机场客户端指南：桌面端与命令行代理方案｜机场洞察"
description: "本文全面解析Linux机场客户端的选型与部署思路，横向对比Clash Verge Rev、v2rayA、sing-box与Mihomo等桌面图形端及命令行服务方案。深入讲解系统代理与TUN模式的差异、Shell环境变量与包管理器代理配置，以及WSL2和远程服务器的安全注意事项。"
category: "linux"
categoryLabel: "Linux"
cluster: "Linux客户端"
primaryKeyword: "Linux机场客户端"
secondaryKeywords:
  - "Linux代理工具"
  - "Linux桌面端代理"
  - "Linux命令行代理"
  - "Linux环境变量代理"
  - "liunx机场"
directAnswer: "选择Linux机场客户端应先区分使用场景：在Ubuntu、Fedora、Arch等桌面发行版上，推荐Clash Verge Rev、Mihomo Party或基于浏览器的v2rayA，兼顾可视化操作与系统代理/TUN模式一键切换；在无图形界面的服务器、容器或追求极低资源占用的环境下，建议直接使用sing-box或Mihomo纯命令行内核配合systemd托管。无论哪种方案，若希望终端命令（如curl、git、apt）稳定走代理，需正确配置环境变量或启用TUN虚拟网卡。"
readingMinutes: 23
publishedAt: "2026-12-17"
updatedAt: "2026-12-17"
author: "机场洞察编辑部"
articleCode: "LNX-01"
featured: false
schemaType: "Article"
faqs:
  - question: "为什么在Linux桌面端开启了系统代理，终端里的curl和git还是没有走代理？"
    answer: "因为GNOME或KDE等桌面环境的“系统代理”设置通常只会被主流浏览器和部分遵循桌面规范的图形应用读取，并不会自动注入到已经打开的终端会话中。要让终端工具走代理，需要在Shell中手动导出http_proxy、https_proxy和all_proxy等环境变量，或者直接开启客户端的TUN虚拟网卡模式在系统路由层接管全部流量。"
  - question: "Ubuntu或Debian中，为什么设置好环境变量后apt update依然不走代理？"
    answer: "一方面，使用sudo执行apt时，系统出于安全策略默认会重置并丢弃当前用户的环境变量；另一方面，APT包管理器更推荐在/etc/apt/apt.conf.d/目录下单独写入Acquire::http::Proxy配置文件。这样既不会因为sudo失效，也方便按需统一管理或注释关闭。"
  - question: "在Linux上使用Clash Verge Rev时，AppImage、.deb和.rpm格式该选哪个？"
    answer: "优先选择与发行版原生匹配的包格式：Ubuntu、Debian、Linux Mint等选.deb；Fedora、RHEL、openSUSE等选.rpm；Arch Linux用户可通过AUR安装。原生安装包能更好地注册桌面菜单、管理依赖和配置TUN模式所需的底层服务权限。AppImage适合快速便携体验或未提供原生包的冷门发行版，但配置系统级TUN服务时略微繁琐。"
  - question: "在远程SSH服务器上开启TUN模式有什么风险？如何避免失联？"
    answer: "如果远程云服务器的TUN路由配置错误（例如将所有入站/出站流量强制劫持进虚拟网卡且未正确设置回包策略路由，或启用了过于严格的strict_route），可能会导致当前SSH连接立即断开且无法重连。在远程服务器上，优先推荐使用纯本地SOCKS5/HTTP混合端口配合环境变量按需代理；若确实需要TUN，务必保留云厂商VNC救援控制台并在配置中排除SSH端口或管理网段。"
relatedSlugs:
  - "sing-box-client-tutorial"
  - "android-airport-client-guide"
  - "ios-airport-client-guide"
  - "clash-verge-tutorial"
  - "airport-connection-failed-troubleshooting"
references:
  - label: "SagerNet/sing-box 官方文档"
    url: "https://sing-box.sagernet.org/"
  - label: "clash-verge-rev/clash-verge-rev GitHub 开源仓库"
    url: "https://github.com/clash-verge-rev/clash-verge-rev"
  - label: "v2rayA 官方文档与安装指南"
    url: "https://v2raya.org/"
  - label: "ArchWiki - Proxy server 配置指南"
    url: "https://wiki.archlinux.org/title/Proxy_server"
---

很多从 Windows 或 macOS 转到 Linux 的开发者，装好系统后的第一个小挫败往往出在网络代理上：明明图形客户端已经显示连接成功、浏览器也能正常打开网页，但回到终端敲下包更新、代码拉取或容器镜像下载命令，进度条却纹丝不动；换到远程云服务器，刚想模仿桌面端顺手打开虚拟网卡模式，下一秒终端直接卡死，连着服务器一起失联。

造成这种落差的原因其实很简单。Linux 并不存在一个能强制接管所有软件的“全局系统代理开关”。桌面环境、终端解释器、提权工具、各类语言的包管理器以及后台守护进程，各自遵循着一套独立的配置约定。挑选 **Linux机场客户端** 并把它用稳，核心在于先分清自己面对的是**带图形界面的桌面发行版**还是**无头服务器**，再决定是在**应用层按需走代理**，还是在**网络层通过虚拟网卡统一接管**。

这篇文章不打算只停留在“下载安装、点一下开关”的表层，而是把 Ubuntu、Debian、Fedora、Arch 与无头服务器的环境差异、客户端选型、环境变量的隐蔽陷阱、六大常用开发工具的独立代理写法、无头服务器开启虚拟网卡时的防失联策略、系统服务托管与资源限制，以及远程面板的安全端口转发一次讲透。你也可以先浏览 [Linux 客户端汇总页](/clients/linux/) 与 [客户端中心](/clients/) 了解全平台结构。

## 一、先定场景：桌面发行版与无头服务器的根本差异

在 Linux 世界里，同样是跑代理，把桌面端的操作习惯直接照搬到无头服务器上，几乎必然踩坑。两者在网络管理组件、安全子系统、权限边界和容错成本上完全不同。

### 1. 主流桌面发行版的个性与差异

即便是同样装了图形桌面，四大主流阵营的底层细节也各有脾气，选安装包和排障时要区别对待：

- **Ubuntu 与 Debian 系（含 Linux Mint、Pop!_OS）**：生态最庞大，绝大多数客户端都会第一时间提供原生 `.deb` 安装包。桌面版默认由 `NetworkManager` 搭配 `systemd-resolved` 管理网络与域名解析。需要注意的是，Ubuntu 22.04 及以上版本默认不再预装 `libfuse2`，如果你下载了通用便携格式 `AppImage`，双击没反应时先检查是否缺少这个运行库。另外，Debian 稳定版的软件仓库版本偏保守，内核和部分基础库较旧，使用新版本图形端时偶发 WebKit 渲染或托盘图标不显示的问题。
- **Fedora 与 RHEL 系（含 Rocky Linux、AlmaLinux、openSUSE）**：对安全性要求更高，原生包格式为 `.rpm`。Fedora 桌面版默认开启 **SELinux 强制模式**，并且防火墙默认使用 `firewalld` 而非 `ufw`。当你在 Fedora 上把手工下载的二进制程序放进 `/usr/local/bin` 并试图通过系统服务启动，或者尝试让虚拟网卡与本地解析器交互时，如果日志里莫名其妙出现权限拒绝，别急着怀疑配置文件，先用 `ausearch` 或 `journalctl` 排查是不是被 SELinux 上下文拦住了。此外，Fedora 早已全面转向 **Wayland** 显示协议，部分老旧的 Electron 客户端在 Wayland 下可能出现系统托盘丢失或窗口模糊，往往需要额外安装 GNOME 的 AppIndicator 扩展才能看到托盘菜单。
- **Arch Linux 与 Manjaro 系**：滚动更新模式让它们拥有极新的内核版本（对透明代理、虚拟网卡性能以及新版协议栈非常友好）。官方 `extra` 仓库直接收录了 `sing-box`、`mihomo` 等核心，而 `Clash Verge Rev` 等图形端在社区仓库 AUR 中维护得极其活跃。不过滚动更新也是一把双刃剑：一次常规全系统升级可能顺带把代理内核从旧大版本升到新大版本，如果配置文件里还留着已废弃的旧语法，重启后代理服务就会直接罢工。

### 2. 无头服务器与桌面端的四道分水岭

面对没有显示器、全靠安全外壳协议远程维护的云服务器、编译机、家用软路由或网络存储设备，你的思路必须立刻切换到运维视角：

1. **没有桌面环境就没有“系统代理”**：服务器上既没有 GNOME 也没有 KDE，客户端即使支持写入系统代理也无处落脚。流量要么靠显式环境变量和工具配置导入本地端口，要么靠虚拟网卡或防火墙透明代理在内核层拦截。
2. **网络管理后端截然不同**：Ubuntu Server 普遍使用 `netplan` 生成配置，底层由 `systemd-networkd` 驱动；Debian 服务器很多仍在使用传统的 `ifupdown`（即 `/etc/network/interfaces`）；而云服务器还多了一层 `cloud-init`，每次重启都可能重写网卡或域名解析配置。你手动改完 `/etc/resolv.conf`，重启机器后发现全被还原了，多半就是它们在背后作祟。
3. **资源预算与稳定性优先级不同**：桌面机开一个占两三百兆内存的图形客户端无伤大雅，但在内存只有 512MB 或 1GB 的轻量云主机上，一个不加限制的客户端如果遇到内存泄漏或规则集膨胀，很可能触发系统的内存溢出杀手，把真正跑业务的数据库或网页服务连带杀掉。纯命令行内核通常只需二三十兆内存，且没有图形界面崩溃的隐患。
4. **误操作的恢复成本天差地别**：在笔记本电脑上把路由表配乱了，大不了右键关掉软件，或者拔掉网线重连；在千里之外的云服务器上把路由表配乱了，远程连接会瞬间断开。如果你事先没有准备云厂商的网页控制台救援通道或定时回滚命令，甚至可能被迫重启整台生产机器。

## 二、主流 Linux 代理客户端横向对比与选型逻辑

Linux 生态中的代理方案大致可分为三大阵营：**原生桌面图形端**、**网页界面托管端**以及**纯命令行内核**。下表对比了各类代表工具的核心特征，方便你按自己的机器形态快速对号入座：

| 客户端 / 内核 | 交互形态 | 底层内核 | 支持配置格式 | 上手难度 | 典型资源占用 | 适用场景 |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| Clash Verge Rev | 桌面 GUI | Mihomo | Clash YAML、规则集、覆写脚本 | 简单 | 中等 | 桌面日常办公、习惯 Clash 生态的用户 |
| Mihomo Party | 桌面 GUI | Mihomo | Clash YAML、可视化覆写 | 简单 | 中等 | 偏好开箱即用与现代化图形界面的桌面用户 |
| FlClash | 桌面 GUI | Mihomo | Clash YAML | 简单 | 较低至中等 | 追求轻量跨平台一致体验（含移动端）的用户 |
| Hiddify | 桌面 GUI | sing-box | 通用订阅、JSON 等自动识别 | 简单 | 中等 | 希望用 sing-box 内核又不想手写配置的新手 |
| v2rayA | Web 浏览器 UI | Xray / V2Ray | 通用订阅、单节点、部分多格式 | 中等 | 较低 | 桌面端、局域网共享、轻量 Linux 设备 |
| sing-box (CLI) | 命令行 / 服务 | sing-box | 原生 JSON 配置 | 较高 | 极低 | 无头服务器、开发机、容器、深度定制路由 |
| Mihomo (CLI) | 命令行 / 服务 | Mihomo | Clash YAML（可配外部 Web 面板） | 较高 | 极低 | 习惯 YAML 规则的无头服务器或软路由 |

### 1. 桌面图形端怎么挑

原版 Clash for Windows 停止维护后，基于 Rust 与 Tauri 架构的 **Clash Verge Rev** 以及 **Mihomo Party** 成为 Linux 桌面端的主力。它们体积比传统 Electron 应用小不少，内置了持续维护的 Mihomo 内核，直接支持服务商下发的 YAML 订阅，策略组管理、真连接测速、局部覆写和实时连接日志一应俱全。如果你偏好在笔记本和手机上保持一模一样的界面逻辑，也可以关注基于 Flutter 构建的 **FlClash**。

如果你更看重 **sing-box** 内核在内存控制和新协议上的表现，但不想天天对着大括号和引号调 JSON，**Hiddify** 是目前最省心的图形封装。它对多格式订阅的自动识别做得很友好，适合不想折腾语法的桌面用户。

还有一类非常“Linux 味”的工具是 **v2rayA**。它本身作为一个纯后台守护进程常驻，没有任何桌面窗口，你需要打开浏览器访问 `http://127.0.0.1:2017` 来管理节点和开关。它的好处是不挑桌面环境——不管你用 GNOME、KDE，还是极简的 Hyprland、Sway、i3 等平铺式窗口管理器，都不会遇到托盘图标消失或高分屏缩放错乱的问题。

### 2. 安装包格式与沙盒陷阱

在开源项目的官方发布页下载 Linux 客户端时，往往会看到四五种后缀。**最稳妥的原则是优先选用发行版原生包**：

- **Debian / Ubuntu 系**：选 `.deb`，用 `sudo apt install ./文件名.deb` 安装。相比古老的 `dpkg -i`，`apt` 能自动拉齐缺失的系统依赖，不会把包管理器卡在半残状态。
- **Fedora / RHEL / openSUSE 系**：选 `.rpm`，用 `sudo dnf install ./文件名.rpm` 安装，同样能自动处理依赖并正确注册桌面入口与服务文件。
- **Arch Linux / Manjaro 系**：直接通过 `yay` 或 `paru` 从 AUR 安装带 `-bin` 后缀的预编译包，省去本地漫长的编译时间。
- **AppImage 通用包**：赋予可执行权限就能直接运行，适合临时测试或冷门发行版，但它不会自动向系统注册菜单图标和自定义协议链接，配置虚拟网卡所需的底层后台服务时也往往比原生包多绕几道弯。
- **慎用非官方 Flatpak / Snap 封装**：这两类打包格式自带严格的权限沙盒。沙盒本来是好东西，但代理客户端需要读取桌面网络配置、安装后台提权服务、甚至操作虚拟网卡，放进沙盒里经常导致系统代理改不动、本地文件选不到或虚拟网卡彻底无法启动。

### 3. 纯命令行内核与订阅兼容性

在无头服务器、WSL2 终端或只装了窗口管理器的精简桌面下，纯命令行内核是更干净的归宿。**sing-box** 是单二进制文件，配置全部是严谨的 JSON，非常适合用脚本自动化管理与版本控制，完整部署步骤可直接参考我们的 [sing-box 客户端教程](/articles/sing-box-client-tutorial/)。如果你手头的订阅主要是 Clash YAML，也可以直接运行 **Mihomo** 二进制文件，在配置文件中打开 `external-controller` 监听 `127.0.0.1:9090`，再通过本地网页控制面板切换节点。

选客户端时顺手看一眼自己所用服务商的订阅下发能力也很重要。目前排名前列的服务商（例如综合实力靠前的**光年梯**、**极连云**、**边缘节点**，以及定位各有侧重的**快狸**、**速界**、**可信云**）大多已经原生支持 Clash Meta / Mihomo 与主流通用格式，部分还提供按客户端请求头自动识别的单一订阅链接或原生 sing-box 模板，能省去自己到处找转换工具的麻烦。

下载任何二进制程序前，**务必确认来源是官方代码仓库的 Releases 页面或官方软件源**，并用 `sha256sum` 核对发布页提供的校验值。看到论坛里流传的“一行命令自动安装配置”脚本，千万别直接复制粘贴 `curl ... | sudo bash` 跑下去——先下载到本地用 `less` 翻一遍，确认它没有偷偷夹带奇怪的二进制文件或修改你的系统授权密钥。

## 三、系统代理与 TUN 模式：流量接管机制深度拆解

在 Linux 上用代理，最让人困惑的现象莫过于“Firefox 能打开，终端里的 `curl` 不行，Docker 也不行，或者 Chrome 能打开而某个刚装的 Electron 桌面软件不行”。要彻底搞明白，先看懂**系统代理**与 **TUN 虚拟网卡模式**的底层分工：

| 对比维度 | 系统代理（HTTP/SOCKS5） | TUN 虚拟网卡模式 |
| :--- | :--- | :--- |
| 工作层级 | 应用层（依赖程序主动读取代理设置） | 系统网络层（创建虚拟网卡并接管路由表） |
| 所需权限 | 普通用户权限即可 | 需要特权（`root`、`CAP_NET_ADMIN` 或授权服务） |
| 覆盖范围 | 仅支持且遵循代理设置的应用（如浏览器） | 几乎所有应用（含终端、不支持代理的软件、UDP/ICMP 流量） |
| 对网络栈影响 | 极小，安全可控，几乎不会导致意外断网 | 会修改本地路由表与 DNS 解析，配置不当可能引发断网或 SSH 失联 |
| 推荐场景 | 远程 SSH 服务器、轻量浏览、按需终端代理 | 个人 Linux 桌面主力机、需要全面透明接管的开发环境 |

### 1. 为什么桌面端的“系统代理”这么挑食？

在 GNOME 桌面中，点击客户端的“开启系统代理”，本质上是调用 `gsettings` 修改了 `org.gnome.system.proxy` 下的几个配置键值；在 KDE Plasma 中，则是写入 `~/.config/kioslaverc`。问题在于，**这个开关更像是一张贴在告示栏上的纸条，而不是一扇锁死的大门**。

Chromium 与 Google Chrome 在 GNOME/KDE 下通常会乖乖去读这张纸条；Firefox 默认也是跟随系统设置（但如果你曾手动改过“无代理”或装了代理插件，它就会无视系统设置）；不少基于 Electron 的第三方软件在某些桌面环境下压根不认 `gsettings`，或者只在启动那一刻读一次；至于终端里的 `curl`、`git`、`go`、`cargo`，它们根本不关心你装没装桌面环境，更不可能去读图形桌面的配置数据库。

### 2. TUN 模式是怎么做到“全盘接管”的？

TUN 模式的思路完全换了一个维度。客户端向 Linux 内核申请创建一个虚拟的三层网络接口（通常叫 `Meta`、`utun` 或 `sing-tun0`），接着往系统的内核路由表里插入高优先级路由规则，把本机原本要发往物理网卡的数据包，全部拐弯送进这个虚拟网卡。代理内核从虚拟网卡读出原始 IP 数据包，在用户态解析目标地址和端口（必要时通过嗅探提取出域名），匹配完分流规则后，再决定是直连发往真正的物理网卡，还是加密封装后发给远程代理节点。

因为这一切发生在操作系统内核的路由层，上层软件根本不知道自己被代理了——不管它是顽固的命令行工具、游戏客户端、UDP 语音通话还是硬编码直连的桌面应用，都会乖乖服从调度。

### 3. 权限管理：为什么绝不能用 `sudo` 启动图形客户端

Linux 内核规定，只有具备 `root` 身份或拥有 `CAP_NET_ADMIN` 能力（Linux Capabilities）的进程，才有资格创建 TUN 设备和修改路由表。

新手常犯的一个大错是：看到开启 TUN 提示权限不足，就直接打开终端敲 `sudo clash-verge`。这么做会带来一连串后遗症：首先，以超级管理员身份运行包含完整浏览器引擎（WebKit/Chromium）的图形界面本身就是巨大的安全隐患；其次，客户端在你的家目录下生成或修改的配置文件、日志、缓存会被打上 `root:root` 的归属权，下次你正常以普通用户启动时就会因为无权读取而报错崩溃；再者，Wayland 与 X11 显示服务器本身也经常拒绝来自 `root` 用户的窗口连接请求。

正确的做法是在 Clash Verge Rev 等桌面客户端的设置中，点击安装**服务模式（Service Mode）**。这个动作只在安装那一刻请求一次密码，往系统里注册一个极小的后台守护进程。以后你在图形界面以普通用户身份点击 TUN 开关时，界面只是通知那个受控的后台服务去调起内核并管理虚拟网卡，既免去了反复输密码，又守住了权限隔离的底线。

至于 **v2rayA** 或软路由场景下常见的 **TPROXY** 与 **REDIRECT** 透明代理模式，它们借助 `iptables` 或 `nftables` 防火墙规则直接在内核态截获数据包，性能损耗比 TUN 的用户态拷贝还要低一截，但配置复杂度也更高，一旦防火墙规则与 Docker、libvirt 或 ufw 冲突，排查起来非常耗费精力。对绝大多数个人桌面和常规开发机而言，TUN 模式已经是性能与维护成本的最佳平衡点。

## 四、环境变量代理：从 Shell 会话到全局生效的避坑指南

如果你没有开启 TUN 模式，或者正在无头服务器上只跑着一个监听在 `127.0.0.1:7890` 的本地混合代理端口，环境变量就是终端世界里最轻量、最通用的代理传递方式。

### 1. 四个核心变量与大小写之争

命令行工具普遍识别四个环境变量：`http_proxy`、`https_proxy`、`all_proxy` 和 `no_proxy`。听起来简单，但 Linux 历史上从未把它们的大小写写死在 POSIX 标准里——`curl` 和 `wget` 偏好小写（同时兼容大写），部分 Python 库或 Go 程序在特定版本下却优先认大写。为了不跟各个工具的源码较劲，**最省心的工程习惯是大小写成对导出**。

另一个容易被忽略的细节是 `no_proxy`（排除列表）。如果不把本机回环地址、局域网私有网段以及云服务器的元数据地址放进 `no_proxy`，你在本地调试 `curl http://localhost:8080` 或者访问公司内网接口时，流量会被绕一圈送进代理客户端，轻则变慢，重则因为规则误判直接不通。

建议在 `~/.bashrc` 或 `~/.zshrc` 末尾加上一组开关函数，需要时敲 `proxy_on`，不用时敲 `proxy_off`，既干净又不会永久污染终端环境：

```bash
# 快速开启当前终端代理（假设本地混合端口为 7890）
proxy_on() {
  export http_proxy="http://127.0.0.1:7890"
  export https_proxy="http://127.0.0.1:7890"
  export all_proxy="socks5h://127.0.0.1:7890"
  export HTTP_PROXY="$http_proxy"
  export HTTPS_PROXY="$https_proxy"
  export ALL_PROXY="$all_proxy"
  export no_proxy="localhost,127.0.0.1,::1,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16,169.254.169.254,.internal.example.com"
  export NO_PROXY="$no_proxy"
  echo "终端代理已开启 -> 127.0.0.1:7890"
}

# 快速关闭当前终端代理
proxy_off() {
  unset http_proxy https_proxy all_proxy HTTP_PROXY HTTPS_PROXY ALL_PROXY no_proxy NO_PROXY
  echo "终端代理已关闭"
}

# 查看当前终端代理状态
proxy_status() {
  env | grep -iE '^(http|https|all|no)_proxy=' || echo "当前终端未设置代理环境变量"
}
```

### 2. `socks5://` 与 `socks5h://`：一字之差，天壤之别

留意上面代码里 `all_proxy` 写的是 `socks5h://` 而不是 `socks5://`。末尾这个小小的字母 `h` 代表 Hostname（主机名）：

- 使用 **`socks5://`** 时，命令会先在**本机**把域名解析成 IP 地址，再把 IP 交给代理服务器去连。如果本机 DNS 无法正确解析某个目标域名，或者返回的解析结果本身就被干扰了，代理节点拿到错误的 IP 照样连不上，还会导致代理内核的分流规则看不到原始域名（只能按 IP 兜底）。
- 使用 **`socks5h://`** 时，命令会把**原始域名**原封不动地打包发给代理内核，由代理内核根据分流规则决定是在本地解析还是交给远程节点解析，既避免了本地解析污染，又能让域名分流规则精准命中。

另外，**`https_proxy` 的值依然应该以 `http://` 开头**（即 `http://127.0.0.1:7890`），除非你的本地代理端口真的配置了 TLS 加密证书监听。它表示“用 HTTP 代理协议（通过 `CONNECT` 隧道）去转发 HTTPS 请求”，不少新手误写成 `https://127.0.0.1:7890`，结果满屏都是 TLS 握手报错。

### 3. 为什么一加 `sudo` 环境变量就没了？

出于安全考虑，现代 Linux 发行版的 `sudo` 默认启用了 `env_reset` 策略。当你执行 `sudo curl ...` 或 `sudo apt update` 时，`sudo` 会把当前用户的绝大多数环境变量清空，只保留极少数白名单项，以防普通用户通过篡改环境变量劫持管理员权限的程序。

如果你只是临时想让某一条 `sudo` 命令继承当前终端的代理，可以在命令里加上 `-E` 参数（前提是你的 `sudoers` 配置允许保留环境）：

```bash
sudo -E curl -I https://www.example.com
```

如果你想让 `sudo` 长期自动放行代理变量，可以运行 `sudo visudo -f /etc/sudoers.d/proxy-env`（务必用 `visudo` 编辑，它会在保存前校验语法，防止改坏文件导致全机无法提权），写入下面这行：

```text
Defaults env_keep += "http_proxy https_proxy all_proxy no_proxy HTTP_PROXY HTTPS_PROXY ALL_PROXY NO_PROXY"
```

### 4. 交互式 Shell 与全局静态环境的区别

写在 `~/.bashrc` 里的 `proxy_on` 只对**当前这个交互式终端窗口**生效。如果你在后台跑 `cron` 定时任务、或者在桌面点击图标启动 IDE（如 VS Code 的某些后台插件），它们并不会读取 `~/.bashrc`。

如果你确实需要让整台机器的所有进程默认带上代理（注意：只有当你能确保本地代理服务 7×24 小时稳定开机自启时才这么做，否则代理一关，所有软件都会报连接被拒绝），可以写入 `/etc/environment`（注意该文件不是 Shell 脚本，不要写 `export`，也不要用 `$变量` 引用）。而在个人桌面环境下，如果只想让某个图形会话内的用户级程序生效，更推荐通过 `systemctl --user set-environment` 或在 `~/.config/environment.d/proxy.conf` 中声明。

## 五、常见包管理器与开发工具的独立代理配置

哪怕你配置好了终端环境变量，实际开发里还是会遇到各种“不按套路出牌”的工具。把下面这六个高频工具的独立配置吃透，日常开发基本不会再被网络卡脖子。

### 1. APT（Debian / Ubuntu）

相比依赖 `sudo -E`，APT 官方更推荐在 `/etc/apt/apt.conf.d/` 目录下新建一个独立的配置片段，例如 `sudo nano /etc/apt/apt.conf.d/95proxies`：

```text
Acquire::http::Proxy "http://127.0.0.1:7890/";
Acquire::https::Proxy "http://127.0.0.1:7890/";
# 如果你的软件源混用了国内镜像，可以针对特定域名强制直连，避免白白消耗代理流量
Acquire::http::Proxy::mirrors.example.com "DIRECT";
Acquire::https::Proxy::mirrors.example.com "DIRECT";
```

文件名开头的 `95` 控制加载顺序，数字越大优先级越高。不需要代理时，把文件里这几行注释掉，或者把文件改名加个 `.disabled` 后缀（甚至直接挪走）即可。如果你只想在单次更新时临时走代理，也可以直接在命令行传入 `-o` 选项，不留任何痕迹：

```bash
sudo apt -o Acquire::http::Proxy="http://127.0.0.1:7890/" -o Acquire::https::Proxy="http://127.0.0.1:7890/" update
```

### 2. DNF（Fedora / RHEL / Rocky / AlmaLinux）

DNF 的全局配置文件位于 `/etc/dnf/dnf.conf`。在 `[main]` 区块下添加代理地址即可：

```ini
[main]
gpgcheck=True
installonly_limit=3
clean_requirements_on_remove=True
proxy=http://127.0.0.1:7890
```

如果你只想让某一个特定的第三方软件源走代理（例如 Docker 官方源或某个海外仓库），而系统主源继续走本地高速镜像，千万别写在全局 `dnf.conf` 里，而是打开 `/etc/yum.repos.d/` 下对应的 `.repo` 文件，只把 `proxy=http://127.0.0.1:7890` 加到那个源的区块下面。同样地，临时单次代理可以用 `sudo dnf --setopt=proxy=http://127.0.0.1:7890 makecache`。

### 3. pip 与 Python 工具链（含 uv）

`pip` 默认会自动读取环境变量，但在使用 `socks5h://` 时经常会抛出一个经典报错：`Missing dependencies for SOCKS support`。这是因为 `pip` 底层依赖的 `requests` 需要额外安装 `PySocks` 才能说 SOCKS 语言。所以给 `pip` 配代理时，**优先走 HTTP 端口**（`http://127.0.0.1:7890`），既不用装额外依赖，兼容性也最好。

若想持久化配置，可以写入 `~/.config/pip/pip.conf`：

```ini
[global]
proxy = http://127.0.0.1:7890
timeout = 60
```

如果你已经切到了新一代包管理器 `uv`，它会很好地原生遵循 `HTTP_PROXY`、`HTTPS_PROXY` 和 `ALL_PROXY`（且原生支持 SOCKS5，无需额外依赖）。需要注意的是，**如果你同时使用了国内镜像源和全局代理，记得检查分流规则**，别让国内镜像的下载流量绕道海外节点走一圈。

### 4. npm、pnpm 与 yarn

Node.js 生态的三大包管理器都会优先读取环境变量，但如果你之前在 `~/.npmrc` 里写死过代理项，很容易出现“我明明关了终端代理，npm 还是连 7890 报错”的幽灵现象。建议只在需要持久化时通过命令写入 `~/.npmrc`：

```bash
# 设置 npm 代理
npm config set proxy http://127.0.0.1:7890
npm config set https-proxy http://127.0.0.1:7890
npm config set noproxy "localhost,127.0.0.1,registry.internal.example.com"

# 排查或关闭时务必彻底删除
npm config delete proxy
npm config delete https-proxy
```

**特别提醒**：`npm` 历史上长期不支持 `socks5://` 协议，如果你在终端里只设了 `all_proxy=socks5h://...` 可能会遇到奇怪的连接失败，同样推荐走 HTTP 混合端口。`pnpm` 会直接复用 `~/.npmrc` 中的配置；新版 `yarn`（Berry）则改用 `httpProxy` 与 `httpsProxy` 写入 `~/.yarnrc.yml`。另外，如果你在终端里设了 `HTTP_PROXY` 又在 `.npmrc` 里写了旧端口，排障时记得用 `npm config list` 确认最终生效的到底是哪一个。

### 5. Git：别忘了 SSH 协议不认 HTTP 代理

Git 是最容易让开发者踩半边坑的工具。很多人配好环境变量后，`git clone https://...` 飞快，但一执行 `git clone git@git.example.com:team/repo.git` 就直接超时卡死。原因很简单：**Git 的 HTTP/HTTPS 走的是 HTTP 代理，而 SSH 协议（默认 22 端口）完全不看 `http_proxy` 或 `git config http.proxy`**。

对于 **HTTPS 仓库**，强烈建议按域名定向配置代理，不要一刀切配全局，免得把公司内网的 GitLab 仓库一起带偏：

```bash
# 仅针对指定域名走代理（不会影响其他内网仓库）
git config --global http.https://git.example.com.proxy http://127.0.0.1:7890

# 如果不需要了，随时取消
git config --global --unset http.https://git.example.com.proxy
```

对于 **SSH 仓库**，需要编辑 `~/.ssh/config`，借助 `ProxyCommand` 让 OpenSSH 把连接通过本地代理端口封装出去。Linux 上最常用的是 `netcat-openbsd`（命令 `nc`，注意不是功能精简的 `netcat-traditional`）或 `socat`：

```sshconfig
Host git.example.com
    HostName git.example.com
    User git
    Port 22
    # 通过本地 HTTP 代理转发（-X connect）
    ProxyCommand nc -X connect -x 127.0.0.1:7890 %h %p
    # 如果你想改走 SOCKS5 代理，把上面一行换成：
    # ProxyCommand nc -X 5 -x 127.0.0.1:7890 %h %p
```

如果你的宿主机网络直接封掉了出站 22 端口，只要你的代理节点支持出站 22 端口，走上面这行 `ProxyCommand` 就能绕开本地封锁；如果某些代码托管平台提供 443 端口的 SSH 入口，配合修改 `Port 443` 效果更稳。

### 6. Docker：分清守护进程、镜像构建与容器运行三层

Docker 的代理配置是 Linux 圈里被问得最多的问题之一。之所以大家老配错，是因为没有分清 Docker 里**三个完全独立的网络层级**：

- **第一层：`dockerd` 守护进程（负责 `docker pull`、`docker push`、`docker login`）**。当你敲 `docker pull` 时，命令行客户端只是把指令发给后台以 root 运行的 `dockerd` 服务，真正去网上拉镜像的是 `dockerd`，它**完全不读取你当前 Shell 的环境变量**。正确做法是通过 `systemd` 的 Drop-in 覆盖文件给它加环境变量，切勿直接修改 `/lib/systemd/system/docker.service`（因为升级 Docker 时会被覆盖）：

  ```bash
  sudo systemctl edit docker.service
  ```

  在打开的编辑器顶部注释区之间填入：

  ```ini
  [Service]
  Environment="HTTP_PROXY=http://127.0.0.1:7890"
  Environment="HTTPS_PROXY=http://127.0.0.1:7890"
  Environment="NO_PROXY=localhost,127.0.0.1,::1,10.0.0.0/8,172.16.0.0/12,192.168.0.0/16,registry.internal.example.com"
  ```

  保存退出后，重载并重启守护进程（注意：重启 `dockerd` 会导致正在运行的容器重启，除非已配置 `live-restore`）：

  ```bash
  sudo systemctl daemon-reload
  sudo systemctl restart docker
  # 验证环境变量是否已注入
  sudo systemctl show --property=Environment docker
  ```

- **第二层：容器内部运行时与 `docker build` 构建阶段**。上面给 `dockerd` 配的代理**不会**传递给容器内部。如果你在 `Dockerfile` 里写了 `RUN apt-get update` 或 `RUN pip install`，它们还是直连的。想让构建过程或容器走代理，可以在当前用户的 `~/.docker/config.json` 中配置（注意：`127.0.0.1` 在容器桥接模式下指的是**容器自己**，而不是宿主机！因此要么在客户端开启允许局域网连接并填入宿主机网桥 IP 如 `172.17.0.1`，要么在构建时使用 `docker build --network=host`）：

  ```json
  {
    "proxies": {
      "default": {
        "httpProxy": "http://172.17.0.1:7890",
        "httpsProxy": "http://172.17.0.1:7890",
        "noProxy": "localhost,127.0.0.1,*.internal.example.com"
      }
    }
  }
  ```

- **第三层：单次构建临时传参**。如果不想改全局 `~/.docker/config.json`，可以直接在构建命令里用 `--build-arg HTTP_PROXY=... --build-arg HTTPS_PROXY=...`。这类内置参数不会像 `ENV` 那样被固化到最终镜像的层里，避免把你的本地代理地址泄露进打包好的镜像。

## 六、无头服务器 TUN 模式与 SSH 防失联实战策略

在远程云服务器上，**90% 的场景其实根本不需要开启 TUN 模式**——老老实实用本地 `127.0.0.1:7890` 混合端口，配合环境变量和工具独立配置，永远是最安全、最不容易出事故的方案。

但如果你确实遇到了特殊需求（比如某个闭源二进制程序压根不认环境变量，或者你要在开发机上对整套微服务做透明分流），必须要在远程服务器上开启 TUN 模式，那在敲下启动命令之前，一定要先搞懂 SSH 为什么会失联，并把防失联保险锁死。

### 1. SSH 为什么会一开 TUN 就断开？

当你从自己电脑 `A`（假设公网 IP 为 `203.0.113.10`）通过 SSH 连上云服务器 `B` 的公网网卡 `eth0` 时，数据包是从 `eth0` 进来的。接下来 `B` 要给 `A` 回包。正常情况下，`B` 查默认路由表，把回包从 `eth0` 发出去。

一旦你在 `B` 上开启了 TUN 模式且开启了自动路由，代理内核会往路由表里塞入一条优先级极高的默认路由，把所有非局域网流量都指进虚拟网卡 `sing-tun0`（或 `Meta`）。此时会出现两种致命情况：

- **非对称路由（Asymmetric Routing）**：你的 SSH 请求从 `eth0` 进来，但服务器回给你的 SSH 响应包却被拐进了虚拟网卡，甚至被打包发去了代理节点再绕出来。你电脑上的 SSH 客户端收到一个源 IP 对不上的回包，直接丢弃，连接瞬间僵死。
- **反向路径过滤（`rp_filter`）拦截**：即便路由看起来绕得通，Linux 内核为了防范 IP 欺骗，默认可能开启了严格的反向路径过滤（`rp_filter=1`）。内核检查收到的数据包时发现：“你这个包从 `eth0` 进来，但按我现在的路由表，回你的路应该走 `sing-tun0`，来回不是同一张网卡！”于是内核当场把包静默丢弃。
- **`strict_route` 过严**：开启严格路由后，客户端会添加更激进的策略路由规则来兜底所有未标记流量，一旦与云厂商的多网卡配置或容器网桥打架，连正常的策略路由回包都可能被拦截。

### 2. 用 `route_exclude_address` 划出安全区

几乎所有现代内核（包括 sing-box 与 Mihomo）的 TUN 配置都提供 `route_exclude_address` 字段，用来把指定网段排除在 TUN 路由接管之外。在远程服务器上，至少要把以下几类地址放进去：

1. **所有局域网私有网段**：`10.0.0.0/8`、`172.16.0.0/12`、`192.168.0.0/16`，以及链路本地地址 `169.254.0.0/16`（云服务器的元数据服务 `169.254.169.254` 就在这里面，丢了它会导致云主机认证和监控异常）。
2. **你自己的固定管理源 IP**：如果你通过固定公网 IP、公司出口或跳板机连接服务器，务必把那个 IP（例如 `203.0.113.10/32`）写进 `route_exclude_address`。这样哪怕路由表其他部分全乱了，发回你电脑的 SSH 回包依然死死走物理网卡。

### 3. 用策略路由 `ip rule` 根治动态 IP 回包

如果你的电脑是家庭宽带，公网 IP 隔三差五就变，没法把固定 IP 写死在排除列表里，就需要借助 Linux 内核的**策略路由（Policy-Based Routing）**。核心思想是“从哪张网卡进来的连接，或者发自 SSH 22 端口的回包，就强制查原来的主路由表，绕开虚拟网卡”。

在修改之前，先用两条命令摸清你机器当前的路由家底：

```bash
# 查看策略路由规则与优先级（数字越小优先级越高）
ip rule show

# 查看主路由表（记下你的默认网关与物理网卡名，例如 eth0 和 198.51.100.1）
ip route show table main
```

假设你机器的物理网卡是 `eth0`，公网/内网主 IP 是 `198.51.100.20`，默认网关是 `198.51.100.1`。你可以建立一张自定义路由表（比如编号 `100`），并让所有**源地址为 `198.51.100.20`**（即直接发往这台机器 SSH 端口的回包，其源 IP 必然是它）或者**带有特定防火墙标记**的流量直接走表 `100`：

```bash
# 1. 在表 100 中写入通过物理网卡的默认路由
sudo ip route add default via 198.51.100.1 dev eth0 table 100

# 2. 如果代理服务只通过 SSH 22 端口回包，可结合 iptables 打标，
# 或更简单地，检查内核的 rp_filter 是否设为宽松模式（2）
sudo sysctl -w net.ipv4.conf.all.rp_filter=2
sudo sysctl -w net.ipv4.conf.default.rp_filter=2
```

注意：**不要盲目把所有 `from 198.51.100.20` 都无条件导向表 `100`**，因为本机主动发起的外出流量默认源 IP 也可能是它，那样会导致本机流量全都不走 TUN。更精准的做法是用 `iptables` 或 `nftables` 的 `mangle` 表，只给 `sport 22`（或你自定义的 SSH 端口）的 `OUTPUT` 流量打上 `fwmark`（比如 `0x100`），再用一条高优先级 `ip rule add fwmark 0x100 lookup 100 pref 100` 把它送回表 `100`。具体配置因发行版防火墙（`iptables` vs `nftables`）略有差异，且 sing-box 与 Mihomo 新版在 `auto_route: true` 且 `strict_route: false` 时，通常已经内置了基于 `fwmark` 和路由表优先级的保护逻辑。但即便如此，动手前先看一遍 `ip rule show` 心里才真正有底。

### 4. 启动前的“三道救命保险”

在远程服务器上调试 TUN 或任何涉及路由表的改动时，老练的运维一定会做这三件事：

1. **确认带外救援通道可用**：先在浏览器里登录云厂商控制台，确认 **VNC 网页终端**或串行控制台能正常打开并输入密码。这是唯一不依赖公网 IP 路由的救命稻草。
2. **埋下一颗“自动回滚定时炸弹”**：在启动代理服务之前，先用 `systemd-run` 或 `at` 预约一个 3 分钟后自动停止服务的命令。如果启动后 SSH 瞬间失联，你只需要喝口茶等满 3 分钟，服务自动停止、路由表自动恢复，你就能重新连上去复盘；如果一切正常，赶紧把定时任务取消掉即可：

   ```bash
   # 预约 3 分钟后自动停止 sing-box 并恢复直连（以 sing-box 为例）
   sudo systemd-run --on-active=3min --unit=rollback-proxy /usr/bin/systemctl stop sing-box

   # 接着再测试启动
   sudo systemctl start sing-box

   # 如果连得上、一切正常，立刻取消回滚定时器
   sudo systemctl stop rollback-proxy.timer
   ```

3. **保持一个已连接的 SSH 窗口别关**：在第二个终端窗口里测试重启和新建 SSH 连接，第一个窗口留作观察与紧急执行 `systemctl stop` 之用。

## 七、systemd 后台托管、日志运维与资源限制

不管是桌面端自建命令行内核，还是无头服务器长期运行代理，**绝不要用 `nohup`、`screen` 或 `tmux` 凑合托管**。那些方式既无法在机器重启后自动拉起，也无法在进程意外崩溃时自动恢复，更没有像样的日志轮转和内存上限保护。Linux 现代发行版的标准答案是 `systemd`。

### 1. 一份生产级的最小权限服务单元

下面以 Mihomo（原 Clash.Meta）为例（sing-box 的单元文件结构几乎完全一致，可参考另一篇专题教程），展示一份兼顾**开机自启、崩溃拉起、权限最小化与资源限制**的 `/etc/systemd/system/mihomo.service`：

```ini
[Unit]
Description=Mihomo Proxy Daemon
After=network-online.target nss-lookup.target
Wants=network-online.target

[Service]
Type=simple
# 使用独立的非特权系统账号运行，不要直接用 root
User=mihomo
Group=mihomo

# 如果仅使用本地混合端口（不开启 TUN），下面两行 Capabilities 可以整行删除
CapabilityBoundingSet=CAP_NET_ADMIN CAP_NET_BIND_SERVICE
AmbientCapabilities=CAP_NET_ADMIN CAP_NET_BIND_SERVICE

# 工作目录与启动命令（请按实际安装路径调整）
ExecStart=/usr/local/bin/mihomo -d /etc/mihomo
ExecReload=/bin/kill -HUP $MAINPID

# 崩溃自动重启策略与防雪崩冷却
Restart=on-failure
RestartSec=10s
StartLimitIntervalSec=300
StartLimitBurst=5

# 安全沙盒加固
NoNewPrivileges=true
PrivateTmp=true
ProtectSystem=strict
ProtectHome=true
ReadWritePaths=/etc/mihomo

# 资源上限保护（防止小内存服务器被拖垮）
LimitNOFILE=65535
MemoryHigh=256M
MemoryMax=512M
CPUQuota=100%
TasksMax=512

[Install]
WantedBy=multi-user.target
```

在启用这份文件前，记得先创建对应的无登录系统账号并收紧配置目录权限（配置文件里存着你的节点密码或密钥，绝不能设为 `777` 或允许同机其他普通用户读取）：

```bash
sudo useradd --system --no-create-home --shell /usr/sbin/nologin mihomo
sudo mkdir -p /etc/mihomo
sudo chown -R mihomo:mihomo /etc/mihomo
sudo chmod 750 /etc/mihomo
sudo chmod 640 /etc/mihomo/config.yaml
```

**解读几个容易被忽略的加固参数**：
- `MemoryHigh` 与 `MemoryMax`：前者是软限制，内存超过 256MB 时内核会积极回收缓存并轻微限速；后者是硬天花板，万一某次异常导致内存飙到 512MB，系统只会精准杀掉这个代理进程（随后由 `Restart=on-failure` 重新拉起），绝不会波及同机的数据库和业务服务。
- `ProtectSystem=strict` 配合 `ReadWritePaths=/etc/mihomo`：把整个操作系统的文件系统对这个进程挂载为只读，只放行配置目录的写入权限。哪怕代理内核日后爆出未知的远程代码执行漏洞，攻击者也改不动你的 `/etc/passwd` 或 `~/.ssh/authorized_keys`。
- `LimitNOFILE=65535`：代理服务在高并发浏览或 BT/多路复用场景下会同时打开大量套接字连接，Linux 默认的 `1024` 文件描述符上限非常容易撞墙，触发 `too many open files` 报错。

### 2. 用 `journalctl` 高效查日志与防撑爆磁盘

托管给 `systemd` 后，不需要在代理配置里指定输出到某个分散的文本文件，直接让程序往标准输出打日志，`journald` 会自动接管并附带精确时间戳。几条最顺手的排障命令：

```bash
# 实时滚动追踪最新日志（按 Ctrl+C 退出）
sudo journalctl -u mihomo -f

# 查看服务最近一次启动以来的全部报错与警告
sudo journalctl -u mihomo -b -p warning..emerg --no-pager

# 按时间范围检索（例如排查昨晚半夜断线的原因）
sudo journalctl -u mihomo --since "2026-12-16 23:00:00" --until "2026-12-17 02:00:00"

# 查看最近 100 行，并禁用分页直接打印
sudo journalctl -u mihomo -n 100 --no-pager
```

很多人在调试时习惯把代理日志级别改成 `debug`，调完忘了改回 `info` 或 `warning`。在活跃服务器上，`debug` 日志每天能写出几百兆甚至几个 G，日积月累直接把小硬盘的根分区写满。除了调完立刻把日志级别改回 `warning` 或 `info` 外，还建议在 `/etc/systemd/journald.conf.d/size.conf` 里给系统日志加上总体积上限：

```ini
[Journal]
SystemMaxUse=200M
MaxRetentionSec=14day
```

改完后执行 `sudo systemctl restart systemd-journald`，系统会自动清理超出额度的旧日志。你也可以随时用 `journalctl --disk-usage` 看看当前日志占了多少空间。

## 八、网络安全边界：回环监听、防火墙与远程面板端口转发

Linux 的开放性让代理配置极其灵活，但也让安全边界变得格外敏感。运维圈里每隔一段时间就会有人因为把代理端口不小心暴露在公网上，结果不到半小时就被全网扫描器发现，沦为免费开放代理（Open Proxy），轻则套餐流量一夜归零，重则收到云厂商的滥用警告甚至封号停机。

### 1. 铁律：默认死守 `127.0.0.1`

无论是代理数据端口（如 `7890`、`7897`、`1080`），还是外部控制面板接口（如 `9090`），在配置文件中**必须默认绑定在 `127.0.0.1`（或 `::1`）**，绝对不要为了省事随便写成 `0.0.0.0` 或开启 `allow-lan: true`。

每次修改完配置重启服务后，养成顺手用 `ss` 命令审计一次监听地址的好习惯：

```bash
ss -tulpn | grep -E '7890|9090|2017'
```

看到 `Local Address:Port` 一列写着 **`127.0.0.1:7890`** 才算安心；如果看到 **`0.0.0.0:7890`** 或 **`*:7890`**，而这台机器又带有公网 IP，立刻回头改配置！

### 2. 局域网共享与防火墙最小放行

如果是放在家里的 Linux 桌面机、树莓派或局域网软路由，确实想让同一 Wi-Fi 下的手机、游戏机或电视借用它的代理，此时可以开启允许局域网连接，但**必须配合防火墙做源网段白名单限制**，千万不要直接把整个防火墙关掉，也切忌在咖啡馆、机场、酒店等公共无线网络下开启共享。

- **Ubuntu / Debian（`ufw`）**：仅放行你家里的局域网段（假设为 `192.168.1.0/24`）：
  ```bash
  sudo ufw allow from 192.168.1.0/24 to any port 7890 proto tcp
  sudo ufw allow from 192.168.1.0/24 to any port 7890 proto udp
  ```
- **Fedora / RHEL（`firewalld`）**：使用富规则（Rich Rule）精准放行并持久化：
  ```bash
  sudo firewall-cmd --permanent --add-rich-rule='rule family="ipv4" source address="192.168.1.0/24" port protocol="tcp" port="7890" accept'
  sudo firewall-cmd --permanent --add-rich-rule='rule family="ipv4" source address="192.168.1.0/24" port protocol="udp" port="7890" accept'
  sudo firewall-cmd --reload
  ```

### 3. 远程管理面板的正确打开方式：SSH 端口转发

你在无头服务器上跑着 Mihomo 或 sing-box，想在自己笔记本的浏览器里打开网页控制面板切节点、看流量曲线。**千万不要在云厂商安全组里把 `9090` 端口对公网开放**！一来控制接口默认走的是明文 HTTP，你的访问密钥和浏览连接记录在公网上等于裸奔；二来一旦接口权限配置有疏漏，别人直接就能篡改你的节点、读取订阅信息甚至切换出站规则。

最优雅、零额外公网暴露的做法是 **SSH 本地端口转发（Local Port Forwarding）**。服务器端的控制接口依然死死绑定在 `127.0.0.1:9090`，并设好一段高强度随机 `secret`；在你自己的本地电脑终端里运行下面这条命令：

```bash
# 把远程服务器的 127.0.0.1:9090 映射到本地电脑的 127.0.0.1:19090
# -N 表示不执行远程命令，仅做端口转发；-f 可选，表示在后台运行
ssh -N -L 127.0.0.1:19090:127.0.0.1:9090 user@server.example.com
```

注意 `-L` 后面的第一段也加上了 `127.0.0.1:`，这样你本地电脑上映射出来的 `19090` 端口同样只允许你自己访问。接着打开你本地电脑的浏览器，访问你的控制面板页面（如本地静态部署的 Metacubexd 或 Yacd），后端地址填入 `http://127.0.0.1:19090`，填上配置里的 `secret`，所有流量都会悄悄走加密的 SSH 隧道安全抵达服务器。用完后按 `Ctrl+C` 关掉终端，隧道立刻销毁，公网上不留任何痕迹。

同样的思路也完全适用于 **v2rayA**（转发 `2017` 端口），甚至适用于你临时想把远程服务器的 `7890` 代理端口借回本地电脑使用。如果你需要通过跳板机才能连上内网服务器，直接加上 `-J jump@bastion.example.com` 即可穿透。

## 九、WSL2、DNS 协同与高频故障速查表

除了纯物理机和云服务器，越来越多开发者在 Windows 11 上通过 **WSL2** 运行日常的 Linux 开发环境，同时 Linux 桌面开启虚拟网卡后的域名解析冲突也是高频痛点。这里把这两块收尾讲清楚。

### 1. WSL2 的两种网络连通姿势

- **镜像网络模式（Mirrored，推荐）**：在较新版本的 Windows 11（22H2 及以上）与新版 WSL 中，在 Windows 用户目录（`C:\Users\你的用户名\`）下新建或编辑 `.wslconfig`：
  ```ini
  [wsl2]
  networkingMode=mirrored
  dnsTunneling=true
  autoProxy=true
  ```
  在 PowerShell 中执行 `wsl --shutdown` 重启子系统后，WSL2 会直接与宿主机共享回环网络，在 WSL2 内部可以直接用 `127.0.0.1:7890` 访问 Windows 上的代理客户端，甚至自动继承宿主机的系统代理变量，彻底告别翻找动态网关 IP 和折腾 Windows 防火墙的烦恼。
- **传统 NAT 模式**：如果你还在使用较旧的 Windows 10 或未开启镜像模式，WSL2 位于独立的虚拟子网中。此时你必须在 Windows 宿主机客户端里开启“允许局域网连接”，在 Windows 防火墙中放行来自 WSL2 虚拟网卡的 `7890` 端口，并在 WSL2 内部通过宿主机网关 IP 访问：
  ```bash
  # 在传统 NAT 模式下动态获取宿主机 IP 并设置代理
  export HOST_IP=$(ip route show | awk '/default/ {print $3}')
  export http_proxy="http://${HOST_IP}:7890"
  export https_proxy="http://${HOST_IP}:7890"
  ```

### 2. DNS 协同：`systemd-resolved` 与 `NetworkManager`

开启 TUN 模式后，最常见的诡异现象是“延迟测试全是绿的、直接 `ping` 某个 IP 也通，但打开任何网页都提示找不到服务器”。这八成是本地域名解析发生了抢占或死循环。

现代 Ubuntu、Fedora 与部分 Arch 配置默认使用 `systemd-resolved` 作为本地存根解析器，`/etc/resolv.conf` 是一个指向 `/run/systemd/resolve/stub-resolv.conf` 的软链接，里面的内容只有一行 `nameserver 127.0.0.53`。排查时按这三步走：

1. 运行 `ls -l /etc/resolv.conf` 和 `cat /etc/resolv.conf`，确认它没有被某个异常退出的旧代理软件改成了一个已经失效的静态地址（如 `198.18.0.2`）。
2. 运行 `resolvectl status`，查看当前物理网卡和虚拟网卡各自被分配了什么上游 DNS 服务器，以及是否存在 `DNS Domain: ~.`（它表示把所有域名查询都强制路由到该接口）。
3. 如果你开启了代理内核的 `fake-ip` 模式，注意检查 `fake-ip` 网段（通常为 `198.18.0.0/15`）是否与公司内网 VPN 冲突。用 `dig example.com` 观察返回的是真实 IP 还是 `198.18.x.x`，就能立刻判断解析究竟有没有经过代理内核。

### 3. 高频故障快速排查表

| 常见现象 | 高概率原因 | 建议处理步骤 |
| :--- | :--- | :--- |
| 浏览器可访问但终端命令无响应 | 仅开启了桌面系统代理，未导出终端环境变量 | 在当前终端执行 `proxy_on`，或改用 TUN 虚拟网卡模式统一接管 |
| 执行 `sudo apt` / `sudo curl` 不走代理 | `sudo` 默认 `env_reset` 清空了环境变量 | 在 `/etc/apt/apt.conf.d/95proxies` 写入配置，或用 `sudo -E` 临时保留 |
| `git clone` 的 SSH 仓库一直超时 | SSH 协议不读取 `http_proxy` 变量 | 在 `~/.ssh/config` 中为目标域名配置 `ProxyCommand nc -X connect` |
| `docker pull` 依然直连或超时 | 后台 `dockerd` 守护进程不读取 Shell 环境 | 用 `sudo systemctl edit docker.service` 注入代理变量并重载重启 |
| `docker build` 里下载依赖失败 | `dockerd` 代理不传递给构建阶段，或填了 `127.0.0.1` | 改用 `~/.docker/config.json`（填网桥 IP）或 `--build-arg` 配合 `--network=host` |
| `pip` 报 `Missing dependencies for SOCKS support` | 环境变量指向了 `socks5h://` 但未装 `PySocks` | 将 `pip` 的代理改为 `http://127.0.0.1:7890` |
| 开启 TUN 提示权限不足 | 普通用户无 `CAP_NET_ADMIN` 能力 | 桌面端安装服务模式；命令行通过 `systemd` 单元授予对应 Capabilities |
| Fedora 下 `systemd` 启动代理报 `Permission denied` | SELinux 拦截了 `/usr/local/bin` 下的非标准二进制 | 用 `restorecon -v` 修复文件上下文，或检查 `journalctl` 中的 AVC 拒绝日志 |
| 桌面端异常退出后全机无法上网 | 崩溃前未清理系统代理配置或残留路由 | 在桌面网络设置中把代理改回“已禁用”，必要时重启 `NetworkManager` |
| 远程服务器一开 TUN 就 SSH 失联 | 非对称路由、未排除管理 IP 或 `rp_filter` 拦截 | 等定时回滚触发或进云厂商 VNC 停掉服务，补充 `route_exclude_address` 与策略路由 |

最后提一个不起眼但极省心的习惯：把你自己打磨好的 `~/.bashrc` 代理函数、`/etc/systemd/system/*.service` 单元文件、`~/.ssh/config` 转发片段以及覆写规则放进一个**私有的**备份目录（**注意剥离里面的订阅 Token 和节点密码**）。下次重装系统、升级发行版或者新开一台开发机，几分钟就能把整套顺手的网络环境原样复原，不用再把今天的坑重新踩一遍。

如果你在配置过程中遇到端口被占用、DNS 解析异常或订阅拉取失败，可以前往 [故障排查中心](/troubleshooting/) 检索详细方案。准备动手部署纯命令行核心的读者，请继续阅读 [sing-box 客户端教程](/articles/sing-box-client-tutorial/)；你也可以访问 [使用教程中心](/tutorials/)，或查看 [Android 客户端](/clients/android/) 与 [iOS 客户端](/clients/ios/) 板块完善多端布局。
