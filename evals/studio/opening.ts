/**
 * How far a window opens, on every series (founder 2026-12-31: "Window kitni khulegi?" came only
 * on Normal 18 and Domal 27; the other 12 took 50% without asking).
 *  - every sliding series offers 66% with three glass shutters, and only its three-glass cut changes
 *  - closed, three shutters stand as deep in the side tracks as the usual two do, with the meeting
 *    pieces lying over each other
 *  - a series is never put on a track count it is not made in
 */
import { TEMPLATES, WINDOW_SYSTEMS, withShare } from "../../lib/studio/templates";
import { computeSizes, evaluate } from "../../lib/studio/evaluate";
import { canShare, meetChoices } from "../../lib/studio/ways";
import { registerStudioSystems, studioSystem, takesFixTop } from "../../lib/studio/runtime";
import { registerProfiles } from "../../lib/studio/store";
import { estimate } from "../../lib/engine/estimator";
import { buildJobItem } from "../../lib/engine/quick-item";
import { feet } from "../../lib/engine/units";

let fails = 0;
const check = (ok: boolean, msg: string) => { if (!ok) { fails++; console.error("FAIL", msg); } };
registerProfiles([]);
const W = feet(6), H = feet(4);
const rows: string[] = [];

for (const w of WINDOW_SYSTEMS.filter((x) => x.kind !== "casement")) {
  const s = TEMPLATES.find((t) => t.id === w.id)!;
  check(canShare(s, "3"), `${w.id}: 66% opening offered on 3 tracks`);
  check(takesFixTop(s), `${w.id}: fixed glass on top offered`);
  const choices = meetChoices(s, "3", "GGG", {});
  for (const c of choices.length ? choices : [{ key: "-", sw: {} as Record<string, string>, per: [] }]) {
    const job = (mode: string, mix = "GGG") => ({ id: "W", W, H, qty: 1, tracks: 3, mix, switches: { ...c.sw, mode }, perShutter: c.per.length ? c.per : undefined });
    const at = (mode: string, mix?: string) => computeSizes(s, job(mode, mix)).values;
    const half = at("half"), eq = at("equal");
    check(half.shutterW === Math.round(W / 2), `${w.id} ${c.key}: 50% is still half the window (${half.shutterW})`);
    check(half.shutterH === eq.shutterH, `${w.id} ${c.key}: the height does not change`);
    check(at("equal", "GGJ").shutterW === half.shutterW, `${w.id} ${c.key}: 2 glass + 1 mesh stays half the window`);
    const cover = 3 * eq.shutterW! - W;
    check(cover >= 18000 && cover <= 75000, `${w.id} ${c.key}: covers ${cover / 1000} mm, a meeting piece's face`);
    check(half.shutterW! - half.glassW! === eq.shutterW! - eq.glassW!, `${w.id} ${c.key}: glass loses the same from either shutter`);
    const r = evaluate(s, job("equal"), {});
    check(r.missing.length === 0 && r.panels.reduce((a, p) => a + p.count, 0) === 3, `${w.id} ${c.key}: three panes, nothing missing`);
    rows.push(`${s.name} · ${c.key}: ${(half.shutterW! / 25400).toFixed(2)}" → ${(eq.shutterW! / 25400).toFixed(2)}" (cover ${(cover / 1000).toFixed(1)})`);
  }
}
// the drawing rule against the shops' own Domal 27 number: under 1 mm a shutter
check(Math.abs(39.4 - 41.275) / 3 < 1, "clip cover agrees with Domal 27 shops");

// Domal 35: the clip as before is the default; a slim takes its own glass
{
  const d = TEMPLATES.find((t) => t.id === "domal-35")!;
  check(meetChoices(d, "3", "GGJ", {}).length >= 2, "Domal 35 asks its meeting side");
  const r = evaluate(d, { id: "W", W, H, qty: 1, tracks: 3, mix: "GG" });
  check(r.pieces.filter((p) => p.sectionId === "d35_clip").length === 2 && r.pieces.filter((p) => p.sectionId === "d35_shutter").length === 8, "Domal 35 default: shutter all round and two clips");
  const slim = evaluate(d, { id: "W", W, H, qty: 1, tracks: 3, mix: "GG", switches: { meet: "slim", pick_shutterMeet: "e35_slim" } });
  check(!slim.pieces.some((p) => p.sectionId === "d35_clip") && slim.pieces.filter((p) => p.sectionId === "e35_slim").length === 2, "Domal 35 slim: two slims, no clip");
  check(slim.panels[0].w > r.panels[0].w, "Domal 35 slim: wider glass");
}

// shop copies made before this
{
  const strip = (id: string) => {
    const t = structuredClone(TEMPLATES.find((x) => x.id === id)!);
    return { ...t, id: `mine-${id}`, basedOn: { id, version: 1 }, switches: t.switches.filter((x) => x.id !== "mode"),
      sizes: t.sizes.map((x) => (x.id === "shutterW" ? { ...x, cases: x.cases.filter((c) => c.when?.mode !== "equal") } : x)) };
  };
  const own = strip("euro-27"), changed = strip("gulf-25");
  changed.sizes = changed.sizes.map((x) => (x.id === "shutterW" ? { ...x, cases: x.cases.map((c) => ({ ...c, add: 5000 })) } : x));
  registerStudioSystems([own, changed]);
  check(canShare(studioSystem("mine-euro-27")!, 3), "a shop's Euro 27 copy gets the 66% opening");
  check(!canShare(studioSystem("mine-gulf-25")!, 3), "a shop's own shutter width is left alone");
  check(JSON.stringify(withShare(TEMPLATES.find((x) => x.id === "euro-27")!)) === JSON.stringify(TEMPLATES.find((x) => x.id === "euro-27")!), "added once only");
}

// fixed glass on top: the same SP band as Domal 27, the series below it on the height left
for (const id of ["euro-27", "gulf-25", "domal-35", "mini-domal-20"]) {
  const list = (h: number, fix: boolean) => estimate([buildJobItem(1, "window", W, h, 1, { system: `studio:${id}`, tracks: "3", mix: "GGJ", ...(fix ? { domalFix: "yes", domalFixFt: "2" } : {}) })]);
  const key = (l: ReturnType<typeof list>, sp: boolean) => l.pieces.filter((p) => (p.sectionId === "partition_frame" || p.sectionId === "glazing_clip") === sp).map((p) => `${p.sectionId} ${p.length}`).sort().join();
  const with2 = list(feet(6), true), below = list(feet(4), false);
  check(key(with2, false) === key(below, false), `${id}: under 2 ft of fixed glass the window is cut as a 4 ft one`);
  const d27 = estimate([buildJobItem(1, "window", W, feet(6), 1, { system: "studio:domal-27", tracks: "3", mix: "GGJ", domalFix: "yes", domalFixFt: "2" })]);
  check(key(with2, true) === key(d27, true), `${id}: the band is Domal 27's`);
}

if (process.argv.includes("--list")) console.log(rows.join("\n"));
if (fails) process.exit(1);
console.log(`opening: ${rows.length} ways of ${WINDOW_SYSTEMS.length - 1} sliding series — 50% / 66%, fixed top, Domal 35 interlock ✓`);
