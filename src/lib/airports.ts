export interface AirportPackage {
  id: string;
  name: string;
  price: string;
  price_numeric: number;
  monthly_equivalent: number | null;
  currency: string;
  billing_type: '月付' | '年付' | '一次性套餐' | string;
  traffic: string;
  traffic_gb: number | null;
  traffic_period: string;
  device_limit: string;
  route_info: string;
  notes: string;
  source: string;
  last_verified: string;
  recommended: boolean;
  status: 'active' | 'archived' | string;
}

export interface AirportBrand {
  slug: string;
  name: string;
  archive_code: string;
  logo: string;
  tagline: string;
  description: string;
  official_url: string;
  register_url: string;
  promo_code?: string;
  pricing: string;
  packages: AirportPackage[];
  traffic: string;
  traffic_period: string;
  billing_type: string[];
  route_type: string[];
  protocols: string[];
  clients: string[];
  ip_type: string[];
  advantages: string[];
  limitations: string[];
  audience: string[];
  source: string;
  verification_status: string;
  last_verified: string;
  updated_at: string;
  display_order: number;
  promotion_status: string;
  promotion_note: string;
  ranking_reason: string;
  cta_enabled: boolean;
  review_slug: string;
}

const brandModules = import.meta.glob<{ default: AirportBrand }>('../data/airports/*.json', {
  eager: true,
});

export function getAllAirports(): AirportBrand[] {
  return Object.values(brandModules)
    .map((mod) => mod.default ?? (mod as unknown as AirportBrand))
    .sort((a, b) => a.display_order - b.display_order);
}

export function getAirportBySlug(slug: string): AirportBrand | undefined {
  return getAllAirports().find((b) => b.slug === slug);
}

export interface FlattenedPackage extends AirportPackage {
  brand_slug: string;
  brand_name: string;
  brand_code: string;
  brand_url: string;
  promo_code?: string;
  unit_price_gb: number | null;
  display_order: number;
}

export function getAllPackages(): FlattenedPackage[] {
  const rows: FlattenedPackage[] = [];
  for (const brand of getAllAirports()) {
    for (const pkg of brand.packages) {
      if (pkg.status !== 'active') continue;
      let unit: number | null = null;
      if (pkg.traffic_gb && pkg.traffic_gb > 0) {
        if (pkg.billing_type === '年付' && pkg.monthly_equivalent) {
          unit = Number((pkg.monthly_equivalent / pkg.traffic_gb).toFixed(3));
        } else {
          unit = Number((pkg.price_numeric / pkg.traffic_gb).toFixed(3));
        }
      }
      rows.push({
        ...pkg,
        brand_slug: brand.slug,
        brand_name: brand.name,
        brand_code: brand.archive_code,
        brand_url: brand.register_url,
        promo_code: brand.promo_code,
        unit_price_gb: unit,
        display_order: brand.display_order,
      });
    }
  }
  return rows;
}

export function getDatabaseStats() {
  const brands = getAllAirports();
  const pkgs = getAllPackages();
  const monthlyPrices = pkgs
    .filter((p) => p.billing_type === '月付')
    .map((p) => p.price_numeric);
  const annualPrices = pkgs
    .filter((p) => p.billing_type === '年付')
    .map((p) => p.price_numeric);
  const onetimePkgs = pkgs.filter((p) => p.billing_type === '一次性套餐');
  const maxMonthlyGb = Math.max(
    ...pkgs.filter((p) => p.billing_type === '月付' && p.traffic_gb).map((p) => p.traffic_gb ?? 0),
    0
  );
  return {
    brandCount: brands.length,
    packageCount: pkgs.length,
    minMonthlyPrice: monthlyPrices.length ? Math.min(...monthlyPrices) : null,
    minAnnualPrice: annualPrices.length ? Math.min(...annualPrices) : null,
    onetimeCount: onetimePkgs.length,
    maxMonthlyGb,
    lastVerified: brands.map((b) => b.last_verified).sort().reverse()[0] ?? '2026-12-17',
  };
}
