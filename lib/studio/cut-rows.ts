/**
 * A series' cuts as a shop reads them (founder 2026-12-23): one line per length on one window,
 * beside FabriQ's own, and a change made by typing the size — no formula, no section.
 */
import type { Um } from "../engine/units";
import type { PartDef, StudioSystem } from "./model";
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
}

const FRAME = new Set(["frame-top", "frame-bottom", "frame-left", "frame-right", "mullion"]);

export function cutRows(sys: StudioSystem, std: StudioSystem, job: StudioJob): CutRow[] {
  const vars = jobVars(sys, job);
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
      partial: partial(id),
    };
  });
  const glass = ([["w", "Glass width"], ["h", "Glass height"]] as const).map(([k, label]): CutRow => {
    const id = sys.infill[k];
    return { id, group: "Glass", label, pieces: [], value: now[id] ?? null, standard: was[std.infill[k]] ?? null, partial: partial(id) };
  });
  const order = { Frame: 0, Shutter: 1, Glass: 2 };
  return [...rows.sort((a, b) => order[a.group] - order[b.group]), ...glass];
}

/** The system with this line cut to `to` on this window. `only`: just these pieces of it (else all of them). */
export function changeCut(sys: StudioSystem, row: CutRow, to: Um, job: StudioJob, only?: string[]): StudioSystem {
  const vars = jobVars(sys, job);
  if (row.group === "Glass") return row.value === null ? sys : bumpSize(sys, row.id, to - row.value, vars);
  const all = row.pieces.flatMap((p) => p.ids);
  const ids = only?.length ? only : all;
  const base = ids.length < all.length ? ownCut(sys, ids) : sys;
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

/** The other lines that move when one is changed (the glass follows its shutter). */
export function alsoMoves(before: CutRow[], after: CutRow[], id: string): { label: string; from: Um; to: Um }[] {
  return after.flatMap((r) => {
    const b = before.find((x) => x.id === r.id);
    return r.id !== id && b && b.value !== null && r.value !== null && b.value !== r.value ? [{ label: r.label, from: b.value, to: r.value }] : [];
  });
}
