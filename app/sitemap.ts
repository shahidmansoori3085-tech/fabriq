import type { MetadataRoute } from "next";

// The one page people should find on Google.
export default function sitemap(): MetadataRoute.Sitemap {
  return [{ url: "https://app-six-lilac-20.vercel.app/", changeFrequency: "weekly", priority: 1 }];
}
