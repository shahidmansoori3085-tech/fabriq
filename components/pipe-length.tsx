"use client";
/**
 * A section's pipe length on the material list (founder 2026-11-22): − / + move it one foot
 * and the list follows at once; a tap on the length types any length, in feet or inches.
 * The cut piece has no button of its own (founder): it is always what the cuts need.
 */
import { useState } from "react";
import { UM_PER_FOOT, formatSizeIn } from "@/lib/engine/units";
import { pipeText, readPipeFt, stepPipeFt } from "@/lib/engine/pipe";
import { Seg, Sheet } from "./studio-ui";

/** Sets the length; the reason comes back when a piece does not fit in it. */
type SetLength = (ft: number) => string | null;

export function PipeLength({ name, ft, usual, onSet }: { name: string; ft: number; usual: number; onSet: SetLength }) {
  const [open, setOpen] = useState(false);
  // the reason stands only for the length it was given for
  const [why, setWhy] = useState<{ at: number; text: string } | null>(null);
  const button = (d: 1 | -1) => (
    <button type="button" disabled={stepPipeFt(ft, d) === ft}
      onClick={() => { const no = onSet(stepPipeFt(ft, d)); setWhy(no ? { at: ft, text: no } : null); }}
      aria-label={`${name}: pipe 1 ft ${d < 0 ? "shorter" : "longer"}`}
      className="no-print group grid h-10 w-9 shrink-0 place-items-center disabled:opacity-35 max-[340px]:w-8">
      {/* a small round button in a full finger's space */}
      <span className="grid h-7 w-7 place-items-center rounded-full transition-transform group-active:scale-90" style={{ background: "var(--surface)", color: "var(--ink)", boxShadow: "0 1px 2px rgba(17,24,39,.14)" }}>
        <svg aria-hidden width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d={d < 0 ? "M5 12h14" : "M12 5v14M5 12h14"} /></svg>
      </span>
    </button>
  );
  return (
    <>
      <div className="mx-auto flex w-full max-w-[118px] items-center rounded-full" style={{ background: "var(--surface-3)" }}>
        {button(-1)}
        <button type="button" onClick={() => { setWhy(null); setOpen(true); }} aria-label={`${name}: type the pipe length`}
          className="h-10 min-w-0 flex-1 whitespace-nowrap text-center leading-none tabnum">
          {/* feet on one line; inches, if any, under it */}
          {pipeText(ft).split(/(?<= ft) /).map((p, i) => {
            const [n, ...unit] = p.split(" ");
            return <span key={i} className={i ? "mt-0.5 block text-[11px] font-medium" : "block text-[15px] font-semibold"}>{n}<span className="text-[11px] font-normal" style={{ color: "var(--ink-3)" }}> {unit.join(" ")}</span></span>;
          })}
        </button>
        {button(1)}
      </div>
      {why?.at === ft && <p role="status" className="no-print text-right text-xs leading-snug" style={{ color: "var(--bad)", gridColumn: "1 / -1", order: 1 }}>{why.text}</p>}
      {open && <TypeLength name={name} ft={ft} usual={usual} onSet={onSet} onClose={() => setOpen(false)} />}
    </>
  );
}

function TypeLength({ name, ft, usual, onSet, onClose }: {
  name: string; ft: number; usual: number; onSet: SetLength; onClose: () => void;
}) {
  const [unit, setUnit] = useState<"ft" | "in">("ft");
  const [raw, setRaw] = useState("");
  const [why, setWhy] = useState<string | null>(null);
  const read = readPipeFt(raw, unit);
  const bad = raw.trim() !== "" && read === null;
  const save = (to: number) => {
    const no = onSet(to);
    if (no) setWhy(no); else onClose();
  };
  return (
    <Sheet title="Pipe length" sub={`${name} · this job only`} onClose={onClose}>
      <Seg value={unit} options={[{ value: "ft", label: "Feet" }, { value: "in", label: "Inch" }]}
        onChange={(u) => {
          // what is typed stays the same length in the other unit
          if (read !== null) setRaw(formatSizeIn(Math.round(read * UM_PER_FOOT), u));
          setUnit(u); setWhy(null);
        }} />
      <form onSubmit={(e) => { e.preventDefault(); if (read !== null) save(read); }}>
        <input autoFocus className="field mt-3 w-full px-3 py-3 text-lg font-semibold" inputMode="decimal"
          value={raw} onChange={(e) => { setRaw(e.target.value); setWhy(null); }} aria-label="Pipe length" />
        <p role="status" className="mt-1.5 min-h-4 text-xs" style={{ color: bad || why ? "var(--bad)" : "var(--ink-3)" }}>
          {why ?? (bad ? "Type a length from 1 to 30 ft." : read !== null ? `= ${pipeText(read)}` : `${unit === "ft" ? "15.6 = 15 ft 6 inch" : "186.4 = 186 inch 4 sut"} · now ${pipeText(ft)}`)}
        </p>
        <button type="submit" className="btn-primary mt-4 w-full py-3.5 text-base" disabled={read === null}>Save</button>
      </form>
      {ft !== usual && (
        <button type="button" className="btn-ghost mt-2 w-full py-3 text-sm" onClick={() => save(usual)}>Back to {pipeText(usual)}</button>
      )}
    </Sheet>
  );
}
