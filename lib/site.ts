/** The public address of FabriQ: share previews, Google's site name, robots and the sitemap.
 *  fabriqapp.in since 2026-12-29. The old address (app-six-lilac-20.vercel.app) stays open and is NOT
 *  redirected: work saved on a phone belongs to the address it was made on. */
export const SITE_URL = "https://fabriqapp.in";

/** The picture Google may show beside FabriQ: the F logo, the same one as in the WhatsApp share preview
 *  (founder 2026-12-30: the logo, not screens of the app). */
export const SITE_PHOTO = { path: "/fabriq-logo.png", width: 1200, height: 630, alt: "FabriQ logo" };
export const SITE_PHOTO_LD = { "@type": "ImageObject", url: `${SITE_URL}${SITE_PHOTO.path}`, width: SITE_PHOTO.width, height: SITE_PHOTO.height, caption: SITE_PHOTO.alt };
