/**
 * Saved projects — the reason a fabricator comes back tomorrow.
 *
 * A project stores the full JobItem[] (not just a summary) so a job can be
 * REOPENED, not merely listed. Everything here is JSON-safe and lives in
 * localStorage; there is no server and no account.
 *
 * Summary fields (sqft / scrapPct / amount) are denormalised so the home
 * screen can render cards and lifetime stats without re-running the estimator.
 * They are only ever written from real computed output — never guessed.
 */
import type { JobItem } from "@/lib/engine/types";
import { sqft as sqftOf } from "@/lib/engine/units";
import type { CostSheet } from "@/lib/costing";
import { noteTrimmed } from "@/lib/trimmed";
import type { SavedOrder } from "@/components/order-edit";

const KEY = "fabriq_projects";
/** Keep storage bounded; a shop that does 50+ jobs still loads instantly. */
const MAX = 50;

export interface ProjectRec {
  id: string;
  title: string;
  created: number;
  updated: number;
  items: JobItem[];
  /** total opening area, ft² */
  sqft: number;
  /** cutting waste of the last estimate, % — 0 until the result screen reports it */
  scrapPct: number;
  /** quoted total in ₹ — 0 means "not quoted yet", which the UI shows as a pending stage */
  amount: number;
  customer?: string;
  /** what this job costs the shop, at the rates it was worked out with (lib/costing.ts) */
  cost?: CostSheet;
  /** orders changed by hand before sending (components/order-edit.tsx) */
  orders?: Partial<Record<"aluminium" | "glass" | "hardware", SavedOrder>>;
}

function isProject(v: unknown): v is ProjectRec {
  const p = v as ProjectRec;
  return !!p && typeof p.id === "string" && Array.isArray(p.items);
}

export function loadProjects(): ProjectRec[] {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || "[]");
    if (!Array.isArray(raw)) return [];
    // Drops anything written by an older shape that cannot be reopened.
    return raw.filter(isProject).map(unpack).sort((a, b) => b.updated - a.updated);
  } catch {
    return [];
  }
}

/**
 * Every window keeps the series it was cut with, about 9 KB of it, so a shop's 50 jobs overran what a
 * phone gives one app (some 300 to 600 windows) and new work was then not kept, unsaid (2026-12-31).
 * A job is stored with each series once: its windows only point to it ("@0", "@1"…).
 */
type Packed = ProjectRec & { series?: string[] };
export function pack(p: ProjectRec): Packed {
  const series: string[] = [];
  const items = p.items.map((it) => {
    const s = it.meta?.studio;
    if (!s || s.startsWith("@")) return it;
    let at = series.indexOf(s);
    if (at < 0) at = series.push(s) - 1;
    return { ...it, meta: { ...it.meta, studio: `@${at}` } };
  });
  return series.length ? { ...p, items, series } : p;
}
export function unpack(p: ProjectRec): ProjectRec {
  const { series, ...rest } = p as Packed;
  if (!series) return p;
  return { ...rest, items: rest.items.map((it) => {
    const m = /^@(\d+)$/.exec(it.meta?.studio ?? "");
    return m && series[+m[1]] ? { ...it, meta: { ...it.meta, studio: series[+m[1]] } } : it;
  }) };
}

let kept = true;
/** false: the phone's storage is full (or blocked) and the last change is only on this screen. */
export const jobsKept = (): boolean => kept;

function write(list: ProjectRec[]): ProjectRec[] {
  const sorted = list.sort((a, b) => b.updated - a.updated);
  const next = sorted.slice(0, MAX);
  noteTrimmed("project", sorted.slice(MAX).map((p) => p.id));
  try { localStorage.setItem(KEY, JSON.stringify(next.map(pack))); kept = true; } catch { kept = false; }
  return next;
}

export function newProjectId(): string {
  return `p-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

/** Insert or replace a project, keeping `created` from the original. */
export function saveProject(p: ProjectRec): ProjectRec[] {
  const list = loadProjects();
  const prev = list.find((x) => x.id === p.id);
  const merged: ProjectRec = { cost: prev?.cost, orders: prev?.orders, ...p, created: prev?.created ?? p.created, updated: Date.now() };
  return write([merged, ...list.filter((x) => x.id !== p.id)]);
}

/**
 * Patch the summary of an existing project. Used by the result screen to report
 * real scrap / quote figures as the fabricator works, without owning the record.
 * No-op if the project was never saved — so a stray callback cannot create junk.
 */
export function patchProject(id: string, patch: Partial<Omit<ProjectRec, "id" | "items" | "created">>): void {
  const list = loadProjects();
  const cur = list.find((x) => x.id === id);
  if (!cur) return;
  // A summary figure is not an edit: only write when something changed, and
  // keep `updated` — viewing a job must not move it to the top as "Just now".
  const k = Object.keys(patch) as (keyof typeof patch)[];
  if (k.every((key) => cur[key] === patch[key])) return;
  write([{ ...cur, ...patch }, ...list.filter((x) => x.id !== id)]);
}

export function removeProject(id: string): ProjectRec[] {
  // its quotation goes with it (lib/quote.ts keeps it under the job)
  try { localStorage.removeItem(`fabriq.quote.job.v1.job:${id}`); } catch { /* storage blocked */ }
  return write(loadProjects().filter((p) => p.id !== id));
}

/** "3 Window · 1 Door" — a title the fabricator recognises without opening it. */
export function autoTitle(items: JobItem[]): string {
  const LABEL: Record<string, string> = { window: "Window", door: "Door", partition: "Partition" };
  const count = new Map<string, number>();
  for (const it of items) count.set(it.type, (count.get(it.type) ?? 0) + it.qty);
  const parts = [...count.entries()].map(([t, n]) => `${n} ${LABEL[t] ?? t}${n === 1 ? "" : "s"}`);
  return parts.join(" · ") || "Untitled job";
}

/** Total opening area across every unit, ft². */
export function totalSqft(items: JobItem[]): number {
  return items.reduce((a, it) => a + sqftOf(it.width, it.height) * it.qty, 0);
}
