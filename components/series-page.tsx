"use client";
/**
 * Settings of one window series: its cut formulas and its hardware (founder 2026-12-23; the
 * questions went 2026-12-27: every one of them is asked while adding a window).
 * Founder 2026-12-27: show the edit button, the window's size and type, and the formula — and
 * keep it simple ("complicated kar rahe ho jabki simple karna hai"). So one card says which window
 * (type and size), one list says each cut with its formula and Edit, and Edit is one box. Anything
 * a shop rarely needs (interlock, corners, one pipe alone, one type alone) sits under "More".
 * Sections are not changed here: that only confused shops.
 */
import { useMemo, useState } from "react";
import type { StudioSystem } from "@/lib/studio/model";
import { inches, parseSizeIn, formatSizeIn, UM_PER_MM, UM_PER_SUT, type SizeUnit, type Um } from "@/lib/engine/units";
import { sizeWords } from "@/lib/engine/size-words";
import { evaluate, jobVars, matches, type StudioJob } from "@/lib/studio/evaluate";
import { windowGeometry } from "@/lib/studio/geometry";
import { alsoMoves, changeCut, cutRows, formulaText, typesMoved, typesText, type CutRow, type Scope } from "@/lib/studio/cut-rows";
import { canShare, fixedChoices, glassOf, wayOf } from "@/lib/studio/ways";
import { TEMPLATES, withJoint } from "@/lib/studio/templates";
import { studioSystem } from "@/lib/studio/runtime";
import { findProfile, type StudioLibrary } from "@/lib/studio/store";
import { fmtLen, layoutLabel, mixText, type StudioUnit } from "@/lib/studio/format";
import { shapeOf } from "@/lib/studio/shapes";
import StudioThumb, { MiniSection } from "@/components/studio-thumb";
import WindowDrawing, { type Pick } from "@/components/studio-drawing";
import { SizeNote } from "@/components/size-note";
import { HardwareSetup } from "@/components/hardware-panel";
import { hwGroups, savedSet, saveSet, standardSet } from "@/lib/hardware";
import { buildJobItem } from "@/lib/engine/quick-item";
import { Seg, Sheet } from "@/components/studio-ui";

interface Win { W: Um; H: Um; tracks: number; mix: string; sw: Record<string, string> }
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
  // 5 ft × 4 ft, the type most shops make, made the way this shop made its last one
  const [win, setWin] = useState<Win>(() => {
    const opening = wayOf(base, "opening")?.pick;
    return { W: inches(60), H: inches(48), tracks: lay3.tracks, mix: lay3.mixes[0],
      sw: { ...(opening && canShare(sys) ? { mode: opening === "66" ? "equal" : "half" } : {}), ...fixedChoices(sys, base, String(lay3.tracks), lay3.mixes[0], {}, "[]").sw } };
  });
  /** bumped when the hardware or a reset is saved, so the page reads it again */
  const [, setSaved] = useState(0);
  const [choosing, setChoosing] = useState<Choice | null>(null);
  const [cut, setCut] = useState<string | null>(null);
  const [hardware, setHardware] = useState(false);

  // the window the cuts are shown on
  const job: StudioJob = { id: "W1", W: win.W, H: win.H, qty: 1, tracks: win.tracks, mix: win.mix, switches: win.sw };
  const vars = jobVars(sys, job);
  const rows = cutRows(sys, std, job);
  const geo = windowGeometry(sys, job, (id) => findProfile(lib, id));
  const row = rows.find((r) => r.id === cut);
  const shapePic = (id: string) => { const s = shapeOf(findProfile(lib, id)); return s && <span key={id} className="h-10 w-10"><MiniSection s={s} /></span>; };
  /** the window's size is typed in feet, inch or mm; its cuts are read in inch and sut, or in mm */
  const [sizeUnit, setSizeUnit] = useState<SizeUnit>(unit === "mm" ? "mm" : "ft");
  const cutUnit = unit === "mm" ? "mm" : "in";
  const typeName = `${layoutLabel(sys, win.tracks)} · ${mixText(win.mix)}`;
  const sizeName = win.W && win.H ? (unit === "mm" ? `${fmtLen(win.W, "mm")} × ${fmtLen(win.H, "mm")}` : `${sizeWords(win.W, "ft")} × ${sizeWords(win.H, "ft")}`) : "";
  /** the shop's own formula: not a cut that only followed another one */
  const changed = (r: CutRow) => r.value !== null && r.standard !== null && (r.rule.lead("in") !== r.standardRule.lead("in") || !same(r.rule.add, r.standardRule.add));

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
      <button onClick={onBack} className="-ml-2 flex h-11 items-center gap-1 px-2 text-sm font-semibold" style={{ color: "var(--ink-3)" }}>← Window settings</button>
      <div className="mt-3 flex items-center gap-4">
        <span className="w-[88px] shrink-0"><StudioThumb sys={sys} find={(id) => findProfile(lib, id)} withTrack /></span>
        <span className="min-w-0">
          <h1 className="text-[24px] font-bold leading-tight tracking-tight">{std.name}</h1>
        </span>
      </div>

      <div className="card mt-4 p-3">
        <TypePicker sys={sys} win={win} onChange={(w) => setWin((p) => ({ ...p, ...w }))} />
        <SizeBoxes key={sizeUnit} unit={sizeUnit} W={win.W} H={win.H} onChange={(v) => setWin((p) => ({ ...p, ...v }))}
          onUnit={(u) => { setSizeUnit(u); onUnit(u === "mm" ? "mm" : "in"); }} />
      </div>

      <div className="card mt-4">
        {/* which window these cuts are for: stays in sight while the list scrolls */}
        <div className="sticky top-0 z-10 rounded-t-[var(--radius-lg)] px-4 py-2.5" style={{ background: "var(--ink)", color: "#fff" }}>
          <span className="block text-[15px] font-bold leading-tight tabnum">{sizeName} ki window</span>
          <span className="block text-xs" style={{ opacity: 0.75 }}>{typeName}</span>
        </div>
        {(["Frame", "Shutter", "Glass"] as const).map((g) => {
          const list = rows.filter((r) => r.group === g);
          return list.length > 0 && (
            <div key={g}>
              <div className="px-4 py-1.5 text-xs font-bold" style={{ background: "var(--surface-2)", color: "var(--ink-3)", borderTop: "1px solid var(--line)" }}>{g === "Glass" && win.mix.includes("J") ? "Glass / wire mesh" : g}</div>
              {list.map((r) => (
                <button key={r.id} type="button" onClick={() => setCut(r.id)} aria-label={`Edit ${r.label}`}
                  className="flex w-full items-center gap-3 px-4 py-3 text-left active:bg-[var(--surface-2)]" style={{ borderTop: "1px solid var(--line)" }}>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="text-[15px] font-semibold leading-snug">{r.label}</span>
                      <span className="mono shrink-0 text-[17px] font-bold">{len(r.value, cutUnit)}</span>
                    </span>
                    <span className="mt-0.5 block text-[13px] tabnum" style={{ color: r.value === null ? "var(--warn)" : "var(--ink-3)" }}>
                      {r.value === null ? "Formula abhi set nahi hai" : formulaText(r.rule, cutUnit)}
                      {/* a size the list has no line for (Normal: the shutter's width) is said right here */}
                      {r.rule.from?.value != null && !rows.some((x) => x.id === r.rule.from!.id) && <span className="block text-xs">{r.rule.from.name}: {len(r.rule.from.value, cutUnit)}</span>}
                    </span>
                    {(changed(r) || r.own) && (
                      <span className="mt-1 block text-xs font-semibold" style={{ color: "var(--accent)" }}>
                        Aapka formula{r.own ? " · sirf is type par" : ""}{changed(r) ? <span className="font-normal" style={{ color: "var(--ink-3)" }}> · FabriQ: {formulaText(r.standardRule, cutUnit)}</span> : null}
                      </span>
                    )}
                  </span>
                  <span className="flex shrink-0 items-center gap-1 rounded-lg px-2.5 py-2 text-[13px] font-bold" style={{ border: "1.5px solid var(--accent)", color: "var(--accent)" }}>
                    <Pencil /> Edit
                  </span>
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
          <span className="line-clamp-2 text-xs leading-snug" style={{ color: "var(--ink-3)" }}>{hwList.map((x) => x.name.split(" /")[0]).join(", ") || "Abhi set nahi hai"}</span>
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

      {row && <CutSheet key={`${row.id}-${win.tracks}-${win.mix}`} row={row} rows={rows} sys={sys} std={std} job={job} unit={cutUnit}
        title={`${sizeName} · ${typeName}`} drawing={(pick, lit) => <WindowDrawing g={geo} unit={cutUnit} pick={pick} lit={lit} compact />}
        onSave={(next) => { onSave(next); setCut(null); }} onClose={() => setCut(null)} />}

      {hardware && <Sheet title={`Hardware · ${std.name}`} onClose={() => setHardware(false)}>
        <HardwareSetup g={hw} start={hwList} example="5 ft × 4 ft window" onSave={(l) => { saveSet(hw.key, l, hw.m); setHardware(false); }} />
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

const Pencil = () => (
  <svg aria-hidden width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M14 6l4 4" /></svg>
);
/** What the shutters carry, drawn: one pane each, blue glass, dotted mesh. */
function MixPic({ mix }: { mix: string }) {
  const n = mix.length, w = 60, h = 34, pw = (w - 4) / n;
  return (
    <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden>
      <rect x={1} y={1} width={w - 2} height={h - 2} rx={1.5} fill="#e2e8f0" stroke="#475569" strokeWidth={1.4} />
      {[...mix].map((k, i) => {
        const x = 2 + i * pw + 1, iw = pw - 2;
        return (
          <g key={i}>
            <rect x={x} y={4} width={iw} height={h - 8} fill={k === "J" ? "#f8fafc" : k === "S" ? "#cbd5e1" : "#bfdbfe"} stroke="#475569" strokeWidth={1} />
            {k === "J" && [0.25, 0.5, 0.75].map((f) => <g key={f} stroke="#94a3b8" strokeWidth={0.7}><line x1={x + iw * f} x2={x + iw * f} y1={4} y2={h - 4} /><line x1={x} x2={x + iw} y1={4 + (h - 8) * f} y2={4 + (h - 8) * f} /></g>)}
          </g>
        );
      })}
    </svg>
  );
}

/** Every type this series is made in: its tracks, its glass and mesh, and the choices that change a cut. */
function TypePicker({ sys, win, onChange }: { sys: StudioSystem; win: Win; onChange: (w: Partial<Win>) => void }) {
  const lay = sys.layouts.find((l) => l.tracks === win.tracks) ?? sys.layouts[0];
  const chips = (label: string, list: { key: string; title: string; on: boolean; pick: () => void }[]) => list.length > 1 && (
    <div key={label} className="mt-3 flex items-center gap-3">
      <span className="w-[76px] shrink-0 text-[13px] font-semibold leading-tight" style={{ color: "var(--ink-3)" }}>{label}</span>
      <span className="flex flex-wrap gap-1.5">
        {list.map((o) => <button key={o.key} type="button" aria-pressed={o.on} onClick={o.pick} className={`chip px-3 py-1.5 text-[13px] font-semibold ${o.on ? "selected" : ""}`}>{o.title}</button>)}
      </span>
    </div>
  );
  const sw = (id: string) => sys.switches.find((x) => x.id === id);
  const val = (id: string) => win.sw[id] ?? sw(id)?.default;
  const set = (v: Record<string, string>) => onChange({ sw: { ...win.sw, ...v } });
  const simple = (id: string, label: string, name = (v: string, l: string) => l || v) => {
    const x = sw(id);
    return x ? chips(label, x.options.map((o) => ({ key: o.value, title: name(o.value, o.label), on: val(id) === o.value, pick: () => set({ [id]: o.value }) }))) : false;
  };
  // the meeting side: with an interlock patti, or a slim interlock (small, big): each has its own glass width
  const meet = sw("meet"), pick = sw("pick_shutterMeet");
  const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
  const sides: { key: string; title: string; v: Record<string, string> }[] = [
    ...(meet ? [{ key: "clip", title: "Interlock patti", v: { meet: "clip" } }] : []),
    ...(pick ? pick.options.map((o) => ({ key: o.value, title: `${cap((o.label.split(" — ")[1] ?? "").replace(/\s*\(.*?\)/g, "").trim())} slim`.trim(), v: { ...(meet ? { meet: "slim" } : {}), pick_shutterMeet: o.value } }))
      : meet ? [{ key: "slim", title: "Slim interlock", v: { meet: "slim" } }] : []),
  ].filter((c) => !evaluate(sys, { id: "Q", W: inches(60), H: inches(48), qty: 1, tracks: win.tracks, mix: win.mix, switches: { ...win.sw, ...c.v } }, { allowUnknown: true }).missing.length);
  const [more, setMore] = useState(false);
  const rare = [
    chips("Interlock", sides.map((c) => ({ key: c.key, title: c.title, on: Object.entries(c.v).every(([k, v]) => val(k) === v), pick: () => set(c.v) }))),
    simple("joint", "Track corner"), simple("sash", "Shutter corner"),
    ...sys.switches.filter((x) => x.id !== "mode" && x.id !== "meet" && x.id !== "joint" && x.id !== "sash" && !x.id.startsWith("pick_")).map((x) => simple(x.id, x.label)),
  ].filter(Boolean);
  return (
    <div>
      {sys.layouts.length > 1 && (
        <div className="flex gap-1.5">
          {sys.layouts.map((l) => (
            <button key={l.tracks} type="button" aria-pressed={l.tracks === win.tracks} onClick={() => onChange({ tracks: l.tracks, mix: l.mixes.includes(win.mix) ? win.mix : l.mixes[0] })}
              className={`chip flex-1 px-1 py-2.5 text-sm font-bold ${l.tracks === win.tracks ? "selected" : ""}`}>{layoutLabel(sys, l.tracks)}</button>
          ))}
        </div>
      )}
      <div className="mt-2 grid gap-1.5" data-mixes style={{ gridTemplateColumns: `repeat(${Math.max(3, Math.min(4, lay.mixes.length))}, minmax(0, 1fr))` }}>
        {lay.mixes.map((m) => (
          <button key={m} type="button" aria-pressed={m === win.mix} onClick={() => onChange({ mix: m })} className={`chip flex flex-col items-center gap-1.5 px-1 py-2.5 ${m === win.mix ? "selected" : ""}`}>
            <MixPic mix={m} />
            <span className="text-center text-xs font-semibold leading-tight">{mixText(m)}</span>
          </button>
        ))}
      </div>
      {canShare(sys, win.tracks) && glassOf(win.mix) >= 3 && simple("mode", "Opening", (v) => (v === "equal" ? "66%" : "50%"))}
      {rare.length > 0 && (more ? rare : (
        <button type="button" onClick={() => setMore(true)} className="-ml-2 mt-1 h-11 px-2 text-[13px] font-semibold" style={{ color: "var(--accent)" }}>+ More</button>
      ))}
    </div>
  );
}

/** Width and height, typed right on the page: the cuts below follow at once. */
function SizeBoxes({ unit, W, H, onChange, onUnit }: { unit: SizeUnit; W: Um; H: Um; onChange: (v: { W: Um } | { H: Um }) => void; onUnit: (u: SizeUnit) => void }) {
  const [raw, setRaw] = useState({ W: formatSizeIn(W, unit), H: formatSizeIn(H, unit) });
  const ok = (v: Um | null): v is Um => v !== null && v >= inches(12) && v <= inches(240);
  return (
    <div className="mt-3 border-t pt-3" style={{ borderColor: "var(--line)" }}>
      <div className="mb-2 flex items-center justify-between">
        <span className="px-1 text-[13px] font-semibold" style={{ color: "var(--ink-3)" }}>Window size</span>
        <Seg value={unit} onChange={onUnit} options={[{ value: "ft", label: "Feet" }, { value: "in", label: "Inch" }, { value: "mm", label: "MM" }]} />
      </div>
      <div className="flex gap-2">
        {(["W", "H"] as const).map((k) => {
          const um = parseSizeIn(raw[k], unit), bad = !!raw[k].trim() && !ok(um);
          return (
            <div key={k} className="min-w-0 flex-1">
              <label className="dim-input flex flex-col px-3 pb-1 pt-1.5" style={bad ? { borderColor: "var(--bad)" } : undefined}>
                <span className="text-[11px] font-semibold" style={{ color: "var(--ink-3)" }}>{k === "W" ? "Width" : "Height"}</span>
                <input value={raw[k]} inputMode="decimal" autoComplete="off" aria-label={k === "W" ? "Width" : "Height"}
                  onChange={(e) => {
                    const t = e.target.value.replace(/[^\d.]/g, "").slice(0, 8), v = parseSizeIn(t, unit);
                    setRaw((p) => ({ ...p, [k]: t }));
                    if (ok(v)) onChange(k === "W" ? { W: v } : { H: v });
                  }}
                  className="w-full min-w-0 bg-transparent text-2xl font-semibold tabnum outline-none" />
              </label>
              <SizeNote raw={raw[k]} unit={unit} />
            </div>
          );
        })}
      </div>
    </div>
  );
}

/** One cut: the shop types the size it cuts, and the formula works itself out (founder 2026-12-27:
 *  "apna size daale aur formula automatically change ho"). The rest is under "More". */
function CutSheet({ row, rows, sys, std, job, unit, title, drawing, onSave, onClose }: {
  row: CutRow; rows: CutRow[]; sys: StudioSystem; std: StudioSystem; job: StudioJob; unit: "in" | "mm";
  title: string; drawing: (pick: Pick, lit: string[]) => React.ReactNode;
  onSave: (next: StudioSystem) => void; onClose: () => void;
}) {
  const from = row.rule.raw;
  const [raw, setRaw] = useState(row.value === null ? "" : formatSizeIn(row.value, unit));
  /** the exact size: what is in the box is rounded to the sut */
  const [um, setUm] = useState<Um | null>(row.value);
  const [more, setMore] = useState(row.own);
  const [only, setOnly] = useState<string | null>(null);
  const [scope, setScope] = useState<Scope>(row.own ? "type" : "all");

  const step = unit === "mm" ? UM_PER_MM : UM_PER_SUT;
  const put = (v: Um) => { if (v > 0) { setUm(v); setRaw(formatSizeIn(v, unit)); } };

  const ids = row.pieces.find((p) => p.name === only)?.ids;
  const make = (v: Um, sc: Scope) => changeCut(sys, row, v, job, ids, sc);
  const next = um !== null && (!same(um, row.value) || scope !== (row.own ? "type" : "all")) ? make(um, scope) : null;
  const moves = next ? alsoMoves(rows, cutRows(next, std, job), row.id).filter((m) => m.label !== row.label) : [];
  // which types share this formula, found by trying it
  const at = row.value ?? from ?? inches(40);
  const shared = typesMoved(make(at, "all"), make(at + UM_PER_SUT, "all"), row, job, ids);
  const canSplit = shared.length > 1 && !(sys.family === "casement" && shared.every((t) => t.tracks === job.tracks));
  const typeName = `${layoutLabel(sys, job.tracks)}${sys.family === "casement" ? "" : ` · ${mixText(job.mix)}`}`;
  const off = row.standard !== null && !same(um, row.standard);
  const pick: Pick = row.group === "Glass" ? { type: "shutter", index: Math.max(0, [...job.mix].findIndex((k) => k !== "J")) } : null;

  return (
    <Sheet title={row.label} sub={title} onClose={onClose}>
      <div className="mx-auto w-[150px]" aria-hidden>{drawing(pick, ids ?? row.pieces.flatMap((p) => p.ids))}</div>

      <div className="mb-1.5 mt-4 text-[15px] font-bold">Aap kitna kaatte hain?</div>
      <div className="flex items-stretch gap-2">
        <button type="button" aria-label={unit === "mm" ? "1 mm less" : "1 sut less"} className="btn-ghost w-14 shrink-0 text-2xl font-bold" disabled={um === null} onClick={() => put(um! - step)}>−</button>
        <input value={raw} inputMode="decimal" autoComplete="off" aria-label={row.label} className="dim-input mono w-full min-w-0 px-2 py-3 text-center text-[26px] font-bold"
          onChange={(e) => { const t = e.target.value.replace(/[^\d.]/g, "").slice(0, 8); setRaw(t); setUm(parseSizeIn(t, unit)); }}
          onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }} />
        <button type="button" aria-label={unit === "mm" ? "1 mm more" : "1 sut more"} className="btn-ghost w-14 shrink-0 text-2xl font-bold" disabled={um === null} onClick={() => put(um! + step)}>+</button>
      </div>
      <div className="text-center"><SizeNote raw={raw} unit={unit} example={1} /></div>

      <div className="mt-2 rounded-xl px-4 py-3" style={{ background: "var(--surface-2)" }} aria-live="polite">
        <div className="flex items-baseline justify-between gap-3">
          <span className="text-sm" style={{ color: "var(--ink-3)" }}>Formula</span>
          <b className="text-[17px] tabnum" style={{ color: next ? "var(--accent)" : "var(--ink)" }}>{um === null || from === null ? "—" : formulaText({ ...row.rule, add: um - from }, unit)}</b>
        </div>
        {moves.map((m) => (
          <div key={m.label} className="mt-1 flex justify-between gap-3 text-[13px]" style={{ color: "var(--ink-3)" }}>
            <span>{m.label} bhi badlega</span><span className="mono">{len(m.from, unit)} → <b style={{ color: "var(--ink)" }}>{len(m.to, unit)}</b></span>
          </div>
        ))}
      </div>
      {off && <button type="button" onClick={() => put(row.standard!)} className="mt-1 py-2 text-[13px] font-semibold" style={{ color: "var(--accent)" }}>FabriQ wala wapas: {len(row.standard, unit)}</button>}

      {(row.pieces.length > 1 || canSplit) && (!more ? (
        <button type="button" onClick={() => setMore(true)} className="-ml-2 mt-1 block h-11 px-2 text-[13px] font-semibold" style={{ color: "var(--ink-3)" }}>+ More</button>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          {row.pieces.length > 1 && (
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Which pipes">
              {[null, ...row.pieces.map((p) => p.name)].map((n) => (
                <button key={n ?? "all"} type="button" role="radio" aria-checked={only === n} onClick={() => setOnly(n)} className={`chip px-3 py-2 text-[13px] font-semibold ${only === n ? "selected" : ""}`}>{n ?? "All pipes"}</button>
              ))}
            </div>
          )}
          {canSplit && (
            <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Which windows">
              {([["all", typesText(sys, shared)], ["type", `Sirf ${typeName}`]] as [Scope, string][]).map(([k, t]) => (
                <button key={k} type="button" role="radio" aria-checked={scope === k} onClick={() => setScope(k)} className={`chip px-3 py-2 text-left text-[13px] font-semibold ${scope === k ? "selected" : ""}`}>{t}</button>
              ))}
            </div>
          )}
        </div>
      ))}

      <button type="button" className="btn-primary mt-4 w-full py-3.5 text-base" disabled={!next} onClick={() => next && onSave(next)}>Save</button>
    </Sheet>
  );
}
