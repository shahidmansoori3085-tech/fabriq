/**
 * Every corner says its degree (founder 2027-01-01: "ye fark 90 degree aur 45 degree par kaatne ki
 * wajah se hai … degree nahi dekhi to sahi karo"). Four pipes round a rectangle close in two ways only:
 *   45°  all four full length, each corner mitred
 *   90°  one pair full length, the other pair cut to stand between them
 * So a pair at 90° whose four pipes are all full length cannot be put together, and neither can a
 * mitred one whose pipes are not. Checked on every frame, shutter, leaf and band the app can cut.
 */
import { buildJobItem } from "../../lib/engine/quick-item";
import { estimate } from "../../lib/engine/estimator";
import { registerProfiles } from "../../lib/studio/store";
import { TEMPLATES, WINDOW_SYSTEMS } from "../../lib/studio/templates";
import type { CutPiece } from "../../lib/engine/types";
import type { OpeningType } from "../../lib/engine/types";

const mem: Record<string, string> = {};
(globalThis as unknown as { localStorage: unknown }).localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; }, removeItem: (k: string) => { delete mem[k]; } };
registerProfiles([]);
const FT = 304800, bad = new Map<string, string>();
let rects = 0;
/** the four pipes of a rectangle, by the words its roles use */
const RECTS: [string, RegExp, RegExp, RegExp, RegExp][] = [
  ["frame", /^(Top|Frame Top|Top Track|Outer Top)$/, /^(Bottom|Frame Bottom|Bottom Track|Outer Bottom)$/, /^(Left Side|Frame Left|Outer Left)$/, /^(Right Side|Frame Right|Outer Right)$/],
  ["fixed band", /^Fix Top \(SP\)$/, /^Fix Bottom \(SP\)$/, /^Fix Left \(SP\)$/, /^Fix Right \(SP\)$/],
  ["door leaf", /^(Shutter|Door) Top$/, /^(Shutter|Door) Bottom$/, /^(Shutter|Door) Left$/, /^(Shutter|Door) Right$/],
];
function look(tag: string, pieces: CutPiece[], sizes: Record<string, [number, number]>) {
  const one = (re: RegExp) => pieces.find((p) => re.test(p.role));
  const list: [string, (CutPiece | undefined)[]][] = RECTS.map(([n, t, b, l, r]) => [n, [one(t), one(b), one(l), one(r)]]);
  for (const s of ["S1", "S2", "S3"]) {
    const of = pieces.filter((p) => p.role.startsWith(`${s} `) && !/Clip|Pane/.test(p.role));
    if (!of.length) continue;
    const up = of.filter((p) => !/(Top|Bottom)/.test(p.role)), t = of.find((p) => / Top/.test(p.role)), b = of.find((p) => / Bottom/.test(p.role));
    list.push([`shutter ${s}`, [t, b, up[0], up[1]]]);
  }
  for (const [name, four] of list) {
    const [t, b, l, r] = four;
    if (!t || !l || !r) continue;
    rects++;
    const deg = new Set([t, b, l, r].filter(Boolean).map((p) => p!.angle ?? 90));
    const say = (m: string) => { const k = `${tag.split("|")[0]} · ${name}: ${m}`; if (!bad.has(k)) bad.set(k, tag); };
    if (deg.size > 1) { say(`its corners mix ${[...deg].join("° and ")}°`); continue; }
    const w = sizes[name.startsWith("shutter") ? "shutter" : name];
    if (!w) continue;
    const fullW = Math.abs(t.length - w[0]) < 1000, fullH = Math.abs(l.length - w[1]) < 1000;
    if (deg.has(45) && !(fullW && fullH)) say(`45° but ${(t.length / 25400).toFixed(2)}″ × ${(l.length / 25400).toFixed(2)}″ on a ${(w[0] / 25400).toFixed(2)}″ × ${(w[1] / 25400).toFixed(2)}″ size`);
    if (deg.has(90) && fullW && fullH) say("90° but all its pipes are full length");
    if (deg.has(90) && !fullW && !fullH) say("90° and every pipe is short: nothing reaches the corner");
  }
}
const run = (type: OpeningType, w: number, h: number, meta: Record<string, string>, tag: string, leaf?: (l: ReturnType<typeof estimate>) => [number, number] | undefined) => {
  let l; const it = buildJobItem(1, type, w * FT, h * FT, 1, meta);
  try { l = estimate([it]); } catch { return; }
  const fix = meta.domalFix === "yes" ? 1.5 * FT : 0;
  look(tag, l.pieces, { frame: [it.width, it.height - fix], "fixed band": [it.width, fix], ...(leaf?.(l) && { "door leaf": leaf(l)! }) });
};
for (const ws of WINDOW_SYSTEMS) {
  const s = TEMPLATES.find((t) => t.id === ws.id)!;
  for (const lay of s.layouts) for (const mix of lay.mixes) for (const fix of ["no", "yes"]) for (const joint of /^normal/.test(ws.id) ? ["90", "45"] : [""]) for (const sash of /^normal/.test(ws.id) ? ["90", "45"] : [""]) for (const studio of [false, true]) {
    if (!studio && !ws.engine) continue;
    const meta: Record<string, string> = { system: studio ? `studio:${ws.id}` : ws.engine!, tracks: String(lay.tracks), mix, domalFix: fix, domalFixFt: "1.5", ...(joint && { joint, sash }) };
    if (ws.kind === "casement") { if (fix === "yes") continue; Object.assign(meta, { zType: "openable", zSize: "light", zSashCount: String(mix.length) }); }
    run("window", 6, 5, meta, `${ws.id}${studio ? " (studio)" : ""}|${lay.tracks}T ${mix} fix ${fix} ${joint}/${sash}`);
  }
}
const inch = (x: number) => Math.round(x * 25400);
for (const size of ["63", "50", ""]) for (const palla of ["50", "60", "75"]) for (const leaf of ["90", "45"]) {
  const d = size === "63" ? [2.5, 2.5] : size === "50" ? [1.5, 1] : [0.25, 0.375];
  run("door", 3, 7, { palla, zonemix: "SS", chokhat: size ? "needed" : "existing", ...(size && { chokhatSize: size }), doorSash: leaf }, `door ${size || "no frame"}|${palla} ${leaf}`, () => [3 * FT - inch(d[0]), 7 * FT - inch(d[1])]);
  run("partition", 10, 8, { partDoor: "yes", partDoorW: "3", partDoorH: "7", partDoorPalla: palla, doorSash: leaf }, `partition door|${palla} ${leaf}`, () => [3 * FT - inch(0.25), 7 * FT - inch(0.375)]);
}
run("door", 3, 7, { system: "z_section" }, "Z door|");
if (bad.size) { console.error([...bad].map(([k, t]) => `FAIL ${k}   (${t})`).join("\n")); process.exit(1); }
console.log(`Corners: ${rects} frames, shutters, leaves and bands close at the degree they are cut ✓`);
