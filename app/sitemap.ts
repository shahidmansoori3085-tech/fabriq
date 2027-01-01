import type { MetadataRoute } from "next";
import { GUIDES } from "@/lib/guides";
import { familyPages } from "@/lib/guide-families";
import { SITE_PHOTO, SITE_URL } from "@/lib/site";

// The pages people should find on Google: the app, the quotation maker (founder
// 2026-11-30), what FabriQ does (2026-12-01) and the privacy page. /admin is kept out (robots.ts).
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = SITE_URL;
  const photo = `${base}${SITE_PHOTO.path}`;
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1, images: [photo] },
    { url: `${base}/features`, changeFrequency: "monthly", priority: 0.9, images: [photo] },
    { url: `${base}/quote`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/guides`, changeFrequency: "monthly", priority: 0.7 },
    ...GUIDES.map((g) => ({ url: `${base}/${g.slug}`, changeFrequency: "monthly" as const, priority: 0.9 })),
    ...(await familyPages()).map((g) => ({ url: `${base}/${g.slug}`, changeFrequency: "monthly" as const, priority: g.slug.includes("/") ? 0.6 : 0.8 })),
    { url: `${base}/studio`, changeFrequency: "monthly", priority: 0.5 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
