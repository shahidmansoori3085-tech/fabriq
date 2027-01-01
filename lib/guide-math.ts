/** The numbers on the public pages, always from the engine: never typed by hand. */
import { buildJobItem } from "@/lib/engine/quick-item";
import { estimate } from "@/lib/engine/estimator";
import { getSection } from "@/lib/engine/sections";
import type { JobItem, MaterialList, OpeningType } from "@/lib/engine/types";
import { feet } from "@/lib/engine/units";
import { PIPE_KG } from "@/lib/section-weights";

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

/** pipes to buy: "1 × 16′ + 4′ piece" */
export const buyText = (stock: MaterialList["sections"][number]["stock"]) =>
  stock.flatMap((g) => [...(g.full ? [`${g.full} × ${g.ft}′`] : []), ...g.pieces.map((p) => `${p}′ piece`)]).join(" + ") || "—";
export const buyFt = (stock: MaterialList["sections"][number]["stock"]) => stock.reduce((a, g) => a + g.full * g.ft + g.pieces.reduce((x, y) => x + y, 0), 0);
/** kg of what is bought, or null when one section's weight is not known */
export function listKg(list: MaterialList): number | null {
  let kg = 0;
  for (const s of list.sections) { const k = PIPE_KG[s.sectionId]; if (!k) return null; kg += (k / 16) * buyFt(s.stock); }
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
