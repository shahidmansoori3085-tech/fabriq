"use client";
/**
 * The job's windows in 3D, on the material list (founder 2026-11-30: "show the 3D
 * design in the material list too, where the window shows in 3D"). One small card
 * lists the windows; tapping one opens it in 3D — the same model System Studio
 * draws, at this window's own size, tracks and shutters.
 * Founder 2026-12-06: "3D par tap karte hi 3D khule" — the 3D tab shows the first
 * window's model at once; with more windows, a chip row above switches between them.
 */
import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import type { JobItem } from "@/lib/engine/types";
import { formatFtIn } from "@/lib/engine/units";
import { studioJobOf, systemForWindow, systemOfItem, takesFixTop } from "@/lib/studio/runtime";
import { domalFix } from "@/lib/engine/estimator";
import { windowGeometry } from "@/lib/studio/geometry";
import { findProfile, loadLibrary } from "@/lib/studio/store";
import type { StudioSystem } from "@/lib/studio/model";
import type { Pick } from "@/components/studio-drawing";

// three.js is heavy: loaded only when a window is opened in 3D
const Window3D = dynamic(() => import("./studio-3d"), {
  ssr: false,
  loading: () => <div className="grid h-[380px] place-items-center text-sm" style={{ color: "var(--ink-3)" }}>Building 3D…</div>,
});

/** the window system an item was made with, as System Studio knows it */
function systemOf(it: JobItem): StudioSystem | undefined {
  if (it.type !== "window") return undefined;
  if (it.system === "studio") return systemOfItem(it);
  if (it.system === "domal") return systemForWindow("domal-27");
  if (it.system.startsWith("normal")) return systemForWindow(it.meta.shutterSection === "60" ? "normal-18-60" : "normal-18");
  // Casement Z: its openable windows; fixed glass has no 3D yet
  if (it.system === "z_section" && it.meta.zLayout === "openable") return systemForWindow("z-40");
  return undefined;
}
/** Is there a window in this job that opens in 3D? */
export const has3D = (items: JobItem[]) => items.some((it) => !!systemOf(it));

export function Job3DCard({ items }: { items: JobItem[] }) {
  const wins = useMemo(() => items.flatMap((it) => {
    const sys = systemOf(it);
    return sys ? [{ it, sys }] : [];
  }), [items]);
  const [open, setOpen] = useState<string | null>(null);
  if (!wins.length) return null;
  const cur = wins.find((w) => w.it.id === open) ?? wins[0];
  return (
    <div className="no-print card p-3">
      <div className="mb-2 flex items-center gap-2 px-1">
        <span aria-hidden className="grid h-7 w-7 place-items-center rounded-lg" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l8 4.5v9L12 21l-8-4.5v-9z" /><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" /></svg>
        </span>
        <span className="min-w-0 truncate text-sm font-bold tabnum">{cur.it.id} · {formatFtIn(cur.it.width)} × {formatFtIn(cur.it.height)}</span>
        <span className="truncate text-xs" style={{ color: "var(--ink-3)" }}>· {cur.sys.name}</span>
      </div>
      {wins.length > 1 && (
      <div className="mb-2 flex gap-2 overflow-x-auto pb-0.5">
        {wins.map(({ it, sys }) => (
          <button key={it.id} type="button" onClick={() => setOpen(it.id)} aria-pressed={it.id === cur.it.id}
            className="chip shrink-0 px-3 py-2 text-left"
            style={it.id === cur.it.id ? { borderColor: "var(--accent)", background: "var(--accent-soft)" } : undefined}>
            <span className="block text-sm font-bold tabnum">{it.id} · {formatFtIn(it.width)} × {formatFtIn(it.height)}</span>
            <span className="block max-w-[180px] truncate text-[11px]" style={{ color: "var(--ink-3)" }}>{sys.name}</span>
          </button>
        ))}
      </div>
      )}
      <Model key={cur.it.id} it={cur.it} sys={cur.sys} />
    </div>
  );
}

function Model({ it, sys }: { it: JobItem; sys: StudioSystem }) {
  const [pick, setPick] = useState<Pick>(null);
  // fixed glass on top is its own SP frame: the sliding window under it is what stands here
  const fix = useMemo(() => { const f = domalFix(it); return f.hasFix && takesFixTop(sys) ? f : null; }, [it, sys]);
  const job = useMemo(() => ({ ...studioJobOf(it), ...(fix && { H: fix.slidingH }) }), [it, fix]);
  const geo = useMemo(() => {
    const lib = loadLibrary();
    try { return windowGeometry(sys, job, (id) => findProfile(lib, id)); } catch { return null; }
  }, [sys, job]);
  if (!geo) return <p className="py-10 text-center text-sm" style={{ color: "var(--ink-3)" }}>This window cannot be drawn in 3D yet.</p>;
  return (
    <>
      {fix && <p className="mb-2 px-1 text-xs" style={{ color: "var(--ink-3)" }}>The sliding part, {formatFtIn(it.width)} × {formatFtIn(fix.slidingH)}. The {formatFtIn(fix.fixRaw)} fixed glass on top is not shown in 3D.</p>}
      <Window3D g={geo} pick={pick} onPick={setPick} tracks={job.tracks} initialMode="full" assemble />
    </>
  );
}
