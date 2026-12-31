"use client";
/** Small shared pieces for the System Studio screens. */
import { useCallback, useEffect, useRef, type ReactNode } from "react";

/**
 * The phone's back button closes what is open (a sheet, a menu, a popup) instead of leaving the
 * page: an entry is added to the history while it is open, and taken off when it closes.
 * Returns `leave(then)`: close it from a button that also goes somewhere — `then` runs once its
 * entry is off the history, so the two never cross.
 */
export function useBackClose(onClose: () => void): (then?: () => void) => void {
  const close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  const me = useRef({ key: "", pushed: false, gone: false });
  useEffect(() => {
    const own = { key: Math.random().toString(36).slice(2), pushed: false, gone: false };
    me.current = own;
    // pushed a moment later, so a quick mount / unmount (development) leaves no entry behind
    // every open sheet is listed in the entry, so closing a sheet on top (one step back) never closes
    // the one under it: a sheet closes only when the entry no longer lists it
    const t = window.setTimeout(() => {
      // a popup that came by itself before any tap: Chrome passes over the page under such an
      // entry, and Back would close the app
      if (own.gone || navigator.userActivation?.hasBeenActive === false) return;
      const st = window.history.state ?? {};
      window.history.pushState({ ...st, sheet: own.key, sheets: [...((st.sheets as string[] | undefined) ?? []), own.key] }, "");
      own.pushed = true;
    }, 0);
    const onPop = () => {
      const open = (window.history.state?.sheets as string[] | undefined) ?? [];
      if (own.pushed && !open.includes(own.key) && !own.gone) { own.gone = true; close.current(); }
    };
    window.addEventListener("popstate", onPop);
    return () => {
      window.clearTimeout(t);
      window.removeEventListener("popstate", onPop);
      if (own.pushed && !own.gone && window.history.state?.sheet === own.key) { own.gone = true; window.history.back(); }
    };
  }, []);
  return useCallback((then?: () => void) => {
    const own = me.current;
    const onIt = own.pushed && !own.gone && window.history.state?.sheet === own.key;
    own.gone = true;
    if (!onIt) { then?.(); return; }
    if (then) window.addEventListener("popstate", () => then(), { once: true });
    window.history.back();
  }, []);
}

/** After a reload (the phone does one by itself) nothing is open any more: step off the entries of
 *  the sheets that were, or Back there would seem to do nothing. */
export function dropClosedSheets(): void {
  const n = ((window.history.state?.sheets as string[] | undefined) ?? []).length;
  if (n) window.history.go(-n);
}

/** "← Home" on a page opened from the app: really back, so the phone's Back does not bring the page up again. */
export function backIfFromApp(e: { preventDefault: () => void }): void {
  try {
    const from = new URL(document.referrer);
    if (from.origin !== window.location.origin || from.pathname === window.location.pathname || window.history.length < 2) return;
    e.preventDefault();
    window.history.back();
  } catch { /* opened by itself: the link goes home */ }
}

export type Tone = "good" | "glass" | "warn" | "bad" | "plain";

const TONES: Record<Tone, { bg: string; fg: string }> = {
  good: { bg: "var(--good-soft)", fg: "var(--good)" },
  glass: { bg: "var(--glass-soft)", fg: "var(--glass)" },
  warn: { bg: "var(--warn-soft)", fg: "var(--warn)" },
  bad: { bg: "var(--bad-soft)", fg: "var(--bad)" },
  plain: { bg: "var(--surface-3)", fg: "var(--ink-2)" },
};

export function Badge({ tone, children }: { tone: Tone; children: ReactNode }) {
  const t = TONES[tone];
  return <span className="badge whitespace-nowrap" style={{ background: t.bg, color: t.fg }}>{children}</span>;
}

/** A segmented choice — 2 to 5 short options. */
export function Seg<T extends string | number>({ value, options, onChange, small }: {
  value: T; options: { value: T; label: string }[]; onChange: (v: T) => void; small?: boolean;
}) {
  return (
    <div className="inline-flex rounded-lg p-0.5" style={{ background: "var(--surface-3)" }} role="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <button key={String(o.value)} type="button" role="radio" aria-checked={on} onClick={() => onChange(o.value)}
            className={`rounded-md font-semibold ${small ? "px-2.5 py-1 text-xs" : "px-3 py-1.5 text-sm"}`}
            style={{ background: on ? "var(--surface)" : "transparent", color: on ? "var(--ink)" : "var(--ink-3)", boxShadow: on ? "0 1px 2px rgba(17,24,39,.08)" : "none" }}>
            {o.label}
          </button>
        );
      })}
    </div>
  );
}

/** Bottom sheet on phones, centred dialog on wide screens. */
export function Sheet({ title, sub, onClose, children }: { title: string; sub?: string; onClose: () => void; children: ReactNode }) {
  useBackClose(onClose);
  const box = useRef<HTMLDivElement>(null), close = useRef(onClose);
  useEffect(() => { close.current = onClose; });
  // on a computer: Esc closes the top one, and the keyboard is inside it
  useEffect(() => {
    const el = box.current;
    if (el && !el.contains(document.activeElement)) el.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      const open = document.querySelectorAll("[data-sheet]");
      if (open[open.length - 1] === el) close.current();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={onClose}>
      <div ref={box} data-sheet role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} className="w-full max-w-md rounded-t-2xl p-5 outline-none sm:rounded-2xl" onClick={(e) => e.stopPropagation()}
        style={{ background: "var(--surface)", maxHeight: "88vh", overflowY: "auto", paddingBottom: "calc(20px + env(safe-area-inset-bottom))" }}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold leading-tight">{title}</h2>
            {sub && <p className="mt-1 text-xs" style={{ color: "var(--ink-3)" }}>{sub}</p>}
          </div>
          <button type="button" onClick={onClose} aria-label="Close" className="-mr-3 -mt-3 grid h-11 w-11 shrink-0 place-items-center text-2xl leading-none" style={{ color: "var(--ink-3)" }}>×</button>
        </div>
        <div className="mt-4">{children}</div>
      </div>
    </div>
  );
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-xs font-semibold" style={{ color: "var(--ink-2)" }}>{label}</span>
      {children}
      {hint && <span className="text-xs" style={{ color: "var(--ink-3)" }}>{hint}</span>}
    </label>
  );
}

export function SectionTitle({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <div className="mb-2 mt-6 flex items-end justify-between gap-2">
      <h3 className="text-[13px] font-bold uppercase tracking-wide" style={{ color: "var(--ink-3)" }}>{children}</h3>
      {aside}
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)}
      // the switch stays small; the finger has room round it
      className="relative h-6 w-10 shrink-0 rounded-full transition-colors before:absolute before:-inset-2.5 before:content-['']"
      style={{ background: on ? "var(--accent)" : "var(--steel)" }}>
      <span className="absolute top-0.5 h-5 w-5 rounded-full bg-white transition-all" style={{ left: on ? 18 : 2, boxShadow: "0 1px 2px rgba(0,0,0,.2)" }} />
    </button>
  );
}

/** A thin front view of a sliding window: frame, shutters, glass/mesh. */
export function SlidingThumb({ mix, domal }: { mix: string; domal?: boolean }) {
  const n = Math.max(1, mix.length);
  const W = 120, H = 80, f = domal ? 7 : 5;
  const sw = (W - 2 * f) / n;
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-full w-full" aria-hidden>
      <rect x="1" y="1" width={W - 2} height={H - 2} rx="2" fill="var(--surface-2)" stroke="var(--ink-2)" strokeWidth="2" />
      {[...mix].map((c, i) => (
        <g key={i}>
          <rect x={f + i * sw + 1} y={f} width={sw - 2} height={H - 2 * f} rx="1.5" fill="var(--surface)" stroke="var(--ink-3)" strokeWidth="1.5" />
          <rect x={f + i * sw + 5} y={f + 4} width={sw - 10} height={H - 2 * f - 8}
            fill={c === "J" ? "url(#mesh)" : "var(--glass-soft)"} stroke={c === "J" ? "var(--ink-3)" : "var(--glass)"} strokeWidth="0.8" />
        </g>
      ))}
      <defs>
        <pattern id="mesh" width="4" height="4" patternUnits="userSpaceOnUse">
          <path d="M0 0L4 4M4 0L0 4" stroke="var(--steel)" strokeWidth="0.6" />
        </pattern>
      </defs>
    </svg>
  );
}
