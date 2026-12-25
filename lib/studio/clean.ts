/**
 * The section alone, for a picture: no sizes, no arrows (founder 2026-12-25).
 * Every catalogue section is in shapes/clean.json (scripts/clean-sections.ts), all with one even line.
 * For drawing only — cuts are worked out from shapeOf().
 */
import type { ProfileDef } from "./model";
import { shapeOf } from "./shapes";
import clean from "./shapes/clean.json";

export interface CleanShape { w: number; h: number; d: string; /** line drawn round the metal to make thin traced walls solid */ stroke: number }

const BOOK = clean as Record<string, { w: number; h: number; d: string }>;
/** the same profile in another size */
const SAME: Record<string, string> = { door_center_60: "door_center_75", door_center_50: "door_center_75" };

export function cleanShape(id: string, p: ProfileDef | undefined): CleanShape | undefined {
  const s = shapeOf(p);
  // a section with the founder's own catalogue picture is drawn from it; the rest from the trace of its code
  const c = BOOK[id] ?? BOOK[s ? `${s.maker}|${s.code}` : SAME[id] ?? id];
  if (c) return { ...c, stroke: 0 };
  if (!s) return undefined;
  // a section the shop traced from its own photo
  return { w: s.w, h: s.h, d: s.paths.join(" "), stroke: Math.max(s.w, s.h) * (s.paths.length > 1 ? 0.01 : 0.004) };
}
