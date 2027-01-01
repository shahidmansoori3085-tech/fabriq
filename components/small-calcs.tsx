"use client";
/** Small calculators on the public pages: weight of a shape, sut-inch-mm, sq ft, and cutting from pipes. */
import { useState } from "react";
import { SHAPES, kgPerM, possible, type ShapeId } from "@/lib/shapes-weight";

const box = "dim-input h-12 w-full px-3 text-lg font-bold tabnum";
const frame = "rounded-2xl p-4 sm:p-5";
const line = { border: "1px solid var(--line)" };
const numOf = (v: string) => parseFloat(v) || 0;
const clean = (v: string) => v.replace(/[^\d.]/g, "").slice(0, 7);
function Box({ label, v, on, mode = "decimal" }: { label: string; v: string; on: (v: string) => void; mode?: "decimal" | "numeric" }) {
  return <label className="block"><span className="mb-1 block text-sm font-semibold" style={{ color: "var(--ink-2)" }}>{label}</span><input value={v} onChange={(e) => on(clean(e.target.value))} onFocus={(e) => e.target.select()} inputMode={mode} className={box} /></label>;
}
function Out({ rows }: { rows: [string, string][] }) {
  return <dl aria-live="polite" className="mt-4 flex flex-col gap-2 border-t pt-3" style={{ borderColor: "var(--line)" }}>{rows.map(([k, v], i) => <div key={k} className="flex items-baseline justify-between gap-3"><dt className="text-sm" style={{ color: "var(--ink-3)" }}>{k}</dt><dd className={`text-right font-bold tabnum ${i ? "text-[15px]" : "text-xl"}`}>{v}</dd></div>)}</dl>;
}

export function ShapeCalc({ id }: { id: ShapeId }) {
  const s = SHAPES.find((x) => x.id === id)!;
  const [v, setV] = useState({ a: String(s.start.a), b: String(s.start.b), t: String(s.start.t) }), [len, setLen] = useState("12"), [qty, setQty] = useState("1"), [rate, setRate] = useState("");
  const n = { a: numOf(v.a), b: numOf(v.b), t: numOf(v.t) }, ok = possible(s, n), m = ok ? kgPerM(s, n) : 0, kg = m * numOf(len) * 0.3048 * (numOf(qty) || 1);
  return (
    <div className={frame} style={line}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {s.fields.map((f) => <Box key={f.k} label={f.label} v={v[f.k]} on={(x) => setV({ ...v, [f.k]: x })} />)}
        <Box label="Length, ft" v={len} on={setLen} /><Box label="Pieces" v={qty} on={setQty} mode="numeric" /><Box label="Rate per kg, ₹" v={rate} on={setRate} />
      </div>
      {ok ? <Out rows={[["Total weight", `${kg.toFixed(kg < 10 ? 3 : 2)} kg`], ["Per metre", `${m.toFixed(3)} kg`], ["Per foot", `${(m * 0.3048).toFixed(3)} kg`], ...(numOf(rate) ? [["Price at your rate", `₹ ${Math.round(kg * numOf(rate)).toLocaleString("en-IN")}`] as [string, string]] : [])]} />
        : <p className="mt-4 text-sm font-semibold" style={{ color: "var(--bad)" }}>This size cannot be made. Check the thickness.</p>}
    </div>
  );
}

export function SutCalc() {
  const [mm, setMm] = useState(3.175 * 5);
  const [raw, setRaw] = useState<{ k: string; v: string } | null>({ k: "sut", v: "5" });
  const units: [string, string, number][] = [["sut", "Sut", 3.175], ["in", "Inch", 25.4], ["ft", "Feet", 304.8], ["mm", "mm", 1], ["cm", "cm", 10], ["m", "Metre", 1000]];
  const show = (k: string, f: number) => (raw?.k === k ? raw.v : String(Math.round((mm / f) * 10000) / 10000));
  const t = Math.round(mm / 3.175), ft = Math.floor(t / 96), inch = Math.floor((t % 96) / 8), sut = t % 8;
  return (
    <div className={frame} style={line}>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">{units.map(([k, label, f]) => <Box key={k} label={label} v={show(k, f)} on={(x) => { setRaw({ k, v: x }); setMm(numOf(x) * f); }} />)}</div>
      <Out rows={[["As it is said in a workshop", [ft ? `${ft} ft` : "", inch ? `${inch} inch` : "", sut ? `${sut} sut` : ""].filter(Boolean).join(" ") || "0"], ["Difference after rounding to a sut", `${Math.abs(mm - t * 3.175).toFixed(2)} mm`]]} />
    </div>
  );
}

export function SqftCalc() {
  const [v, setV] = useState({ wf: "4", wi: "6", hf: "4", hi: "0", n: "1", r: "" });
  const set = (k: keyof typeof v) => (x: string) => setV({ ...v, [k]: x });
  const w = numOf(v.wf) + numOf(v.wi) / 12, h = numOf(v.hf) + numOf(v.hi) / 12, n = numOf(v.n) || 1, one = w * h, all = one * n, rate = numOf(v.r), inr = (x: number) => `₹ ${Math.round(x).toLocaleString("en-IN")}`;
  return (
    <div className={frame} style={line}>
      <div className="grid grid-cols-2 gap-3">
        <Box label="Width, feet" v={v.wf} on={set("wf")} /><Box label="Width, inches" v={v.wi} on={set("wi")} /><Box label="Height, feet" v={v.hf} on={set("hf")} /><Box label="Height, inches" v={v.hi} on={set("hi")} /><Box label="Windows" v={v.n} on={set("n")} mode="numeric" /><Box label="Rate per sq ft, ₹" v={v.r} on={set("r")} />
      </div>
      <Out rows={[["Total", `${all.toFixed(2)} sq ft`], ["One window", `${one.toFixed(2)} sq ft`], ["In square metres", `${(all * 0.092903).toFixed(2)} sq m`], ...(rate ? [["Price", inr(all * rate)] as [string, string], ["With 18% GST", inr(all * rate * 1.18)] as [string, string]] : [])]} />
    </div>
  );
}

interface Row { len: string; qty: string }
interface Plan { full: number; rest: number; scrap: number; bars: { ft: number; cuts: string; left: string }[] }
const START: Row[] = [{ len: "59.2", qty: "3" }, { len: "48", qty: "6" }, { len: "26.7", qty: "8" }];
/** Pieces typed in inch.sut, packed by the app's own cutter. */
export function PipeCalc({ first }: { first: Plan }) {
  const [rows, setRows] = useState<Row[]>(START), [bar, setBar] = useState(16), [plan, setPlan] = useState<Plan | null>(first), [bad, setBad] = useState("");
  const run = async (rs: Row[], ft: number) => {
    setRows(rs); setBar(ft);
    try { const { cutPlan } = await import("@/lib/pipe-plan"); const p = cutPlan(rs.map((r) => ({ inch: r.len, qty: Math.min(300, parseInt(r.qty, 10) || 0) })), ft); setPlan(p); setBad(p ? "" : "Type at least one length."); }
    catch (e) { setPlan(null); setBad((e as Error).message); }
  };
  return (
    <div className={frame} style={line}>
      <div className="mb-3 flex gap-2" role="radiogroup" aria-label="Pipe length">{[12, 15, 16, 18, 20].map((f) => <button key={f} type="button" role="radio" aria-checked={bar === f} onClick={() => void run(rows, f)} className={`chip min-h-11 flex-1 text-sm font-semibold ${bar === f ? "selected" : ""}`}>{f} ft</button>)}</div>
      <div className="grid grid-cols-[1fr_84px_40px] items-center gap-2 text-sm font-semibold" style={{ color: "var(--ink-2)" }}><span>Cut length, inch.sut</span><span>Pieces</span><span /></div>
      {rows.map((r, i) => (
        <div key={i} className="mt-2 grid grid-cols-[1fr_84px_40px] items-center gap-2">
          <input value={r.len} onChange={(e) => void run(rows.map((x, k) => (k === i ? { ...x, len: clean(e.target.value) } : x)), bar)} inputMode="decimal" aria-label={`Length ${i + 1}`} className={box} />
          <input value={r.qty} onChange={(e) => void run(rows.map((x, k) => (k === i ? { ...x, qty: e.target.value.replace(/\D/g, "").slice(0, 3) } : x)), bar)} inputMode="numeric" aria-label={`Pieces of length ${i + 1}`} className={box} />
          <button type="button" aria-label={`Remove length ${i + 1}`} onClick={() => void run(rows.filter((_, k) => k !== i), bar)} className="grid h-11 w-10 place-items-center text-xl" style={{ color: "var(--ink-3)" }}>×</button>
        </div>
      ))}
      <button type="button" onClick={() => setRows([...rows, { len: "", qty: "1" }])} className="mt-2 min-h-11 text-sm font-bold" style={{ color: "var(--accent)" }}>+ Add a length</button>
      <p className="text-xs" style={{ color: "var(--ink-3)" }}>59.2 means 59 inch 2 sut.</p>
      {bad && <p className="mt-3 text-sm font-semibold" style={{ color: "var(--bad)" }}>{bad}</p>}
      {plan && <>
        <Out rows={[["Pipes to buy", [plan.full ? `${plan.full} × ${bar} ft` : "", plan.rest ? `${plan.rest} ft piece` : ""].filter(Boolean).join(" + ")], ["Left over", `${plan.scrap}%`]]} />
        <table className="mt-3 w-full text-sm"><tbody>{plan.bars.map((b, i) => <tr key={i} style={{ borderTop: "1px solid var(--line)" }}><td className="whitespace-nowrap py-2 pr-3 font-semibold">{b.ft === bar ? `Pipe ${i + 1}` : `${b.ft} ft piece`}</td><td className="py-2">{b.cuts}</td><td className="whitespace-nowrap py-2 pl-3 text-right tabnum" style={{ color: "var(--ink-3)" }}>left {b.left}</td></tr>)}</tbody></table>
      </>}
    </div>
  );
}

/** Cost and price of a window from the shop's own rates. No rate is filled in: they change by city and by day. */
export function PriceCalc({ series, first, start }: { series: import("@/lib/guide-math").SeriesInfo[]; first: { kg: number; glass: number; mesh: number }; start: { id: string; tracks: number; w: number; h: number } }) {
  const [s, setS] = useState({ id: start.id, t: start.tracks, w: String(start.w), h: String(start.h) }), [q, setQ] = useState<{ kg: number | null; glass: number; mesh: number } | null>(first), [r, setR] = useState({ alu: "", glass: "", mesh: "", hw: "", lab: "", mar: "20" });
  const re = async (n: typeof s) => {
    setS(n);
    const x = series.find((y) => y.id === n.id)!, t = x.tracks.includes(n.t) ? n.t : 2, w = numOf(n.w), h = numOf(n.h);
    if (w < 1 || h < 1 || w > 16 || h > 12) { setQ(null); return; }
    try { const { answer } = await import("@/lib/guide-math"); const a = answer(x, t, w, h, 1); setQ({ kg: a.kg, glass: a.glassSqft, mesh: a.meshSqft }); } catch { setQ(null); }
  };
  const area = numOf(s.w) * numOf(s.h), inr = (v: number) => `₹ ${Math.round(v).toLocaleString("en-IN")}`;
  const alu = (q?.kg ?? 0) * numOf(r.alu), glass = (q?.glass ?? 0) * numOf(r.glass), mesh = (q?.mesh ?? 0) * numOf(r.mesh), hw = numOf(r.hw), lab = area * numOf(r.lab), cost = alu + glass + mesh + hw + lab, sell = cost * (1 + numOf(r.mar) / 100);
  const set = (k: keyof typeof r) => (v: string) => setR({ ...r, [k]: v });
  return (
    <div className={frame} style={line}>
      <div className="grid grid-cols-2 gap-3">
        <label><span className="mb-1 block text-sm font-semibold" style={{ color: "var(--ink-2)" }}>Series</span><select value={s.id} onChange={(e) => void re({ ...s, id: e.target.value })} className={`${box} text-base`}>{series.filter((x) => !x.casement).map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        <label><span className="mb-1 block text-sm font-semibold" style={{ color: "var(--ink-2)" }}>Track</span><select value={s.t} onChange={(e) => void re({ ...s, t: Number(e.target.value) })} className={`${box} text-base`}><option value={2}>2 track</option><option value={3}>3 track, mesh</option></select></label>
        <Box label="Width, ft" v={s.w} on={(v) => void re({ ...s, w: v })} /><Box label="Height, ft" v={s.h} on={(v) => void re({ ...s, h: v })} />
        <Box label="Aluminium, ₹ per kg" v={r.alu} on={set("alu")} /><Box label="Glass, ₹ per sq ft" v={r.glass} on={set("glass")} />
        <Box label="Mesh, ₹ per sq ft" v={r.mesh} on={set("mesh")} /><Box label="Hardware, ₹ per window" v={r.hw} on={set("hw")} />
        <Box label="Labour, ₹ per sq ft" v={r.lab} on={set("lab")} /><Box label="Margin, %" v={r.mar} on={set("mar")} />
      </div>
      {!q ? <p className="mt-4 text-sm font-semibold" style={{ color: "var(--bad)" }}>Enter a width from 1 to 16 ft and a height from 1 to 12 ft.</p>
        : cost > 0 ? <Out rows={[["Price per sq ft", inr(sell / area)], ["Price of the window", inr(sell)], ["Your cost", `${inr(cost)}, ${inr(cost / area)} per sq ft`], ...([["Aluminium", alu], ["Glass and mesh", glass + mesh], ["Hardware", hw], ["Labour", lab]] as [string, number][]).filter(([, v]) => v > 0).map(([k, v]) => [k, inr(v)] as [string, string])]} />
          : <Out rows={[["Aluminium in this window", q.kg === null ? "—" : `${q.kg.toFixed(1)} kg`], ["Glass", `${q.glass.toFixed(1)} sq ft`], ...(q.mesh ? [["Wire mesh", `${q.mesh.toFixed(1)} sq ft`] as [string, string]] : []), ["Price", "Type your rates"]]} />}
    </div>
  );
}

export function GlassCalc() {
  const [v, setV] = useState({ w: "24", h: "48", t: "5", n: "1" });
  const set = (k: keyof typeof v) => (x: string) => setV({ ...v, [k]: x });
  const sqm = numOf(v.w) * 0.0254 * numOf(v.h) * 0.0254, one = sqm * numOf(v.t) * 2.5, n = numOf(v.n) || 1;
  return (
    <div className={frame} style={line}>
      <div className="grid grid-cols-2 gap-3"><Box label="Width, inch" v={v.w} on={set("w")} /><Box label="Height, inch" v={v.h} on={set("h")} /><Box label="Thickness, mm" v={v.t} on={set("t")} /><Box label="Pieces" v={v.n} on={set("n")} mode="numeric" /></div>
      <Out rows={[["Total weight", `${(one * n).toFixed(2)} kg`], ["One piece", `${one.toFixed(2)} kg`], ["Area", `${(sqm * 10.7639 * n).toFixed(2)} sq ft`], ["Per sq ft", `${(numOf(v.t) * 2.5 * 0.092903).toFixed(2)} kg`]]} />
    </div>
  );
}
