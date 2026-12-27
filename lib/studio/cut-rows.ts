/**
 * A series' cuts as a shop reads them (founder 2026-12-23): one line per length on one window,
 * beside FabriQ's own, and a change made by typing the size. Since 2026-12-27 each line also says
 * its formula ("Height − 2″ 5s"), which can be typed too, for every window type or for one.
 */
import type { Um } from "../engine/units";
import type { Cond, PartDef, SizeCase, StudioSystem } from "./model";
import { fmtDelta, layoutLabel, mixText, ruleText, type StudioUnit } from "./format";
import { computeSizes, jobVars, matches, type StudioJob } from "./evaluate";
import { bumpSize, caseIndex, ownCut, partLabel, setCut } from "./edit";

export interface CutRow {
  /** the size's id in the system */
  id: string;
  group: "Frame" | "Shutter" | "Glass";
  label: string;
  /** the pieces cut to it, by name; each name's part ids */
  pieces: { name: string; ids: string[] }[];
  value: Um | null;
  /** FabriQ's own cut for it on this window */
  standard: Um | null;
  /** the rule covers only windows like this one (this opening, this meeting side…) */
  partial: boolean;
  /** the rule behind it: `lead` before the last plus or minus ("Width ÷ 2"), what is added (µm), and its length without that */
  rule: Rule;
  /** FabriQ's own rule on this window */
  standardRule: Rule;
  /** the shop's own rule for this window type alone */
  own: boolean;
}
export interface Rule {
  lead: (unit: StudioUnit) => string; add: Um | null; raw: Um | null;
  /** the size it starts from, when that is not the window's own width or height */
  from?: { id: string; name: string; value: Um | null };
}

/** "Height − 2″ 5s" */
export const formulaText = (r: Rule, unit: StudioUnit): string =>
  r.add === null ? `${r.lead(unit)} ± ?` : Math.abs(r.add) < 400 ? r.lead(unit) : `${r.lead(unit)} ${fmtDelta(r.add, unit).replace("~", "")}`;

const shopName = (sys: StudioSystem, id: string) =>
  id === "W" ? "Width" : id === "H" ? "Height" : (sys.sizes.find((s) => s.id === id)?.label ?? id).replace(/\s*\(.*?\)/g, "");
function ruleOf(sys: StudioSystem, id: string, vars: Record<string, string>, values: Record<string, Um | null>): Rule {
  const c = sys.sizes.find((s) => s.id === id)?.cases[caseIndex(sys, id, vars)];
  if (!c) return { lead: () => shopName(sys, id), add: 0, raw: values[id] ?? null };
  const from = values[c.base];
  return {
    lead: (unit) => ruleText({ ...c, add: 0 }, shopName(sys, c.base), unit).replace(/~/g, ""), add: c.add,
    from: c.base === "W" || c.base === "H" ? undefined : { id: c.base, name: shopName(sys, c.base), value: from ?? null },
    raw: from == null ? null : Math.round((from * (c.num ?? 1) + (c.pre ?? 0)) / (c.den ?? 1)),
  };
}

const FRAME = new Set(["frame-top", "frame-bottom", "frame-left", "frame-right", "mullion"]);

export function cutRows(sys: StudioSystem, std: StudioSystem, job: StudioJob): CutRow[] {
  const vars = jobVars(sys, job), stdVars = jobVars(std, job);
  const now = computeSizes(sys, job).values, was = computeSizes(std, job).values;
  const by = new Map<string, PartDef[]>();
  for (const p of sys.parts) {
    if (p.enabled === false || !matches(p.when, vars)) continue;
    by.set(p.length, [...(by.get(p.length) ?? []), p]);
  }
  const partial = (id: string) => {
    const cases = sys.sizes.find((s) => s.id === id)?.cases ?? [];
    return cases.length > 1 && !!cases[caseIndex(sys, id, vars)]?.when;
  };
  const rows = [...by].map(([id, parts]): CutRow => {
    const names = new Map<string, string[]>();
    for (const p of parts) names.set(partLabel(p), [...(names.get(partLabel(p)) ?? []), p.id]);
    const pieces = [...names].map(([name, ids]) => ({ name, ids }));
    const size = sys.sizes.find((s) => s.id === id);
    const stdPart = std.parts.find((x) => x.id === parts[0].id);
    // a length some piece was taken out of is named by the pieces still on it
    const split = !!stdPart && std.parts.some((x) => x.length === stdPart.length && sys.parts.find((y) => y.id === x.id)?.length !== id);
    return {
      id, pieces, value: now[id] ?? null, standard: stdPart ? was[stdPart.length] ?? null : null,
      group: parts.some((p) => FRAME.has(p.place ?? "") || p.id === "trackClip") ? "Frame" : "Shutter",
      label: !size || split ? pieces.map((x) => x.name).join(", ") : size.label,
      partial: partial(id), rule: ruleOf(sys, id, vars, now), own: isOwn(sys, id, vars),
      standardRule: ruleOf(std, stdPart?.length ?? id, stdVars, was),
    };
  });
  const glass = ([["w", "Glass width"], ["h", "Glass height"]] as const).map(([k, label]): CutRow => {
    const id = sys.infill[k];
    return { id, group: "Glass", label, pieces: [], value: now[id] ?? null, standard: was[std.infill[k]] ?? null, partial: partial(id),
      rule: ruleOf(sys, id, vars, now), standardRule: ruleOf(std, std.infill[k], stdVars, was), own: isOwn(sys, id, vars) };
  });
  const order = { Frame: 0, Shutter: 1, Glass: 2 };
  return [...rows.sort((a, b) => order[a.group] - order[b.group]), ...glass];
}

/* —— one rule for every window type, or one for this type alone —— */

const isOwn = (sys: StudioSystem, id: string, vars: Record<string, string>) => !!sys.sizes.find((s) => s.id === id)?.cases[caseIndex(sys, id, vars)]?.own;
/** This window's type: its tracks and what the shutters carry. An openable window's cuts follow its number of sashes. */
const typeCond = (sys: StudioSystem, job: StudioJob): Cond => (sys.family === "casement" ? { tracks: String(job.tracks) } : { tracks: String(job.tracks), mix: job.mix });
/** `type`: the rule used on this window becomes this type's own copy; `all`: its own copy goes, the common rule is used again. */
function scoped(sys: StudioSystem, ids: string[], job: StudioJob, scope: Scope): StudioSystem {
  const vars = jobVars(sys, job);
  return { ...sys, sizes: sys.sizes.map((s) => {
    if (!ids.includes(s.id)) return s;
    const i = caseIndex(sys, s.id, vars), c = s.cases[i];
    if (!c || !!c.own === (scope === "type")) return s;
    if (scope === "all") return { ...s, cases: s.cases.filter((_, k) => k !== i) };
    const mine: SizeCase = { ...c, when: { ...c.when, ...typeCond(sys, job) }, own: true };
    return { ...s, cases: [...s.cases.slice(0, i), mine, ...s.cases.slice(i)] };
  }) };
}
export type Scope = "all" | "type";

/** The system with this line cut to `to` on this window. `only`: just these pieces of it (else all of them).
 *  `scope`: on every type that shares its rule, or on this window type alone. */
export function changeCut(sys: StudioSystem, row: CutRow, to: Um, job: StudioJob, only?: string[], scope: Scope = row.own ? "type" : "all"): StudioSystem {
  const vars = jobVars(sys, job);
  if (row.group === "Glass") {
    const base = scoped(sys, [row.id], job, scope), at = computeSizes(base, job).values[row.id];
    if (at != null) return bumpSize(base, row.id, to - at, vars);
    const raw = ruleOf(base, row.id, vars, computeSizes(base, job).values).raw;
    return raw === null ? sys : { ...base, sizes: base.sizes.map((s) => (s.id !== row.id ? s : { ...s, cases: s.cases.map((c, k) => (k === caseIndex(base, row.id, vars) ? { ...c, add: to - raw } : c)) })) };
  }
  const all = row.pieces.flatMap((p) => p.ids);
  const ids = only?.length ? only : all;
  const split = ids.length < all.length ? ownCut(sys, ids) : sys;
  const base = scoped(split, split.parts.filter((p) => ids.includes(p.id)).map((p) => p.length), job, scope);
  const values = computeSizes(base, job).values;
  let next = base;
  // one shared size moves once; a piece cut straight to the window takes a size of its own
  const done = new Set<string>();
  for (const id of ids) {
    const part = next.parts.find((p) => p.id === id);
    if (!part || done.has(part.length)) continue;
    if (part.length !== "W" && part.length !== "H") done.add(part.length);
    next = setCut(next, part, to, vars, values);
  }
  return next;
}

export interface WindowType { tracks: number; mix: string }
export const typesOf = (sys: StudioSystem): WindowType[] => sys.layouts.flatMap((l) => l.mixes.map((mix) => ({ tracks: l.tracks, mix })));

/** The window types on which a changed system cuts this line differently (with the same choices as this window). */
export function typesMoved(was: StudioSystem, next: StudioSystem, row: CutRow, job: StudioJob, only?: string[]): WindowType[] {
  const ids = only?.length ? only : row.pieces.flatMap((p) => p.ids);
  const cuts = (s: StudioSystem, t: WindowType) => {
    const v = computeSizes(s, { ...job, ...t, perShutter: undefined }).values;
    return JSON.stringify(row.group === "Glass" ? v[Object.values(was.infill).indexOf(row.id) === 0 ? s.infill.w : s.infill.h] : ids.map((id) => v[s.parts.find((p) => p.id === id)?.length ?? ""]));
  };
  return typesOf(was).filter((t) => cuts(was, t) !== cuts(next, t));
}
/** "Har type" · "2-track aur 3-track" · "3-track (2 glass + 1 mesh)" */
export function typesText(sys: StudioSystem, moved: WindowType[]): string {
  if (moved.length === typesOf(sys).length) return "Har type";
  return sys.layouts.flatMap((l) => {
    const here = moved.filter((t) => t.tracks === l.tracks);
    return !here.length ? [] : here.length === l.mixes.length ? [layoutLabel(sys, l.tracks)] : [`${layoutLabel(sys, l.tracks)} (${here.map((t) => mixText(t.mix)).join(", ")})`];
  }).join(", ");
}

/** The other lines that move when one is changed (the glass follows its shutter). */
export function alsoMoves(before: CutRow[], after: CutRow[], id: string): { label: string; from: Um; to: Um }[] {
  return after.flatMap((r) => {
    const b = before.find((x) => x.id === r.id);
    return r.id !== id && b && b.value !== null && r.value !== null && b.value !== r.value ? [{ label: r.label, from: b.value, to: r.value }] : [];
  });
}
