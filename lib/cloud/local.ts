/**
 * The phone's side of cloud save: read everything the app keeps as records,
 * and write cloud records back into the app's own storage. The app's screens
 * keep reading localStorage as today — cloud save sits beside them.
 */
import { keyOf, emptyState, type Row, type SyncState, type Kind } from "./sync";
import { pack, unpack, type ProjectRec } from "@/lib/projects";

/** where each kind lives on the phone */
const PROJECTS = "fabriq_projects";
const STUDIO = "fabriq_studio_v1";
/** single values kept as one record each (kind "pref", id = the key) */
const PREFS = ["fabriq_shop", "fabriq_offcuts", "fabriq_finish", "fabriq_brand", "fabriq.quote.defaults.v1", "fabriq.hardware.v1", "fabriq.costing.v1",
  // how the shop makes each series: its fixed answers go with it to a new phone
  "fabriq.ways.v1", "fabriq.checkSeries.v2"];
/** quotations (founder 2026-11-29: online too): the quotation maker's list, one record
 *  each, and each job's quotation details (customer, extras), id "job." + its key */
const QUOTES = "fabriq.quotes.v1";
const JOB_QUOTE = "fabriq.quote.job.v1.";
const STATE = "fabriq_cloud";

const read = (k: string): unknown => { try { const v = localStorage.getItem(k); return v === null ? undefined : JSON.parse(v); } catch { return undefined; } };
const write = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage full */ } };
const rawRead = (k: string): string | null => { try { return localStorage.getItem(k); } catch { return null; } };

type Item = { id: string };
/** a job is stored on the phone with each series once (lib/projects.ts) */
const whole = (p: Item): Item => (Array.isArray((p as ProjectRec).items) ? unpack(p as ProjectRec) : p);
const small = (p: Item): Item => (Array.isArray((p as ProjectRec).items) ? pack(p as ProjectRec) : p);
interface Studio { systems?: Item[]; profiles?: Item[]; [k: string]: unknown }

/** Everything this phone has now, as records. */
export function snapshot(): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  const projects = read(PROJECTS);
  if (Array.isArray(projects)) for (const p of projects as Item[]) if (p?.id) out[keyOf("project", p.id)] = whole(p); // online as it always was
  const studio = read(STUDIO) as Studio | undefined;
  for (const s of studio?.systems ?? []) if (s?.id) out[keyOf("system", s.id)] = s;
  for (const p of studio?.profiles ?? []) if (p?.id) out[keyOf("profile", p.id)] = p;
  const quotes = read(QUOTES);
  if (Array.isArray(quotes)) for (const q of quotes as Item[]) if (q?.id) out[keyOf("quote", q.id)] = q;
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k?.startsWith(JOB_QUOTE)) { const v = read(k); if (v !== undefined) out[keyOf("quote", "job." + k.slice(JOB_QUOTE.length))] = v; }
    }
  } catch { /* storage blocked */ }
  // prefs are kept as their raw text (some are plain strings, not JSON)
  for (const k of PREFS) { const v = rawRead(k); if (v !== null) out[keyOf("pref", k)] = v; }
  return out;
}

/** Write cloud records into the phone. Returns how many changed. */
export function applyRows(rows: Row[]): number {
  if (!rows.length) return 0;
  const by = (kind: Kind) => rows.filter((r) => r.kind === kind);
  const gone = (r: Row) => !!r.deleted_at || r.data === null;

  const pr = by("project");
  if (pr.length) {
    const list = ((read(PROJECTS) as Item[] | undefined) ?? []).filter((p) => p?.id);
    const map = new Map(list.map((p) => [p.id, p]));
    for (const r of pr) { if (gone(r)) map.delete(r.id); else map.set(r.id, r.data as Item); }
    // newest first, as the app keeps them
    write(PROJECTS, [...map.values()].map(small).sort((a, b) => ((b as { updated?: number }).updated ?? 0) - ((a as { updated?: number }).updated ?? 0)));
  }

  const sy = by("system"), pf = by("profile");
  if (sy.length || pf.length) {
    const studio: Studio = (read(STUDIO) as Studio | undefined) ?? { version: 1, systems: [], profiles: [] };
    const merge = (list: Item[] = [], rs: Row[]) => {
      const map = new Map(list.map((x) => [x.id, x]));
      for (const r of rs) { if (gone(r)) map.delete(r.id); else map.set(r.id, r.data as Item); }
      return [...map.values()];
    };
    studio.systems = merge(studio.systems, sy);
    studio.profiles = merge(studio.profiles, pf);
    write(STUDIO, studio);
  }

  const qs = by("quote");
  if (qs.length) {
    const list = ((read(QUOTES) as Item[] | undefined) ?? []).filter((q) => q?.id);
    const map = new Map(list.map((q) => [q.id, q]));
    let listChanged = false;
    for (const r of qs) {
      if (r.id.startsWith("job.")) {
        const k = JOB_QUOTE + r.id.slice(4);
        try { if (gone(r)) localStorage.removeItem(k); else write(k, r.data); } catch { /* storage full */ }
        continue;
      }
      listChanged = true;
      if (gone(r)) map.delete(r.id); else map.set(r.id, r.data as Item);
    }
    if (listChanged) write(QUOTES, [...map.values()].sort((a, b) => ((b as { updated?: number }).updated ?? 0) - ((a as { updated?: number }).updated ?? 0)));
  }

  for (const r of by("pref")) {
    if (!PREFS.includes(r.id)) continue;
    try { if (gone(r)) localStorage.removeItem(r.id); else localStorage.setItem(r.id, String(r.data)); } catch { /* storage full */ }
  }
  return rows.length;
}

/** Take this phone's copy of the shop's work off the phone (after logging out: it is all online).
 *  Call clearCloudLocal first, or the next sync would read this as the shop deleting everything. */
export function clearRecords(): void {
  try {
    const keys = [PROJECTS, STUDIO, QUOTES, ...PREFS, "fabriq_trimmed", "fabriq.openJob",
      // the next person's quotation numbers start from their own
      "fabriq.quote.counter.v1", "fabriq.quote.carry.v1", "fabriq.quote.openJob.v1", "fabriq.seriesOk", "fabriq.pinnedSystems"];
    for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k?.startsWith(JOB_QUOTE)) keys.push(k); }
    keys.forEach((k) => localStorage.removeItem(k));
  } catch { /* storage blocked */ }
}

/** Logged in with name and city given: the app opens at once, without internet too. */
const IN = "fabriq_in";
/** let in for this visit only, because SMS login itself was down */
const PASS = "fabriq_pass";
/** "Use once without login" (founder 2026-12-30): one visit with the whole app open, then login.
 *  FREE_USED stays on the phone; FREE_NOW is this visit (kept through a reload, gone once the app is closed). */
const FREE_USED = "fabriq_free";
const FREE_NOW = "fabriq_free_now";
export function freeLeft(): boolean { try { return localStorage.getItem(FREE_USED) !== "1"; } catch { return false; } }
export function onFreeVisit(): boolean { try { return sessionStorage.getItem(FREE_NOW) === "1"; } catch { return false; } }
export function startFree(): void {
  try { localStorage.setItem(FREE_USED, "1"); sessionStorage.setItem(FREE_NOW, "1"); sessionStorage.setItem(PASS, "1"); } catch { /* storage blocked: never locked out (mayEnter) */ }
}
export function mayEnter(): boolean {
  // storage blocked: nothing could be saved or remembered anyway, so never lock the person out
  try { return localStorage.getItem(IN) === "1" || sessionStorage.getItem(PASS) === "1"; } catch { return true; }
}
export function isIn(): boolean { try { return localStorage.getItem(IN) === "1"; } catch { return false; } }
export function setIn(on: boolean): void { try { if (on) localStorage.setItem(IN, "1"); else localStorage.removeItem(IN); sessionStorage.removeItem(PASS); sessionStorage.removeItem(FREE_NOW); localStorage.setItem(FREE_USED, "1"); /* logged in once: no free visit after logging out */ } catch { /* ignore */ } }
export function setPass(): void { try { sessionStorage.setItem(PASS, "1"); } catch { /* ignore */ } }

/** This phone's cloud link: which shop, and what it knew at the last sync. */
export interface CloudLocal { shopId: string | null; state: SyncState; lastSync: number | null }
export function loadCloudLocal(): CloudLocal {
  const v = read(STATE) as CloudLocal | undefined;
  return v && v.state ? v : { shopId: null, state: emptyState(), lastSync: null };
}
export function saveCloudLocal(c: CloudLocal): void { write(STATE, c); }
export function clearCloudLocal(): void { try { localStorage.removeItem(STATE); } catch { /* ignore */ } }
