"use client";
/**
 * Window settings (founder 2026-12-23): every window series, how the shop makes it and its cut
 * sizes. A series the shop builds from nothing, its sections and the file copy are under Advanced.
 */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { ProfileDef, StudioSystem, SeriesType } from "../../lib/studio/model";
import { TEMPLATES, LIBRARY_PROFILES, WINDOW_SYSTEMS, OFFERED } from "../../lib/studio/templates";
import {
  loadLibrary, saveLibrary, copyTemplate, newId, exportLibrary, importLibrary, type StudioLibrary,
} from "../../lib/studio/store";
import { layoutLabel, noMaker, type StudioUnit } from "../../lib/studio/format";
import StudioEditor, { nextStep } from "../../components/studio-editor";
import { SectionTitle, backIfFromApp, dropClosedSheets } from "../../components/studio-ui";
import { findProfile } from "../../lib/studio/store";
import { markSystem, markCutMoves } from "../../lib/track";
import { cutMoves } from "../../lib/studio/cut-diff";
import StudioThumb from "../../components/studio-thumb";
import { SeriesPage } from "../../components/series-page";
import { clearCheck } from "../../components/check-window";
import { clearWays } from "../../lib/studio/ways";
import { SectionLibrary } from "../../components/studio/section-library";

const UNIT_KEY = "fabriq_studio_unit";
type View = { kind: "home" } | { kind: "series"; base: string } | { kind: "new" } | { kind: "system"; id: string; tab?: "teach" } | { kind: "sections"; open?: string };

const SERIES_IDS = new Set(WINDOW_SYSTEMS.map((w) => w.id));

/** A small, real drawing of a system (first layout, 5′ × 4′). */
function Thumb({ sys, lib }: { sys: StudioSystem; lib: StudioLibrary }) {
  return <StudioThumb sys={sys} find={(id) => findProfile(lib, id)} withTrack />;
}

export default function StudioPage() {
  const [lib, setLib] = useState<StudioLibrary | null>(null);
  const [view, setView] = useState<View>({ kind: "home" });
  // inch.sut or mm, chosen where the sizes are typed (founder 2026-11-18)
  const [unit, setUnit] = useState<StudioUnit>("in");
  const fileRef = useRef<HTMLInputElement>(null);
  const cutTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // every screen here is an entry in the history: the phone's back button goes to the previous screen
  useEffect(() => {
    const onPop = () => setView((window.history.state?.studio as View | undefined) ?? { kind: "home" });
    window.addEventListener("popstate", onPop);
    dropClosedSheets();
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  useEffect(() => {
    // localStorage exists only in the browser: read it once after mounting.
    /* eslint-disable react-hooks/set-state-in-effect */
    let l = loadLibrary();
    setLib(l);
    const st = window.history.state?.studio as View | undefined;
    if (st) setView(st);
    // opened from a window's or a section's menu: /studio?open=<system> or ?section=<section>
    const q = new URLSearchParams(window.location.search);
    const openSys = q.get("open"), openSec = q.get("section");
    let to: View | undefined;
    if (openSys) {
      const own = l.systems.find((x) => x.id === openSys) ?? [...l.systems].reverse().find((x) => x.basedOn?.id === openSys);
      const base = own?.basedOn?.id ?? openSys;
      // a window series: its settings. Nothing is copied by only looking at it
      if (SERIES_IDS.has(base)) to = { kind: "series", base };
      else if (own) to = { kind: "system", id: own.id };
      else if (TEMPLATES.some((t) => t.id === openSys)) {
        const c = copyTemplate(openSys);
        l = { ...l, systems: [...l.systems, c] };
        saveLibrary(l); setLib(l);
        to = { kind: "system", id: c.id };
      }
    } else if (openSec) to = { kind: "sections", open: openSec };
    else if (q.get("view") === "sections") to = { kind: "sections" };
    if (to) {
      // the list sits under it, so Back goes to the list and then back to the job
      window.history.replaceState({ ...(window.history.state ?? {}), studio: undefined }, "", "/studio");
      window.history.pushState({ ...(window.history.state ?? {}), studio: to }, "", "/studio");
      setView(to);
    }
    try { const u = localStorage.getItem(UNIT_KEY); if (u === "mm") setUnit(u); } catch { /* inch stays */ }
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);

  const changeUnit = (u: StudioUnit) => { setUnit(u); try { localStorage.setItem(UNIT_KEY, u); } catch { /* session only */ } };

  if (!lib) return <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-6" />;

  const commit = (next: StudioLibrary) => { setLib(next); saveLibrary(next); };
  /** Open a screen (a new history entry, or in place of this one); home goes back to the list. */
  const go = (v: View, replace = false) => {
    if (v.kind === "home") {
      if (window.history.state?.studio) { window.history.back(); return; }
      setView(v); return;
    }
    const st = { ...(window.history.state ?? {}), studio: v, sheet: undefined };
    if (replace) window.history.replaceState(st, ""); else window.history.pushState(st, "");
    setView(v);
  };
  /** Save a system; `from`: the built-in it was, when this change is the first one the shop makes to it. */
  const putSystem = (s: StudioSystem, from?: StudioSystem) => {
    const was = lib.systems.find((x) => x.id === s.id) ?? from;
    if (was) {
      // a cut, a piece or a size rule is "the cuts"; a name or a choice is a plain change
      const cuts = (x: StudioSystem) => JSON.stringify([x.parts, x.sizes]);
      const cutChanged = cuts(was) !== cuts(s);
      markSystem(cutChanged ? "cut-changed" : "changed", s.id, s.basedOn?.id);
      if (cutChanged) {
        // what the change came to, measured against the system as this visit found it,
        // a few seconds after the last tap (a size nudged sut by sut counts once, at the end)
        let base: StudioSystem = was;
        try {
          const k = `fabriq.cutbase.${s.id}`;
          const kept = sessionStorage.getItem(k);
          if (kept) base = JSON.parse(kept); else sessionStorage.setItem(k, JSON.stringify(was));
        } catch { /* storage blocked: against the last save */ }
        if (cutTimer.current) clearTimeout(cutTimer.current);
        cutTimer.current = setTimeout(() => {
          try { markCutMoves(s.basedOn?.id, cutMoves(base, s)); } catch { /* the report only */ }
        }, 3000);
      }
    }
    commit({ ...lib, systems: from ? [...lib.systems, s] : lib.systems.map((x) => (x.id === s.id ? s : x)) });
  };
  /** A series changed in its settings: into the shop's own copy, made now if there is none. */
  const putSeries = (base: string, next: StudioSystem) => {
    if (lib.systems.some((x) => x.id === next.id)) { putSystem({ ...next, changed: undefined }); return; }
    const c = copyTemplate(base);
    markSystem("new", c.id, base);
    putSystem({ ...next, id: c.id, basedOn: c.basedOn, version: c.version, jobs: [], status: c.status }, TEMPLATES.find((t) => t.id === base)!);
  };
  const resetSeries = (base: string) => {
    for (const x of lib.systems) if (x.basedOn?.id === base) markSystem("deleted", x.id, base);
    clearWays(base); clearCheck(base);
    commit({ ...lib, systems: lib.systems.filter((x) => x.basedOn?.id !== base) });
  };
  const addProfile = (p: ProfileDef) => {
    markSystem("section-added", p.id);
    commit({ ...lib, profiles: [...lib.profiles.filter((x) => x.id !== p.id), p] });
  };

  const create = (templateId: string) => {
    const s = copyTemplate(templateId);
    // the shop's own series stands beside the built-in one, it does not take its place
    if (SERIES_IDS.has(templateId)) { s.name = `My ${s.name}`; delete s.basedOn; }
    markSystem("new", s.id, templateId);
    commit({ ...lib, systems: [...lib.systems, s] });
    go({ kind: "system", id: s.id }, view.kind === "new");
    window.scrollTo({ top: 0 });
  };

  const download = () => {
    const blob = new Blob([exportLibrary(lib)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "fabriq-systems.json";
    a.click();
    URL.revokeObjectURL(a.href);
  };
  const upload = async (f: File) => {
    try { commit(importLibrary(lib, await f.text())); window.alert("Systems added."); }
    catch (e) { window.alert((e as Error).message); }
  };

  const viewed = view.kind === "system" ? lib.systems.find((s) => s.id === view.id) : undefined;
  // a window series always opens as its settings, also from an older link
  const series = view.kind === "series" ? view.base : viewed?.basedOn && SERIES_IDS.has(viewed.basedOn.id) ? viewed.basedOn.id : undefined;
  const current = series ? undefined : viewed;

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-32 pt-3">
      {series ? (
        <SeriesPage key={series} base={series} lib={lib} unit={unit} onUnit={changeUnit}
          onSave={(next) => putSeries(series, next)}
          onReset={() => resetSeries(series)} onBack={() => go({ kind: "home" })} />
      ) : current ? (
        <StudioEditor key={current.id + (view.kind === "system" ? view.tab ?? "" : "")} startTab={view.kind === "system" ? view.tab : undefined} sys={current} lib={lib} unit={unit} onUnit={changeUnit} onChange={putSystem} onAddProfile={addProfile}
          onBack={() => go({ kind: "home" })}
          onDuplicate={() => {
            const c: StudioSystem = { ...structuredClone(current), id: newId("sys"), name: `${current.name} (copy)` };
            commit({ ...lib, systems: [...lib.systems, c] });
            go({ kind: "system", id: c.id }, true);
          }}
          onDelete={() => { markSystem("deleted", current.id, current.basedOn?.id); commit({ ...lib, systems: lib.systems.filter((s) => s.id !== current.id) }); go({ kind: "home" }); }} />
      ) : view.kind === "new" ? (
        <NewSystem lib={lib} onPick={create} onBack={() => go({ kind: "home" })} />
      ) : view.kind === "sections" ? (
        <SectionLibrary lib={lib} onSave={addProfile} initialOpen={view.kind === "sections" ? view.open : undefined}
          onRemove={(id) => commit({ ...lib, profiles: lib.profiles.filter((p) => p.id !== id) })}
          onBack={() => go({ kind: "home" })}
          onOpenSystem={(id, tab) => {
            // a built-in system opens as the shop's own copy (the same as tapping it on the list)
            // read the library fresh: a section saved a moment ago must not be lost
            const cur = loadLibrary();
            const own = cur.systems.find((x) => x.id === id);
            const base = own?.basedOn?.id ?? id;
            if (SERIES_IDS.has(base)) { setLib(cur); go({ kind: "series", base }); }
            else if (own) { setLib(cur); go({ kind: "system", id, tab }); }
            else { const c = copyTemplate(id); commit({ ...cur, systems: [...cur.systems, c] }); go({ kind: "system", id: c.id, tab }); }
            window.scrollTo({ top: 0 });
          }} />
      ) : (
        <>
          <header className="flex items-center justify-between gap-2">
            <Link href="/" onClick={backIfFromApp} className="text-sm font-semibold" style={{ color: "var(--ink-3)" }}>← FabriQ</Link>
          </header>
          <h1 className="mt-4 text-[28px] font-bold leading-tight tracking-tight">Window settings</h1>
          <p className="mt-1 text-sm" style={{ color: "var(--ink-3)" }}>Har window ka cut formula yahan hai. Kholein, dekhein, aur apne hisaab se badlein.</p>

          {KIND_ORDER.map(([kind, label]) => {
            const rows = WINDOW_SYSTEMS.filter((w) => w.kind === kind);
            return (
              <div key={kind}>
                <SectionTitle>{label}</SectionTitle>
                <div className="card divide-y overflow-hidden">
                  {rows.map((w) => {
                    // the shop's own changed copy, if it made one (Window uses the newest)
                    const mine = lib.systems.filter((x) => x.basedOn?.id === w.id).at(-1);
                    const t = TEMPLATES.find((x) => x.id === w.id)!;
                    return (
                      <button key={w.id} onClick={() => { go({ kind: "series", base: w.id }); window.scrollTo({ top: 0 }); }}
                        className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
                        <span className="w-[72px] shrink-0"><Thumb sys={mine ?? t} lib={lib} /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-bold leading-tight">{t.name}</span>
                          <span className="mt-0.5 block text-xs" style={{ color: "var(--ink-3)" }}>
                            {t.layouts.map((l) => layoutLabel(t, l.tracks)).join(" · ")}{mine && <b style={{ color: "var(--accent)" }}> · Aapka formula</b>}
                          </span>
                        </span>
                        <span className="shrink-0 text-[13px] font-bold" style={{ color: "var(--accent)" }}>Formula ›</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* the shop's own systems that are not one of the above */}
          {(() => {
            const offered = new Set(WINDOW_SYSTEMS.map((w) => w.id));
            const own = lib.systems.filter((x) => !x.basedOn || !offered.has(x.basedOn.id));
            return own.length > 0 && (
              <>
                <SectionTitle>My series</SectionTitle>
                {(
                  <div className="card mb-2 divide-y overflow-hidden">
                    {own.map((x) => (
                      <button key={x.id} onClick={() => { go({ kind: "system", id: x.id }); window.scrollTo({ top: 0 }); }}
                        className="flex w-full items-center gap-3 px-3 py-2.5 text-left">
                        <span className="w-[72px] shrink-0"><Thumb sys={x} lib={lib} /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-bold">{x.name}</span>
                          <span className="mt-0.5 block truncate text-xs" style={{ color: "var(--ink-3)" }}>{nextStep(x).text}</span>
                        </span>
                        <span aria-hidden style={{ color: "var(--ink-3)" }}>›</span>
                      </button>
                    ))}
                  </div>
                )}
              </>
            );
          })()}

          {/* rarely needed, so out of the way: nobody has to understand it to use the app */}
          <details className="mt-8">
            <summary className="cursor-pointer py-2 text-sm font-semibold" style={{ color: "var(--ink-3)" }}>Advanced</summary>
            <button onClick={() => go({ kind: "new" })} className="card mb-2 mt-2 flex w-full items-center justify-between p-3 text-left font-bold">
              Create your own series<span aria-hidden style={{ color: "var(--ink-3)" }}>›</span>
            </button>
          <button onClick={() => go({ kind: "sections" })} className="card flex w-full items-center justify-between p-3 text-left">
            <span>
              <span className="block font-bold">Section library</span>
              <span className="block text-xs" style={{ color: "var(--ink-3)" }}>
                {LIBRARY_PROFILES.length} catalogue sections{lib.profiles.length ? ` · ${lib.profiles.length} added or changed by you` : ""} · drawing, size, code, where used
              </span>
            </span>
            <span aria-hidden style={{ color: "var(--ink-3)" }}>›</span>
          </button>

          <div className="mt-2 grid grid-cols-2 gap-2">
            <button className="btn-ghost py-2.5 text-sm" onClick={download} disabled={!lib.systems.length && !lib.profiles.length}>Export systems</button>
            <button className="btn-ghost py-2.5 text-sm" onClick={() => fileRef.current?.click()}>Import systems</button>
            <input ref={fileRef} type="file" accept="application/json,.json" hidden
              onChange={(e) => { const f = e.target.files?.[0]; if (f) void upload(f); e.target.value = ""; }} />
          </div>
          <p className="mt-2 text-center text-xs" style={{ color: "var(--ink-3)" }}>
            Move your systems and sections to another phone with a file. Nothing is sent anywhere.
          </p>
          </details>
        </>
      )}
    </main>
  );
}

const TYPE_LABEL: Record<SeriesType, string> = {
  domal: "Domal", euro: "Euro", gulf: "Gulf", bombay: "Normal", sleek: "Sleek", casement: "Casement", other: "Blank",
};
const TYPE_HINT: Record<SeriesType, string> = {
  domal: "the shutter runs on the track legs",
  euro: "one track all round, the roller runs on a clip",
  gulf: "a one-groove track on the left and right",
  bombay: "handle, interlock and bearing shutter",
  sleek: "slim sightlines",
  casement: "openable sash on friction stays",
  other: "choose every section yourself",
};
const TYPE_ORDER: SeriesType[] = ["domal", "euro", "gulf", "bombay", "casement"];

function SystemCard({ t, lib, onPick }: { t: StudioSystem; lib: StudioLibrary; onPick: (id: string) => void }) {
  return (
    <button onClick={() => onPick(t.id)} className="card flex flex-col gap-2 p-2.5 text-left">
      <span className="block rounded-lg p-1.5" style={{ background: "var(--surface-2)" }}><Thumb sys={t} lib={lib} /></span>
      <span className="flex flex-wrap items-center gap-1">
        {t.series && t.series.type !== "other" && (
          <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ background: "var(--accent-soft, var(--surface-3))", color: "var(--accent)" }}>
            {TYPE_LABEL[t.series.type]}{t.series.mm ? ` ${t.series.mm} mm` : ""}
          </span>
        )}
        {t.status === "verified" && <span className="rounded-full px-2 py-0.5 text-[10px] font-bold" style={{ background: "var(--good-soft)", color: "var(--good)" }}>Checked on real jobs</span>}
      </span>
      {/* the badge already says the kind and size: the title is the maker */}
      <span className="block text-sm font-bold leading-tight">{t.series && t.series.type !== "other" ? (t.name.split(" — ")[1] ?? "Any maker").replace(/^./, (c) => c.toUpperCase()) : t.name}</span>
      <span className="line-clamp-2 text-[11px] leading-snug" style={{ color: "var(--ink-3)" }}>{noMaker(t.blurb)}</span>
    </button>
  );
}

const KIND_ORDER: [SeriesType, string][] = [["bombay", "Normal"], ["domal", "Domal"], ["euro", "Euro"], ["gulf", "Gulf"], ["casement", "Casement (Z)"]];

function NewSystem({ lib, onPick, onBack }: { lib: StudioLibrary; onPick: (id: string) => void; onBack: () => void }) {
  const [type, setType] = useState<SeriesType | "all">("all");
  const [size, setSize] = useState<number | "all">("all");
  const real = TEMPLATES.filter((t) => t.series && t.series.type !== "other" && OFFERED.has(t.id));
  const ofType = real.filter((t) => type === "all" || t.series!.type === type);
  const sizes = [...new Set(ofType.map((t) => t.series!.mm).filter((m) => m > 0))].sort((a, b) => a - b);
  const shown = ofType.filter((t) => size === "all" || t.series!.mm === size)
    .sort((a, b) => (a.series!.mm || 99) - (b.series!.mm || 99) || TYPE_ORDER.indexOf(a.series!.type) - TYPE_ORDER.indexOf(b.series!.type));
  const popular = real.filter((t) => t.popular);
  const filtering = type !== "all" || size !== "all";
  const blanks = TEMPLATES.filter((t) => t.series?.type === "other");

  return (
    <>
      <button onClick={onBack} className="-ml-2 h-11 px-2 text-sm font-semibold" style={{ color: "var(--ink-3)" }}>← Window settings</button>
      <h1 className="mt-4 text-[28px] font-bold leading-tight tracking-tight">New system</h1>
      <p className="mt-1 text-sm" style={{ color: "var(--ink-3)" }}>Pick your window. Sections, pieces, angles and cuts can all be changed after.</p>

      <div className="sticky top-0 z-10 -mx-4 mt-4 px-4 pb-2 pt-2" style={{ background: "var(--bg)" }}>
        <div className="flex gap-1.5 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
          {(["all", ...TYPE_ORDER] as const).map((k) => (
            <button key={k} aria-pressed={type === k} onClick={() => { setType(k); setSize("all"); }}
              className={`chip shrink-0 px-3 py-1.5 text-sm ${type === k ? "selected" : ""}`}>{k === "all" ? "All" : TYPE_LABEL[k]}</button>
          ))}
        </div>
        <div className="mt-1.5 flex gap-1.5 overflow-x-auto pb-1" style={{ scrollbarWidth: "none" }}>
          <button aria-pressed={size === "all"} onClick={() => setSize("all")} className={`chip shrink-0 px-2.5 py-1 text-xs ${size === "all" ? "selected" : ""}`}>Any size</button>
          {sizes.map((m) => (
            <button key={m} aria-pressed={size === m} onClick={() => setSize(m)} className={`chip shrink-0 px-2.5 py-1 text-xs ${size === m ? "selected" : ""}`}>{m} mm</button>
          ))}
        </div>
        {type !== "all" && <p className="mt-1 text-xs" style={{ color: "var(--ink-3)" }}>{TYPE_LABEL[type]}: {TYPE_HINT[type]}.</p>}
      </div>

      {!filtering && (
        <>
          <SectionTitle>Most used</SectionTitle>
          <div className="grid grid-cols-2 gap-2">{popular.map((t) => <SystemCard key={t.id} t={t} lib={lib} onPick={onPick} />)}</div>
          <SectionTitle>All systems</SectionTitle>
        </>
      )}
      {filtering && <SectionTitle>{shown.length} {shown.length === 1 ? "system" : "systems"}</SectionTitle>}
      <div className="grid grid-cols-2 gap-2">{shown.map((t) => <SystemCard key={t.id} t={t} lib={lib} onPick={onPick} />)}</div>
      {shown.length === 0 && <div className="card p-4 text-sm" style={{ color: "var(--ink-3)" }}>No ready system for this yet. Start blank below and choose your sections.</div>}

      <SectionTitle>Start from nothing</SectionTitle>
      <div className="grid grid-cols-2 gap-2">{blanks.map((t) => <SystemCard key={t.id} t={t} lib={lib} onPick={onPick} />)}</div>
    </>
  );
}
