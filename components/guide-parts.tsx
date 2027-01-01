/** Pieces shared by the "how to make" and "which one" pages: lists worked out by the engine, and a section's own drawing. */
import { Table, Two } from "@/components/guide";
import { inSut, type Answer } from "@/lib/guide-math";
import { BUILT_IN_PROFILES } from "@/lib/studio/templates";
import { shapeOf } from "@/lib/studio/shapes";

export function BuyList({ a, caption }: { a: Answer; caption?: string }) {
  return <Table caption={caption} head={["Section", "Kharidein", "Kg"]} rows={a.sections.map((s) => [<Two key="n" a={s.name} b={s.size ? `${s.size.replace(/x/g, "×")} mm` : ""} />, s.buy, s.kg === null ? "—" : s.kg.toFixed(1)])}
    note={`Glass: ${a.glass.map((g) => `${g.n} pcs, ${inSut(g.w)} × ${inSut(g.h)}`).join("; ") || "—"}${a.mesh.length ? `. Jali: ${a.mesh.map((g) => `${g.n} pc, ${inSut(g.w)} × ${inSut(g.h)}`).join("; ")}` : ""}. 16 ft ke pipe.`} />;
}
export function CutTable({ a, caption, where = (w: string) => w, angle = true }: { a: Answer; caption?: string; where?: (w: string) => string; angle?: boolean }) {
  return <Table caption={caption} head={["Section", "Lambai", ...(angle ? ["Angle"] : []), "Pcs"]} rows={a.cuts.map((c) => [<Two key="n" a={c.section} b={c.where === c.section ? "" : where(c.where)} />, inSut(c.len), ...(angle ? [`${c.deg}°`] : []), c.qty])} note="1 inch = 8 sut. Pehli window kaat kar milayein, section ke hisaab se kuch sut badal sakta hai." />;
}
export const Steps = ({ list }: { list: [string, string][] }) => (
  <ol className="flex flex-col gap-5">{list.map(([h, p], i) => (
    <li key={h} className="flex gap-3.5"><span aria-hidden className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold text-white" style={{ background: "var(--ink)" }}>{i + 1}</span>
      <div><h3 className="text-[16px] font-bold" style={{ color: "var(--ink)" }}>{h}</h3><p className="mt-0.5">{p}</p></div></li>
  ))}</ol>
);
/** the section cut across, as traced for the app: nobody's catalogue picture */
export function Shape({ id, name }: { id: string; name: string }) {
  const s = shapeOf(BUILT_IN_PROFILES.find((p) => p.id === id));
  if (!s) return null;
  const pad = Math.max(s.w, s.h) * 0.05;
  return <svg viewBox={`${-pad} ${-pad} ${s.w + 2 * pad} ${s.h + 2 * pad}`} role="img" aria-label={`${name} section, ${s.w} by ${s.h} mm`} className="h-20 w-28 shrink-0"><path d={s.paths.join("")} fill="#334155" fillRule="evenodd" stroke="#334155" strokeWidth={1.5} strokeLinejoin="round" vectorEffect="non-scaling-stroke" /></svg>;
}
