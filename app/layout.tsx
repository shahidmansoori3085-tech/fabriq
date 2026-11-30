import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { CloudAutoSync } from "@/components/cloud";

const DESCRIPTION =
  "Enter window, door and partition sizes — get the pipes to buy, glass sizes and a cutting sheet instantly.";

export const metadata: Metadata = {
  // absolute links for the share preview (WhatsApp, Instagram) and its image
  metadataBase: new URL("https://app-six-lilac-20.vercel.app"),
  title: "FabriQ — Aluminium material list & cutting sheet",
  description: DESCRIPTION,
  applicationName: "FabriQ",
  // what fabricators type into Google (founder 2026-11-29)
  keywords: ["aluminium window material calculator", "aluminium window cutting sheet", "domal window", "sliding window material list",
    "aluminium fabrication app", "window cutting size calculator", "aluminium section cutting", "FabriQ"],
  openGraph: {
    type: "website",
    // one name everywhere, so Google shows "FabriQ" above the link instead of the host
    // ("Vercel") — founder 2026-11-30
    siteName: "FabriQ",
    title: "FabriQ — Size daalo, material list turant",
    description: DESCRIPTION,
  },
};

/** schema.org WebSite: what Google shows as the site's name in search */
const SITE_NAME = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  name: "FabriQ",
  alternateName: ["FabriQ App", "FabriQ aluminium"],
  url: "https://app-six-lilac-20.vercel.app/",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#ffffff",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-IN" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        {/* Google's site name: the name of this website, said the way Google reads it */}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_NAME) }} />
        {children}
        {/* visitor counts in Vercel → Analytics (no cookies, nothing personal) */}
        <Analytics />
        {/* save online in the background once the shop has logged in (off until cloud is set up) */}
        <CloudAutoSync />
      </body>
    </html>
  );
}
