/**
 * The fabricator's own shop details — printed on the supplier order and the
 * workshop sheet. Stored on the device only; there is no account.
 */
export interface ShopProfile {
  name: string;
  phone?: string;
  address?: string;
  gstin?: string;
  /** where the customer pays: printed on the quotation when filled */
  bank?: { holder?: string; bankName?: string; account?: string; ifsc?: string; upi?: string };
  tagline?: string;
  /** Sliding windows with 3 or 4 glass shutters: "half" = every shutter is
   *  half the window (default, opens half); "equal" = they share the width. */
  shutterSplit?: "half" | "equal";
}

const KEY = "fabriq_shop";

export function loadShop(): ShopProfile {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || "{}");
    return s && typeof s.name === "string" ? s : { name: "" };
  } catch {
    return { name: "" };
  }
}

export function saveShop(s: ShopProfile): void {
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full or blocked — keep in memory */ }
}
