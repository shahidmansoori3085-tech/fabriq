/**
 * The quotation a fabricator gives the customer (founder 2026-11-29).
 *
 * Every window is quoted the way shops in India quote: its area in sq ft times
 * the shop's own rate for that kind of window. The rate is saved once per kind
 * ("Domal", "Normal Sliding", …), so the next job is priced the moment it opens.
 * Extra charges (fitting, transport), a discount and GST sit on top.
 * The app never suggests a rate: every rupee on the quotation was typed by the shop.
 */
import { noteTrimmed } from "@/lib/trimmed";
import type { JobItem } from "./engine/types";
import { systemOfItem } from "@/lib/studio/runtime";

const UM_PER_FT = 304800;

/** One window's area in sq ft, both sides as built, rounded to 2 places. */
export function sqftOf(it: { width: number; height: number }): number {
  return Math.round((it.width / UM_PER_FT) * (it.height / UM_PER_FT) * 100) / 100;
}

export interface QuoteLine {
  id: string;
  /** the rate this line is priced at is saved under this name */
  kind: string;
  qty: number;
  /** one piece: sq ft, or running ft, or 1 for a piece (see unit) */
  sqft: number;
  rate: number;
  amount: number;
  unit?: Unit;
}

/** How a line is priced (founder 2026-11-30: railing and ventilator by running feet,
 *  some things by the piece — "nag"). Windows default to sq ft. */
export type Unit = "sqft" | "rft" | "nos";
export const UNITS: [Unit, string, string][] = [
  ["sqft", "Sq ft", "sq ft"],
  ["rft", "Running ft", "r.ft"],
  ["nos", "Nos (nag)", "nos"],
];
export const unitShort = (u: Unit | undefined) => UNITS.find(([k]) => k === (u ?? "sqft"))![2];

export interface Extra { name: string; amount: number }

export interface QuoteInput {
  lines: { id: string; kind: string; qty: number; sqft: number; unit?: Unit }[];
  rates: Record<string, number>;
  extras: Extra[];
  discount: { kind: "%" | "₹"; value: number };
  gst: boolean;
}

export const GST_PCT = 18;

export interface QuoteTotals {
  lines: QuoteLine[];
  windows: number;
  extras: number;
  subtotal: number;
  discount: number;
  taxable: number;
  gst: number;
  grand: number;
  totalSqft: number;
  /** kinds that still have no rate */
  missing: string[];
}

const money = (n: number) => Math.round(n * 100) / 100;

export function quoteTotals(q: QuoteInput): QuoteTotals {
  const lines = q.lines.map((l) => {
    const rate = Math.max(0, q.rates[l.kind] || 0);
    return { ...l, rate, amount: money(l.sqft * l.qty * rate) };
  });
  const windows = money(lines.reduce((a, l) => a + l.amount, 0));
  const extras = money(q.extras.reduce((a, e) => a + Math.max(0, e.amount || 0), 0));
  const subtotal = money(windows + extras);
  const d = Math.max(0, q.discount.value || 0);
  const discount = money(Math.min(subtotal, q.discount.kind === "%" ? subtotal * Math.min(d, 100) / 100 : d));
  const taxable = money(subtotal - discount);
  const gst = q.gst ? money(taxable * GST_PCT / 100) : 0;
  return {
    lines, windows, extras, subtotal, discount, taxable, gst,
    grand: Math.round(taxable + gst),
    // the area total counts only what is priced by area
    totalSqft: money(lines.reduce((a, l) => a + ((l.unit ?? "sqft") === "sqft" ? l.sqft * l.qty : 0), 0)),
    missing: [...new Set(lines.filter((l) => !l.rate).map((l) => l.kind))],
  };
}

/** ₹ 1,23,456 — Indian grouping. */
export const inr = (n: number) => "₹ " + Math.round(n).toLocaleString("en-IN");

/** Indian-system amount in words: "One Lakh Twenty Thousand Rupees Only". */
export function amountInWords(n: number): string {
  n = Math.round(n);
  if (n <= 0) return "Zero Rupees Only";
  const ones = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
  const tens = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
  const two = (x: number): string => (x < 20 ? ones[x] : `${tens[Math.floor(x / 10)]}${x % 10 ? " " + ones[x % 10] : ""}`);
  const three = (x: number): string => (x >= 100 ? `${ones[Math.floor(x / 100)]} Hundred${x % 100 ? " " + two(x % 100) : ""}` : two(x));
  const parts: string[] = [];
  const crore = Math.floor(n / 1e7); n %= 1e7;
  const lakh = Math.floor(n / 1e5); n %= 1e5;
  const thousand = Math.floor(n / 1000); n %= 1000;
  if (crore) parts.push(`${three(crore)} Crore`);
  if (lakh) parts.push(`${three(lakh)} Lakh`);
  if (thousand) parts.push(`${three(thousand)} Thousand`);
  if (n) parts.push(three(n));
  return parts.join(" ") + " Rupees Only";
}

/* ————————————————— saved on the phone ————————————————— */

/** What the shop sets once and every quotation reuses. */
export interface QuoteDefaults {
  rates: Record<string, number>;
  gst: boolean;
  includes: string[];
  terms: string;
}

/** What belongs to one job's quotation. */
export interface QuoteJob {
  no: string;
  customer: string;
  phone: string;
  site: string;
  extras: Extra[];
  discount: { kind: "%" | "₹"; value: number };
}

export const INCLUDE_CHOICES = ["Glass", "Hardware", "Fitting", "Transport"] as const;

export const DEFAULT_TERMS = [
  "50% advance with the order, balance on fitting.",
  "Sizes may change after final site measurement; billing on final size.",
  "This quotation is valid for 15 days.",
].join("\n");

const DKEY = "fabriq.quote.defaults.v1";
const JKEY = "fabriq.quote.job.v1.";
const NKEY = "fabriq.quote.counter.v1";

function read<T>(key: string): T | null {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) as T : null; } catch { return null; }
}
function write(key: string, v: unknown) {
  try { localStorage.setItem(key, JSON.stringify(v)); } catch { /* storage full or blocked */ }
}

export function loadDefaults(): QuoteDefaults {
  const d = read<Partial<QuoteDefaults>>(DKEY) ?? {};
  return {
    rates: d.rates && typeof d.rates === "object" ? d.rates : {},
    gst: !!d.gst,
    includes: Array.isArray(d.includes) ? d.includes.filter((x) => (INCLUDE_CHOICES as readonly string[]).includes(x)) : ["Glass", "Hardware", "Fitting"],
    terms: typeof d.terms === "string" ? d.terms : DEFAULT_TERMS,
  };
}
export const saveDefaults = (d: QuoteDefaults) => write(DKEY, d);

/** Q-2611-07: year-month and a running number on this phone. */
function nextNo(): string {
  const n = (read<number>(NKEY) ?? 0) + 1;
  write(NKEY, n);
  const d = new Date();
  return `Q-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, "0")}-${String(n).padStart(2, "0")}`;
}

export function loadJob(key: string): QuoteJob {
  const j = read<Partial<QuoteJob>>(JKEY + key);
  return {
    no: j?.no || nextNo(),
    customer: j?.customer ?? "",
    phone: j?.phone ?? "",
    site: j?.site ?? "",
    extras: Array.isArray(j?.extras) ? j!.extras! : [],
    discount: j?.discount ?? { kind: "₹", value: 0 },
  };
}
export const saveJob = (key: string, j: QuoteJob) => write(JKEY + key, j);

/** The rate name of a window: its series, without track or shutter details. */
export function rateKind(it: JobItem, seriesName?: string): string {
  if (it.type === "door") return it.system === "z_section" ? "Z-Section Door" : "Door";
  if (it.type === "partition") return it.system === "z_section" ? "Z-Section Partition" : "Partition";
  if (it.system === "z_section") return `Z-Section Window ${it.meta.zSize === "heavy" ? "40×55" : "40×40"}`;
  if (it.system === "studio") return seriesName ?? "Window";
  if (it.system === "domal") return "Domal";
  return it.meta.shutterSection === "60" ? 'Normal Sliding 2½"' : "Normal Sliding";
}

/* ————————————————— the stand-alone quotation (no material list) ————————————————— */

/** One line of a quick quotation: what it is, its series, its size — nothing about cuts. */
export interface QuickItem {
  id: string;
  type: "window" | "door" | "partition" | "other";
  /** the name of an "other" item, or a series the shop typed */
  name?: string;
  series: string;
  tracks?: number;
  mesh?: boolean;
  /** size in µm */
  w: number;
  h: number;
  qty: number;
  /** ₹ per sq ft, typed for this item (founder 2026-11-30: "the rate is typed each time");
   *  older items without one take the shop's saved rate for their kind */
  rate?: number;
  /** what the rate is per; none = sq ft. Running ft uses the width as the length. */
  unit?: Unit;
  /** the item's own name on the quotation, when the shop writes one */
  label?: string;
}

/** One piece's measure in its unit: sq ft, running ft, or 1 piece. */
export function quickMeasure(it: QuickItem): number {
  if (it.unit === "nos") return 1;
  if (it.unit === "rft") return Math.round((it.w / 304800) * 100) / 100;
  return sqftOf({ width: it.w, height: it.h });
}

/** A quick quotation's lines and rates: each item priced at its own rate. */
export function quickPricing(items: QuickItem[], shopRates: Record<string, number> = {}) {
  const rates: Record<string, number> = {};
  const lines = items.map((it) => {
    // an older item's shop rate is found by its usual name, whatever it is called now
    rates[it.id] = it.rate ?? shopRates[quickKind({ ...it, label: undefined })] ?? 0;
    return { id: it.id, kind: it.id, qty: it.qty, sqft: quickMeasure(it), unit: it.unit ?? "sqft" };
  });
  return { lines, rates };
}

/**
 * Where a quotation stands (founder 2026-11-30: "show the stage — draft or PDF sent"):
 * made → sent on WhatsApp → the customer said yes (won) or no (lost).
 */
export type Stage = "draft" | "sent" | "won" | "lost";
export const STAGE_NAME: Record<Stage, string> = { draft: "Draft", sent: "Sent", won: "Won", lost: "Lost" };

export interface SavedQuote {
  id: string; updated: number; job: QuoteJob; items: QuickItem[];
  /** none = draft (quotations saved before stages) */
  stage?: Stage;
  /** when it last went out on WhatsApp */
  sentAt?: number;
  /** the material list made from it (a saved job on this phone) */
  jobId?: string;
}
export const stageOf = (q: SavedQuote): Stage => q.stage ?? "draft";

/** Change one saved quotation in place (its place in the list stays by last change). */
export function patchQuote(id: string, patch: Partial<SavedQuote>): SavedQuote[] {
  const all = loadQuotes().map((x) => (x.id === id ? { ...x, ...patch } : x));
  write(QKEY, all);
  return all;
}

/* ————————————————— quotation → material list ————————————————— */

/** One item of a quotation carried to the material list: what it is and all its sizes. */
export interface CarryGroup {
  key: string;
  type: "window" | "door" | "partition";
  /** "Domal Window · 3 track", as the quotation names it */
  title: string;
  series: string;
  tracks?: number;
  sizes: { w: number; h: number; qty: number }[];
}
/** What the material list still has to ask about, item by item (founder 2026-11-30:
 *  "make the material list from there, and ask what it needs to ask"). */
export interface QuoteCarry {
  quoteId: string;
  no: string;
  customer: string;
  groups: CarryGroup[];
  /** keys of the items already added to the job */
  done: string[];
  /** items a material list cannot make (railing, hardware…), by name */
  skipped: string[];
}
const CARRY_KEY = "fabriq.quote.carry.v1";
const OPEN_JOB_KEY = "fabriq.quote.openJob.v1";

export function carryOf(q: SavedQuote): QuoteCarry {
  const groups = new Map<string, CarryGroup>();
  const skipped: string[] = [];
  for (const it of q.items) {
    if (it.type === "other") { const n = quickKind(it); if (!skipped.includes(n)) skipped.push(n); continue; }
    const key = `${quickKind(it)}|${quickDetail(it)}`;
    const g = groups.get(key) ?? { key, type: it.type, title: [quickKind(it), it.type === "window" && it.tracks ? `${it.tracks} track` : ""].filter(Boolean).join(" · "), series: it.series, tracks: it.tracks, sizes: [] };
    if (it.w && it.h) g.sizes.push({ w: it.w, h: it.h, qty: it.qty });
    groups.set(key, g);
  }
  return { quoteId: q.id, no: q.job.no, customer: q.job.customer, groups: [...groups.values()].filter((g) => g.sizes.length), done: [], skipped };
}
/** Hand the quotation to the home screen, which starts its material list. */
export const sendCarry = (c: QuoteCarry) => write(CARRY_KEY, c);
export const readCarry = (): QuoteCarry | null => read<QuoteCarry>(CARRY_KEY);
export function clearCarry() { try { localStorage.removeItem(CARRY_KEY); } catch { /* blocked */ } }
/** Open a quotation's material list on the home screen. */
export const sendOpenJob = (jobId: string) => write(OPEN_JOB_KEY, jobId);
export function takeOpenJob(): string | null {
  const id = read<string>(OPEN_JOB_KEY);
  try { localStorage.removeItem(OPEN_JOB_KEY); } catch { /* blocked */ }
  return id;
}

const TYPE_NAME = { window: "Window", door: "Door", partition: "Partition", other: "Item" } as const;

/** The rate name: "Domal Window", "Z Section Door", or the item's own name. */
export function quickKind(it: QuickItem): string {
  if (it.label?.trim()) return it.label.trim();
  if (it.type === "other") return (it.name || "Other").trim();
  return `${it.series ? `${it.series} ` : ""}${TYPE_NAME[it.type]}`;
}

/** "Domal · 3 track" — what the item is under its own name; a quotation names no jali (founder 2026-11-29) */
export function quickDetail(it: QuickItem): string {
  const auto = it.label?.trim() ? quickKind({ ...it, label: undefined }) : "";
  const tracks = it.type === "window" && it.tracks ? `${it.tracks} track` : "";
  return [auto, tracks].filter(Boolean).join(" · ");
}

const QKEY = "fabriq.quotes.v1";

export function loadQuotes(): SavedQuote[] {
  const q = read<SavedQuote[]>(QKEY);
  return Array.isArray(q) ? q.filter((x) => x && x.id && x.job && Array.isArray(x.items)).sort((a, b) => b.updated - a.updated) : [];
}
export function putQuote(q: SavedQuote): SavedQuote[] {
  const full = [q, ...loadQuotes().filter((x) => x.id !== q.id)];
  const all = full.slice(0, 100);
  noteTrimmed("quote", full.slice(100).map((x) => x.id));
  write(QKEY, all);
  return all;
}
export function dropQuote(id: string): SavedQuote[] {
  const all = loadQuotes().filter((x) => x.id !== id);
  write(QKEY, all);
  return all;
}
/** A fresh quotation with the next number on this phone. */
export function newQuote(): SavedQuote {
  return { id: `q${Date.now().toString(36)}`, updated: Date.now(), items: [], job: { ...loadJob(`__new-${Date.now()}`) } };
}

/** A job's quotation is kept under the customer's name, or its sizes when there is none. */
export const jobQuoteKey = (items: JobItem[], jobName: string): string =>
  jobName.trim() || `job-${[...JSON.stringify(items.map((it) => [it.width, it.height, it.qty]))].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7)}`;

/** What this job's quotation brings the shop, before GST — null until every item has a rate. */
export function quotedForJob(items: JobItem[], jobName: string, jobId: string | null): number | null {
  const d = loadDefaults(), linked = jobId ? loadQuotes().find((q) => q.jobId === jobId) : undefined;
  const job = linked?.job ?? loadJob(jobQuoteKey(items, jobName));
  const t = quoteTotals({
    ...(linked ? quickPricing(linked.items, d.rates) : { rates: d.rates, lines: items.map((it) => ({ id: it.id, kind: rateKind(it, it.system === "studio" ? systemOfItem(it)?.name : undefined), qty: it.qty, sqft: sqftOf(it) })) }),
    extras: job.extras, discount: job.discount, gst: false,
  });
  return t.missing.length || !t.taxable ? null : t.taxable;
}
