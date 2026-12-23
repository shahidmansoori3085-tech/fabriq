/**
 * What the app understood from a typed size, in words under the box (founder 2026-12-23:
 * "5.5 likha to likha aa jaye 5 fit 5 inch"). Until something is typed the same line shows
 * how to type it — never inside the box, where it was read as a size already there.
 */
import { UM_PER_SUT, UM_PER_MM, parseSizeIn, type SizeUnit, type Um } from "./units";

/** 5.5 → "5 ft 5 inch", 4.6.2 → "4 ft 6 inch 2 sut"; typed in inch, 65.2 → "65 inch 2 sut". */
export function sizeWords(um: Um, unit: SizeUnit): string {
  const total = Math.round(um / UM_PER_SUT);
  const sut = total % 8, inches = Math.floor(total / 8);
  const ft = unit === "in" ? 0 : Math.floor(inches / 12);
  const inch = inches - ft * 12;
  return [ft && `${ft} ft`, inch && `${inch} inch`, sut && `${sut} sut`].filter(Boolean).join(" ") || `${Math.round(um / UM_PER_MM)} mm`;
}

/** How to type a size: the second one also shows the sut. */
export const SIZE_EXAMPLE: Record<SizeUnit, [string, string]> = {
  ft: ["4.6 = 4 ft 6 inch", "4.6.2 = 4 ft 6 inch 2 sut"],
  in: ["45 = 45 inch", "45.4 = 45 inch 4 sut"],
  mm: ["1372 = 1372 mm", "1372 = 1372 mm"],
};

/** The line under a size box: how to type it, what was understood, or what is wrong with it. */
export function sizeNote(raw: string, unit: SizeUnit, feetBelow?: number, example: 0 | 1 = 0): { text: string; tone: "hint" | "ok" | "bad" } {
  const t = raw.trim();
  if (!t) return { text: SIZE_EXAMPLE[unit][example], tone: "hint" };
  const um = parseSizeIn(t, unit, feetBelow);
  if (um !== null) return { text: sizeWords(um, unit), tone: "ok" };
  const p = t.split(".");
  const inch = unit === "ft" ? p[1] : undefined, sut = unit === "ft" ? p[2] : unit === "in" ? p[1] : undefined;
  if (inch && parseInt(inch, 10) > 11) return { text: "Inch 0 se 11 tak likhein", tone: "bad" };
  if (sut && parseInt(sut, 10) > 7) return { text: "Sut 0 se 7 tak likhein", tone: "bad" };
  // "0" or "0." is a size still being typed
  if (/^0[.0]*$/.test(t)) return { text: SIZE_EXAMPLE[unit][example], tone: "hint" };
  return { text: `Aise likhein: ${SIZE_EXAMPLE[unit][0]}`, tone: "bad" };
}
