import type { Metadata } from "next";

// the shops list is never shown in search results
export const metadata: Metadata = { title: "Shops — FabriQ", robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return children;
}
