/**
 * Settings of a window series (founder 2026-12-23): a cut changed there is exactly the size typed,
 * on every window size, and moves nothing it does not say; a fixed way of making is used, and one
 * the window cannot take is asked. And the words under a size box say what was understood.
 */
const store = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };

import { TEMPLATES, WINDOW_SYSTEMS, withJoint } from "../../lib/studio/templates";
import { computeSizes, type StudioJob } from "../../lib/studio/evaluate";
import { alsoMoves, changeCut, cutRows, formulaText, typesMoved, typesOf, typesText } from "../../lib/studio/cut-rows";
import { fixedChoices, meetChoices, rememberWay, setWay, usualWay, wayOf } from "../../lib/studio/ways";
import { sizeNote, sizeWords } from "../../lib/engine/size-words";
import { parseSizeIn, UM_PER_SUT, inches } from "../../lib/engine/units";

let fails = 0, n = 0;
const check = (ok: boolean, msg: string) => { n++; if (!ok) { fails++; console.error("FAIL", msg); } };

for (const w of WINDOW_SYSTEMS) {
  const std = withJoint(TEMPLATES.find((t) => t.id === w.id)!);
  for (const l of std.layouts) for (const mix of l.mixes) {
    const at = (W: number, H: number): StudioJob => ({ id: "a", W: inches(W), H: inches(H), qty: 1, tracks: l.tracks, mix });
    const job = at(60, 48), other = at(83, 57);
    const rows = cutRows(std, std, job), name = `${w.id} ${l.tracks} ${mix}`;
    check(rows.every((r) => r.value === null || r.value === r.standard), `${name}: untouched = standard`);
    for (const r of rows) {
      if (r.value === null) continue;
      const next = changeCut(std, r, r.value - UM_PER_SUT, job);
      const after = cutRows(next, std, job), moved = after.find((x) => x.label === r.label && x.group === r.group);
      check(moved?.value === r.value - UM_PER_SUT, `${name}: ${r.label} is the size typed`);
      // on any other window size it is the same one sut shorter
      const o0 = cutRows(std, std, other).find((x) => x.label === r.label)!, o1 = cutRows(next, std, other).find((x) => x.label === r.label)!;
      check(o1.value === o0.value! - UM_PER_SUT, `${name}: ${r.label} also on another size`);
      // whatever else changed is said
      const said = new Set(alsoMoves(rows, after, moved?.id ?? r.id).map((x) => x.label));
      for (const x of after) { const b = rows.find((y) => y.label === x.label); if (b && x.label !== r.label && b.value !== x.value) check(said.has(x.label), `${name}: ${r.label} moves ${x.label} and says so`); }
      // one piece alone: the others keep their cut, and so does the glass
      if (r.pieces.length > 1) {
        const p = r.pieces[0], one = changeCut(std, r, r.value - UM_PER_SUT, job, p.ids);
        const v0 = computeSizes(std, job).values, v1 = computeSizes(one, job).values;
        for (const part of one.parts.filter((x) => x.enabled !== false)) {
          const was = v0[std.parts.find((x) => x.id === part.id)!.length], now = v1[part.length];
          if (was == null) continue;
          check(now === (p.ids.includes(part.id) ? was - UM_PER_SUT : was), `${name}: only ${p.name} (${part.id})`);
        }
        check(v0[std.infill.h] === v1[one.infill.h], `${name}: only ${p.name}, glass stays`);
      }
    }
  }
}

// every question is asked on every window; the answer marked is the one from Settings, else the last given
const d27 = TEMPLATES.find((t) => t.id === "domal-27")!;
check(JSON.stringify(fixedChoices(d27, "domal-27", "3", "GGJ", {}, "[]")) === '{"sw":{},"per":"[]"}', "nothing fixed: nothing changed");
for (const c of meetChoices(d27, "3", "GGJ", {})) {
  setWay("domal-27", "meet", { fix: true, pick: c.key });
  const f = fixedChoices(d27, "domal-27", "3", "GGJ", {}, "[]");
  check(Object.entries(c.sw).every(([k, v]) => f.sw[k] === v) && f.per === JSON.stringify(c.per), `meeting side fixed: ${c.title}`);
}
setWay("domal-27", "meet", { fix: true, pick: "mixed" });
check(fixedChoices(d27, "domal-27", "2", "GJ", {}, "[]").sw.meet === "slim", "small + big slim, one glass shutter: its small slim");
setWay("domal-27", "meet", { fix: true, pick: "gone" });
check(!("meet" in fixedChoices(d27, "domal-27", "3", "GGJ", {}, "[]").sw), "an answer the series no longer has is not used");
setWay("domal-27", "opening", { fix: false, pick: "66" });
check(usualWay("domal-27", "opening") === "66", "the last answer comes marked");
rememberWay("domal-27", "opening", "50");
check(usualWay("domal-27", "opening") === "50", "a new answer is the one marked next");
setWay("domal-27", "opening", { fix: true, pick: "66" });
rememberWay("domal-27", "opening", "50");
check(usualWay("domal-27", "opening") === "50" && !wayOf("domal-27", "opening")?.fix, "an answer once set in Settings gives way to the last one given");
check(usualWay("euro-27", "opening") === undefined, "each series keeps its own answers");

// the formula written beside a cut is the one it is cut by, and a rule for one type stays on that type
{
  const lbl = (rs: ReturnType<typeof cutRows>, l: string) => rs.find((r) => r.label === l)!;
  const j = (mix: string, tracks = 3): StudioJob => ({ id: "a", W: inches(60), H: inches(48), qty: 1, tracks, mix });
  const r = cutRows(d27, d27, j("GGJ"));
  check(formulaText(lbl(r, "Shutter height").rule, "in") === "Height − 2″ 5s" && formulaText(lbl(r, "Shutter width").rule, "in") === "Width ÷ 2" && formulaText(lbl(r, "Glass width").rule, "in") === "Shutter width − 4″", "Domal 27 formulas as a shop says them");
  for (const w of WINDOW_SYSTEMS) {
    const std = withJoint(TEMPLATES.find((t) => t.id === w.id)!);
    for (const t of typesOf(std)) {
      const job = { ...j(t.mix, t.tracks) }, rows = cutRows(std, std, job), name = `${w.id} ${t.tracks} ${t.mix}`;
      for (const x of rows) {
        if (x.value === null) continue;
        check(x.rule.raw !== null && Math.abs(x.rule.raw + (x.rule.add ?? 0) - x.value) <= 1 && !x.own, `${name}: ${x.label} formula makes its cut`);
        const all = changeCut(std, x, x.value - UM_PER_SUT, job), one = changeCut(std, x, x.value - UM_PER_SUT, job, undefined, "type");
        const onAll = typesMoved(std, all, x, job), onOne = typesMoved(std, one, x, job);
        check(onAll.some((k) => k.tracks === t.tracks && k.mix === t.mix) && typesText(std, onAll).length > 0, `${name}: ${x.label} for all includes this one`);
        check(onOne.length > 0 && onOne.every((k) => k.tracks === t.tracks && (std.family === "casement" || k.mix === t.mix)), `${name}: ${x.label} only on this type`);
        const now = cutRows(one, std, job).find((k) => k.pieces[0]?.ids[0] === x.pieces[0]?.ids[0] && k.label === x.label);
        check(now?.value === x.value - UM_PER_SUT && !!now.own, `${name}: ${x.label} of this type is the size typed`);
        // the same type on another size, and back on the common rule again
        const big = { ...job, W: inches(83), H: inches(57) };
        const b0 = cutRows(std, std, big).find((k) => k.label === x.label)!, b1 = cutRows(one, std, big).find((k) => k.label === x.label)!;
        check(b1.value === b0.value! - UM_PER_SUT, `${name}: ${x.label} of this type on another size`);
        if (now) {
          const back = changeCut(one, now, x.value, job, undefined, "all");
          check(typesMoved(std, back, x, job).length === 0 && !cutRows(back, std, job).some((k) => k.own), `${name}: ${x.label} back to one rule for all`);
        }
      }
    }
  }
}

// the words under the box
for (const [raw, unit, text] of [["5.5", "ft", "5 ft 5 inch"], ["4.6.2", "ft", "4 ft 6 inch 2 sut"], ["5", "ft", "5 ft"], ["5.", "ft", "5 ft"], ["3.10", "ft", "3 ft 10 inch"], ["3.1", "ft", "3 ft 1 inch"], ["54", "ft", "4 ft 6 inch"], ["45.4", "in", "45 inch 4 sut"], ["1372", "mm", "4 ft 6 inch"]] as const) {
  check(sizeNote(raw, unit).text === text && sizeNote(raw, unit).tone === "ok", `${raw} ${unit} → ${sizeNote(raw, unit).text}, want ${text}`);
}
check(sizeNote("", "ft").tone === "hint" && sizeNote("5.13", "ft").tone === "bad" && sizeNote("5.5.9", "ft").tone === "bad" && sizeNote("45.9", "in").tone === "bad", "empty hints, impossible sizes say so");
for (let ft = 1; ft < 13; ft++) for (let i = 0; i < 12; i++) for (let s = 0; s < 8; s++) {
  const words = [`${ft} ft`, i && `${i} inch`, s && `${s} sut`].filter(Boolean).join(" ");
  if (sizeWords(parseSizeIn(`${ft}.${i}.${s}`, "ft")!, "ft") !== words) check(false, `${ft}.${i}.${s}`);
}

if (fails) { console.error(`${fails} of ${n} failed`); process.exit(1); }
console.log(`series settings: ${n} checks — cuts typed are cuts made, fixed ways used, size words right ✓`);
