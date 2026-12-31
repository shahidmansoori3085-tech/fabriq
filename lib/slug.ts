/** A customer's or job's name as part of a file name: "sharma-ji-2nd-floor", "शर्मा-जी". A name in
 *  Hindi letters used to vanish, and every such PDF came out under the same name. */
export const fileSlug = (name: string): string =>
  name.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, "-").replace(/^-|-$/g, "").slice(0, 40);
