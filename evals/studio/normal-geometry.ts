/**
 * Normal 18 (Bombay), built from its own sections (founder 2027-01-01: "apne geometry me window banao
 * aur us se sab verify karo"). The cut list the app gives is stood up in the traced OMEO drawings:
 *
 *  across  two interlocks are slid together until their hooks catch: that is how far two closed
 *          shutters cover each other. The rest of the width is how deep each handle goes into the
 *          side track, which must be inside its lips and off its floor.
 *  up      the 9 mm roller stands on the rail; the shutter must go into the top channel and still
 *          have room to run.
 *  glass   it must be held in the 10 mm groove on every side and never touch the groove's floor.
 *  ways    the track full width, and an interlock on both sides of a shutter that meets one on both.
 */
import { readFileSync } from "node:fs";
import { buildJobItem } from "../../lib/engine/quick-item";
import { estimate } from "../../lib/engine/estimator";
import { evaluate } from "../../lib/studio/evaluate";
import { windowGeometry } from "../../lib/studio/geometry";
import { BUILT_IN_PROFILES, TEMPLATES, withJoint } from "../../lib/studio/templates";
import { registerProfiles, loadLibrary } from "../../lib/studio/store";
import { solidOf, place, move, slideUntilTouch, touches, rayToMaterial, buildBombay, tipAt, type Solid } from "../../lib/studio/assemble";

const mem: Record<string, string> = {};
(globalThis as unknown as { localStorage: unknown }).localStorage = { getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = v; }, removeItem: (k: string) => { delete mem[k]; } };
registerProfiles([]);
let fails = 0;
const check = (ok: boolean, msg: string) => { if (!ok) { fails++; console.error("FAIL", msg); } };
const book = JSON.parse(readFileSync("lib/studio/shapes/omeo.json", "utf8"));
const get = (c: string) => ({ ...book[c], solid: solidOf(book[c].paths) as Solid });
const FT = 304800, MM = 1000;

// —— the sections ——
/** a channel of the side track, standing: its floor and its lips from the outside, and its centre */
const side = (code: string, x: number) => {
  const s = get(code), L = place(s.solid, 1, 0, 0, 0, -1, s.h);
  const a = rayToMaterial(L, x, 20, -1, 0, 20), b = rayToMaterial(L, x, 20, 1, 0, 20);
  return { floor: tipAt(L, x, s.h + 5), lips: tipAt(L, 1, s.h + 5), centre: x + (b - a) / 2 };
};
const s2 = side("1000", 15), pitch = side("1000", 46).centre - s2.centre;
// two closed shutters: each interlock in its own channel, hooks towards each other
const I = get("1081").solid, body = 17.95;
const A = place(I, -1, 0, 0, 0, -1, body), B = place(I, 1, 0, 0, 0, 1, pitch - body);
const open = move(B, -75, 0);
check(!touches(A, open), "interlocks are free while the window is open");
const cover = 75 - slideUntilTouch(open, A, 1, 0, 60).dist;
check(cover > 40 && cover < 50, `interlocks catch at ${cover.toFixed(1)} mm of cover`);
/** how deep the glass groove is, from the inner edge of a section */
const groove = (c: string, mid: number) => { const s = get(c); return rayToMaterial(s.solid, s.w + 1, mid, -1, 0, 60) - 1; };
const gHandle = groove("1041", 9), gInter = groove("1081", 18), gBearing = groove("1052", 9);
for (const [n, g] of [["handle", gHandle], ["interlock", gInter], ["bearing", gBearing]] as const) check(g > 9.5 && g < 10.5, `${n}: glass groove ${g.toFixed(1)} mm deep`);

let windows = 0;
/** one cut list stood up in the drawings */
function stand(tag: string, W: number, H: number, tracks: number, list: { pieces: { role: string; length: number; sectionId: string }[]; glass: { width: number; height: number }[] }, meets: number, across: number) {
  windows++;
  const len = (re: RegExp) => (list.pieces.find((p) => re.test(p.role))?.length ?? NaN) / MM;
  const shutterH = len(/S1 Handle/), width = len(/S1 Bearing Top/) + 40 + 40, g = list.glass[0];
  // across: what the closed shutters span, and how deep the two end handles stand in the side tracks
  const edge = (W / MM - (across * width - meets * cover)) / 2, into = s2.lips - edge;
  check(into >= 5, `${tag}: handle only ${into.toFixed(1)} mm in the side track`);
  check(edge - s2.floor >= 5, `${tag}: handle ${(edge - s2.floor).toFixed(1)} mm from the side track's floor, the hooks could not catch`);
  // up
  const st = buildBombay(tracks === 3 ? "1031" : "1011", tracks === 3 ? "1021" : "1000", "1051", get);
  const free = H / MM - shutterH - st.takeOff;
  check(free >= 1 && free <= 8, `${tag}: ${free.toFixed(1)} mm free over the shutter`);
  check(20 - free >= 10, `${tag}: shutter only ${(20 - free).toFixed(1)} mm in the top channel`);
  // glass
  const gw = (width - 40 + gHandle - 40 + gInter - g.width / MM) / 2, gh = (shutterH - 2 * (40 - gBearing) - g.height / MM) / 2;
  for (const [n, x] of [["width", gw], ["height", gh]] as const) check(x >= 1 && x <= 4, `${tag}: glass ${n} leaves ${x.toFixed(1)} mm a side in a 10 mm groove`);
  return { into, free, gw, gh };
}
let shown = "";
for (const [w, h] of [[3, 3], [4, 4], [5, 4], [6, 5], [8, 6]]) for (const tracks of [2, 3]) for (const mix of tracks === 2 ? ["GG", "GJ"] : ["GGJ", "GGG"]) for (const split of ["half", "equal"]) {
  if (split === "equal" && mix !== "GGG") continue;
  const it = buildJobItem(1, "window", w * FT, h * FT, 1, { system: "normal", tracks: String(tracks), mix, shutterSplit: split });
  const l = estimate([it]), tag = `${w}×${h} ${tracks}T ${mix} ${split}`;
  const r = stand(tag, it.width, it.height, tracks, l, split === "equal" ? 2 : 1, split === "equal" ? 3 : 2);
  if (tag.startsWith("5×4 2T GG ")) shown = `hooks cover ${cover.toFixed(1)} mm, handle ${r.into.toFixed(1)} mm in the side track, ${r.free.toFixed(1)} mm free on top, glass ${r.gw.toFixed(1)} and ${r.gh.toFixed(1)} mm a side`;
  // one handle and one interlock a shutter; the middle of three side by side hooks on both sides
  const n = (id: string) => l.pieces.filter((p) => p.sectionId === id).length;
  const want = split === "equal" ? [2, 4] : [mix.length, mix.length];
  check(n("handle_std") === want[0] && n("interlock") === want[1], `${tag}: ${n("handle_std")} handle + ${n("interlock")} interlock, want ${want.join(" + ")}`);
  if (split === "equal") check(l.pieces.some((p) => p.role === "S2 Interlock 2") && !l.pieces.some((p) => /S2 Handle/.test(p.role)), `${tag}: the middle shutter's second upright is an interlock`);
}

(async () => {
  const { variantsOf } = await import("../../components/check-window");
  const tpl = withJoint(TEMPLATES.find((t) => t.id === "normal-18")!), lib = loadLibrary();
  const job = { id: "W", W: 5 * FT, H: 4 * FT, qty: 1, tracks: 3, mix: "GGJ" };
  const at = (kind: "track" | "mesh", s = tpl) => variantsOf({ draft: s, tpl, lib, job, mix: "GGJ" }, kind === "track" ? { kind: "track" } : { kind: "shutter", index: 2 });
  // the track: between the sides, or full width. Nothing else changes
  const t = at("track");
  check(t.length === 2 && t[0].on(tpl) && !t[1].on(tpl), "track: two ways, FabriQ's own is between the sides");
  const key = (s: typeof tpl) => evaluate(s, job).pieces.map((p) => `${p.sectionId} ${p.length} ${p.role}`);
  const full = t[1].apply(tpl), was = key(tpl), now = key(full);
  check(now.filter((x) => !was.includes(x)).sort().join() === [`3t_bottom ${job.W} Bottom`, `3t_top ${job.W} Top`].join(), `full width changes only the two tracks: ${now.filter((x) => !was.includes(x))}`);
  check(JSON.stringify(evaluate(full, job).panels) === JSON.stringify(evaluate(tpl, job).panels), "full width: same glass");
  check(t[1].on(full) && key(t[0].apply(full)).join() === was.join(), "back to between the sides: FabriQ's own cut again");
  // a shop that set its own (8 sut less) keeps it
  const own = { ...tpl, sizes: tpl.sizes.map((x) => (x.id === "trackW" ? { ...x, cases: x.cases.map((c) => (c.when ? c : { ...c, add: -25400 })) } : x)) };
  check(key(at("track", own)[0].apply(own)).includes(`3t_top ${job.W - 25400} Top`), "a shop's own track cut is kept");
  check(evaluate(full, { ...job, switches: { joint: "45" } }).pieces.find((p) => p.role === "Top")!.angle === 45, "45° frame still 45°");
  // the mesh shutter: handle + interlock, or handle on both sides; never an interlock on both (founder 2027-01-01)
  const m = at("mesh"), count = (s: typeof tpl) => { const p = evaluate(s, job).pieces; return [p.filter((x) => x.sectionId === "handle_std").length, p.filter((x) => x.sectionId === "interlock").length].join("+"); };
  check(m.map((v) => count(v.apply(tpl))).join(" ") === "3+3 4+2", `mesh shutter: ${m.map((v) => `${v.title} ${count(v.apply(tpl))}`).join(", ")}`);
  for (const v of m) for (const w of m) { const s = w.apply(v.apply(tpl)); check(m.filter((x) => x.on(s)).length === 1 && w.on(s) && count(s) === count(w.apply(tpl)), `mesh: ${v.key} then ${w.key}`); }
  check(evaluate(m[1].apply(tpl), job).pieces.some((p) => p.role === "S3 Handle 2 (Mesh)"), "a piece is named by the section it is cut from");
  // three glass sharing the width, every series: a hooking upright on both sides of the middle one, and the drawing says the same
  let series = 0;
  for (const s of TEMPLATES) {
    const meet = s.parts.find((p) => p.place === "sash-meet"); if (!meet || !s.switches.some((x) => x.id === "mode") || !s.layouts.some((l) => l.tracks === 3 && l.mixes.includes("GGG"))) continue;
    for (const sw of s.switches.some((x) => x.id === "meet") ? [{ meet: "slim" }, { meet: "clip" }] : [{}]) {
      const j = { ...job, mix: "GGG", switches: { ...sw, mode: "equal" } as Record<string, string> };
      const r = evaluate(s, j, { allowUnknown: true }), h = evaluate(s, { ...j, switches: { ...sw, mode: "half" } as Record<string, string> }, { allowUnknown: true });
      const hook = (x: typeof r) => x.pieces.filter((p) => /^(slim-)?interlock$/.test(s.profiles.find((q) => q.id === p.sectionId)?.kind ?? "")).length;
      if (!hook(h)) continue;
      series++;
      check(hook(h) === 3 && hook(r) === 4, `${s.id} ${JSON.stringify(sw)}: ${hook(r)} hooking uprights for two meetings, want 4`);
      const geo = windowGeometry(s, j, (id) => BUILT_IN_PROFILES.find((p) => p.id === id));
      check(geo.section.shutters[1].lock === geo.section.shutters[1].meet, `${s.id}: the drawing has the hook on both sides too`);
      if (s.parts.some((p) => p.place === "sash-meet" && /slim/.test(JSON.stringify(sw)))) {
        const g = r.panels.filter((p) => p.kind === "glass").sort((a, b) => a.w - b.w);
        if (r.panels.every((p) => p.w > 0) && s.switches.some((x) => x.id === "meet" && x.options.some((o) => o.value === "clip"))) check(g.length === 2 && g[1].count === 1 && g[0].count === 2 && g[1].w > g[0].w, `${s.id}: the middle glass is wider (two slim pockets): ${g.map((x) => `${x.w}×${x.count}`)}`);
      }
    }
  }
  if (fails) process.exit(1);
  console.log(`Normal 18 from its sections: ${windows} windows stand: ${shown}; ${series} series hook both sides of a middle shutter ✓`);
})();
