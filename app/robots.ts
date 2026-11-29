import type { MetadataRoute } from "next";

// Lets Google read the app and points it to the sitemap (founder 2026-11-29: Google Search Console).
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin"] },
    sitemap: "https://app-six-lilac-20.vercel.app/sitemap.xml",
  };
}
