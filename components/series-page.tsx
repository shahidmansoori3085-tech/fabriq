"use client";
/**
 * Settings of one window series: its cut sizes and its hardware (founder 2026-12-23; the questions
 * went 2026-12-27: every one of them is asked while adding a window, so here they were only clutter).
 * A cut is changed by typing its size. Sections are not changed here: that only confused shops.
 * One choice stays, as a plain line: which interlock patti, on the two series that have more than
 * one, because nothing else in the app asks it.
 */
import { useMemo, useRef, useState } from "react";
import type { StudioSystem } from "@/lib/studio/model";
import { inches, parseSizeIn, formatSizeIn, UM_PER_MM, UM_PER_SUT, type SizeUnit, type Um } from "@/lib/engine/units";
import { sizeWords } from "@/lib/engine/size-words";
import { jobVars, matches, type StudioJob } from "@/lib/studio/evaluate";
import { windowGeometry } from "@/lib/studio/geometry";
import { alsoMoves, changeCut, cutRows, type CutRow } from "@/lib/studio/cut-rows";
import { canShare, fixedChoices, glassOf, wayOf } from "@/lib/studio/ways";
import { TEMPLATES, withJoint } from "@/lib/studio/templates";
import { studioSystem } from "@/lib/studio/runtime";
import { findProfile, type StudioLibrary } from "@/lib/studio/store";
import { fmtDelta, fmtLen, layoutLabel, mixText, whenText, type StudioUnit } from "@/lib/studio/format";
import { shapeOf } from "@/lib/studio/shapes";
import StudioThumb, { MiniSection } from "@/components/studio-thumb";
import WindowDrawing, { type Pick } from "@/components/studio-drawing";
import { SizeNote } from "@/components/size-note";
import { HardwareSetup } from "@/components/hardware-panel";
import { hwGroups, savedSet, saveSet, standardSet } from "@/lib/hardware";
import { buildJobItem } from "@/lib/engine/quick-item";
import { Seg, Sheet } from "@/components/studio-ui";

interface Choice { id: string; pick: string; options: { key: string; title: string; pic?: React.ReactNode }[] }

const Chevron = () => (
  <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="var(--ink-3)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M9 6l6 6-6 6" /></svg>
);
const len = (um: Um | null, unit: StudioUnit) => (um === null ? "Not set" : fmtLen(um, unit).replace(/~/g, ""));
/** Closer than half a sut is the same size. */
const same = (a: Um | null, b: Um | null) => a !== null && b !== null && Math.abs(a - b) < UM_PER_SUT / 4;

export function SeriesPage({ base, lib, unit, onUnit, onSave, onReset, onBack }: {
  /** the built-in series: "domal-27" */
  base: string;
  lib: StudioLibrary; unit: StudioUnit; onUnit: (u: StudioUnit) => void;
  /** the changed series: the shop's own copy is made only now */
  onSave: (next: StudioSystem) => void;
  onReset: () => void; onBack: () => void;
}) {
  const std = useMemo(() => withJoint(TEMPLATES.find((t) => t.id === base)!), [base]);
  const mine = lib.systems.filter((x) => x.basedOn?.id === base).at(-1);
  // as the windows use it: the shop's copy with what FabriQ added since
  const sys = useMemo(() => withJoint((mine && studioSystem(mine.id)) ?? mine ?? std), [mine, std]);
  const lay3 = sys.layouts.find((l) => l.tracks === 3) ?? sys.layouts[0];
  const [win, setWin] = useState<{ W: Um; H: Um; tracks: number; mix: string; sw: Record<string, string> }>(
    () => ({ W: inches(60), H: inches(48), tracks: lay3.tracks, mix: lay3.mixes[0], sw: {} }));
  /** bumped when the hardware or a reset is saved, so the page reads it again */
  const [, setSaved] = useState(0);
  const [choosing, setChoosing] = useState<Choice | null>(null);
  const [cut, setCut] = useState<string | null>(null);
  const [sizing, setSizing] = useState(false);
  const [hardware, setHardware] = useState(false);
  const cuts = useRef<HTMLDivElement>(null);

  // the window the cuts are shown on, made the shop's own fixed way
  const fixed = fixedChoices(sys, base, String(win.tracks), win.mix, {}, "[]");
  const opening = wayOf(base, "opening");
  const job: StudioJob = {
    id: "W1", W: win.W, H: win.H, qty: 1, tracks: win.tracks, mix: win.mix,
    switches: { ...(opening?.fix ? { mode: opening.pick === "66" ? "equal" : "half" } : {}), ...fixed.sw, ...win.sw },
    perShutter: win.sw.meet ? undefined : (JSON.parse(fixed.per) as Record<string, string>[]),
  };
  const vars = jobVars(sys, job);
  const rows = cutRows(sys, std, job);
  const geo = windowGeometry(sys, job, (id) => findProfile(lib, id));
  const row = rows.find((r) => r.id === cut);
  const shapePic = (id: string) => { const s = shapeOf(findProfile(lib, id)); return s && <span key={id} className="h-10 w-10"><MiniSection s={s} /></span>; };

  // the interlock patti: kept in the series, never asked while adding a window
  const patti: Choice[] = sys.switches.filter((x) => x.options.length > 1 && x.id.startsWith("pick_") && x.id !== "pick_shutterMeet"
    && sys.parts.some((p) => x.id === `pick_${p.id}` && p.enabled !== false && matches(p.when, vars)))
    .map((x) => ({ id: x.id, pick: x.default, options: x.options.map((o) => ({ key: o.value, title: o.label.split(" — ")[1] ?? o.label, pic: shapePic(o.value) })) }));
  const sampleMix = lay3.mixes.find((m) => glassOf(m) >= 2 && m.includes("J")) ?? lay3.mixes[0];

  // the same hardware set a job's Hardware tab uses, counted here for one sample window
  const hw = hwGroups([buildJobItem(1, "window", inches(60), inches(48), 1, base === "z-40" ? { system: "z_section" } : { system: `studio:${base}`, tracks: String(lay3.tracks), mix: sampleMix })])[0];
  const hwList = savedSet(hw.key) ?? standardSet(hw);

  return (
    <div>
      <button onClick={onBack} className="flex items-center gap-1 py-1 text-sm font-semibold" style={{ color: "var(--ink-3)" }}>← Window settings</button>
      <div className="mt-3 flex items-center gap-4">
        <span className="w-[88px] shrink-0"><StudioThumb sys={sys} find={(id) => findProfile(lib, id)} withTrack /></span>
        <span className="min-w-0">
          <h1 className="text-[24px] font-bold leading-tight tracking-tight">{std.name}</h1>
          <span className="mt-0.5 block text-sm" style={{ color: "var(--ink-3)" }}>{sys.layouts.map((l) => layoutLabel(sys, l.tracks)).join(" · ")}</span>
        </span>
      </div>

      <div ref={cuts} id="cuts" className="mt-7 flex items-center justify-between gap-3" style={{ scrollMarginTop: 12 }}>
        <h3 className="text-[13px] font-bold uppercase tracking-wide" style={{ color: "var(--ink-3)" }}>Cut sizes</h3>
        <Seg small value={unit === "mm" ? "mm" : "in"} onChange={onUnit} options={[{ value: "in", label: "Inch" }, { value: "mm", label: "MM" }]} />
      </div>
      <div className="card mt-2 overflow-hidden">
        <button type="button" onClick={() => setSizing(true)} className="flex w-full items-center gap-3 px-4 py-3 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">{sizeWords(win.W, "ft")} × {sizeWords(win.H, "ft")} ki window</span>
            <span className="block text-xs" style={{ color: "var(--ink-3)" }}>{layoutLabel(sys, win.tracks)} · {mixText(win.mix)}</span>
          </span>
          <span className="shrink-0 text-[13px] font-semibold" style={{ color: "var(--accent)" }}>Change</span>
        </button>
        <div className="border-t px-1" style={{ borderColor: "var(--line)" }}>
          <WindowDrawing g={geo} unit={unit} pick={null} onPick={(p: Pick) => {
            const id = p?.type === "part" ? sys.parts.find((x) => x.id === p.id)?.length : p ? sys.infill.h : undefined;
            if (id && rows.some((r) => r.id === id)) setCut(id);
          }} />
        </div>
        {(["Frame", "Shutter", "Glass"] as const).map((g) => {
          const list = rows.filter((r) => r.group === g);
          return list.length > 0 && (
            <div key={g}>
              <div className="px-4 py-1.5 text-xs font-bold" style={{ background: "var(--surface-2)", color: "var(--ink-3)", borderTop: "1px solid var(--line)" }}>{g}</div>
              {list.map((r) => (
                <button key={r.id} type="button" onClick={() => setCut(r.id)} aria-label={`Change ${r.label}`}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-[var(--surface-2)]" style={{ borderTop: "1px solid var(--line)" }}>
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold leading-snug">{r.label}</span>
                    {r.value === null ? <span className="block text-xs" style={{ color: "var(--warn)" }}>Size abhi set nahi hai</span>
                      : r.standard !== null && !same(r.value, r.standard) && (
                        <span className="block text-xs font-semibold" style={{ color: "var(--accent)" }}>Aapka size · standard se {fmtDelta(r.value - r.standard, unit)}</span>
                      )}
                  </span>
                  <span className="mono shrink-0 text-base font-bold">{len(r.value, unit)}</span>
                  <Chevron />
                </button>
              ))}
            </div>
          );
        })}
      </div>

      {patti.map((c) => (
        <button key={c.id} type="button" onClick={() => setChoosing(c)} className="card mt-5 flex w-full items-center gap-3 px-4 py-3.5 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">Interlock patti</span>
            <span className="block truncate text-xs" style={{ color: "var(--ink-3)" }}>{c.options.find((o) => o.key === c.pick)?.title}</span>
          </span>
          <Chevron />
        </button>
      ))}
      <button type="button" onClick={() => setHardware(true)} className="card mt-5 flex w-full items-center gap-3 px-4 py-3.5 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold">Hardware</span>
          <span className="block truncate text-xs" style={{ color: "var(--ink-3)" }}>{hwList.map((x) => x.name.split(" /")[0]).join(", ") || "Abhi set nahi hai"}</span>
        </span>
        <Chevron />
      </button>
      {mine && (
        <button type="button" className="mt-4 w-full py-3 text-sm font-semibold" style={{ color: "var(--ink-3)" }}
          onClick={() => { if (window.confirm(`${std.name}: cut sizes FabriQ ke standard par aa jayenge.\n\nPurane jobs nahi badlenge.`)) { onReset(); setSaved((n) => n + 1); } }}>
          Reset to standard
        </button>
      )}

      {choosing && <ChoiceSheet choice={choosing} onClose={() => setChoosing(null)} onSave={(pick) => {
        if (pick !== choosing.pick) onSave({ ...sys, switches: sys.switches.map((x) => (x.id === choosing.id ? { ...x, default: pick } : x)) });
        setChoosing(null);
      }} />}

      {row && <CutSheet key={row.id} row={row} rows={rows} sys={sys} std={std} job={job} unit={unit === "mm" ? "mm" : "in"}
        scope={row.partial ? whenText(sys, sys.sizes.find((s) => s.id === row.id)?.cases.find((c) => matches(c.when, vars))?.when) : ""}
        onSave={(next) => { onSave(next); setCut(null); }} onClose={() => setCut(null)} />}

      {sizing && <WindowSheet sys={sys} win={{ ...win, sw: job.switches ?? {} }} onClose={() => setSizing(false)} onSave={(w) => { setWin(w); setSizing(false); }} />}
      {hardware && <Sheet title={`Hardware · ${std.name}`} onClose={() => setHardware(false)}>
        <HardwareSetup g={hw} start={hwList} example="5 ft × 4 ft window" onSave={(l) => { saveSet(hw.key, l); setHardware(false); }} />
      </Sheet>}
    </div>
  );
}

/** Which interlock patti this series takes, by its picture. */
function ChoiceSheet({ choice, onSave, onClose }: { choice: Choice; onSave: (pick: string) => void; onClose: () => void }) {
  const [pick, setPick] = useState(choice.pick);
  return (
    <Sheet title="Interlock patti" onClose={onClose}>
      <div className="flex flex-col gap-2" role="radiogroup" aria-label="Interlock patti">
        {choice.options.map((o) => (
          <button key={o.key} type="button" role="radio" aria-checked={pick === o.key} onClick={() => setPick(o.key)}
            className={`chip flex min-h-[60px] w-full items-center gap-4 px-4 py-2.5 text-left ${pick === o.key ? "selected" : ""}`}>
            {o.pic && <span className="grid h-14 w-24 shrink-0 place-items-center overflow-hidden">{o.pic}</span>}
            <span className="min-w-0 flex-1 text-[15px] font-bold leading-tight" style={{ color: "var(--ink)" }}>{o.title}</span>
          </button>
        ))}
      </div>
      <button type="button" className="btn-primary mt-4 w-full py-3.5 text-base" onClick={() => onSave(pick)}>Save</button>
    </Sheet>
  );
}

/** One cut: − / + one sut at a time or the size typed, what else moves with it, Save. */
function CutSheet({ row, rows, sys, std, job, unit, scope, onSave, onClose }: {
  row: CutRow; rows: CutRow[]; sys: StudioSystem; std: StudioSystem; job: StudioJob; unit: "in" | "mm"; scope: string;
  onSave: (next: StudioSystem) => void; onClose: () => void;
}) {
  const [raw, setRaw] = useState(row.value === null ? "" : formatSizeIn(row.value, unit));
  /** the exact size: what is in the box is rounded to the sut */
  const [um, setUm] = useState<Um | null>(row.value);
  const [only, setOnly] = useState<string | null>(null);
  const step = unit === "mm" ? UM_PER_MM : UM_PER_SUT;
  const put = (v: Um) => { if (v > 0) { setUm(v); setRaw(formatSizeIn(v, unit)); } };
  const next = um === null || um === row.value ? null : changeCut(sys, row, um, job, row.pieces.find((p) => p.name === only)?.ids);
  const moves = next ? alsoMoves(rows, cutRows(next, std, job), row.id) : [];
  const off = um !== null && row.standard !== null && !same(um, row.standard) ? um - row.standard : 0;
  return (
    <Sheet title={row.label} onClose={onClose}>
      {row.pieces.length > 1 && (
        <div className="mb-4 flex flex-wrap gap-2" role="radiogroup" aria-label="Which pieces">
          {[null, ...row.pieces.map((p) => p.name)].map((n) => (
            <button key={n ?? "all"} type="button" role="radio" aria-checked={only === n} onClick={() => setOnly(n)}
              className={`chip px-3 py-2 text-[13px] font-semibold ${only === n ? "selected" : ""}`}>{n ?? "All"}</button>
          ))}
        </div>
      )}
      <div className="flex items-stretch gap-2">
        <button type="button" aria-label={unit === "mm" ? "1 mm less" : "1 sut less"} className="btn-ghost w-16 shrink-0 text-2xl font-bold" disabled={um === null} onClick={() => put(um! - step)}>−</button>
        <input value={raw} inputMode="decimal" autoComplete="off" aria-label={row.label} className="dim-input mono w-full min-w-0 px-2 py-3 text-center text-[26px] font-bold"
          onChange={(e) => { const t = e.target.value.replace(/[^\d.]/g, "").slice(0, 8); setRaw(t); setUm(parseSizeIn(t, unit)); }}
          onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
        <button type="button" aria-label={unit === "mm" ? "1 mm more" : "1 sut more"} className="btn-ghost w-16 shrink-0 text-2xl font-bold" disabled={um === null} onClick={() => put(um! + step)}>+</button>
      </div>
      <div className="text-center"><SizeNote raw={raw} unit={unit} example={1} /></div>
      {row.standard !== null && (
        <div className="mt-2 flex min-h-9 items-center justify-between gap-3 text-sm">
          <span style={{ color: "var(--ink-3)" }}>Standard <b className="mono" style={{ color: "var(--ink-2)" }}>{len(row.standard, unit)}</b>{off ? <> · aapka {fmtDelta(off, unit)}</> : null}</span>
          {off !== 0 && <button type="button" className="py-2 font-semibold" style={{ color: "var(--accent)" }} onClick={() => put(row.standard!)}>Use standard</button>}
        </div>
      )}
      {moves.length > 0 && (
        <div className="mt-2 rounded-xl px-3 py-2.5 text-[13px]" style={{ background: "var(--surface-2)" }} aria-live="polite">
          <div className="mb-1 font-semibold" style={{ color: "var(--ink-2)" }}>Iske saath ye bhi badlega</div>
          {moves.map((m) => (
            <div key={m.label} className="flex justify-between gap-3 py-0.5" style={{ color: "var(--ink-3)" }}>
              <span>{m.label}</span><span className="mono">{len(m.from, unit)} → <b style={{ color: "var(--ink)" }}>{len(m.to, unit)}</b></span>
            </div>
          ))}
        </div>
      )}
      <button type="button" className="btn-primary mt-4 w-full py-3.5 text-base" disabled={!next} onClick={() => next && onSave(next)}>Save</button>
      <p className="mt-2.5 text-center text-xs leading-relaxed" style={{ color: "var(--ink-3)" }}>
        Agle har job me yahi hisaab lagega, har naap ki window par.{scope ? ` Sirf: ${scope}.` : ""}
      </p>
    </Sheet>
  );
}

/** The window the cuts are shown for: the shop puts in one it has already made and compares. */
function WindowSheet({ sys, win, onSave, onClose }: {
  sys: StudioSystem; win: { W: Um; H: Um; tracks: number; mix: string; sw: Record<string, string> };
  onSave: (w: { W: Um; H: Um; tracks: number; mix: string; sw: Record<string, string> }) => void; onClose: () => void;
}) {
  const [unit, setUnit] = useState<SizeUnit>("ft");
  const [w, setW] = useState(() => formatSizeIn(win.W, "ft"));
  const [h, setH] = useState(() => formatSizeIn(win.H, "ft"));
  const [tracks, setTracks] = useState(win.tracks);
  const [mix, setMix] = useState(win.mix);
  const [sw, setSw] = useState(win.sw);
  const W = parseSizeIn(w, unit), H = parseSizeIn(h, unit);
  const ok = (v: Um | null) => v !== null && v >= inches(12) && v <= inches(240);
  const lay = sys.layouts.find((l) => l.tracks === tracks) ?? sys.layouts[0];
  const choices = sys.switches.filter((x) => x.options.length > 1 && x.id !== "joint" && x.id !== "sash"
    && (x.id === "mode" ? canShare(sys) && glassOf(mix) >= 3 : x.id === "meet" || !x.id.startsWith("pick_")));
  const chips = <T extends string | number>(label: string, list: [T, string][], cur: T, pick: (v: T) => void) => list.length > 1 && (
    <div className="mt-4">
      <div className="mb-1.5 text-[13px] font-semibold" style={{ color: "var(--ink-2)" }}>{label}</div>
      <div className="flex flex-wrap gap-2">
        {list.map(([v, l]) => <button key={String(v)} type="button" aria-pressed={cur === v} onClick={() => pick(v)} className={`chip px-3.5 py-2 text-sm font-semibold ${cur === v ? "selected" : ""}`}>{l}</button>)}
      </div>
    </div>
  );
  return (
    <Sheet title="Window size" onClose={onClose}>
      <Seg value={unit} options={[{ value: "ft", label: "Feet" }, { value: "in", label: "Inch" }, { value: "mm", label: "MM" }]} onChange={(u) => {
        if (W) setW(formatSizeIn(W, u));
        if (H) setH(formatSizeIn(H, u));
        setUnit(u);
      }} />
      <div className="mt-3 flex gap-2">
        {([["Width", w, setW, W], ["Height", h, setH, H]] as const).map(([label, v, set, um]) => (
          <div key={label} className="min-w-0 flex-1">
            <label className="dim-input flex flex-col px-3 pb-1 pt-1.5" style={v.trim() && !ok(um) ? { borderColor: "var(--bad)" } : undefined}>
              <span className="text-[11px] font-semibold" style={{ color: "var(--ink-3)" }}>{label}</span>
              <input value={v} inputMode="decimal" autoComplete="off" aria-label={label} onChange={(e) => set(e.target.value.replace(/[^\d.]/g, "").slice(0, 8))}
                className="w-full min-w-0 bg-transparent text-2xl font-semibold tabnum outline-none" />
            </label>
            <SizeNote raw={v} unit={unit} />
          </div>
        ))}
      </div>
      {chips(sys.family === "casement" ? "Shutter" : "Track", sys.layouts.map((l) => [l.tracks, layoutLabel(sys, l.tracks)]), tracks, (t) => { setTracks(t); setMix(sys.layouts.find((l) => l.tracks === t)!.mixes[0]); })}
      {chips("Glass / wire mesh", (lay?.mixes ?? []).map((m) => [m, mixText(m)]), mix, setMix)}
      {choices.map((x) => <div key={x.id}>{chips(x.id === "mode" ? "Opening" : x.label, x.options.map((o) => [o.value, x.id === "mode" ? (o.value === "equal" ? "66%" : "50%") : o.label]), sw[x.id] ?? x.default, (v) => setSw((s) => ({ ...s, [x.id]: v })))}</div>)}
      <button type="button" className="btn-primary mt-5 w-full py-3.5 text-base" disabled={!ok(W) || !ok(H)} onClick={() => onSave({ W: W!, H: H!, tracks, mix, sw })}>Show cuts</button>
    </Sheet>
  );
}
