"use client";
/** Under a question about how a window is made: fix this answer for every job, or ask each time. */
export function FixToggle({ fix, onChange }: { fix: boolean; onChange: (fix: boolean) => void }) {
  return (
    <div className="grid grid-cols-2 gap-1 rounded-xl p-1" style={{ background: "var(--surface-3)" }} role="radiogroup" aria-label="Next time">
      {([[true, "Fix for every job"], [false, "Ask every time"]] as const).map(([v, label]) => (
        <button key={label} type="button" role="radio" aria-checked={fix === v} onClick={() => onChange(v)}
          className="rounded-[9px] px-2 py-2.5 text-[13px] font-semibold"
          style={fix === v ? { background: "var(--surface)", color: "var(--ink)", boxShadow: "0 1px 2px rgba(17,24,39,.1)" } : { color: "var(--ink-3)" }}>
          {label}
        </button>
      ))}
    </div>
  );
}
