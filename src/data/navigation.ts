export interface NavChild {
  label: string;
  href: string;
  note?: string;
}

export interface NavItem {
  label: string;
  href: string;
  children?: NavChild[];
}

export const PRIMARY_NAV: NavItem[] = [
  { label: '首页', href: '/' },
  {
    label: '机场推荐',
    href: '/recommendations/',
    children: [
      { label: '2026–2027年机场推荐', href: '/recommendations/', note: '年度总览与筛选框架' },
      { label: '2026–2027年梯子推荐', href: '/recommendations/tizi/', note: '多设备与日常场景专题' },
      { label: '机场选购指南', href: '/recommendations/buying-guide/', note: '预算、计费与核验清单' },
      { label: '机场品牌对比', href: '/recommendations/compare/', note: '首批品牌横向参数矩阵' },
      { label: '机场套餐指南', href: '/articles/airport-plans-pricing-traffic-guide/', note: '价格与流量计费深析' },
    ],
  },
  {
    label: '机场排行榜',
    href: '/rankings/',
    children: [
      { label: '综合推荐', href: '/rankings/', note: '推广序列与核验说明' },
      { label: '稳定性评估', href: '/rankings/#stability', note: '架构与风险评估维度' },
      { label: '月付机场', href: '/rankings/monthly/', note: '按月灵活续费榜单' },
      { label: '年付机场', href: '/rankings/annual/', note: '百元内长期小包专题' },
      { label: '中转 / BGP / 直连机场', href: '/rankings/routes/', note: '按底层线路核验归类' },
    ],
  },
  {
    label: '品牌数据库',
    href: '/airports/',
    children: [
      { label: '全部品牌', href: '/airports/', note: '可扩展档案索引库' },
      { label: '品牌档案', href: '/airports/#archive-index', note: '按建档编号检索' },
      { label: '品牌评测', href: '/articles/?category=reviews', note: '独立深度评测文章' },
      { label: '品牌对比', href: '/recommendations/compare/', note: '多品牌并排对照' },
    ],
  },
  {
    label: '套餐研究',
    href: '/packages/',
    children: [
      { label: '全部套餐与价格对比', href: '/packages/', note: '单价与流量交互筛选' },
      { label: '月付套餐', href: '/packages/monthly/', note: '15–200元/月梯度' },
      { label: '年付套餐', href: '/packages/annual/', note: '年付折合月均对照' },
      { label: '一次性套餐', href: '/packages/onetime/', note: '不限时按量备用包' },
      { label: '流量计费比较', href: '/packages/#traffic-matrix', note: '折前每GB成本测算' },
    ],
  },
  {
    label: '线路图鉴',
    href: '/routes/',
    children: [
      { label: '线路总览图鉴', href: '/routes/', note: '拓扑路径对比图谱' },
      { label: '中转线路', href: '/articles/relay-airport-guide/' },
      { label: 'BGP线路', href: '/articles/bgp-airport-guide/' },
      { label: '直连线路', href: '/articles/direct-airport-guide/' },
      { label: 'IPLC 与 IEPL', href: '/articles/iplc-vs-iepl-routes/' },
    ],
  },
  {
    label: 'IP类型',
    href: '/ip-types/',
    children: [
      { label: 'IP类型图解总览', href: '/ip-types/' },
      { label: '原生IP', href: '/articles/native-ip-airport-guide/' },
      { label: '家宽IP', href: '/articles/home-broadband-ip-airport-guide/' },
      { label: '住宅IP', href: '/articles/residential-ip-airport-guide/' },
      { label: '机房IP与家宽区别', href: '/articles/home-ip-vs-datacenter-ip/' },
    ],
  },
  {
    label: '协议百科',
    href: '/protocols/',
    children: [
      { label: '协议对比矩阵', href: '/protocols/' },
      { label: 'SS (Shadowsocks)', href: '/articles/shadowsocks-ss-airport-guide/' },
      { label: 'SSR (ShadowsocksR)', href: '/articles/shadowsocksr-ssr-airport-guide/' },
      { label: 'V2Ray / VMess', href: '/articles/v2ray-airport-guide/' },
      { label: 'VLESS', href: '/articles/vless-protocol-guide/' },
      { label: 'Trojan', href: '/articles/trojan-airport-guide/' },
      { label: 'sing-box', href: '/articles/sing-box-complete-guide/' },
    ],
  },
  {
    label: '客户端中心',
    href: '/clients/',
    children: [
      { label: '多平台总览', href: '/clients/' },
      { label: 'Windows 客户端', href: '/clients/windows/' },
      { label: 'Mac 客户端', href: '/clients/mac/' },
      { label: 'Android 客户端', href: '/clients/android/' },
      { label: 'iOS 客户端', href: '/clients/ios/' },
      { label: 'Linux 客户端', href: '/clients/linux/' },
    ],
  },
  {
    label: '使用教程',
    href: '/tutorials/',
    children: [
      { label: '教程索引中心', href: '/tutorials/' },
      { label: 'Clash Verge', href: '/articles/clash-verge-tutorial/' },
      { label: 'Clash Meta', href: '/articles/clash-meta-tutorial/' },
      { label: 'Clash for Windows', href: '/articles/clash-for-windows-compatibility-guide/' },
      { label: 'V2RayN', href: '/articles/v2rayn-airport-tutorial/' },
      { label: 'Shadowrocket 小火箭', href: '/articles/shadowrocket-tutorial/' },
      { label: 'Quantumult X', href: '/articles/quantumult-x-tutorial/' },
      { label: 'Stash', href: '/articles/stash-tutorial/' },
      { label: 'v2rayNG', href: '/articles/v2rayng-tutorial/' },
    ],
  },
  {
    label: '故障排查',
    href: '/troubleshooting/',
    children: [
      { label: '故障排查中心', href: '/troubleshooting/' },
      { label: '机场订阅导入教程', href: '/articles/airport-subscription-import-guide/' },
      { label: 'Clash订阅导入教程', href: '/articles/clash-subscription-import-tutorial/' },
      { label: '小火箭订阅导入教程', href: '/articles/shadowrocket-subscription-import-tutorial/' },
      { label: '机场连接失败排查', href: '/articles/airport-connection-failed-troubleshooting/' },
      { label: '机场订阅失效排查', href: '/articles/airport-subscription-expired-troubleshooting/' },
    ],
  },
];

export const FOOTER_COLUMNS = [
  {
    heading: '核心专题与排行',
    links: [
      { label: '2026–2027年机场推荐', href: '/recommendations/' },
      { label: '2026–2027年梯子推荐', href: '/recommendations/tizi/' },
      { label: '机场排行榜', href: '/rankings/' },
      { label: '机场品牌数据库', href: '/airports/' },
      { label: '机场品牌对比', href: '/recommendations/compare/' },
      { label: '套餐研究中心', href: '/packages/' },
    ],
  },
  {
    heading: '技术图鉴与百科',
    links: [
      { label: '线路图鉴（中转/BGP/直连）', href: '/routes/' },
      { label: 'IP类型知识图解', href: '/ip-types/' },
      { label: '代理协议百科', href: '/protocols/' },
      { label: '多平台客户端中心', href: '/clients/' },
      { label: '客户端使用教程', href: '/tutorials/' },
      { label: '订阅与故障排查', href: '/troubleshooting/' },
    ],
  },
  {
    heading: '观测站与网站政策',
    links: [
      { label: '全站搜索（Ctrl+K）', href: '/search/' },
      { label: '资料核验中心', href: '/verification/' },
      { label: '关于机场洞察', href: '/about/' },
      { label: '编辑与评测方法论', href: '/editorial-policy/' },
      { label: '合作推广披露', href: '/disclosure/' },
      { label: '隐私政策', href: '/privacy/' },
      { label: '免责声明', href: '/disclaimer/' },
      { label: 'XML 站点地图', href: '/sitemap.xml' },
    ],
  },
];
