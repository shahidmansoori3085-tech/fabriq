"use client";
/**
 * Quotation maker — its own short flow, apart from the material list
 * (founder 2026-11-29: "short, simple, professional, premium").
 *
 * No series sections, interlocks or cut checks: a quotation only needs what the
 * customer sees — what it is, its series, its size, how many, the rate. One sheet
 * adds an item; the customer, extras, GST and the PDF are on the same page.
 * Everything is saved on this phone.
 */
import Link from "next/link";
import { loadProjects } from "@/lib/projects";
import { useEffect, useRef, useState, type ReactElement } from "react";
import { loadShop, type ShopProfile } from "@/lib/shop";
import {
  asSent, carryOf, gstOf, keepGstOfOld, sendCarry, settle, sendOpenJob, stageOf, STAGE_NAME, type Stage,
  dropQuote, inr, loadDefaults, loadQuotes, newQuote, putQuote, quickDetail, quickKind, quickMeasure, quickPricing, quoteTotals, saveDefaults, sqftOf, unitShort, UNITS,
  type QuickItem, type QuoteDefaults, type QuoteJob, type SavedQuote, type Unit,
} from "@/lib/quote";
import { NumBox, QuoteForm, QuoteStep, QuoteView, type QuoteFormRow } from "@/components/quote-form";
import { groupRows } from "@/components/quote-doc";
import { Sheet, backIfFromApp, dropClosedSheets } from "@/components/studio-ui";
import { SizeNote } from "@/components/size-note";
import { formatFtIn, parseSizeIn, formatSizeIn, type SizeUnit } from "@/lib/engine/units";

type Kind = QuickItem["type"];
type SizeRow = { w: string; h: string; qty: number };
const TYPES: [Kind, string][] = [["window", "Window"], ["door", "Door"], ["partition", "Partition"], ["other", "Other"]];
const SERIES: Record<Kind, string[]> = {
  window: ["Domal", "Normal", "Euro", "Gulf", "Z Section"],
  door: ["Normal", "Z Section"],
  partition: ["Normal", "Z Section"],
  other: [],
};
const UNIT_KEY = "fabriq.quote.unit.v1";
/** What shops quote most besides windows, doors and partitions, with how each is usually
 *  priced (founder 2026-11-30: railing and ventilator by running feet; some by the piece). */
const OTHER_ITEMS: [string, Unit][] = [
  ["Railing", "rft"], ["Ventilator", "rft"], ["Fix glass", "sqft"], ["Louvers", "sqft"],
  ["ACP cladding", "sqft"], ["Glass door", "sqft"], ["Canopy", "sqft"], ["Shower cubicle", "nos"], ["Hardware", "nos"],
];
/** "Railing" opens its kinds (founder 2026-11-30: "when Railing is tapped, show those options") */
const RAILINGS = ["Glass railing", "Pipe railing", "Grill railing"];
const isRailing = (name?: string) => !!name && (name === "Railing" || RAILINGS.includes(name));
/** The size as the quotation shows it, by how the item is priced. */
const itemSize = (it: { w: number; h: number; unit?: Unit }) =>
  it.unit === "rft" ? `${formatFtIn(it.w)} long` : it.unit === "nos" && !(it.w && it.h) ? "—" : `${formatFtIn(it.w)} × ${formatFtIn(it.h)}`;
const sq = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

function readJSON<T>(k: string, fb: T): T {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) as T : fb; } catch { return fb; }
}
function writeJSON(k: string, v: unknown) {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ }
}

/* ————————————————— a clean line drawing of each item ————————————————— */

/** A small line drawing of each common "other" item, so the quotation shows what it is
 *  (founder 2026-11-30: "the railing drawing is wrong" — it was a plain glass box). */
function OtherSketch({ name }: { name: string }): ReactElement | null {
  const F = "#334155", G = "#dbeafe", M = "#94a3b8", S = "#cbd5e1";
  const glare = (x: number, y: number, k = 1) => <path d={`M${x} ${y} l${6 * k} -${5 * k}`} stroke="#fff" strokeWidth={2} strokeLinecap="round" />;
  const n = name.trim().toLowerCase();
  if (n === "pipe railing" || n === "railing") return (
    <>
      {/* posts with horizontal pipes and a handrail — no glass */}
      {[10, 52, 94].map((x) => <rect key={x} x={x - 2.5} y={28} width={5} height={52} fill={M} stroke={F} strokeWidth={1.2} />)}
      {[44, 56, 68].map((y) => <rect key={y} x={8} y={y - 1.5} width={88} height={3} rx={1.5} fill={M} stroke={F} strokeWidth={0.9} />)}
      <rect x={4} y={26} width={96} height={7} rx={3.5} fill={M} stroke={F} strokeWidth={1.6} />
      <line x1={2} y1={82} x2={102} y2={82} stroke={F} strokeWidth={1.2} strokeDasharray="3 3" />
    </>
  );
  if (n === "grill railing" || n === "baluster railing") return (
    <>
      {/* posts, closely spaced upright bars between a bottom rail and a handrail */}
      {[14, 22, 30, 38, 46, 58, 66, 74, 82, 90].map((x) => <line key={x} x1={x} y1={33} x2={x} y2={72} stroke={F} strokeWidth={1.6} />)}
      {[8, 52, 96].map((x) => <rect key={x} x={x - 2.5} y={28} width={5} height={52} fill={M} stroke={F} strokeWidth={1.2} />)}
      <rect x={6} y={71} width={92} height={4} fill={M} stroke={F} strokeWidth={1} />
      <rect x={4} y={26} width={96} height={7} rx={3.5} fill={M} stroke={F} strokeWidth={1.6} />
      <line x1={2} y1={82} x2={102} y2={82} stroke={F} strokeWidth={1.2} strokeDasharray="3 3" />
    </>
  );
  if (n === "glass railing") return (
    <>
      {/* frameless glass standing in a floor channel, a handrail on top — no standing pipes
          (founder 2026-11-30); the panels only meet at thin joints */}
      <rect x={8} y={33} width={88} height={39} fill={G} stroke={F} strokeWidth={1} />
      {[37.3, 66.6].map((x) => <line key={x} x1={x} y1={33} x2={x} y2={72} stroke={F} strokeWidth={0.7} strokeOpacity={0.55} />)}
      {[18, 47, 76].map((x) => <g key={x}>{glare(x, 54)}</g>)}
      <rect x={6} y={72} width={92} height={8} fill={S} stroke={F} strokeWidth={1.6} />
      <rect x={4} y={26} width={96} height={7} rx={3.5} fill={M} stroke={F} strokeWidth={1.6} />
      <line x1={2} y1={84} x2={102} y2={84} stroke={F} strokeWidth={1.2} strokeDasharray="3 3" />
    </>
  );
  if (n === "ventilator") return (
    <>
      {/* a small frame with slanted glass louvre blades */}
      <rect x={22} y={26} width={60} height={52} fill="#f8fafc" stroke={F} strokeWidth={2.6} />
      {[34, 44, 54, 64].map((y) => <path key={y} d={`M27 ${y} L77 ${y - 6} L77 ${y - 1} L27 ${y + 5} Z`} fill={G} stroke={F} strokeWidth={1.2} />)}
    </>
  );
  if (n === "louvers") return (
    <>
      <rect x={14} y={16} width={76} height={72} fill="#f8fafc" stroke={F} strokeWidth={2.6} />
      {[26, 36, 46, 56, 66, 76].map((y) => <path key={y} d={`M18 ${y} L86 ${y - 5} L86 ${y} L18 ${y + 5} Z`} fill={S} stroke={F} strokeWidth={1.1} />)}
    </>
  );
  if (n === "fix glass") return (
    <>
      <rect x={14} y={18} width={76} height={68} fill={G} stroke={F} strokeWidth={2.6} />
      {glare(28, 44, 2)}
    </>
  );
  if (n === "acp cladding") return (
    <>
      {/* panels with open grooves between them */}
      {[0, 1, 2].map((c) => [0, 1].map((r) => <rect key={`${c}${r}`} x={10 + c * 29} y={16 + r * 37} width={26} height={34} fill={S} stroke={F} strokeWidth={1.4} />))}
    </>
  );
  if (n === "glass door") return (
    <>
      <rect x={30} y={8} width={44} height={88} fill="#f8fafc" stroke={F} strokeWidth={2.6} />
      <rect x={34} y={12} width={36} height={80} fill={G} stroke={F} strokeWidth={1.4} />
      <rect x={62} y={40} width={3} height={22} rx={1.5} fill={F} />
      {glare(42, 34, 1.4)}
    </>
  );
  if (n === "canopy") return (
    <>
      {/* a sloped glass roof off a wall, held by tie rods */}
      <rect x={6} y={10} width={8} height={84} fill={S} stroke={F} strokeWidth={1.4} />
      <path d="M14 40 L96 54 L96 60 L14 46 Z" fill={G} stroke={F} strokeWidth={1.6} />
      <line x1={14} y1={18} x2={90} y2={54} stroke={F} strokeWidth={1.6} />
      <line x1={14} y1={24} x2={58} y2={48} stroke={F} strokeWidth={1.4} />
    </>
  );
  if (n === "shower cubicle") return (
    <>
      {/* a fixed glass panel, a hinged glass door and the tray */}
      <rect x={14} y={14} width={36} height={72} fill={G} stroke={F} strokeWidth={1.8} />
      <rect x={52} y={14} width={38} height={72} fill={G} stroke={F} strokeWidth={1.8} />
      <rect x={56} y={44} width={3} height={14} rx={1.5} fill={F} />
      <rect x={10} y={86} width={84} height={6} fill={S} stroke={F} strokeWidth={1.4} />
      {glare(22, 38, 1.4)}
    </>
  );
  if (n === "hardware") return (
    <>
      {/* a D-handle and a lock */}
      <path d="M30 20 h10 v64 h-10" fill="none" stroke={F} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round" />
      <rect x={58} y={36} width={26} height={34} rx={3} fill={S} stroke={F} strokeWidth={1.6} />
      <circle cx={71} cy={50} r={4} fill={F} />
      <rect x={69.5} y={52} width={3} height={8} fill={F} />
    </>
  );
  return null;
}

function QuickSketch({ it, size = 56 }: { it: Pick<QuickItem, "type" | "tracks" | "w" | "h"> & { name?: string }; size?: number }) {
  if (it.type === "other" && it.name) {
    const own = OtherSketch({ name: it.name });
    if (own) return <svg viewBox="0 0 104 104" width={size} height={size} aria-hidden style={{ display: "block" }}>{own}</svg>;
  }
  const ratio = it.w && it.h ? Math.max(0.45, Math.min(2.2, it.w / it.h)) : it.type === "door" ? 0.5 : 1.2;
  const W = ratio >= 1 ? 100 : 100 * ratio, H = ratio >= 1 ? 100 / ratio : 100;
  const x0 = (100 - W) / 2 + 2, y0 = (100 - H) / 2 + 2, w = W - 4, h = H - 4;
  const frame = "#334155", glass = "#dbeafe", rails: ReactElement[] = [];
  if (it.type === "window") {
    const n = Math.max(1, it.tracks ?? 2);
    for (let i = 0; i < n; i++) {
      const px = x0 + 3 + (i * (w - 6)) / n, pw = (w - 6) / n;
      rails.push(<rect key={i} x={px + 0.8} y={y0 + 3} width={pw - 1.6} height={h - 6} fill={glass} stroke={frame} strokeWidth={1.6} />);
      rails.push(<path key={`g${i}`} d={`M${px + pw * 0.3} ${y0 + h * 0.3} l${pw * 0.25} ${-h * 0.12}`} stroke="#fff" strokeWidth={2} strokeLinecap="round" />);
    }
  } else if (it.type === "door") {
    rails.push(<rect key="t" x={x0 + 4} y={y0 + 4} width={w - 8} height={h * 0.45} fill={glass} stroke={frame} strokeWidth={1.6} />);
    rails.push(<rect key="b" x={x0 + 4} y={y0 + h * 0.5} width={w - 8} height={h * 0.5 - 4} fill="#e2e8f0" stroke={frame} strokeWidth={1.6} />);
    rails.push(<circle key="k" cx={x0 + w - 10} cy={y0 + h * 0.52} r={2.2} fill={frame} />);
  } else if (it.type === "partition") {
    const cols = 3, rows = 2;
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++)
      rails.push(<rect key={`${c}${r}`} x={x0 + 3 + (c * (w - 6)) / cols} y={y0 + 3 + (r * (h - 6)) / rows} width={(w - 6) / cols} height={(h - 6) / rows} fill={glass} stroke={frame} strokeWidth={1.4} />);
  } else {
    rails.push(<rect key="o" x={x0 + 4} y={y0 + 4} width={w - 8} height={h - 8} fill={glass} stroke={frame} strokeWidth={1.4} />);
  }
  return (
    <svg viewBox="0 0 104 104" width={size} height={size} aria-hidden style={{ display: "block" }}>
      <rect x={x0} y={y0} width={w} height={h} rx={1.5} fill="#f8fafc" stroke={frame} strokeWidth={2.6} />
      {rails}
    </svg>
  );
}

/* ————————————————— add / change one item ————————————————— */

/** An item being filled in: nothing is chosen until the shop chooses it (founder 2026-11-30). */
type Draft = Omit<QuickItem, "type"> & { type?: Kind };
/** An item being filled in when its sheet was closed (Back pressed by mistake): it opens again as it was. */
interface Kept { of: string; it: Draft; rate: number; sizes: SizeRow[]; own: boolean; ownOther: boolean }
const drafts = new Map<"new", Kept>();
/** what a new item started from (its id differs each time); an item already in the quotation keeps no draft */
const draftKey = (start: Draft) => (start.w ? "" : JSON.stringify({ ...start, id: "" }));
const keptFor = (start: Draft) => { const k = drafts.get("new"); return k && k.of === draftKey(start) ? k : null; };

function ItemSheet({ start, d, onSave, onClose, onDelete }: {
  start: Draft;
  /** only for an older item saved before rates were typed per item */
  d: QuoteDefaults;
  /** the first is the item itself (changed in place when editing); the rest are added beside it */
  onSave: (items: QuickItem[]) => void;
  onClose: () => void;
  onDelete?: () => void;
}) {
  const [was] = useState(() => keptFor(start));
  const [it, setIt] = useState<Draft>(was?.it ?? start);
  // the rate is typed for this item; an item being changed (or a size added to one) keeps its own
  const [rate, setRate] = useState<number>(() => was?.rate ?? start.rate ?? (start.type && start.w ? d.rates[quickKind({ ...(start as QuickItem), label: undefined })] ?? 0 : 0));
  const [unit, setUnit] = useState<SizeUnit>(() => readJSON<SizeUnit>(UNIT_KEY, "ft"));
  // many sizes at once (founder 2026-11-29): a new empty line opens under the last filled one
  const [sizes, setSizes] = useState<SizeRow[]>(() => was?.sizes ?? [{ w: start.w ? formatSizeIn(start.w, unit) : "", h: start.h ? formatSizeIn(start.h, unit) : "", qty: start.qty || 1 }]);
  const [own, setOwn] = useState(was?.own ?? (!!start.series && !!start.type && start.type !== "other" && !SERIES[start.type].includes(start.series)));
  /** an "Other" item typed by hand rather than picked from the list */
  const [ownOther, setOwnOther] = useState(was?.ownOther ?? (start.type === "other" && !!start.name && !isRailing(start.name) && !OTHER_ITEMS.some(([n]) => n === start.name)));
  useEffect(() => { if (draftKey(start)) drafts.set("new", { of: draftKey(start), it, rate, sizes, own, ownOther }); }, [start, it, rate, sizes, own, ownOther]);
  /** what the rate is per: chosen, never assumed (founder 2026-11-30) */
  const per = it.unit;
  const needH = per !== "rft";
  const parsed = sizes.map((r) => ({ ...r, wu: parseSizeIn(r.w, unit), hu: needH ? parseSizeIn(r.h, unit) : 0 }));
  const isFull = (r: (typeof parsed)[number]) => !!r.wu && (!needH || !!r.hu);
  const isEmpty = (r: SizeRow) => !r.w.trim() && !r.h.trim();
  // a piece-priced item may have no size at all: its first line then counts by its qty alone
  const filled = per === "nos" && parsed.every(isEmpty) ? [{ ...parsed[0], wu: 0, hu: 0 }] : parsed.filter(isFull);
  const shown = parsed.every(isFull) ? [...sizes, { w: "", h: "", qty: 1 }] : sizes;
  const kind = it.type ? quickKind(it as QuickItem) : "";
  const measureOf = (r: { wu: number | null; hu: number | null; qty: number }) =>
    (per === "nos" ? 1 : per === "rft" ? (r.wu ?? 0) / 304800 : sqftOf({ width: r.wu ?? 0, height: r.hu ?? 0 })) * r.qty;
  const area = filled.reduce((a, r) => a + measureOf(r), 0);
  const pcs = filled.reduce((a, r) => a + r.qty, 0);
  const half = parsed.some((r) => !isEmpty(r) && !isFull(r));
  /** what is still to be chosen, in the order it is asked */
  const todo = [
    !it.type && "what it is",
    it.type === "other" && !it.name?.trim() && "its name",
    it.type === "other" && it.name === "Railing" && "which railing",
    it.type && it.type !== "other" && !it.series.trim() && "the series",
    it.type === "window" && !it.tracks && "the tracks",
    !per && "what the rate is per",
    !filled.length && "a size",
    half && "the full size",
    !(rate > 0) && "the rate",
  ].filter(Boolean) as string[];
  const ok = todo.length === 0;
  const setRow = (i: number, patch: Partial<SizeRow>) =>
    setSizes(() => { const next = [...shown]; next[i] = { ...next[i], ...patch }; return next; });
  const dropRow = (i: number) => setSizes(() => shown.filter((_, k) => k !== i));

  const pickType = (t: Kind) => {
    if (t === it.type) return;
    setOwn(false);
    setOwnOther(false);
    setIt((p) => ({ ...p, type: t, series: "", name: undefined, tracks: undefined, mesh: undefined, unit: undefined }));
  };
  const switchUnit = (u: SizeUnit) => {
    setSizes(parsed.map((r) => ({ w: r.wu ? formatSizeIn(r.wu, u) : r.w, h: r.hu ? formatSizeIn(r.hu, u) : r.h, qty: r.qty })));
    setUnit(u);
    writeJSON(UNIT_KEY, u);
  };
  const save = () => {
    if (!ok || !it.type) return;
    const done: QuickItem = { ...it, type: it.type, series: it.series.trim(), rate, label: it.label?.trim() || undefined, note: it.note?.trim() || undefined };
    drafts.clear();
    onSave(filled.map((r, i) => ({ ...done, id: i === 0 ? it.id : `${it.id}-${Math.random().toString(36).slice(2, 7)}`, w: r.wu ?? 0, h: r.hu ?? 0, qty: r.qty })));
  };
  const q = (t: string) => <div className="mb-2 mt-5 text-[15px] font-bold first:mt-0">{t}</div>;
  const chip = (on: boolean) => `chip px-3.5 py-2 text-sm font-semibold ${on ? "selected" : ""}`;

  return (
    <Sheet title={start.w ? "Change item" : "Add item"} onClose={onClose}>
      {q("Kya lagana hai?")}
      <div className="grid grid-cols-4 gap-2">
        {TYPES.map(([t, label]) => (
          <button key={t} type="button" onClick={() => pickType(t)} aria-pressed={it.type === t}
            className={`chip flex flex-col items-center gap-1 px-1 py-2 text-xs font-bold ${it.type === t ? "selected" : ""}`}>
            <QuickSketch it={{ type: t, tracks: 2, w: 0, h: 0 }} size={34} />
            {label}
          </button>
        ))}
      </div>

      {!it.type ? null : it.type === "other" ? (
        <>
          {q("Kya hai?")}
          <div className="flex flex-wrap gap-2">
            {OTHER_ITEMS.map(([n, u]) => (
              <button key={n} type="button" className={chip(!ownOther && (n === "Railing" ? isRailing(it.name) : it.name === n))}
                onClick={() => { setOwnOther(false); setIt((p) => ({ ...p, name: n === "Railing" ? (isRailing(p.name) ? p.name : "Railing") : n, unit: u })); }}>
                <span className="flex items-center gap-1.5"><QuickSketch it={{ type: "other", name: n, w: 0, h: 0 }} size={22} />{n}</span>
              </button>
            ))}
            <button type="button" className={chip(ownOther)} onClick={() => { setOwnOther(true); setIt((p) => ({ ...p, name: "", unit: undefined })); }}>Something else</button>
          </div>
          {/* Railing: which kind */}
          {!ownOther && isRailing(it.name) && (
            <>
              <div className="mb-2 mt-4 text-[15px] font-bold">Kaunsi railing?</div>
              <div className="flex flex-wrap gap-2">
                {RAILINGS.map((n) => (
                  <button key={n} type="button" className={chip(it.name === n)} onClick={() => setIt((p) => ({ ...p, name: n }))}>
                    <span className="flex items-center gap-1.5"><QuickSketch it={{ type: "other", name: n, w: 0, h: 0 }} size={22} />{n.replace(" railing", "")}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          {ownOther && (
            <input autoFocus value={it.name ?? ""} onChange={(e) => setIt((p) => ({ ...p, name: e.target.value }))} placeholder="What is it?"
              className="dim-input mt-2 w-full px-3 py-2.5 text-base" />
          )}
        </>
      ) : (
        <>
          {q("Kaunsi series?")}
          <div className="flex flex-wrap gap-2">
            {SERIES[it.type].map((s) => (
              <button key={s} type="button" className={chip(!own && it.series === s)} onClick={() => { setOwn(false); setIt((p) => ({ ...p, series: s })); }}>{s}</button>
            ))}
            <button type="button" className={chip(own)} onClick={() => { setOwn(true); setIt((p) => ({ ...p, series: "" })); }}>Other</button>
          </div>
          {own && (
            <input autoFocus value={it.series} onChange={(e) => setIt((p) => ({ ...p, series: e.target.value }))} placeholder="Series name"
              className="dim-input mt-2 w-full px-3 py-2.5 text-base" />
          )}
        </>
      )}

      {it.type === "window" && (
        <>
          {q("Kitne track?")}
          <div className="flex gap-2">
            {[2, 3, 4].map((n) => <button key={n} type="button" className={`${chip(it.tracks === n)} w-16`} onClick={() => setIt((p) => ({ ...p, tracks: n }))}>{n}</button>)}
          </div>
        </>
      )}

      {it.type && (
        <>
          {q("Rate kis hisaab se?")}
          <div className="flex flex-wrap gap-2">
            {UNITS.map(([u, label]) => (
              <button key={u} type="button" className={chip(per === u)} onClick={() => setIt((p) => ({ ...p, unit: u }))}>{label}</button>
            ))}
          </div>

        </>
      )}

      <div className="mb-2 mt-5 flex items-center justify-between">
        <span className="text-[15px] font-bold">{per === "rft" ? "Lambai kitni hai?" : "Size kya hai?"}{per === "nos" && <span className="ml-1 text-xs font-semibold" style={{ color: "var(--ink-3)" }}>optional</span>}</span>
        <div className="flex rounded-full p-0.5" style={{ background: "var(--surface-3)" }}>
          {([["ft", "Feet"], ["in", "Inch"]] as const).map(([u, l]) => (
            <button key={u} type="button" aria-pressed={unit === u} onClick={() => switchUnit(u)} className="h-9 rounded-full px-4 text-[13px] font-bold"
              style={unit === u ? { background: "var(--surface)" } : { color: "var(--ink-3)" }}>{l}</button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        {shown.map((r, i) => {
          const wu = parseSizeIn(r.w, unit), hu = needH ? parseSizeIn(r.h, unit) : 0;
          const done = !!wu && (!needH || !!hu);
          const extra = i > 0 && i === shown.length - 1 && !r.w && !r.h;
          return (
            <div key={i} className="rounded-xl p-2" style={{ background: extra ? "transparent" : "var(--surface-2)", border: extra ? "1px dashed var(--line)" : "1px solid transparent" }}>
              <div className="mb-1 flex items-center justify-between px-1 text-[11px] font-bold" style={{ color: "var(--ink-3)" }}>
                <span>Size {i + 1}{extra ? " · optional" : ""}</span>
                {done && <span className="tabnum" style={{ color: "var(--good)" }}>✓ {itemSize({ w: wu!, h: hu ?? 0, unit: per })}{per !== "nos" ? ` · ${sq(measureOf({ wu, hu, qty: r.qty }))} ${unitShort(per)}` : ""}</span>}
              </div>
              <div className="flex items-start gap-1.5">
                {(needH ? (["w", "h"] as const) : (["w"] as const)).map((k) => (
                  <div key={k} className="min-w-0 flex-1">
                    <label className="dim-input flex flex-col px-2.5 pb-1 pt-1" style={{ background: "var(--surface)" }}>
                      <span className="text-[11px] font-semibold" style={{ color: "var(--ink-3)" }}>{k === "h" ? "Height" : needH ? "Width" : "Length"}</span>
                      <input value={r[k]} inputMode="decimal" autoComplete="off" aria-label={`Size ${i + 1} ${k === "w" ? "width" : "height"}`}
                        onChange={(e) => setRow(i, { [k]: e.target.value.replace(/[^\d.]/g, "").slice(0, 8) })}
                        className="w-full min-w-0 bg-transparent text-lg font-semibold tabnum outline-none" />
                    </label>
                    <SizeNote raw={r[k]} unit={unit} quiet={i > 0} />
                  </div>
                ))}
                <div className="mt-2 flex items-center">
                  <button type="button" aria-label={`Size ${i + 1} fewer`} className="btn-ghost h-9 w-7 text-lg" onClick={() => setRow(i, { qty: Math.max(1, r.qty - 1) })}>−</button>
                  <input value={r.qty || ""} inputMode="numeric" autoComplete="off" aria-label={`Size ${i + 1} quantity`} onFocus={(e) => e.target.select()}
                    onChange={(e) => setRow(i, { qty: Math.min(999, parseInt(e.target.value.replace(/\D/g, ""), 10) || 0) })} onBlur={() => { if (!r.qty) setRow(i, { qty: 1 }); }}
                    className="h-9 w-8 bg-transparent text-center text-base font-bold tabnum outline-none" />
                  <button type="button" aria-label={`Size ${i + 1} more`} className="btn-ghost h-9 w-7 text-lg" onClick={() => setRow(i, { qty: Math.min(999, r.qty + 1) })}>+</button>
                </div>
                {i > 0 && !extra && (
                  <button type="button" aria-label={`Remove size ${i + 1}`} className="mt-4 w-6 text-xl leading-none" style={{ color: "var(--ink-3)" }} onClick={() => dropRow(i)}>×</button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {filled.length > 1 && (
        <div className="mt-1.5 text-right text-xs font-bold tabnum" style={{ color: "var(--ink-2)" }}>
          {filled.length} sizes · {pcs} pcs{per !== "nos" ? ` · ${sq(area)} ${unitShort(per)}` : ""}
        </div>
      )}

      <div className="mb-2 mt-4 text-[15px] font-bold">Rate kya hai? <span className="text-xs font-semibold" style={{ color: "var(--ink-3)" }}>{per ? `₹ per ${unitShort(per)}` : "₹"}{kind ? ` · ${kind}` : ""}</span></div>
      <div className="flex items-center gap-2">
        <span className="text-lg" style={{ color: "var(--ink-3)" }}>₹</span>
        <NumBox label="Rate" value={rate} placeholder="Type rate" className="w-36 text-xl font-semibold" onChange={setRate} />
        <span className="min-w-0 flex-1 text-right text-lg font-extrabold tabnum">{rate && area ? inr(rate * area) : ""}</span>
      </div>

      {it.type && (
        <>
          <div className="mb-2 mt-5 text-[15px] font-bold">Glass ya colour alag hai? <span className="text-xs font-semibold" style={{ color: "var(--ink-3)" }}>optional</span></div>
          <input aria-label="Glass, colour or other details of this item" value={it.note ?? ""} onChange={(e) => setIt((p) => ({ ...p, note: e.target.value.slice(0, 80) }))}
            placeholder="e.g. 12 mm toughened glass, black" className="dim-input w-full px-3 py-2.5 text-base" />
        </>
      )}

      {!ok && <p className="mt-5 text-center text-xs font-semibold" style={{ color: "var(--ink-3)" }}>Choose {todo.join(", ")}</p>}
      <button type="button" disabled={!ok} onClick={save} className={`btn-primary ${ok ? "mt-6" : "mt-2"} w-full py-3.5 text-base disabled:opacity-50`}>
        {start.w && filled.length <= 1 ? "Save" : filled.length > 1 ? `Add ${filled.length} sizes to quotation` : "Add to quotation"}
      </button>
      {onDelete && <button type="button" onClick={onDelete} className="btn-ghost mt-2 w-full py-2.5 text-sm" style={{ color: "var(--bad)" }}>Remove this item</button>}
    </Sheet>
  );
}

/**
 * An item's name with a pencil beside it: tap the pencil to change the name right
 * there (founder 2026-11-30). The box opens holding the name as it is — nothing is
 * wiped — and saves on Enter or when tapped away; Esc keeps the old name.
 */
function ItemName({ name, onSave }: { name: string; onSave: (name: string) => void }) {
  const [text, setText] = useState<string | null>(null);
  if (text === null) return (
    <span className="flex items-center gap-1.5">
      <span className="min-w-0 break-words text-[15px] font-bold leading-tight">{name}</span>
      <button type="button" aria-label={`Change the name ${name}`} onClick={() => setText(name)}
        className="grid h-7 w-7 shrink-0 place-items-center rounded-md" style={{ color: "var(--accent)" }}>
        <svg aria-hidden width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M14 6l4 4" />
        </svg>
      </button>
    </span>
  );
  const done = () => { onSave(text.trim() || name); setText(null); };
  return (
    <input autoFocus value={text} aria-label="Item name" onChange={(e) => setText(e.target.value)} onBlur={done}
      onFocus={(e) => { const el = e.currentTarget; el.setSelectionRange(el.value.length, el.value.length); }}
      onKeyDown={(e) => { if (e.key === "Enter") done(); if (e.key === "Escape") setText(null); }}
      className="dim-input w-full px-2 py-1 text-[15px] font-bold" />
  );
}

/* ————————————————— where a quotation stands ————————————————— */

const STAGE_TONE: Record<Stage, { bg: string; fg: string }> = {
  draft: { bg: "var(--surface-3)", fg: "var(--ink-2)" },
  sent: { bg: "var(--glass-soft)", fg: "var(--glass)" },
  won: { bg: "var(--good-soft)", fg: "var(--good)" },
  lost: { bg: "var(--bad-soft)", fg: "var(--bad)" },
};
function StagePill({ stage }: { stage: Stage }) {
  const t = STAGE_TONE[stage];
  return <span className="inline-block shrink-0 rounded-full px-2 py-0.5 text-[11px] font-bold" style={{ background: t.bg, color: t.fg }}>{STAGE_NAME[stage]}</span>;
}
const ago = (t: number) => {
  const d = Math.floor((Date.now() - t) / 86400000);
  return d <= 0 ? "today" : d === 1 ? "yesterday" : `${d} days ago`;
};

/**
 * The quotation's stage and its next step, on top of the quotation (founder 2026-11-30:
 * "show the stage — PDF sent or draft — and make the material list from there").
 * Draft → Sent (by itself, when the PDF goes on WhatsApp) → Won / Lost (the shop says).
 */
function StageCard({ q, total, shopName, onStage, onList }: {
  q: SavedQuote; total: number; shopName: string;
  onStage: (s: Stage) => void;
  /** null: nothing in it a material list can make */
  onList: (() => void) | null;
}) {
  const stage = stageOf(q);
  const steps: Stage[] = ["draft", "sent", stage === "lost" ? "lost" : "won"];
  const at = steps.indexOf(stage);
  const phone = q.job.phone.replace(/\D/g, "").slice(-10);
  const msg = `Namaste${q.job.customer ? ` ${q.job.customer}` : ""}, quotation ${q.job.no} (${inr(total)}) aapko bheja tha. Koi sawaal ho to zaroor batayein.${shopName ? ` — ${shopName}` : ""}`;
  const remind = phone.length === 10 ? `https://wa.me/91${phone}?text=${encodeURIComponent(msg)}` : null;
  return (
    <div className="card p-4">
      {/* the three stages, the current one lit */}
      <div className="flex items-center gap-1.5">
        {steps.map((st, i) => {
          const on = i <= at, t = STAGE_TONE[st];
          return (
            <div key={st} className={`flex min-w-0 items-center gap-1.5 ${i < steps.length - 1 ? "flex-1" : ""}`}>
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-[11px] font-extrabold"
                style={on ? { background: i === at ? t.fg : "var(--ink-3)", color: "#fff" } : { border: "1.5px solid var(--line)", color: "var(--ink-3)" }}>
                {on && i < at ? "✓" : i + 1}
              </span>
              <span className="shrink-0 text-xs font-bold" style={{ color: i === at ? t.fg : on ? "var(--ink-2)" : "var(--ink-3)" }}>{STAGE_NAME[st]}</span>
              {i < steps.length - 1 && <span className="h-px min-w-3 flex-1" style={{ background: i < at ? "var(--ink-3)" : "var(--line)" }} />}
            </div>
          );
        })}
      </div>

      {stage === "draft" && (
        <p className="mt-3 text-sm" style={{ color: "var(--ink-3)" }}>Not sent to the customer yet. Once it goes on WhatsApp, it moves to Sent by itself.</p>
      )}
      {stage === "sent" && (
        <>
          <div className="mt-3 flex items-baseline justify-between gap-2">
            <span className="text-[15px] font-bold">Order mila?</span>
            <span className="text-xs" style={{ color: "var(--ink-3)" }}>Sent {q.sentAt ? ago(q.sentAt) : ""}</span>
          </div>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => onStage("won")} className="flex-1 rounded-xl py-2.5 text-sm font-bold text-white" style={{ background: "var(--good)" }}>Yes, won</button>
            <button type="button" onClick={() => onStage("lost")} className="btn-ghost flex-1 py-2.5 text-sm font-bold">No</button>
          </div>
          {remind && (
            <a href={remind} target="_blank" rel="noopener noreferrer" className="mt-2 block py-1.5 text-center text-sm font-bold" style={{ color: "var(--wa)" }}>
              Remind {q.job.customer || "the customer"} on WhatsApp
            </a>
          )}
        </>
      )}
      {stage === "won" && (
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-[15px] font-bold" style={{ color: "var(--good)" }}>Order won · {inr(total)}</span>
          <button type="button" onClick={() => onStage("sent")} className="text-xs font-semibold" style={{ color: "var(--ink-3)" }}>Undo</button>
        </div>
      )}
      {stage === "lost" && (
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-sm font-semibold" style={{ color: "var(--ink-3)" }}>Marked as lost</span>
          <button type="button" onClick={() => onStage("sent")} className="text-xs font-semibold" style={{ color: "var(--ink-3)" }}>Undo</button>
        </div>
      )}
      {stage !== "lost" && onList && (
        <button type="button" onClick={onList}
          className={`${stage === "won" ? "btn-primary py-3 text-[15px]" : "btn-ghost py-2.5 text-sm"} mt-3 flex w-full items-center justify-center gap-2 font-bold`}>
          <svg aria-hidden width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 6h12M8 12h12M8 18h12" /><circle cx="4" cy="6" r="1" /><circle cx="4" cy="12" r="1" /><circle cx="4" cy="18" r="1" /></svg>
          {q.jobId ? "Open material list" : "Make material list"} →
        </button>
      )}
    </div>
  );
}

/* ————————————————— the page ————————————————— */

export default function QuotePage() {
  const [ready, setReady] = useState(false);
  const [shop, setShop] = useState<ShopProfile>({ name: "" });
  const [d, setD] = useState<QuoteDefaults>({ rates: {}, gst: false, includes: [], excludes: [], terms: "", advance: 0, validDays: 0 });
  const [all, setAll] = useState<SavedQuote[]>([]);
  const [cur, setCur] = useState<SavedQuote | null>(null);
  /** a saved quotation opens to be seen (and sent); Edit turns it into the form */
  const [viewing, setViewing] = useState(false);
  /** what this page opened on; the others are pages over it, so Back returns to the list, not home */
  const base = useRef<"list" | "form" | "view">("list");
  const [edit, setEdit] = useState<{ item: Draft; isNew: boolean } | null>(null);

  // what this phone saved — read once the page is in the browser
  useEffect(() => {
    const qs = loadQuotes();
    /* eslint-disable react-hooks/set-state-in-effect */
    setShop(loadShop());
    setD(loadDefaults());
    setAll(qs);
    // opened for one quotation (from its job's Quotation tab)
    const want = new URLSearchParams(window.location.search).get("open");
    const asked = want ? qs.find((q) => q.id === want) : undefined;
    // reloaded on a quotation opened from the list: the same one again
    const open = window.history.state?.quote as { id: string; view: boolean } | undefined;
    const again = open && qs.find((q) => q.id === open.id);
    if (again) { setCur(settle(again)); setViewing(open.view); }
    else if (asked) { setCur(settle(asked)); setViewing(asked.items.length > 0); base.current = asked.items.length ? "view" : "form"; }
    else if (!qs.length) { setCur(newQuote()); base.current = "form"; }
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  useEffect(() => { if (ready) saveDefaults(d); }, [d, ready]);
  const openQuote = (q: SavedQuote, view: boolean) => {
    const st = window.history.state ?? {};
    window.history.pushState({ ...st, quote: { id: q.id, view, depth: (st.quote?.depth ?? 0) + 1 } }, "");
    setCur(settle(q)); setViewing(view);
    window.scrollTo({ top: 0 });
  };
  const toQuotes = () => { setAll(loadQuotes()); setCur(null); setViewing(false); };
  useEffect(() => {
    const onPop = () => {
      const at = window.history.state?.quote as { id: string; view: boolean } | undefined;
      if (at) {
        setViewing(at.view);
        setCur((c) => (c?.id === at.id ? c : loadQuotes().find((q) => q.id === at.id) ?? c));
      } else if (base.current === "list") toQuotes();
      else setViewing(base.current === "view");
    };
    window.addEventListener("popstate", onPop);
    dropClosedSheets();
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  // a quotation with something in it is kept
  useEffect(() => {
    if (cur && (cur.items.length || cur.job.customer)) putQuote(cur);
  }, [cur]);

  const setJ = (f: (p: QuoteJob) => QuoteJob) => setCur((c) => (c ? { ...c, updated: Date.now(), job: f(c.job) } : c));
  /** a new name for an item (all its sizes); the usual name again clears it */
  const renameGroup = (indexes: number[], name: string) =>
    setItems((p) => p.map((x, i) => {
      if (!indexes.includes(i)) return x;
      const auto = quickKind({ ...x, label: undefined });
      const n = name.trim();
      return { ...x, label: n && n !== auto ? n : undefined };
    }));
  const setItems = (f: (p: QuickItem[]) => QuickItem[]) => setCur((c) => (c ? { ...c, updated: Date.now(), items: f(c.items) } : c));
  // a new item starts empty: what it is, series, tracks and rate are all chosen by the shop
  const blank = (): Draft => ({ id: `i${Date.now().toString(36)}`, series: "", w: 0, h: 0, qty: 1 });

  if (!ready) return <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-3" />;

  /* the list of saved quotations */
  if (!cur) {
    return (
      <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-24 pt-3">
        <div className="flex items-center justify-between py-1">
          <Link href="/" onClick={backIfFromApp} className="btn-ghost px-3 py-2 text-sm">← Home</Link>
          <span className="text-base font-bold">Quotations</span>
          <span className="w-[72px]" />
        </div>
        <button type="button" onClick={() => openQuote(newQuote(), false)} className="btn-primary mt-3 flex w-full items-center justify-center gap-2 py-3.5 text-base">
          + New quotation
        </button>
        {(() => {
          // what the quotations brought in this month — the reason to send them
          const now = new Date(), month = new Date(now.getFullYear(), now.getMonth(), 1).getTime();
          const totalOf = (q: SavedQuote) => quoteTotals({ ...quickPricing(q.items, d.rates), extras: q.job.extras, discount: q.job.discount, gst: gstOf(q.job, d) }).grand;
          const won = all.filter((q) => stageOf(q) === "won" && (q.wonAt ?? q.updated) >= month);
          const waiting = all.filter((q) => stageOf(q) === "sent");
          if (!won.length && !waiting.length) return null;
          return (
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="card px-4 py-3">
                <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--good)" }}>Won this month</div>
                <div className="text-xl font-extrabold tabnum">{inr(won.reduce((a, q) => a + totalOf(q), 0))}</div>
                <div className="text-xs" style={{ color: "var(--ink-3)" }}>{won.length} order{won.length === 1 ? "" : "s"}</div>
              </div>
              <div className="card px-4 py-3">
                <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: "var(--glass)" }}>Waiting for reply</div>
                <div className="text-xl font-extrabold tabnum">{inr(waiting.reduce((a, q) => a + totalOf(q), 0))}</div>
                <div className="text-xs" style={{ color: "var(--ink-3)" }}>{waiting.length} sent</div>
              </div>
            </div>
          );
        })()}
        <div className="mb-1.5 mt-5 px-1 text-xs font-semibold" style={{ color: "var(--ink-3)" }}>Saved</div>
        <div className="card overflow-hidden">
          {all.map((q, i) => {
            const t = quoteTotals({ ...quickPricing(q.items, d.rates), extras: q.job.extras, discount: q.job.discount, gst: gstOf(q.job, d) });
            return (
              <div key={q.id} className="flex items-center gap-2 pr-2" style={i ? { borderTop: "1px solid var(--line)" } : undefined}>
                <button type="button" onClick={() => openQuote(q, q.items.length > 0)} className="min-w-0 flex-1 px-4 py-3 text-left">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-sm font-semibold">{q.job.customer || "No name"}</span>
                    <StagePill stage={stageOf(q)} />
                  </div>
                  <div className="truncate text-xs tabnum" style={{ color: "var(--ink-3)" }}>
                    {q.job.no}{gstOf(q.job, d) ? " · GST" : ""} · {new Date(q.updated).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })} · {q.items.length} item{q.items.length === 1 ? "" : "s"}
                  </div>
                </button>
                <span className="shrink-0 text-sm font-bold tabnum">{inr(t.grand)}</span>
                <button type="button" aria-label={`Delete ${q.job.customer || q.job.no}`} className="grid h-9 w-9 shrink-0 place-items-center text-lg" style={{ color: "var(--ink-3)" }}
                  onClick={() => { if (window.confirm(`Delete quotation ${q.job.no}? This cannot be undone.`)) setAll(dropQuote(q.id)); }}>×</button>
              </div>
            );
          })}
        </div>
      </main>
    );
  }

  const rows: QuoteFormRow[] = cur.items.map((it) => ({
    id: it.id, name: quickKind(it), detail: quickDetail(it), note: it.note, size: itemSize(it), unit: it.unit ?? "sqft", other: it.type === "other",
    drawing: <QuickSketch it={it} size={48} />,
    kind: it.id, qty: it.qty, sqft: quickMeasure(it),
  }));
  // every item at its own typed rate
  const itemRates = quickPricing(cur.items, d.rates).rates;
  const totals = quoteTotals({ lines: rows, rates: itemRates, extras: cur.job.extras, discount: cur.job.discount, gst: gstOf(cur.job, d) });

  const itemsCard = (
    <div className="card overflow-hidden">
      <div className="px-4 pt-4 [&>div]:mb-2">
        <QuoteStep title="Items"
          right={rows.length > 0 ? <span className="text-xs tabnum" style={{ color: "var(--ink-3)" }}>{sq(totals.totalSqft)} sq ft</span> : undefined} />
      </div>
      {/* one card per item — one drawing — with every size of it underneath (founder 2026-11-30) */}
      {groupRows(rows).map((g) => {
        const first = cur.items[g.rows[0].index];
        const gRates = g.rows.map(({ index }) => totals.lines[index].rate);
        // one rate for the item when its sizes share it; each size shows its own otherwise
        const rate = gRates.every((x) => x === gRates[0]) ? gRates[0] : 0;
        const missing = gRates.some((x) => !x);
        const sum = g.rows.reduce((a, { index }) => a + totals.lines[index].amount, 0);
        return (
          <div key={g.key} style={{ borderTop: "1px solid var(--line)" }}>
            <div className="flex w-full items-center gap-3 px-4 pb-1.5 pt-3 text-left">
              <button type="button" onClick={() => setEdit({ item: first, isNew: false })} aria-label={`Change ${quickKind(first)}`}><QuickSketch it={first} size={44} /></button>
              <span className="min-w-0 flex-1">
                <ItemName name={quickKind(first)} onSave={(name) => renameGroup(g.rows.map((x) => x.index), name)} />
                <span className="block text-xs" style={{ color: "var(--ink-3)" }}>
                  {[quickDetail(first), first.note, rate ? `₹${rate}/${unitShort(first.unit)}` : ""].filter(Boolean).join(" · ") || " "}
                </span>
              </span>
              <button type="button" onClick={() => setEdit({ item: first, isNew: false })} className="shrink-0 font-bold tabnum">{missing ? <span style={{ color: "var(--bad)" }}>Add rate</span> : inr(sum)}</button>
            </div>
            <div className="ml-[72px] mr-4 flex flex-col">
              {g.rows.map(({ index }) => {
                const it = cur.items[index], l = totals.lines[index];
                return (
                  <button key={it.id} type="button" onClick={() => setEdit({ item: it, isNew: false })}
                    className="flex items-baseline justify-between gap-2 py-1.5 text-left text-sm tabnum" style={{ borderTop: "1px dashed var(--line)" }}>
                    <span className="font-semibold">{itemSize(it)}{it.qty > 1 && <span style={{ color: "var(--accent)" }}> × {it.qty}</span>}</span>
                    <span className="text-xs" style={{ color: "var(--ink-3)" }}>{it.unit === "nos" ? `${l.qty} nos` : `${sq(l.sqft * l.qty)} ${unitShort(it.unit)}`}{l.rate && !rate ? ` · ₹${l.rate}/${unitShort(it.unit)}` : ""}{l.rate ? ` · ${inr(l.amount)}` : ""}</span>
                  </button>
                );
              })}
              <button type="button" onClick={() => setEdit({ item: { ...first, id: `i${Date.now().toString(36)}`, w: 0, h: 0, qty: 1 }, isNew: true })}
                className="self-start py-2 text-xs font-bold" style={{ color: "var(--accent)" }}>+ Add size</button>
            </div>
          </div>
        );
      })}
      <div className="p-3" style={cur.items.length ? { borderTop: "1px solid var(--line)" } : undefined}>
        <button type="button" onClick={() => setEdit({ item: blank(), isNew: true })}
          className={`${cur.items.length ? "rounded-xl py-2.5 text-sm" : "btn-primary py-3.5 text-base"} w-full font-bold`}
          style={cur.items.length ? { color: "var(--accent)", border: "1.5px dashed var(--accent)", background: "var(--surface)" } : undefined}>
          + Add {cur.items.length ? "another item" : "window, door or partition"}
        </button>
      </div>
    </div>
  );

  /** "← Quotations": back over the pages opened from the list */
  const back = () => {
    const depth = window.history.state?.quote?.depth as number | undefined;
    if (depth && base.current === "list") { window.history.go(-depth); return; }
    base.current = "list";
    toQuotes();
  };
  /** the stage changes by itself when the PDF goes out; the shop marks won / lost */
  const setStage = (stage: Stage) => setCur((c) => (c ? { ...c, stage, wonAt: stage === "won" ? Date.now() : undefined, updated: Date.now() } : c));
  const onSent = () => setCur((c) => (c ? { ...c, stage: stageOf(c) === "draft" ? "sent" : stageOf(c), sentAt: Date.now(), updated: Date.now(), job: asSent(c.job, d) } : c));
  /** its material list: open the one made, or start one from these sizes */
  const canList = cur.items.some((it) => it.type !== "other" && it.w && it.h);
  const toList = () => {
    putQuote(cur);
    if (cur.jobId && loadProjects().some((p) => p.id === cur.jobId)) sendOpenJob(cur.jobId);
    else sendCarry(carryOf(cur));
    // a full page load: the home screen starts the way it always does, its own history fresh
    window.location.assign("/");
  };
  const stageCard = cur.items.length > 0 && (
    <StageCard q={cur} total={totals.grand} shopName={shop.name} onStage={setStage} onList={canList ? toList : null} />
  );

  /* a saved quotation, as the customer gets it */
  if (viewing) return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-16 pt-3">
      <div className="flex items-center justify-between gap-2 py-1">
        <button type="button" onClick={back} className="btn-ghost px-3 py-2 text-sm">← Quotations</button>
        <div className="min-w-0 text-center">
          <div className="truncate text-base font-bold">{cur.job.customer || "Quotation"}</div>
          <div className="text-xs tabnum" style={{ color: "var(--ink-3)" }}>{cur.job.no}</div>
        </div>
        <span className="w-[72px]" />
      </div>
      <div className="mt-2 flex flex-col gap-3">
        {stageCard}
        <QuoteView shop={shop} rows={rows} d={d} j={cur.job} itemRates={itemRates} onSent={onSent} onWithoutGst={() => { keepGstOfOld(d.gst); setJ((p) => ({ ...p, gst: false })); setD((p) => ({ ...p, gst: false })); }} onEdit={() => openQuote(cur, false)} />
      </div>
    </main>
  );

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-24 pt-3">
      <div className="flex items-center justify-between gap-2 py-1">
        {all.length ? (
          <button type="button" onClick={back} className="btn-ghost px-3 py-2 text-sm">← Quotations</button>
        ) : (
          <Link href="/" onClick={backIfFromApp} className="btn-ghost px-3 py-2 text-sm">← Home</Link>
        )}
        <div className="min-w-0 text-center">
          <div className="truncate text-base font-bold">{cur.job.customer || "New quotation"}</div>
          <div className="text-xs tabnum" style={{ color: "var(--ink-3)" }}>{cur.job.no}</div>
        </div>
        <span className="w-[72px]" />
      </div>

      <div className="mt-2 flex flex-col gap-3">
        {stageCard}
        <QuoteForm shop={shop} rows={rows} d={d} setD={setD} j={cur.job} setJ={setJ} rates={false} items={itemsCard} itemRates={itemRates} onSent={onSent} onShop={setShop} />
      </div>

      {edit && (
        <ItemSheet start={edit.item} d={d} onClose={() => setEdit(null)}
          onDelete={edit.isNew ? undefined : () => { setItems((p) => p.filter((x) => x.id !== edit.item.id)); setEdit(null); }}
          onSave={(list) => {
            setItems((p) => {
              if (edit.isNew) return [...p, ...list];
              // the changed item stays in its place; more sizes typed with it come right after
              const at = p.findIndex((x) => x.id === list[0].id);
              let next = at < 0 ? [...p, ...list] : [...p.slice(0, at), ...list, ...p.slice(at + 1)];
              // a new name goes on every size of that item, so it stays one item
              const old = at < 0 ? undefined : p[at];
              if (old && ((old.label ?? "") !== (list[0].label ?? "") || (old.note ?? "") !== (list[0].note ?? ""))) {
                const keyOf = (x: QuickItem) => `${quickKind(x)}|${quickDetail(x)}|${x.note ?? ""}`, key = keyOf(old);
                next = next.map((x) => (keyOf(x) === key ? { ...x, label: list[0].label, note: list[0].note } : x));
              }
              return next;
            });
            setEdit(null);
          }} />
      )}
    </main>
  );
}
