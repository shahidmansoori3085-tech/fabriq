/**
 * What a GST quotation needs to know: is this GSTIN real, which state is it from,
 * and is the tax CGST + SGST or IGST. No rates of any shop here, only the rules.
 */

/** GST state codes — the first two digits of every GSTIN. */
export const STATES: [string, string][] = [
  ["35", "Andaman & Nicobar Islands"], ["37", "Andhra Pradesh"], ["12", "Arunachal Pradesh"], ["18", "Assam"], ["10", "Bihar"],
  ["04", "Chandigarh"], ["22", "Chhattisgarh"], ["26", "Dadra & Nagar Haveli and Daman & Diu"], ["07", "Delhi"], ["30", "Goa"],
  ["24", "Gujarat"], ["06", "Haryana"], ["02", "Himachal Pradesh"], ["01", "Jammu & Kashmir"], ["20", "Jharkhand"],
  ["29", "Karnataka"], ["32", "Kerala"], ["38", "Ladakh"], ["31", "Lakshadweep"], ["23", "Madhya Pradesh"], ["27", "Maharashtra"],
  ["14", "Manipur"], ["17", "Meghalaya"], ["15", "Mizoram"], ["13", "Nagaland"], ["21", "Odisha"], ["34", "Puducherry"],
  ["03", "Punjab"], ["08", "Rajasthan"], ["11", "Sikkim"], ["33", "Tamil Nadu"], ["36", "Telangana"], ["16", "Tripura"],
  ["09", "Uttar Pradesh"], ["05", "Uttarakhand"], ["19", "West Bengal"],
];
export const stateName = (code?: string): string => STATES.find(([c]) => c === code)?.[1] ?? "";

/** Union territories without their own assembly charge UTGST in place of SGST. */
const UT = new Set(["04", "26", "31", "35", "38"]);
export const stateTaxName = (code?: string): "SGST" | "UTGST" => (code && UT.has(code) ? "UTGST" : "SGST");

const CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** The 15th character is worked out from the first 14: a mistyped GSTIN does not pass. */
function checkChar(first14: string): string {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const p = CHARS.indexOf(first14[i]) * (i % 2 ? 2 : 1);
    sum += Math.floor(p / 36) + (p % 36);
  }
  return CHARS[(36 - (sum % 36)) % 36];
}

export const cleanGstin = (v: string) => v.toUpperCase().replace(/[^0-9A-Z]/g, "").slice(0, 15);

/** null = fine; else what is wrong, in words for the shop. */
export function gstinProblem(v?: string): string | null {
  const g = cleanGstin(v ?? "");
  if (!g) return "Add the GSTIN";
  if (g.length < 15) return `GSTIN has 15 characters, this has ${g.length}`;
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]{3}$/.test(g) || !stateName(g.slice(0, 2)) || checkChar(g.slice(0, 14)) !== g[14])
    return "One letter or number looks wrong. Check the GSTIN";
  return null;
}
export const gstinOk = (v?: string) => gstinProblem(v) === null;
/** "08" from a good GSTIN, else nothing. */
export const gstinState = (v?: string): string | undefined => (gstinOk(v) ? cleanGstin(v!).slice(0, 2) : undefined);

/**
 * Fitting work is taxed where the building stands: the site in the shop's own state
 * is CGST + SGST, a site in another state is IGST. No site state given = the shop's own.
 */
export const isInterState = (shopState?: string, siteState?: string): boolean => !!shopState && !!siteState && shopState !== siteState;

/** Supply with fitting is a works contract (SAC 9954); windows, doors and partitions alone are goods (HSN 7610). */
export const WORK_CODE = "9954";
export const GOODS_CODE = "7610";
