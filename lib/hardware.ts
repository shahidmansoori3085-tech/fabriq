/**
 * The shop's own hardware, set once per window system (founder 2026-12-01: "when the
 * shop taps Hardware for a Domal list, the Domal hardware page opens; set it there,
 * then see the list at once").
 *
 * Every line is a rule the shop can read and check — "2 per shutter", "1 per window",
 * "around every shutter" — and the job's total is the rule times what the job has.
 * The measures come from the job and the app's own engine (shutter counts, the wool
 * pile and jali edge lengths, the jali area); nothing is guessed here. The standard
 * set a shop starts from is the engine's own hardware for that system.
 *
 * Doors and partitions are counted their own way (founder 2026-12-01): a door by the
 * door and its panels, a partition by itself, the doors in it and its glass panels.
 * Where the engine counts nothing for them, the starting list names the usual items
 * with no amount — the shop fills in its own.
 */
export type HwKind = "window" | "door" | "partition";
import type { JobItem, MaterialList } from "@/lib/engine/types";
import { estimate, zGeometry } from "@/lib/engine/estimator";
import { toFeet } from "@/lib/engine/units";
import { computeSizes } from "@/lib/studio/evaluate";
import { studioJobOf, systemForWindow, systemOfItem } from "@/lib/studio/runtime";

/** what a line is counted by */
export type HwRule =
  | "each" // per window / door / partition
  | "shutter" | "glassShutter" | "jaliShutter"
  | "shutterEdge" // ft, around every shutter (the wool pile run)
  | "jaliEdge" // ft, around every jali (the spline run)
  | "jaliArea" // sq ft of jali
  | "panel" // a door's panels (glass / sheet zones)
  | "partDoor" // the doors in a partition
  | "glassPanel" // glass panes (the glass shop's pieces)
  | "job" // a fixed amount for the whole job
  | "auto"; // as the window system itself counts it

export interface HwItem {
  id: string;
  name: string;
  /** how many per rule (for "auto": ignored) */
  qty: number;
  rule: HwRule;
  unit: string;
  /** for "auto": the engine line it follows */
  auto?: string;
}

export const UNITS = ["pcs", "ft", "sq ft", "pair", "set", "box", "roll", "kg"];

/** a rule as the picker names it */
export const RULE_TEXT = (rule: HwRule, kind: HwKind): string => ({
  each: `per ${kind}`,
  panel: "per panel",
  partDoor: "per door in it",
  glassPanel: "per glass panel",
  shutter: "per shutter",
  glassShutter: "per glass shutter",
  jaliShutter: "per wire mesh shutter",
  shutterEdge: "around every shutter",
  jaliEdge: "around every wire mesh",
  jaliArea: "wire mesh area",
  job: "for the whole job",
  auto: "as the system counts",
}[rule]);

/** a line's rule in words: "2 per shutter", "around every shutter", "1.1 × jali area" */
export function ruleLine(it: HwItem, kind: HwKind): string {
  const t = RULE_TEXT(it.rule, kind);
  if (it.rule === "auto" || it.rule === "job") return t;
  if (it.rule === "shutterEdge" || it.rule === "jaliEdge" || it.rule === "jaliArea") return it.qty === 1 ? t : `${it.qty} × ${t}`;
  return `${it.qty} ${t}`;
}

/** the rules a shop picks from, by what it is making, in the order it thinks of them */
export const RULES_FOR: Record<HwKind, HwRule[]> = {
  window: ["each", "shutter", "glassShutter", "jaliShutter", "shutterEdge", "jaliEdge", "jaliArea", "job"],
  door: ["each", "panel", "glassPanel", "job"],
  partition: ["each", "partDoor", "glassPanel", "job"],
};

/** the unit a rule is counted in, when the shop has not said */
export const unitFor = (rule: HwRule): string => (rule === "shutterEdge" || rule === "jaliEdge" ? "ft" : rule === "jaliArea" ? "sq ft" : "pcs");

/** One window system in a job: the items made with it and what they hold. */
export interface HwGroup {
  key: string;
  name: string;
  kind: HwKind;
  items: JobItem[];
  m: Measures;
  /** the engine's own hardware lines for these items */
  engine: MaterialList["hardware"];
}

interface Measures {
  each: number; shutter: number; glassShutter: number; jaliShutter: number;
  shutterEdge: number; jaliEdge: number; jaliArea: number;
  panel: number; partDoor: number; glassPanel: number;
}

/** which system an item is made with, as the shop knows it */
function groupOf(it: JobItem): { key: string; name: string; kind: HwGroup["kind"] } {
  if (it.type === "door") return it.system === "z_section" ? { key: "door:z", name: "Z-Section door", kind: "door" } : { key: "door:normal", name: "Door", kind: "door" };
  if (it.type === "partition") return it.system === "z_section" ? { key: "partition:z", name: "Z-Section partition", kind: "partition" } : { key: "partition:spdp", name: "Partition", kind: "partition" };
  if (it.system === "z_section") return { key: "window:z", name: "Z-Section window", kind: "window" };
  const sys = it.system === "studio" ? systemOfItem(it)
    : it.system === "domal" ? systemForWindow("domal-27")
      : systemForWindow(it.meta.shutterSection === "60" ? "normal-18-60" : "normal-18");
  const id = sys?.basedOn?.id ?? sys?.id ?? it.system;
  return { key: `window:${id}`, name: sys?.name ?? "Window", kind: "window" };
}

/** Openable (hinged) shutters take no wool pile, so the engine has no line to read their edge from:
 *  it is the shutters' own four sides, in feet. */
function openableEdge(items: JobItem[]): number {
  let um = 0;
  for (const it of items) {
    if (it.system === "z_section") um += zGeometry(it).sashes.reduce((a, s) => a + 2 * (s.shW + s.shH), 0) * it.qty;
    else {
      const sys = it.system === "studio" ? systemOfItem(it) : undefined;
      if (sys?.family !== "casement") continue;
      const v = computeSizes(sys, studioJobOf(it)).values, w = v.sashW ?? v.shutterW, h = v.sashH ?? v.shutterH;
      if (w && h) um += 2 * (w + h) * it.shutters.length * it.qty;
    }
  }
  return Math.ceil(toFeet(um) - 1e-6);
}

/** Is this group made of openable windows (hinged on a stay, not on rollers)? */
const openable = (g: HwGroup) => g.kind === "window" && g.items.every((it) => it.system === "z_section" || (it.system === "studio" && systemOfItem(it)?.family === "casement"));

/** The job's items by window system, each with its own counts. */
export function hwGroups(items: JobItem[]): HwGroup[] {
  const map = new Map<string, HwGroup>();
  for (const it of items) {
    const g = groupOf(it);
    const cur = map.get(g.key) ?? { ...g, items: [], m: { each: 0, shutter: 0, glassShutter: 0, jaliShutter: 0, shutterEdge: 0, jaliEdge: 0, jaliArea: 0, panel: 0, partDoor: 0, glassPanel: 0 }, engine: [] };
    cur.items.push(it);
    map.set(g.key, cur);
  }
  for (const g of map.values()) {
    let list: MaterialList | null = null;
    try { list = estimate(g.items, true); } catch { /* a size the engine refuses: counts by item only */ }
    for (const it of g.items) {
      g.m.each += it.qty;
      g.m.shutter += it.shutters.length * it.qty;
      g.m.glassShutter += it.shutters.filter((s) => s.kind === "glass").length * it.qty;
      g.m.jaliShutter += it.shutters.filter((s) => s.kind === "jali").length * it.qty;
      // a door's "shutters" are its panels; a partition's door is its own question
      if (it.type === "door") g.m.panel += it.shutters.length * it.qty;
      if (it.type === "partition" && it.meta.partDoor === "yes") g.m.partDoor += it.qty;
    }
    if (list) {
      g.engine = list.hardware;
      g.m.shutterEdge = list.hardware.find((h) => h.name === "Wool pile")?.qty ?? openableEdge(g.items);
      g.m.jaliEdge = list.hardware.find((h) => h.name === "Mesh spline / rubber")?.qty ?? 0;
      g.m.jaliArea = Math.round(list.mesh.sqft * 10) / 10;
      g.m.glassPanel = list.glass.reduce((a, x) => a + x.count, 0);
    }
  }
  return [...map.values()];
}

const uid = () => Math.random().toString(36).slice(2, 9);

/** The engine's hardware for a system, said as rules the shop can change. */
export function standardSet(g: HwGroup): HwItem[] {
  const out: HwItem[] = [];
  for (const h of g.engine) {
    const unit = h.unit === "rft" ? "ft" : h.unit === "nos" ? "pcs" : h.unit;
    if (h.name === "Rollers / Bearings") out.push({ id: uid(), name: "Rollers / Bearings", qty: 2, rule: "shutter", unit: "pcs" });
    else if (h.name === "Lock") out.push({ id: uid(), name: "Lock", qty: 1, rule: "each", unit: "pcs" });
    else if (h.name === "Cleats (cast)") out.push({ id: uid(), name: "Cleats", qty: 4, rule: "each", unit: "pcs" });
    else if (h.name === "Hinges") out.push({ id: uid(), name: "Hinges", qty: 3, rule: "each", unit: "pcs" });
    else if (h.name === "Wool pile") out.push({ id: uid(), name: "Wool pile", qty: 1, rule: "shutterEdge", unit: "ft" });
    else if (h.name === "Mesh spline / rubber") out.push({ id: uid(), name: "Wire mesh rubber (spline)", qty: 1, rule: "jaliEdge", unit: "ft" });
    else out.push({ id: uid(), name: h.name, qty: 1, rule: "auto", unit, auto: h.name });
  }
  if (g.m.jaliArea > 0) out.push({ id: uid(), name: "Wire mesh", qty: 1, rule: "jaliArea", unit: "sq ft" });
  // doors and partitions: the usual items named, the amount left to the shop
  const has = (n: string) => out.some((x) => x.name.toLowerCase() === n.toLowerCase());
  const ask = (name: string, rule: HwRule) => { if (!has(name)) out.push(newItem(name, rule)); };
  if (g.kind === "door") { ask("Hinges", "each"); ask("Lock", "each"); ask("Handle", "each"); ask("Door closer", "each"); }
  if (g.kind === "partition" && g.m.partDoor > 0) { ask("Hinges", "partDoor"); ask("Lock", "partDoor"); ask("Handle", "partDoor"); }
  return out;
}

/** Common hardware a shop adds by name, by what it is making; the amount is always the shop's own. */
export const QUICK_ADD_FOR: Record<HwKind, { name: string; rule: HwRule }[]> = {
  window: [] as { name: string; rule: HwRule }[],
  door: [
    { name: "Hinges", rule: "each" }, { name: "Lock", rule: "each" }, { name: "Handle", rule: "each" },
    { name: "Door closer", rule: "each" }, { name: "Tower bolt", rule: "each" }, { name: "Aldrop", rule: "each" },
    { name: "Door stopper", rule: "each" }, { name: "Glass rubber", rule: "glassPanel" },
    { name: "Screws", rule: "job" }, { name: "Silicone", rule: "job" },
  ],
  partition: [
    { name: "Hinges", rule: "partDoor" }, { name: "Lock", rule: "partDoor" }, { name: "Handle", rule: "partDoor" },
    { name: "Door closer", rule: "partDoor" }, { name: "Tower bolt", rule: "partDoor" },
    { name: "Glass rubber", rule: "glassPanel" }, { name: "Screws", rule: "job" }, { name: "Rawl plug", rule: "job" }, { name: "Silicone", rule: "job" },
  ],
};
const QUICK_ADD: { name: string; rule: HwRule }[] = [
  { name: "Handle", rule: "shutter" },
  { name: "Lock", rule: "each" },
  { name: "Rollers / Bearings", rule: "shutter" },
  { name: "Cleats", rule: "each" },
  { name: "Wool pile", rule: "shutterEdge" },
  { name: "Glass rubber", rule: "shutterEdge" },
  { name: "Wire mesh rubber (spline)", rule: "jaliEdge" },
  { name: "Wire mesh", rule: "jaliArea" },
  { name: "End cap", rule: "each" },
  { name: "Stopper", rule: "shutter" },
  { name: "Screws", rule: "job" },
  { name: "Silicone", rule: "job" },
];
QUICK_ADD_FOR.window = QUICK_ADD;
/** an openable window has no rollers and no wool pile: its shutter hangs on stays */
const QUICK_ADD_OPENABLE: { name: string; rule: HwRule }[] = [
  { name: "Friction stay", rule: "shutter" },
  { name: "Handle", rule: "shutter" },
  { name: "Hinges", rule: "shutter" },
  { name: "Lock", rule: "each" },
  { name: "Cleats", rule: "each" },
  { name: "Glass rubber", rule: "shutterEdge" },
  { name: "Stopper", rule: "shutter" },
  { name: "Screws", rule: "job" },
  { name: "Silicone", rule: "job" },
];
export const quickAddFor = (g: HwGroup) => (openable(g) ? QUICK_ADD_OPENABLE : QUICK_ADD_FOR[g.kind]);
export const newItem = (name: string, rule: HwRule): HwItem => ({ id: uid(), name, qty: 0, rule, unit: unitFor(rule) });

/** a line's total for the group */
export function lineTotal(it: HwItem, g: HwGroup): number {
  if (it.rule === "auto") return g.engine.find((h) => h.name === it.auto)?.qty ?? 0;
  if (it.rule === "job") return it.qty;
  const v = it.qty * g.m[it.rule];
  return it.unit === "sq ft" ? Math.round(v * 10) / 10 : Math.ceil(v - 1e-9);
}

/** One line of the job's hardware: the same item and unit across systems added together. */
export interface HwLine { key: string; name: string; unit: string; total: number; rules: string[]; /** jali cloth, by its area */ jali: boolean }

export function hwLines(groups: HwGroup[], setOf: (g: HwGroup) => HwItem[] | null | undefined): HwLine[] {
  const m = new Map<string, HwLine>();
  for (const g of groups) for (const it of setOf(g) ?? []) {
    const t = lineTotal(it, g);
    if (!(t > 0)) continue;
    const key = `${it.name.trim().toLowerCase()}|${it.unit}`;
    const e = m.get(key) ?? { key, name: it.name.trim(), unit: it.unit, total: 0, rules: [], jali: false };
    e.total += t;
    e.jali ||= it.rule === "jaliArea";
    e.rules.push(groups.length > 1 ? `${ruleLine(it, g.kind)} · ${g.name}` : ruleLine(it, g.kind));
    m.set(key, e);
  }
  return [...m.values()];
}

/* ——— kept on this phone (and online with the shop's other prefs once logged in) ——— */

export const HW_KEY = "fabriq.hardware.v1";
/** `mesh`, `door`: the set was saved from a job that had a wire mesh shutter / a door in the partition,
 *  so having no line for it is the shop's own choice */
type Saved = Record<string, { items: HwItem[]; updated: number; mesh?: boolean; door?: boolean }>;

function readAll(): Saved {
  try { const v = JSON.parse(localStorage.getItem(HW_KEY) || "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; }
}
/** the shop's own set for a system, or null when it has not set one */
export function savedSet(key: string): HwItem[] | null {
  const s = readAll()[key];
  return s && Array.isArray(s.items) ? s.items : null;
}
/**
 * The shop's set for this job's windows. A set saved from a window without wire mesh has no line for
 * the mesh and its rubber, and a later job with mesh went out without them, unsaid (2026-12-31); the
 * same for a partition's door. Those lines come from the usual set until the shop has saved the set
 * from a job that has them.
 */
export function setFor(g: HwGroup): HwItem[] | null {
  const items = savedSet(g.key);
  if (!items) return null;
  const s = readAll()[g.key], out = [...items];
  const named = (n: string) => out.some((x) => x.name.trim().toLowerCase() === n.toLowerCase());
  const add = (want: (x: HwItem) => boolean) => { for (const x of standardSet(g)) if (want(x) && !named(x.name)) out.push(x); };
  if (g.m.jaliShutter > 0 && !s.mesh && !items.some((x) => x.rule === "jaliEdge" || x.rule === "jaliArea" || x.rule === "jaliShutter"))
    add((x) => x.rule === "jaliEdge" || x.rule === "jaliArea");
  if (g.m.partDoor > 0 && !s.door && !items.some((x) => x.rule === "partDoor")) add((x) => x.rule === "partDoor");
  return out;
}
export function saveSet(key: string, items: HwItem[], m?: Pick<HwGroup["m"], "jaliShutter" | "partDoor">): void {
  const all = readAll(), was = all[key];
  all[key] = { items: items.filter((i) => i.name.trim()), updated: Date.now(),
    ...((was?.mesh || (m && m.jaliShutter > 0)) && { mesh: true }), ...((was?.door || (m && m.partDoor > 0)) && { door: true }) };
  try { localStorage.setItem(HW_KEY, JSON.stringify(all)); } catch { /* storage blocked: this visit only */ }
}
