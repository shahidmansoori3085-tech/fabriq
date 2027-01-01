"use client";
/** The calculator on the public pages: a size and a series in, the material out. The engine is fetched on
 *  the first change, so the page itself stays light; the answer it opens with is already in the page. */
import Link from "next/link";
import { useRef, useState } from "react";
import type { Answer, SeriesInfo } from "@/lib/guide-math";

const sut = (um: number) => { const t = Math.round(um / 3175), i = Math.floor(t / 8), s = t % 8; return [i || !s ? `${i}″` : "", s ? `${s} sut` : ""].filter(Boolean).join(" "); };
const box = "dim-input h-12 w-full px-3 text-lg font-bold tabnum";

/** feet and inches in two small boxes */
function FtIn({ label, ft, inch, set }: { label: string; ft: string; inch: string; set: (ft: string, inch: string) => void }) {
  const clean = (v: string) => v.replace(/[^\d.]/g, "").slice(0, 5);
  return (
    <div>
      <div className="mb-1 text-sm font-semibold" style={{ color: "var(--ink-2)" }}>{label}</div>
      <div className="grid grid-cols-2 gap-2">
        {([["ft", ft, (v: string) => set(v, inch)], ["in", inch, (v: string) => set(ft, v)]] as const).map(([u, v, on]) => (
          <span key={u} className="relative block">
            <input value={v} onChange={(e) => on(clean(e.target.value))} onFocus={(e) => e.target.select()} inputMode="decimal" aria-label={`${label}, ${u === "ft" ? "feet" : "inches"}`} className={`${box} pr-8`} />
            <span aria-hidden className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-sm" style={{ color: "var(--ink-3)" }}>{u}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function WindowCalc({ series, start, first }: { series: SeriesInfo[]; start: { id: string; tracks: number; w: number; h: number }; first: Answer }) {
  const [id, setId] = useState(start.id), [tracks, setTracks] = useState(start.tracks), [qty, setQty] = useState("1");
  const [w, setW] = useState([String(Math.floor(start.w)), String(Math.round((start.w % 1) * 12) || "0")]), [h, setH] = useState([String(Math.floor(start.h)), String(Math.round((start.h % 1) * 12) || "0")]);
  const [out, setOut] = useState<Answer | null>(first), [bad, setBad] = useState(""), [cuts, setCuts] = useState(false);
  const turn = useRef(0);
  const s = series.find((x) => x.id === id)!;

  const run = async (n: { id?: string; tracks?: number; w?: string[]; h?: string[]; qty?: string }) => {
    const me = ++turn.current, S = series.find((x) => x.id === (n.id ?? id))!;
    let t = n.tracks ?? tracks;
    if (!S.tracks.includes(t)) { t = S.tracks.includes(2) ? 2 : S.tracks[0]; setTracks(t); }
    const ft = (v: string[]) => (parseFloat(v[0]) || 0) + (parseFloat(v[1]) || 0) / 12;
    const W = ft(n.w ?? w), H = ft(n.h ?? h), q = Math.min(500, Math.max(1, parseInt(n.qty ?? qty, 10) || 1));
    if (W < 1 || H < 1) { setOut(null); setBad("Enter a width and height of at least 1 ft."); return; }
    if (W > 25 || H > 12) { setOut(null); setBad("This calculator goes up to 25 ft wide and 12 ft high."); return; }
    try {
      const { answer } = await import("@/lib/guide-math");
      const a = answer(S, t, W, H, q);
      if (me === turn.current) { setOut(a); setBad(""); }
    } catch {
      if (me === turn.current) { setOut(null); setBad("One piece is longer than a 16 ft pipe. Make the window in two parts, or open FabriQ and choose a longer pipe."); }
    }
  };
  const kinds = [["bombay", "Normal"], ["domal", "Domal"], ["euro", "Euro"], ["gulf", "Gulf"], ["casement", "Casement"]] as const;
  return (
    <div className="overflow-hidden rounded-2xl" style={{ border: "1px solid var(--line)" }}>
      <div className="flex flex-col gap-4 p-4 sm:p-5" style={{ background: "var(--surface-2)" }}>
        <label className="block">
          <span className="mb-1 block text-sm font-semibold" style={{ color: "var(--ink-2)" }}>Series</span>
          <select value={id} onChange={(e) => { setId(e.target.value); void run({ id: e.target.value }); }} className={`${box} text-base`}>
            {kinds.map(([k, label]) => <optgroup key={k} label={label}>{series.filter((x) => x.kind === k).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</optgroup>)}
          </select>
        </label>
        <div>
          <div className="mb-1 text-sm font-semibold" style={{ color: "var(--ink-2)" }}>{s.casement ? "Shutters" : "Track"}</div>
          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={s.casement ? "Shutters" : "Track"}>
            {s.tracks.map((t) => <button key={t} type="button" role="radio" aria-checked={tracks === t} onClick={() => { setTracks(t); void run({ tracks: t }); }} className={`chip min-h-11 px-3.5 text-sm font-semibold ${tracks === t ? "selected" : ""}`}>{s.casement ? `${t} shutter${t > 1 ? "s" : ""}` : t === 3 ? "3 track, 2 glass + 1 mesh" : "2 track, 2 glass"}</button>)}
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <FtIn label="Width" ft={w[0]} inch={w[1]} set={(a, b) => { setW([a, b]); void run({ w: [a, b] }); }} />
          <FtIn label="Height" ft={h[0]} inch={h[1]} set={(a, b) => { setH([a, b]); void run({ h: [a, b] }); }} />
        </div>
        <label className="block w-32"><span className="mb-1 block text-sm font-semibold" style={{ color: "var(--ink-2)" }}>Windows</span>
          <input value={qty} onChange={(e) => { const v = e.target.value.replace(/\D/g, "").slice(0, 3); setQty(v); void run({ qty: v }); }} onFocus={(e) => e.target.select()} inputMode="numeric" className={box} /></label>
      </div>
      <div aria-live="polite" className="p-4 sm:p-5">
        {bad && <p className="text-[15px] font-semibold" style={{ color: "var(--bad)" }}>{bad}</p>}
        {out && <>
          <div className="grid grid-cols-3 gap-2 text-center">
            {[[`${Math.round(out.ft)} ft`, "Pipe to buy"], [out.kg === null ? "—" : `${out.kg.toFixed(1)} kg`, "Aluminium"], [`${out.glassSqft.toFixed(1)} sq ft`, "Glass"]].map(([v, l]) => (
              <div key={l} className="rounded-lg px-1 py-2.5" style={{ background: "var(--surface-2)" }}><div className="text-[17px] font-extrabold tabnum">{v}</div><div className="text-xs" style={{ color: "var(--ink-3)" }}>{l}</div></div>
            ))}
          </div>
          <table className="mt-4 w-full text-sm">
            <thead><tr className="text-xs" style={{ color: "var(--ink-3)" }}><th scope="col" className="py-2 text-left font-bold">Section</th><th scope="col" className="py-2 text-right font-bold">Buy</th><th scope="col" className="py-2 pl-3 text-right font-bold">Kg</th></tr></thead>
            <tbody>{out.sections.map((r, i) => <tr key={i} style={{ borderTop: "1px solid var(--line)" }}><td className="py-2.5 pr-2 font-semibold">{r.name}{r.size && <span className="block text-xs font-normal" style={{ color: "var(--ink-3)" }}>{r.size.replace(/x/g, "×")} mm</span>}</td><td className="py-2.5 text-right tabnum">{r.buy}</td><td className="py-2.5 pl-3 text-right tabnum">{r.kg === null ? "—" : r.kg.toFixed(1)}</td></tr>)}</tbody>
          </table>
          <dl className="mt-3 flex flex-col gap-1 border-t pt-3 text-sm" style={{ borderColor: "var(--line)" }}>
            {out.glass.length > 0 && <div className="flex justify-between gap-3"><dt style={{ color: "var(--ink-3)" }}>Glass size</dt><dd className="text-right font-semibold tabnum">{out.glass.map((g) => `${sut(g.w)} × ${sut(g.h)}, ${g.n} pcs`).join("; ")}</dd></div>}
            {out.mesh.length > 0 && <div className="flex justify-between gap-3"><dt style={{ color: "var(--ink-3)" }}>Wire mesh size</dt><dd className="text-right font-semibold tabnum">{out.mesh.map((g) => `${sut(g.w)} × ${sut(g.h)}, ${g.n} pc${g.n > 1 ? "s" : ""}`).join("; ")}</dd></div>}
          </dl>
          {out.notes.length > 0 && <ul className="mt-3 flex flex-col gap-1 text-sm" style={{ color: "var(--warn)" }}>{out.notes.map((n) => <li key={n}>{n}</li>)}</ul>}
          <button type="button" onClick={() => setCuts(!cuts)} aria-expanded={cuts} className="mt-3 min-h-11 text-sm font-bold" style={{ color: "var(--accent)" }}>{cuts ? "Hide the cutting sizes" : "Show the cutting sizes"}</button>
          {cuts && <table className="w-full text-sm"><tbody>{out.cuts.map((c, i) => <tr key={i} style={{ borderTop: "1px solid var(--line)" }}><td className="py-2 pr-2 font-semibold">{c.section}<span className="block text-xs font-normal" style={{ color: "var(--ink-3)" }}>{c.where}</span></td><td className="py-2 text-right tabnum">{sut(c.len)}</td><td className="py-2 pl-3 text-right tabnum">{c.deg}°</td><td className="py-2 pl-3 text-right font-bold tabnum">× {c.qty}</td></tr>)}</tbody></table>}
          <p className="mt-3 text-xs leading-relaxed" style={{ color: "var(--ink-3)" }}>Pipes of 16 ft, the last piece bought to the foot. Check the first window against your own sections.</p>
        </>}
        <Link href="/" className="mt-4 flex min-h-12 items-center justify-center rounded-xl px-4 text-center text-[15px] font-bold text-white" style={{ background: "var(--ink)" }}>More sizes, PDF and WhatsApp order in FabriQ →</Link>
      </div>
    </div>
  );
}

/** Size × rate, with the shop's own rate: no market rate is given, because it changes by city and day. */
export function RateCalc({ sqft, ask = "Your rate per sq ft" }: { sqft: number; ask?: string }) {
  const [rate, setRate] = useState(""), [n, setN] = useState("1");
  const r = parseFloat(rate) || 0, q = parseInt(n, 10) || 1, v = sqft * r * q, inr = (x: number) => `₹ ${Math.round(x).toLocaleString("en-IN")}`;
  return (
    <div className="rounded-2xl p-4 sm:p-5" style={{ border: "1px solid var(--line)" }}>
      <div className="grid grid-cols-2 gap-3">
        <label><span className="mb-1 block text-sm font-semibold" style={{ color: "var(--ink-2)" }}>{ask}</span><input value={rate} onChange={(e) => setRate(e.target.value.replace(/[^\d.]/g, "").slice(0, 7))} inputMode="decimal" placeholder="₹" className={box} /></label>
        <label><span className="mb-1 block text-sm font-semibold" style={{ color: "var(--ink-2)" }}>Pieces</span><input value={n} onChange={(e) => setN(e.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" className={box} /></label>
      </div>
      <div aria-live="polite" className="mt-3 flex items-baseline justify-between gap-3 border-t pt-3 text-[15px]" style={{ borderColor: "var(--line)" }}>
        <span style={{ color: "var(--ink-3)" }}>{(sqft * q).toLocaleString("en-IN", { maximumFractionDigits: 2 })} sq ft</span>
        <span className="text-right font-bold tabnum">{r ? <>{inr(v)}<span className="block text-xs font-normal" style={{ color: "var(--ink-3)" }}>{inr(v * 1.18)} with 18% GST</span></> : "Type your rate"}</span>
      </div>
    </div>
  );
}
