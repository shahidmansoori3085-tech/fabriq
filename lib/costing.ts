/**
 * What a job costs the shop, and what is left at the customer's rate (founder
 * 2026-12-24: "maal ka estimate bhi bata de"; the Indore buyer, 2026-11-06: "market
 * quotes ₹550; if my cost is ₹400 I quote 450 and still win").
 *
 * Aluminium is what the shop has to BUY — full pipes and the cut piece, scrap included,
 * it is paid for too — by weight (or by the pipe, for shops that buy so). Glass, jali
 * and sheet by the square foot; hardware as one figure per window or item by item; then
 * the shop's own costs: labour, coating, transport.
 *
 * Every figure can be changed for the job. The app never fills a rate in: prices change
 * by city and by day. A section with no known weight is named and left out, never
 * guessed; so is a line with no rate, and the total then says it is not the whole.
 */
import type { MaterialList } from "@/lib/engine/types";
import { getSection } from "@/lib/engine/sections";
import { shopProfile } from "@/lib/studio/runtime";
import { BUILT_IN_PROFILES } from "@/lib/studio/templates";
import type { HwLine } from "@/lib/hardware";

/** what the shop's own cost is counted by */
export type ExtraBy = "sqft" | "kg" | "job";
export interface ExtraCost { id: string; name: string; by: ExtraBy; rate?: number }

export interface CostSheet {
  /** ₹ per kg of aluminium */
  alu?: number;
  aluBy?: "kg" | "pipe";
  /** ₹ for one full pipe of a section (aluBy "pipe") */
  pipe?: Record<string, number>;
  /** the shop's own weight of a section: kg for a pipe of `perFt` feet */
  kg?: Record<string, { value: number; perFt: number }>;
  /** ₹ per sq ft */
  glass?: number; mesh?: number; sheet?: number;
  /** the glass shop counts each side up to the next so many inches (0 = the exact size) */
  glassUp?: number;
  hwBy?: "each" | "item";
  /** ₹ of hardware in one window / door */
  hwEach?: number;
  /** ₹ per unit of a hardware line, by its key */
  hw?: Record<string, number>;
  extras?: ExtraCost[];
  /** 18% on what is bought */
  gst?: boolean;
  /* ——— this job only ——— */
  /** the shop's quantity where it differs from the app's */
  qty?: Record<string, number>;
  /** lines left out: already in the shop, or the customer brings it */
  off?: string[];
  /** the customer's rate, ₹ per sq ft, being tried here */
  sell?: number;
}

export interface CostRow {
  key: string; name: string;
  /** the quantity counted, and the app's own when the shop changed it */
  qty: number; appQty: number; unit: string;
  /** null = the shop has not typed it yet */
  rate: number | null;
  /** null = no rate yet; 0 when left out of the job */
  amount: number | null;
  off: boolean;
}
export interface SectionCost { id: string; name: string; boughtFt: number; pipeFt: number; kgPerFt: number | null; kg: number | null; mine: boolean }

export interface JobCost {
  sections: SectionCost[];
  /** sections the shop still has to give a weight (or a pipe price) */
  unknown: SectionCost[];
  alu: CostRow;
  panels: CostRow[];
  /** one row when hardware is counted per window, else one per item */
  hardware: CostRow[];
  extras: (CostRow & { by: ExtraBy })[];
  aluTotal: number; panelTotal: number; hwTotal: number; extraTotal: number; gst: number;
  total: number;
  /** what is still without a rate or a weight, by name */
  missing: string[];
}

const GST = 0.18;
const BUILT_IN = new Map(BUILT_IN_PROFILES.map((p) => [p.id, p]));
const ok = (n: number | undefined | null): n is number => typeof n === "number" && Number.isFinite(n) && n > 0;

/** kg in one foot: the shop's own figure, else its own section's, else the catalogue's. */
export function kgPerFoot(id: string, s: CostSheet): { v: number; mine: boolean } | null {
  const own = s.kg?.[id];
  if (own && ok(own.value) && ok(own.perFt)) return { v: own.value / own.perFt, mine: true };
  const k = shopProfile(id)?.kg ?? BUILT_IN.get(id)?.kg;
  return k && ok(k.value) && ok(k.perFt) ? { v: k.value / k.perFt, mine: false } : null;
}

const IN = 25400;
/** Glass in sq ft as it is billed: many glass shops count 32⅛ × 41⅜ inch as 33 × 42 (next 3 inch), or 36 × 42 (next 6). */
export function glassArea(list: MaterialList, up = 0): number {
  if (!up) return list.glassSqft;
  const side = (um: number) => Math.ceil(um / IN / up - 1e-6) * up;
  return list.glass.reduce((a, g) => a + (side(g.width) * side(g.height) * g.count) / 144, 0);
}

/** Learn from the dealer's bill: the kilos he charged for this very list, shared over its pipes in the
 *  proportion the app already has. null when the two are too far apart to be the same material. */
export function weightsFromBill(sections: SectionCost[], billKg: number): Record<string, { value: number; perFt: number }> | null {
  const mine = sections.reduce((a, x) => a + (x.kg ?? 0), 0);
  if (!ok(billKg) || !mine || sections.some((x) => x.kgPerFt === null)) return null;
  const k = billKg / mine;
  if (k < 0.6 || k > 1.6) return null;
  return Object.fromEntries(sections.map((x) => [x.id, { value: Math.round(x.kgPerFt! * k * x.pipeFt * 1000) / 1000, perFt: x.pipeFt }]));
}

export function jobCost(list: MaterialList, hw: HwLine[], size: { pcs: number; sqft: number }, s: CostSheet): JobCost {
  const sections: SectionCost[] = list.sections.map((x) => {
    const sec = getSection(x.sectionId), k = kgPerFoot(x.sectionId, s);
    return { id: x.sectionId, name: sec.label, boughtFt: x.boughtFt, pipeFt: sec.barLengthFt ?? 16, kgPerFt: k?.v ?? null, kg: k ? k.v * x.boughtFt : null, mine: !!k?.mine };
  });
  const row = (key: string, name: string, appQty: number, unit: string, rate: number | undefined): CostRow => {
    const qty = ok(s.qty?.[key]) ? s.qty![key] : appQty, off = !!s.off?.includes(key);
    return { key, name, qty, appQty, unit, rate: ok(rate) ? rate : null, amount: off ? 0 : ok(rate) ? qty * rate : null, off };
  };

  const byPipe = s.aluBy === "pipe";
  // the shop typed the whole weight itself: no section is waiting for one
  const unknown = sections.filter((x) => (byPipe ? !ok(s.pipe?.[x.id]) : x.kg === null && !ok(s.qty?.alu)));
  const kg = sections.reduce((a, x) => a + (x.kg ?? 0), 0);
  let alu = row("alu", "Aluminium", kg, "kg", s.alu);
  if (byPipe) {
    const pipes = sections.reduce((a, x) => a + x.boughtFt / x.pipeFt, 0);
    const cost = sections.reduce((a, x) => a + (ok(s.pipe?.[x.id]) ? (x.boughtFt / x.pipeFt) * s.pipe![x.id] : 0), 0);
    const off = !!s.off?.includes("alu");
    alu = { key: "alu", name: "Aluminium", qty: pipes, appQty: pipes, unit: "pipes", rate: null, amount: off ? 0 : cost > 0 ? cost : null, off };
  }

  const panels: CostRow[] = [];
  if (list.glassSqft > 0) panels.push(row("glass", "Glass", glassArea(list, s.glassUp), "sq ft", s.glass));
  const each = s.hwBy !== "item";
  // jali cloth on the item-by-item hardware list is not paid for twice
  if (list.mesh.sqft > 0 && (each || !hw.some((h) => h.jali))) panels.push(row("mesh", "Jali", list.mesh.sqft, "sq ft", s.mesh));
  if (list.sheet.sqft > 0) panels.push(row("sheet", "Sheet", list.sheet.sqft, "sq ft", s.sheet));

  const hardware = !hw.length ? [] : each
    ? [row("hw", "Hardware", size.pcs, "pcs", s.hwEach)]
    : hw.map((h) => row(`hw:${h.key}`, h.name, h.total, h.unit, s.hw?.[h.key]));
  if (!each && s.off?.includes("hw")) for (const h of hardware) { h.off = true; h.amount = 0; }

  const extras = (s.extras ?? []).map((e) => ({
    ...row(`x:${e.id}`, e.name, e.by === "sqft" ? size.sqft : e.by === "kg" ? (ok(s.qty?.alu) ? s.qty!.alu : kg) : 1, e.by === "sqft" ? "sq ft" : e.by === "kg" ? "kg" : "", e.rate), by: e.by,
  }));

  const sum = (rows: CostRow[]) => rows.reduce((a, r) => a + (r.amount ?? 0), 0);
  const aluTotal = alu.amount ?? 0, panelTotal = sum(panels), hwTotal = sum(hardware), extraTotal = sum(extras);
  const gst = s.gst ? (aluTotal + panelTotal + hwTotal) * GST : 0;
  const open = (r: CostRow) => r.amount === null && r.qty > 0;
  return {
    sections, unknown, alu, panels, hardware, extras, aluTotal, panelTotal, hwTotal, extraTotal, gst,
    total: aluTotal + panelTotal + hwTotal + extraTotal + gst,
    missing: [
      ...(!alu.off && (alu.amount === null) ? ["Aluminium"] : alu.off ? [] : unknown.map((x) => x.name)),
      ...[...panels, ...hardware, ...extras].filter(open).map((r) => r.name),
    ],
  };
}

/** What is left when the customer pays `sell` for the job. */
export function profit(cost: number, sell: number): { left: number; pct: number } {
  const left = sell - cost;
  return { left, pct: sell > 0 ? Math.round((left / sell) * 100) : 0 };
}

/* ——— the shop's usual rates: every new job starts from them. Each job then keeps its own
 *     copy (ProjectRec.cost), so today's price never rewrites last month's job. ——— */

export const COST_KEY = "fabriq.costing.v1";

/** What carries to the next job: rates and weights — not this job's quantities, or a one-off amount. */
export function usualOf(s: CostSheet): CostSheet {
  const { qty: _q, off: _o, sell: _s, ...rest } = s;
  void _q; void _o; void _s;
  return { ...rest, extras: rest.extras?.filter((e) => e.by !== "job") };
}
/** The shop's usual rates on this job, keeping what belongs to the job itself. */
export function withUsual(job: CostSheet, usual: CostSheet): CostSheet {
  return { ...usual, extras: [...(usual.extras ?? []), ...(job.extras ?? []).filter((e) => e.by === "job")], qty: job.qty, off: job.off, sell: job.sell };
}
export const sameRates = (a: CostSheet, b: CostSheet): boolean => {
  const flat = (s: CostSheet) => JSON.stringify(usualOf(s), (_k, v) => (v && typeof v === "object" && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined && x !== false && !(x && typeof x === "object" && !Object.keys(x).length)).sort(([p], [q]) => (p < q ? -1 : 1))) : v));
  return flat(a) === flat(b);
};

export function loadUsual(): CostSheet {
  try { const v = JSON.parse(localStorage.getItem(COST_KEY) || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; }
}
export function saveUsual(s: CostSheet): void {
  try { localStorage.setItem(COST_KEY, JSON.stringify(usualOf(s))); } catch { /* storage blocked: this visit only */ }
}
