/**
 * A hinged door and a partition's door, built from their sections (founder 2027-01-01: "door dekho kaha
 * problem aa rahi hai… pukhta karna hai"), and against doors made on camera.
 *
 *   npx tsx evals/engine/door-geometry.ts
 *
 * The sections' sizes are OMEO's: 2000 / 5000 / 3050 stand 50 / 63 / 75 in the door with a 10 mm
 * groove; the 63 × 40 frame's step is 28.2 mm off the wall, the 50 × 25 one's 13 mm.
 */
import { readFileSync } from "node:fs";
import { buildJobItem } from "../../lib/engine/quick-item";
import { estimate, doorGeometry, partitionLayout } from "../../lib/engine/estimator";
import { bounds, rayToMaterial, type Pt, type Solid } from "../../lib/studio/assemble";

let fails = 0, built = 0;
const check = (ok: boolean, msg: string) => { if (!ok) { fails++; console.error("FAIL", msg); } };
const IN = 25400, MM = 1000, SUT = 3175, FT = 304800;

// —— the step of each frame, off its own drawing ——
const clean = JSON.parse(readFileSync("lib/studio/shapes/clean.json", "utf8")) as Record<string, { w: number; d: string }>;
function solid(id: string, mm: number): Solid {
  const k = mm / clean[id].w;
  return clean[id].d.split(/(?=M)/).map((sub) => {
    const n = [...sub.matchAll(/-?\d*\.?\d+/g)].map(Number), rel = /l/.test(sub), l: Pt[] = [[n[0] * k, n[1] * k]];
    for (let i = 2, x = n[0], y = n[1]; i + 1 < n.length; i += 2) { x = rel ? x + n[i] : n[i]; y = rel ? y + n[i + 1] : n[i + 1]; l.push([x * k, y * k]); }
    return l;
  }).filter((l) => l.length > 2);
}
/** how far the metal behind the leaf stands off the wall, and how deep the step is for the leaf */
function step(id: string, mm: number) {
  const s = solid(id, mm), b = bounds(s), depth = b.y1 - b.y0, top = (x: number) => rayToMaterial(s, b.x0 + x, b.y0 - 1, 0, 1, 90) - 1;
  let from = mm; for (let x = mm - 1; x > 0 && top(x) > 5; x -= 0.5) from = x;
  return { wall: depth - top(mm - 5), seat: mm - from };
}
const FRAMES = { "63": step("door_frame_pattam", 63), "50": step("door_frame_50", 50) };
for (const [n, f] of Object.entries(FRAMES)) check(f.seat >= 25, `${n} frame: its step is ${f.seat} mm deep, the shutter is 25`);
const FACE = { "50": 50, "60": 63, "75": 75 } as const;

// —— every door stands in its frame ——
for (const [w, h] of [[24, 72], [26, 78], [30, 84], [36, 84], [37, 79], [42, 90]]) for (const palla of ["50", "60", "75"] as const) for (const mix of ["S", "SS", "GS", "SSS", "SSSS"]) for (const frame of ["63", "50", "existing"] as const) for (const cut of ["90", "45"]) {
  const it = buildJobItem(1, "door", w * IN, h * IN, 1, { doorSash: cut, palla, zonemix: mix, rails: String(mix.length - 1), chokhat: frame === "existing" ? "existing" : "needed", ...(frame !== "existing" && { chokhatSize: frame }) });
  const l = estimate([it]), d = doorGeometry(it), tag = `${w}×${h} ${palla} ${mix} ${frame} ${cut}°`;
  built++;
  const wall = frame === "existing" ? 0 : FRAMES[frame].wall;
  const gapW = (w * IN - d.leafW) / MM / 2 - wall, gapH = (h * IN - d.leafH) / MM - wall;
  check(gapW >= 2.5 && gapW <= 7, `${tag}: ${gapW.toFixed(1)} mm between shutter and frame on each side`);
  check(gapH >= 8 && gapH <= 37, `${tag}: ${gapH.toFixed(1)} mm for the top gap and the floor`);
  const len = (re: RegExp) => l.pieces.filter((p) => re.test(p.role)).map((p) => p.length);
  // the rails close the leaf: upright + rail + upright = its width; rails and panes its height
  const between = cut === "45" ? /Center Rail/ : /Shutter (Top|Bottom)|Center Rail/;
  check(len(between).length === mix.length + (cut === "45" ? -1 : 1) && len(between).every((x) => x + 2 * FACE[palla] * MM === d.leafW), `${tag}: a rail does not fit between the uprights`);
  // mitred: all four run the leaf's full size
  if (cut === "45") check(len(/Shutter (Top|Bottom)/).every((x) => x === d.leafW), `${tag}: a mitred top is the leaf's width`);
  check(len(/Shutter (Left|Right)/).every((x) => x === d.leafH), `${tag}: uprights`);
  check(Math.abs(mix.length * d.paneH + (mix.length + 1) * FACE[palla] * MM - d.leafH) <= mix.length, `${tag}: rails and panes do not add up to the height`);
  const panels = [...l.glass, ...l.sheet.panels];
  check(panels.reduce((a, p) => a + p.count, 0) === mix.length, `${tag}: ${mix.length} panels`);
  for (const p of panels) for (const held of [(p.width - d.railW) / MM / 2, (p.height - d.paneH) / MM / 2]) check(held >= 6 && held <= 9, `${tag}: panel ${held.toFixed(1)} mm in a 10 mm groove`);
  check(l.pieces.filter((p) => p.sectionId === (frame === "50" ? "door_frame_50" : "door_frame_pattam")).length === (frame === "existing" ? 0 : 3), `${tag}: frame of three pieces`);
}

// —— doors made on camera and the founder's own (± 1 sut) ——
const near = (what: string, got: number, inch: number) => check(Math.abs(got - inch * IN) <= SUT + 100, `${what}: ${(got / IN).toFixed(3)}″, made ${inch}″`);
const made = (w: number, h: number, meta: Record<string, string>) => { const l = estimate([buildJobItem(1, "door", w * IN, h * IN, 1, { chokhat: "needed", zonemix: "SS", ...meta })]); return { side: l.pieces.find((p) => p.role === "Shutter Left")!.length, rail: l.pieces.find((p) => /Center Rail/.test(p.role))!.length, sheet: l.sheet.panels[0] }; };
{
  const d = made(37, 79, { palla: "50", chokhatSize: "63" }); // Work Factory, thick frame: uprights 77 (½″ closer to the floor than ours)
  near("37 × 79, rails", d.rail, 30.5); near("37 × 79, sheet width", d.sheet.width, 31.25); check(d.side < 77 * IN && d.side >= 76.4 * IN, "37 × 79, uprights");
  const t = made(30, 72, { palla: "50", chokhatSize: "50" }); // 2″×1″ bathroom door: 72 → 71, rails width − 5½″
  near("30 × 72, uprights", t.side, 71); near("30 × 72, rails", t.rail, 24.5);
  const f = made(30, 84, { palla: "75", chokhatSize: "63" }); // the founder's job: a 27½″ × 81½″ shutter
  near("30 × 84, uprights", f.side, 81.5); near("30 × 84, shutter", f.rail + 150 * MM, 27.5);
  // mitred, as he bought it: 218″ of pipe round the shutter
  const round = estimate([buildJobItem(1, "door", 30 * IN, 84 * IN, 1, { chokhat: "needed", chokhatSize: "63", palla: "75", zonemix: "SSS", doorSash: "45" })]).pieces.filter((p) => /^Shutter/.test(p.role)).reduce((a, p) => a + p.length, 0);
  near("30 × 84, pipe round the shutter", round, 218);
}

// —— a partition's door, SP/DP and Z ——
for (const [W, H] of [[8, 7], [10, 8], [14, 9]]) for (const dw of ["2.5", "3"]) for (const dh of ["6.5", "7"]) for (const c of ["", "0", "1", "2", "3", "4"]) for (const palla of ["50", "60", "75"] as const) {
  const it = buildJobItem(1, "partition", W * FT, H * FT, 1, { partDoor: "yes", partDoorW: dw, partDoorH: dh, partDoorPalla: palla, ...(c && { partDoorCenters: c }) });
  const l = estimate([it]), n = c ? +c : 1, tag = `partition ${W}×${H}, door ${dw}×${dh}, ${palla}, ${c || "not said"} center`;
  built++;
  const side = l.pieces.filter((p) => /^Door (Left|Right)$/.test(p.role)), rail = l.pieces.filter((p) => /^Door (Top|Bottom|Middle)/.test(p.role));
  check(side.length === 2 && rail.length === n + 2, `${tag}: ${rail.length} rails`);
  check(rail.filter((p) => /Middle/.test(p.role)).every((p) => p.sectionId === `door_center_${palla}`) && [...side, ...rail].every((p) => p.sectionId.endsWith(`_${palla}`)), `${tag}: its sections`);
  const gap = +dw * FT - (rail[0].length + 2 * FACE[palla] * MM);
  check(Math.abs(gap - 2 * SUT) < 2, `${tag}: shutter ${gap / MM} mm narrower than its opening, want 2 sut`);
  check(partitionLayout(it).doorRails === n, `${tag}: the drawing shows ${partitionLayout(it).doorRails}`);
  check(l.sheet.panels.reduce((a, p) => a + p.count, 0) === n, `${tag}: glass on top, sheet in the rest`);
  const z = estimate([buildJobItem(1, "partition", W * FT, H * FT, 1, { system: "z_section", partDoor: "yes", partDoorW: dw, partDoorH: dh, ...(c && { partDoorCenters: c }) })]);
  const zn = c ? +c : 0, pane = z.glass.filter((g) => Math.abs(g.width - z.glass[z.glass.length - 1].width) < 2);
  check(z.pieces.filter((p) => p.sectionId === "z_clip" && /Pane/.test(p.role)).length === (zn ? 4 * (zn + 1) : 0) && pane.length >= zn + 1, `Z ${tag}: panes`);
}
if (fails) process.exit(1);
console.log(`Doors from their sections: ${built} doors stand in their frames; frame steps ${FRAMES["63"].wall.toFixed(1)} and ${FRAMES["50"].wall.toFixed(1)} mm; three made doors agree within a sut ✓`);
