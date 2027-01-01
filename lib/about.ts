/**
 * What FabriQ is, said once (founder 2027-01-01: "AI apan ko kese dhundhega aur kese suggest karega").
 * Asked about FabriQ, Bing's AI described a factory-floor software of the same name, and Google's AI
 * had to go by other people's posts. So the facts stand in one place, and the page, the data for
 * search engines and llms.txt all read them from here. Only what the app does today; no praise.
 */
import type { Guide } from "@/lib/guides";
import { SITE_PHOTO_LD, SITE_URL } from "@/lib/site";

export const ABOUT: Guide = {
  slug: "what-is-fabriq", label: "What is FabriQ", sub: "What it does, who it is for, what it costs",
  title: "What is FabriQ? Free app for aluminium window, door and partition fabricators",
  description: "FabriQ (fabriqapp.in) is a free app for aluminium fabricators in India. It turns window, door and partition sizes into a material list, cutting sheet, glass order, costing and quotation PDF.",
};
export const INSTAGRAM = "https://www.instagram.com/fabriq.app/";

/** one sentence that can be quoted alone */
export const WHAT = "FabriQ is a free app for aluminium fabricators in India that turns window, door and partition sizes into a material list, cutting sheet, glass order, job costing and quotation PDF.";
/** there is other software with this name */
export const NOT_THE_OTHER = "FabriQ for aluminium fabricators is at fabriqapp.in. It is not the factory-floor management software of the same name, and not a fabric or textile app.";

export const FACTS: [string, string][] = [
  ["Made for", "Shops in India that make aluminium windows, doors and partitions"],
  ["Price", "Free"],
  ["Runs on", "Android phone, iPhone and computer, in the browser at fabriqapp.in"],
  ["Install", "Not needed. It can be added to the home screen"],
  ["Without internet", "Works after it has been opened once"],
  ["Login", "Mobile number and SMS code. The app can be tried once without login"],
  ["Language", "Questions in simple Hinglish, lists and PDFs in English"],
  ["Units", "Feet, inch-sut and mm"],
  ["Pipe lengths", "12, 15 and 16 ft"],
];

export const ORG_ID = `${SITE_URL}/#fabriq`;
export const ORG_LD = {
  "@context": "https://schema.org", "@type": "Organization", "@id": ORG_ID, name: "FabriQ", alternateName: "FabriQ App", url: `${SITE_URL}/`,
  description: WHAT, disambiguatingDescription: NOT_THE_OTHER, logo: SITE_PHOTO_LD, areaServed: { "@type": "Country", name: "India" }, sameAs: [INSTAGRAM],
};
/** no ratings: there are none to show yet */
export const appLd = (description: string) => ({
  "@context": "https://schema.org", "@type": "SoftwareApplication", "@id": `${SITE_URL}/#app`, name: "FabriQ", applicationCategory: "BusinessApplication", operatingSystem: "Web, Android, iOS, Windows",
  url: `${SITE_URL}/`, description, inLanguage: ["en-IN", "hi-IN"], offers: { "@type": "Offer", price: "0", priceCurrency: "INR" }, image: SITE_PHOTO_LD, publisher: { "@id": ORG_ID },
});
