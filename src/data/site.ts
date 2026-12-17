export const SITE = {
  name: '机场洞察',
  englishName: 'Jichang Dongcha',
  domain: 'jichangdongcha.blog',
  url: 'https://jichangdongcha.blog',
  locale: 'zh-CN',
  homeTitle: '2026–2027年机场推荐：机场品牌评测、线路分析与客户端指南｜机场洞察',
  homeH1: '2026–2027年机场推荐',
  homeDescription:
    '机场洞察整理2026–2027年机场推荐与梯子推荐内容，涵盖机场品牌评测、套餐对比、中转机场、BGP机场、直连机场、原生IP、家宽IP、SS、SSR、V2Ray、Trojan，以及Windows、Mac、Android、iOS和Linux客户端教程，帮助用户了解机场服务、线路和客户端之间的差异。',
  defaultOgImage: '/og-default.svg',
  indexNowKey: 'c4e7b2a91d6f48039b5e2c7a1f8d3e60',
  established: '2026',
  lastUpdated: '2026-12-17',
  tagline: '面向中文读者的网络中转与代理服务观察站',
  disclosureShort:
    '本站部分品牌链接为合作推广入口。展示顺序区分于客观性能实测；所有未获公开核验的线路、协议、速率与IP参数均明确标注为「待核验」，不构成对绝对速度或永久可用性的承诺。',
} as const;

export const CATEGORY_META: Record<
  string,
  { label: string; hubUrl: string; accent: 'lake' | 'sunset'; code: string }
> = {
  pillar: { label: '核心支柱', hubUrl: '/recommendations/', accent: 'sunset', code: 'SEC-A' },
  reviews: { label: '品牌评测', hubUrl: '/airports/', accent: 'sunset', code: 'SEC-B' },
  routes: { label: '线路图鉴', hubUrl: '/routes/', accent: 'lake', code: 'SEC-C' },
  'ip-types': { label: 'IP类型', hubUrl: '/ip-types/', accent: 'lake', code: 'SEC-D' },
  protocols: { label: '协议百科', hubUrl: '/protocols/', accent: 'lake', code: 'SEC-E' },
  windows: { label: 'Windows', hubUrl: '/clients/windows/', accent: 'sunset', code: 'SEC-F1' },
  mac: { label: 'Mac', hubUrl: '/clients/mac/', accent: 'lake', code: 'SEC-F2' },
  android: { label: 'Android', hubUrl: '/clients/android/', accent: 'lake', code: 'SEC-F3' },
  ios: { label: 'iOS', hubUrl: '/clients/ios/', accent: 'sunset', code: 'SEC-F4' },
  linux: { label: 'Linux', hubUrl: '/clients/linux/', accent: 'lake', code: 'SEC-F5' },
  troubleshooting: { label: '使用与排障', hubUrl: '/troubleshooting/', accent: 'sunset', code: 'SEC-G' },
};
