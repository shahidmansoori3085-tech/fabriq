/**
 * What a shop's cut change did, piece by piece, for the report: each piece's
 * length on one plain window (5′ × 4′, the system's own default choices) before
 * and after, for each track count the system offers. Only the piece and how
 * many sut it moved leave the phone — no sizes of the shop's jobs.
 */
import type { StudioSystem } from "./model";
import { computeSizes, matches, jobVars, type StudioJob } from "./evaluate";
import { UM_PER_FOOT, UM_PER_SUT } from "../engine/units";

export interface CutMove { tracks: number; part: string; sut: number }

const sample = (sys: StudioSystem, tracks: number, mix: string): StudioJob =>
  ({ id: "W1", W: 5 * UM_PER_FOOT, H: 4 * UM_PER_FOOT, qty: 1, tracks, mix });

export function cutMoves(was: StudioSystem, now: StudioSystem): CutMove[] {
  const out: CutMove[] = [];
  for (const l of now.layouts) {
    const mix = l.mixes[0];
    if (!mix) continue;
    const a = computeSizes(was, sample(was, l.tracks, mix)).values;
    const b = computeSizes(now, sample(now, l.tracks, mix)).values;
    const vars = jobVars(now, sample(now, l.tracks, mix));
    for (const p of now.parts) {
      if (p.enabled === false || !matches(p.when, vars)) continue;
      const old = was.parts.find((x) => x.id === p.id);
      if (!old) continue;
      const before = a[old.length], after = b[p.length];
      if (before == null || after == null || before === after) continue;
      out.push({ tracks: l.tracks, part: p.id, sut: Math.round(((after - before) / UM_PER_SUT) * 2) / 2 });
    }
  }
  return out;
}
