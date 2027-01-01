"use client";
/** A window in 3D on the public page: the app's own view, fetched only when it is asked for. */
import { useState, type ComponentType } from "react";
import type { SeriesInfo } from "@/lib/guide-math";

type View = ComponentType<{ k: string }>;
export function Demo3D({ series }: { series: SeriesInfo[] }) {
  const [id, setId] = useState("domal-27"), [tracks, setTracks] = useState(3), [view, setView] = useState<{ C: View; k: string } | null>(null), [busy, setBusy] = useState(false), [bad, setBad] = useState(false);
  const show = async (sid: string, t: number) => {
    setBusy(true); setBad(false);
    try {
      const [{ default: Window3D }, { windowGeometry }, { findProfile }, { TEMPLATES }] = await Promise.all([import("@/components/studio-3d"), import("@/lib/studio/geometry"), import("@/lib/studio/store"), import("@/lib/studio/templates")]);
      const sys = TEMPLATES.find((x) => x.id === sid)!, none = { systems: [], profiles: [] }, casement = sys.family === "casement", n = casement ? 2 : t;
      const geo = windowGeometry(sys, { id: "W1", W: 6 * 304800, H: 4 * 304800, qty: 1, tracks: n, mix: casement ? "GG" : t === 3 ? "GGJ" : "GG", switches: {}, perShutter: [] }, (x) => findProfile(none, x));
      setView({ k: `${sid}-${t}`, C: function Shown() { return <Window3D g={geo} pick={null} onPick={() => undefined} tracks={n} initialMode="full" assemble />; } });
    } catch { setBad(true); }
    setBusy(false);
  };
  const s = series.find((x) => x.id === id)!;
  return (
    <div className="overflow-hidden rounded-2xl" style={{ border: "1px solid var(--line)" }}>
      <div className="grid grid-cols-2 gap-3 p-4" style={{ background: "var(--surface-2)" }}>
        <label><span className="mb-1 block text-sm font-semibold" style={{ color: "var(--ink-2)" }}>Series</span>
          <select value={id} onChange={(e) => { setId(e.target.value); if (view) void show(e.target.value, tracks); }} className="dim-input h-12 w-full px-3 text-base font-bold">{series.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <label><span className="mb-1 block text-sm font-semibold" style={{ color: "var(--ink-2)" }}>Track</span>
          <select value={tracks} disabled={s.casement} onChange={(e) => { const t = Number(e.target.value); setTracks(t); if (view) void show(id, t); }} className="dim-input h-12 w-full px-3 text-base font-bold"><option value={2}>2 track</option><option value={3}>3 track, mesh</option></select></label>
      </div>
      {view ? <view.C key={view.k} k={view.k} /> : (
        <div className="grid place-items-center px-5 py-14 text-center">
          <button type="button" onClick={() => void show(id, tracks)} disabled={busy} className="min-h-12 rounded-xl px-6 text-[15px] font-bold text-white disabled:opacity-60" style={{ background: "var(--ink)" }}>{busy ? "Opening…" : "Open a 6 × 4 ft window in 3D"}</button>
          {bad && <p className="mt-3 text-sm font-semibold" style={{ color: "var(--bad)" }}>3D could not open on this phone. Try once more, or in Chrome.</p>}
        </div>
      )}
    </div>
  );
}
