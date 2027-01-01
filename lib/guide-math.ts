/** The numbers on the public pages, always from the engine: never typed by hand. */
import { buildJobItem } from "@/lib/engine/quick-item";
import { estimate } from "@/lib/engine/estimator";
import { getSection } from "@/lib/engine/sections";
import type { JobItem, MaterialList, OpeningType } from "@/lib/engine/types";
import { feet } from "@/lib/engine/units";
import { kgPerFoot } from "@/lib/costing";
import { reviewEstimate } from "@/lib/engine/review";
import { registerProfiles } from "@/lib/studio/store";
import { noMaker } from "@/lib/studio/format";
import { TEMPLATES, WINDOW_SYSTEMS } from "@/lib/studio/templates";

// the built-in sections of every series, as the app has them (no shop's own changes here)
registerProfiles([]);

const UM_SUT = 3175;
/** "46 in 3 sut" */
export function inSut(um: number): string {
  const t = Math.round(Math.abs(um) / UM_SUT), i = Math.floor(t / 8), s = t % 8;
  return [i || !s ? `${i}″` : "", s ? `${s} sut` : ""].filter(Boolean).join(" ");
}
export interface Worked { item: JobItem; list: MaterialList }
export function work(type: OpeningType, w: number, h: number, meta: Record<string, string>, qty = 1): Worked {
  const item = buildJobItem(1, type, feet(w), feet(h), qty, meta);
  return { item, list: estimate([item]) };
}
export const NORMAL = (tracks: 2 | 3) => ({ system: "normal", tracks: String(tracks), mix: tracks === 3 ? "GGJ" : "GG", domalFix: "no" });
export const DOMAL = (tracks: 2 | 3) => ({ system: "studio:domal-27", tracks: String(tracks), mix: tracks === 3 ? "GGJ" : "GG", domalFix: "no" });

/** a section's name on a public page: no maker, no note, and the 25 mm sections that Euro and Gulf share named by their size */
export const secName = (label: string) => noMaker(label).replace(/\s+—\s+(small|big)$/i, "").replace(/^Gulf 25\b/, "25 mm");
/** pipes to buy: "1 × 16′ + 4′ piece" */
export const buyText = (stock: MaterialList["sections"][number]["stock"]) =>
  stock.flatMap((g) => [...(g.full ? [`${g.full} × ${g.ft}′`] : []), ...g.pieces.map((p) => `${p}′ piece`)]).join(" + ") || "—";
export const buyFt = (stock: MaterialList["sections"][number]["stock"]) => stock.reduce((a, g) => a + g.full * g.ft + g.pieces.reduce((x, y) => x + y, 0), 0);
/** kg of what is bought, or null when one section's weight is not known */
export function listKg(list: MaterialList): number | null {
  let kg = 0;
  for (const s of list.sections) { const k = kgPerFoot(s.sectionId, {} as Parameters<typeof kgPerFoot>[1]); if (!k) return null; kg += k.v * buyFt(s.stock); }
  return kg;
}

export interface CutRow { section: string; where: string; len: number; deg: 45 | 90; qty: number }
/** the cuts of one opening, equal pieces together, in the order they are made */
export function cutRows(list: MaterialList): CutRow[] {
  const m = new Map<string, CutRow & { roles: Set<string> }>();
  for (const p of list.pieces) {
    const role = p.role.replace(/^S\d+\s+/, "").replace(/\s*\((Mesh|Jali|Glass|Sheet)\)\s*$/i, "").replace(/\s*\(bay \d+\)/, "").replace(/^(Interlock) \d+$/, "$1").trim();
    const section = getSection(p.sectionId).label, deg = p.angle === 45 ? 45 : 90;
    const k = `${p.sectionId}|${p.length}|${deg}`, r = m.get(k);
    if (r) { r.qty++; r.roles.add(role); } else m.set(k, { section, where: role, len: p.length, deg, qty: 1, roles: new Set([role]) });
  }
  return [...m.values()].map(({ roles, ...r }) => ({ ...r, where: [...roles].slice(0, 3).join(", ") }));
}

/**
 * How one length follows from the window, read off the engine itself: the same piece on two windows,
 * and the one rule that gives both. "Height − 1″ 5 sut", "Width ÷ 2 − 3″ 1 sut".
 */
export function ruleOf(meta: Record<string, string>, pick: (l: MaterialList) => number | undefined, words: { w: string; h: string } = { w: "Width", h: "Height" }): string {
  const sizes = [[5, 4], [7, 5], [6.5, 6]] as const;
  const got = sizes.map(([w, h]) => ({ W: feet(w), H: feet(h), v: pick(work("window", w, h, meta).list) }));
  if (got.some((g) => g.v === undefined)) throw new Error("no such piece");
  const tries: [string, (g: { W: number; H: number }) => number][] = [[words.h, (g) => g.H], [words.w, (g) => g.W], [`${words.w} ÷ 2`, (g) => g.W / 2]];
  for (const [name, f] of tries) {
    const d = got.map((g) => g.v! - f(g));
    if (d.every((x) => Math.abs(x - d[0]) < 400)) return Math.abs(d[0]) < 400 ? name : `${name} ${d[0] < 0 ? "−" : "+"} ${inSut(d[0])}`;
  }
  throw new Error("no single rule gives this length");
}
export const pieceLen = (role: RegExp) => (l: MaterialList) => l.pieces.find((p) => role.test(p.role))?.length;

/* ——— every series, for the calculator and the pages by size ——— */

export interface SeriesInfo { id: string; slug: string; name: string; kind: string; tracks: number[]; casement?: boolean }
const SLUG: Record<string, string> = {
  "normal-18": "normal-18mm", "normal-18-60": "normal-18mm-2-5-inch-shutter", "mini-domal-20": "domal-20mm", "ample-22": "mini-domal-22mm", "domal-27": "domal-27mm", "domal-35": "domal-35mm",
  "euro-25": "euro-25mm", "euro-26": "euro-26mm", "euro-27": "euro-27mm", "ample-29": "euro-29mm", "euro-35": "euro-35mm",
  "gulf-25": "gulf-25mm", "gulf-s30": "gulf-30mm", "bh-31": "gulf-31mm", "bh-35": "gulf-35mm", "z-40": "z-section-40mm",
};
export const SERIES: SeriesInfo[] = WINDOW_SYSTEMS.map((w) => {
  const t = TEMPLATES.find((x) => x.id === w.id)!, casement = w.kind === "casement";
  return { id: w.id, slug: SLUG[w.id], name: noMaker(t.name), kind: w.kind, tracks: casement ? [1, 2, 3, 4] : t.layouts.map((l) => l.tracks).filter((n) => n === 2 || n === 3), ...(casement ? { casement } : {}) };
});
/** the usual window of a series: 2 glass, or 2 glass and a wire mesh on 3 tracks; for a casement, its shutters */
export function seriesMeta(s: SeriesInfo, tracks: number): Record<string, string> {
  if (s.casement) return { system: "z_section", zType: "openable", zSize: "light", zDoor: "no", zLayout: "openable", zSashCount: String(tracks) };
  const engine = WINDOW_SYSTEMS.find((w) => w.id === s.id)!.engine;
  return { system: engine ?? `studio:${s.id}`, tracks: String(tracks), mix: tracks === 3 ? "GGJ" : "GG", domalFix: "no" };
}

/** One window, answered in plain values: what the calculator shows. */
export interface Answer {
  sections: { name: string; size: string; buy: string; kg: number | null }[];
  cuts: CutRow[]; glass: { w: number; h: number; n: number }[]; mesh: { w: number; h: number; n: number }[];
  ft: number; kg: number | null; glassSqft: number; meshSqft: number; sqft: number; scrap: number; notes: string[];
}
export function answer(s: SeriesInfo, tracks: number, w: number, h: number, qty = 1): Answer {
  const { item, list } = work("window", w, h, seriesMeta(s, tracks), qty);
  const merge = (ps: { width: number; height: number; count: number }[]) => {
    const m = new Map<string, { w: number; h: number; n: number }>();
    for (const p of ps) { const k = `${p.width}|${p.height}`, x = m.get(k); if (x) x.n += p.count; else m.set(k, { w: p.width, h: p.height, n: p.count }); }
    return [...m.values()];
  };
  return {
    sections: list.sections.map((x) => {
      const sec = getSection(x.sectionId), k = kgPerFoot(x.sectionId, {} as Parameters<typeof kgPerFoot>[1]);
      return { name: secName(sec.label), size: sec.size ?? "", buy: buyText(x.stock), kg: k ? k.v * buyFt(x.stock) : null };
    }),
    cuts: cutRows(list).map((r) => ({ ...r, section: secName(r.section) })),
    glass: merge(list.glass), mesh: merge(list.mesh.panels),
    ft: list.totals.totalPipeFt, kg: listKg(list), glassSqft: list.glassSqft, meshSqft: list.mesh.sqft, sqft: w * h * qty, scrap: list.totals.scrapPct,
    // what the app itself would warn of, without the item's own number in front
    notes: reviewEstimate([item], list).findings.filter((f) => (f.severity === "warning" || f.severity === "blocker") && f.category !== "section-verify").map((f) => f.message.replace(/^W1:\s*/, "").replace(/^./, (c) => c.toUpperCase())),
  };
}

/** a door or a partition, answered the same way */
export function answerOther(type: "door" | "partition", w: number, h: number, meta: Record<string, string>): Answer & { item: JobItem; sheet: { w: number; h: number; n: number }[]; sheetSqft: number } {
  const { item, list } = work(type, w, h, meta);
  const flat = (ps: { width: number; height: number; count: number }[]) => [...ps.reduce((m, p) => { const k = `${p.width}|${p.height}`, x = m.get(k); if (x) x.n += p.count; else m.set(k, { w: p.width, h: p.height, n: p.count }); return m; }, new Map<string, { w: number; h: number; n: number }>()).values()];
  return {
    item, sections: list.sections.map((x) => { const s = getSection(x.sectionId), k = kgPerFoot(x.sectionId, {} as Parameters<typeof kgPerFoot>[1]); return { name: secName(s.label), size: s.size ?? "", buy: buyText(x.stock), kg: k ? k.v * buyFt(x.stock) : null }; }),
    cuts: cutRows(list), glass: flat(list.glass), mesh: [], sheet: flat(list.sheet.panels), sheetSqft: list.sheet.sqft,
    ft: list.totals.totalPipeFt, kg: listKg(list), glassSqft: list.glassSqft, meshSqft: 0, sqft: w * h, scrap: list.totals.scrapPct,
    notes: reviewEstimate([item], list).findings.filter((f) => f.severity === "warning" || f.severity === "blocker").filter((f) => f.category !== "section-verify").map((f) => f.message.replace(/^[A-Z]1:\s*/, "").replace(/^./, (c) => c.toUpperCase())),
  };
}
/** the engine's own names for a partition's pieces, in plain words */
export const plainWhere = (w: string) => [...new Set(w.split(", ").map((x) => x.replace(/^(SP|DP) /, "").replace(/ \d+( Clip)?$/, "$1").replace(/ Clip$/, "")
  .replace("Glass-row", "Cross piece").replace("Vertical", "Upright").replace("Door-jamb", "Beside the door").replace("Door-head", "Over the door")
  .replace(/^Door (Top|Bottom|Left|Right|Middle)$/, (_m, s: string) => `Door ${s.toLowerCase()}`)))].join(", ");
