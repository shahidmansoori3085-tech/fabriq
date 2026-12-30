import type { MetadataRoute } from "next";
import { SITE_PHOTO, SITE_URL } from "@/lib/site";

// The pages people should find on Google: the app, the quotation maker (founder
// 2026-11-30), what FabriQ does (2026-12-01) and the privacy page. /admin is kept out (robots.ts).
export default function sitemap(): MetadataRoute.Sitemap {
  const base = SITE_URL;
  const photo = `${base}${SITE_PHOTO.path}`;
  return [
    { url: `${base}/`, changeFrequency: "weekly", priority: 1, images: [photo] },
    { url: `${base}/features`, changeFrequency: "monthly", priority: 0.9, images: [photo] },
    { url: `${base}/quote`, changeFrequency: "weekly", priority: 0.8 },
    { url: `${base}/privacy`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
