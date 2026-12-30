/** The public address of FabriQ: share previews, Google's site name, robots and the sitemap.
 *  fabriqapp.in since 2026-12-29. The old address (app-six-lilac-20.vercel.app) stays open and is NOT
 *  redirected: work saved on a phone belongs to the address it was made on. */
export const SITE_URL = "https://fabriqapp.in";

/** The picture Google may show beside FabriQ: real screens of the app (founder 2026-12-30: no photo on
 *  Google). Not the share preview: that stays the F logo he chose for WhatsApp (app/opengraph-image.png). */
export const SITE_PHOTO = { path: "/fabriq-app-screens.jpg", width: 1600, height: 1200, alt: "FabriQ on the phone: job costing, aluminium material list and a quotation for windows" };
export const SITE_PHOTO_LD = { "@type": "ImageObject", url: `${SITE_URL}${SITE_PHOTO.path}`, width: SITE_PHOTO.width, height: SITE_PHOTO.height, caption: SITE_PHOTO.alt };
