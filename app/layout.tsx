import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import { CloudAutoSync } from "@/components/cloud";
import { LoginGate } from "@/components/login-gate";
import { cloudOn } from "@/lib/cloud/client";
import { ORG_ID, ORG_LD } from "@/lib/about";
import { SITE_PHOTO_LD, SITE_URL } from "@/lib/site";

/** Before the first paint: a phone that is not logged in sees the login screen, never a flash of the app.
 *  Same rule as components/login-gate.tsx (the three app pages; /features and /privacy stay open). */
const GATE = `(function(){try{var p=location.pathname;if((p==='/'||p==='/quote'||p==='/studio')&&localStorage.getItem('fabriq_in')!=='1'&&sessionStorage.getItem('fabriq_pass')!=='1')document.documentElement.classList.add('fq-gate')}catch(e){}})()`;

/** what people type into Google comes first after the name (founder 2027-01-01) */
const TITLE = "FabriQ: Aluminium Window Material Calculator, Cutting List & Quotation App";
const DESCRIPTION =
  "Free aluminium window calculator: enter window, door or partition sizes and get the material list, cutting sheet, glass sizes, costing and quotation PDF.";

export const metadata: Metadata = {
  // absolute links for the share preview (WhatsApp, Instagram) and its image
  metadataBase: new URL(SITE_URL),
  title: TITLE,
  description: DESCRIPTION,
  applicationName: "FabriQ",
  // every page names its fabriqapp.in address as the real one, also when opened on the old
  // address: Google then keeps one result instead of two ("./" = this page's own path)
  alternates: { canonical: "./" },
  // lets Google show a full-size photo beside the result
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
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
  url: `${SITE_URL}/`,
  image: SITE_PHOTO_LD,
  publisher: { "@id": ORG_ID },
};

/** the first page and the photo that stands for it */
const HOME_PAGE = {
  "@context": "https://schema.org",
  "@type": "WebPage",
  "@id": `${SITE_URL}/#page`,
  url: `${SITE_URL}/`,
  name: TITLE,
  primaryImageOfPage: SITE_PHOTO_LD,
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
    <html lang="en-IN" className="h-full antialiased" suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        {cloudOn() && <script dangerouslySetInnerHTML={{ __html: GATE }} />}
        {/* Google's site name: the name of this website, said the way Google reads it */}
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([SITE_NAME, HOME_PAGE, ORG_LD]) }} />
        {children}
        <LoginGate />
        {/* visitor counts in Vercel → Analytics (no cookies, nothing personal) */}
        <Analytics />
        {/* save online in the background once the shop has logged in (off until cloud is set up) */}
        <CloudAutoSync />
      </body>
    </html>
  );
}
