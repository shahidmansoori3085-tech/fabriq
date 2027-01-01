/** Cutting any list of lengths from pipes, by the same packing the app uses for a job. */
import { packSection } from "@/lib/engine/cutting";
import { setJobBarLengths } from "@/lib/engine/sections";
import type { PackedBar } from "@/lib/engine/types";
import { toFeet } from "@/lib/engine/units";
import { inSut } from "@/lib/guide-math";

const SUT = 3175;
/** "59.2" = 59 inch 2 sut; "59.8" and up is not a sut, so it is read as a decimal inch */
function readInch(t: string): number | null {
  const m = /^(\d+)(?:\.(\d+))?$/.exec(t.trim());
  if (!m) return null;
  const s = m[2] ?? "";
  return s && !/^[0-7]$/.test(s) ? Math.round(parseFloat(t) * 25400) : Number(m[1]) * 25400 + Number(s || 0) * SUT;
}
export function cutPlan(rows: { inch: string; qty: number }[], ft: number) {
  const pieces = rows.flatMap((r) => { const l = readInch(r.inch); return l && r.qty > 0 ? Array.from({ length: r.qty }, () => l) : []; });
  if (!pieces.length) return null;
  const long = pieces.find((l) => toFeet(l) > ft);
  if (long) throw new Error(`${inSut(long)} is longer than a ${ft} ft pipe. Choose a longer pipe.`);
  if (pieces.length > 600) throw new Error("Up to 600 pieces at a time.");
  // a plain section stands for "the pipe", at the length chosen here
  const id = "2t_top";
  let bars: PackedBar[];
  setJobBarLengths({ [id]: ft });
  try { bars = packSection(id, pieces.map((length, i) => ({ sectionId: id, length, itemId: `P${i}`, role: "Piece", label: "Piece" }))); } finally { setJobBarLengths({}); }
  const bought = bars.reduce((a, b) => a + b.barLength, 0), used = pieces.reduce((a, l) => a + l, 0);
  const full = bars.filter((b) => Math.abs(toFeet(b.barLength) - ft) < 0.01).length, rest = bars.find((b) => toFeet(b.barLength) < ft - 0.01);
  return {
    full, rest: rest ? Math.round(toFeet(rest.barLength)) : 0, scrap: Math.round((1 - used / bought) * 1000) / 10,
    bars: bars.map((b) => ({ ft: Math.round(toFeet(b.barLength)), left: inSut(b.waste), cuts: [...b.pieces.reduce((m, p) => m.set(p.length, (m.get(p.length) ?? 0) + 1), new Map<number, number>())].map(([l, n]) => `${inSut(l)}${n > 1 ? ` × ${n}` : ""}`).join(" + ") })),
  };
}
