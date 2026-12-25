/**
 * A shop's own Casement Z cuts (founder 2026-12-23): an openable window is cut exactly as the
 * shop's Studio copy cuts it, and a fixed or fixed + openable window takes the same change —
 * before, changing one cut lost those windows altogether.
 */
import { buildJobItem } from "../../lib/engine/quick-item";
import { estimate } from "../../lib/engine/estimator";
import { evaluate } from "../../lib/studio/evaluate";
import { TEMPLATES } from "../../lib/studio/templates";
import { changeCut, cutRows } from "../../lib/studio/cut-rows";
import { sameZSections, zCuts } from "../../lib/studio/z-cuts";
import { UM_PER_SUT, feet } from "../../lib/engine/units";

let fails = 0, n = 0;
const check = (ok: boolean, msg: string) => { n++; if (!ok) { fails++; console.error("FAIL", msg); } };
const std = TEMPLATES.find((t) => t.id === "z-40")!;
const W = feet(5), H = feet(4), D = UM_PER_SUT;
check(zCuts(std, std) === null, "nothing changed: nothing sent");

const item = (meta: Record<string, string>, own = std) => {
  const c = zCuts(own, std);
  return buildJobItem(1, "window", W, H, 1, { system: "z_section", zSize: "light", ...meta, ...(c && { zCut: JSON.stringify(c) }) });
};
const cut = (meta: Record<string, string>, own = std) => {
  const r = estimate([item(meta, own)]);
  return { pieces: r.pieces.map((p) => `${p.role} ${p.length}`).sort(), len: (role: string) => r.pieces.find((p) => p.role === role)?.length, glass: r.glass.map((g) => `${g.width}x${g.height}x${g.count}`).sort() };
};

for (const sashes of [1, 2, 3, 4]) {
  const job = { id: "W1", W, H, qty: 1, tracks: sashes, mix: "G".repeat(sashes) };
  for (const row of cutRows(std, std, job)) for (const only of [undefined, ...row.pieces.slice(0, row.pieces.length > 1 ? undefined : 0).map((p) => p.ids)]) {
    if (row.value === null) continue;
    const own = changeCut(std, row, row.value - 2 * D, job, only);
    check(sameZSections(own, std), `${row.label}: still FabriQ's sections`);
    const a = cut({ zType: "openable", zSashCount: String(sashes) }, own);
    const s = evaluate(own, job), b = s.pieces.map((p) => `${p.role} ${p.length}`).sort();
    check(a.pieces.join() === b.join(), `${sashes} sash, ${row.label}${only ? ` only ${only}` : ""}: pieces as the shop's copy`);
    const gs = new Map<string, number>(); estimate([item({ zType: "openable", zSashCount: String(sashes) }, own)]).glass.forEach((g) => gs.set(`${g.width}x${g.height}`, (gs.get(`${g.width}x${g.height}`) ?? 0) + g.count));
    check([...gs].map(([k, c]) => `${k}x${c}`).sort().join() === s.panels.map((p) => `${p.w}x${p.h}x${p.count}`).sort().join(), `${sashes} sash, ${row.label}: glass as the shop's copy`);
  }
}

// the same change on the windows the copy could not make
const job2 = { id: "W1", W, H, qty: 1, tracks: 2, mix: "GG" };
const rows = cutRows(std, std, job2), row = (l: string) => rows.find((r) => r.label === l)!;
const shorter = (l: string) => changeCut(std, row(l), row(l).value! - 2 * D, job2);
for (const dir of ["top", "side", "both", "center"]) {
  const meta = { zType: "combo", zComboDir: dir, zFixedFt: "1.5", zSashCount: dir === "center" ? "1" : "2" };
  const a = cut(meta), b = cut(meta, shorter("Sash height"));
  check(b.len("S1 Shutter Left") === a.len("S1 Shutter Left")! - 2 * D && b.len("S1 Shutter Top") === a.len("S1 Shutter Top"), `${dir}: shutter height`);
  const fix = (x: typeof a) => x.pieces.filter((p) => /^Fix|^Outer|^Transom|^Mullion/.test(p)).join();
  check(fix(a) === fix(b), `${dir}: fixed glass, frame and center stay`);
  const g = cut(meta, shorter("Glass height"));
  check(g.pieces.join() === a.pieces.join() && g.glass.every((x, i) => x !== a.glass[i]), `${dir}: glass gap goes on every glass, no pipe moves`);
}
const f = cut({ zType: "fixed" }), f2 = cut({ zType: "fixed" }, shorter("Outer sides"));
check(f2.len("Outer Left") === f.len("Outer Left")! - 2 * D && f2.glass.join() === f.glass.join(), "fully fixed: the frame side");

if (fails) { console.error(`${fails} of ${n} failed`); process.exit(1); }
console.log(`z cuts: ${n} checks — the shop's Z cuts on openable, fixed and fixed + openable windows ✓`);
