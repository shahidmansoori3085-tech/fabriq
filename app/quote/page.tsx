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
import { useEffect, useState, type ReactElement } from "react";
import { loadShop, type ShopProfile } from "@/lib/shop";
import {
  dropQuote, inr, loadDefaults, loadQuotes, newQuote, putQuote, quickDetail, quickKind, quoteTotals, saveDefaults, sqftOf,
  type QuickItem, type QuoteDefaults, type QuoteJob, type SavedQuote,
} from "@/lib/quote";
import { NumBox, QuoteForm, QuoteStep, type QuoteFormRow } from "@/components/quote-form";
import { groupRows } from "@/components/quote-doc";
import { Sheet } from "@/components/studio-ui";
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
const LAST_KEY = "fabriq.quote.last.v1";
const sq = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
const sizeText = (it: { w: number; h: number }) => `${formatFtIn(it.w)} × ${formatFtIn(it.h)}`;

function readJSON<T>(k: string, fb: T): T {
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) as T : fb; } catch { return fb; }
}
function writeJSON(k: string, v: unknown) {
  try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ }
}

/* ————————————————— a clean line drawing of each item ————————————————— */

function QuickSketch({ it, size = 56 }: { it: Pick<QuickItem, "type" | "tracks" | "w" | "h">; size?: number }) {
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

function ItemSheet({ start, d, setD, onSave, onClose, onDelete }: {
  start: QuickItem;
  d: QuoteDefaults;
  setD: (f: (p: QuoteDefaults) => QuoteDefaults) => void;
  /** the first is the item itself (changed in place when editing); the rest are added beside it */
  onSave: (items: QuickItem[]) => void;
  onClose: () => void;
  onDelete?: () => void;
}) {
  const [it, setIt] = useState<QuickItem>(start);
  const [unit, setUnit] = useState<SizeUnit>(() => readJSON<SizeUnit>(UNIT_KEY, "ft"));
  // many sizes at once (founder 2026-11-29): a new empty line opens under the last filled one
  const [sizes, setSizes] = useState<SizeRow[]>(() => [{ w: start.w ? formatSizeIn(start.w, unit) : "", h: start.h ? formatSizeIn(start.h, unit) : "", qty: start.qty || 1 }]);
  const [own, setOwn] = useState(!!start.series && start.type !== "other" && !SERIES[start.type].includes(start.series));
  const parsed = sizes.map((r) => ({ ...r, wu: parseSizeIn(r.w, unit), hu: parseSizeIn(r.h, unit) }));
  const filled = parsed.filter((r) => r.wu && r.hu);
  const shown = filled.length === parsed.length ? [...sizes, { w: "", h: "", qty: 1 }] : sizes;
  const kind = quickKind(it);
  const rate = d.rates[kind] ?? 0;
  const area = filled.reduce((a, r) => a + sqftOf({ width: r.wu!, height: r.hu! }) * r.qty, 0);
  const pcs = filled.reduce((a, r) => a + r.qty, 0);
  const half = parsed.some((r) => (r.w.trim() || r.h.trim()) && !(r.wu && r.hu));
  const ok = filled.length > 0 && !half && (it.type !== "other" || !!it.name?.trim());
  const setRow = (i: number, patch: Partial<SizeRow>) =>
    setSizes(() => { const next = [...shown]; next[i] = { ...next[i], ...patch }; return next; });
  const dropRow = (i: number) => setSizes(() => shown.filter((_, k) => k !== i));

  const pickType = (t: Kind) => {
    const last = readJSON<Record<string, string>>(LAST_KEY, {});
    setOwn(false);
    setIt((p) => ({ ...p, type: t, series: t === "other" ? "" : last[t] ?? SERIES[t][0], tracks: t === "window" ? p.tracks ?? 2 : undefined, mesh: undefined }));
  };
  const switchUnit = (u: SizeUnit) => {
    setSizes(parsed.map((r) => ({ w: r.wu ? formatSizeIn(r.wu, u) : r.w, h: r.hu ? formatSizeIn(r.hu, u) : r.h, qty: r.qty })));
    setUnit(u);
    writeJSON(UNIT_KEY, u);
  };
  const save = () => {
    if (!ok) return;
    if (it.type !== "other") writeJSON(LAST_KEY, { ...readJSON<Record<string, string>>(LAST_KEY, {}), [it.type]: it.series });
    onSave(filled.map((r, i) => ({ ...it, id: i === 0 ? it.id : `${it.id}-${Math.random().toString(36).slice(2, 7)}`, w: r.wu!, h: r.hu!, qty: r.qty })));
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

      {it.type === "other" ? (
        <>
          {q("Kya hai?")}
          <input value={it.name ?? ""} onChange={(e) => setIt((p) => ({ ...p, name: e.target.value }))} placeholder="e.g. Ventilator, Fix glass, Railing"
            className="dim-input w-full px-3 py-2.5 text-base" />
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

      <div className="mb-2 mt-5 flex items-center justify-between">
        <span className="text-[15px] font-bold">Size kya hai?</span>
        <div className="flex rounded-full p-0.5" style={{ background: "var(--surface-3)" }}>
          {([["ft", "Feet"], ["in", "Inch"]] as const).map(([u, l]) => (
            <button key={u} type="button" aria-pressed={unit === u} onClick={() => switchUnit(u)} className="rounded-full px-3 py-1 text-xs font-bold"
              style={unit === u ? { background: "var(--surface)" } : { color: "var(--ink-3)" }}>{l}</button>
          ))}
        </div>
      </div>
      <div className="flex flex-col gap-2">
        {shown.map((r, i) => {
          const wu = parseSizeIn(r.w, unit), hu = parseSizeIn(r.h, unit);
          const done = !!wu && !!hu;
          const extra = i > 0 && i === shown.length - 1 && !r.w && !r.h;
          return (
            <div key={i} className="rounded-xl p-2" style={{ background: extra ? "transparent" : "var(--surface-2)", border: extra ? "1px dashed var(--line)" : "1px solid transparent" }}>
              <div className="mb-1 flex items-center justify-between px-1 text-[11px] font-bold" style={{ color: "var(--ink-3)" }}>
                <span>Size {i + 1}{extra ? " · optional" : ""}</span>
                {done && <span className="tabnum" style={{ color: "var(--good)" }}>✓ {sizeText({ w: wu!, h: hu! })} · {sq(sqftOf({ width: wu!, height: hu! }) * r.qty)} sq ft</span>}
              </div>
              <div className="flex items-center gap-1.5">
                {(["w", "h"] as const).map((k) => (
                  <label key={k} className="dim-input flex min-w-0 flex-1 flex-col px-2.5 pb-1 pt-1" style={{ background: "var(--surface)" }}>
                    <span className="text-[10px] font-semibold" style={{ color: "var(--ink-3)" }}>{k === "w" ? "Width" : "Height"}</span>
                    <input value={r[k]} inputMode="decimal" autoComplete="off" aria-label={`Size ${i + 1} ${k === "w" ? "width" : "height"}`}
                      placeholder={unit === "ft" ? "4.6 = 4 ft 6 in" : "54"}
                      onChange={(e) => setRow(i, { [k]: e.target.value.replace(/[^\d.]/g, "").slice(0, 8) })}
                      className="w-full min-w-0 bg-transparent text-lg font-semibold tabnum outline-none placeholder:text-[11px] placeholder:font-medium placeholder:text-[#9aa1ab]" />
                  </label>
                ))}
                <div className="flex items-center">
                  <button type="button" aria-label={`Size ${i + 1} fewer`} className="btn-ghost h-9 w-7 text-lg" onClick={() => setRow(i, { qty: Math.max(1, r.qty - 1) })}>−</button>
                  <span className="w-6 text-center text-base font-bold tabnum" aria-label={`Size ${i + 1} quantity`}>{r.qty}</span>
                  <button type="button" aria-label={`Size ${i + 1} more`} className="btn-ghost h-9 w-7 text-lg" onClick={() => setRow(i, { qty: Math.min(999, r.qty + 1) })}>+</button>
                </div>
                {i > 0 && !extra && (
                  <button type="button" aria-label={`Remove size ${i + 1}`} className="w-6 text-xl leading-none" style={{ color: "var(--ink-3)" }} onClick={() => dropRow(i)}>×</button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {filled.length > 1 && (
        <div className="mt-1.5 text-right text-xs font-bold tabnum" style={{ color: "var(--ink-2)" }}>
          {filled.length} sizes · {pcs} pcs · {sq(area)} sq ft
        </div>
      )}

      <div className="mb-2 mt-4 text-[15px] font-bold">Rate kya hai? <span className="text-xs font-semibold" style={{ color: "var(--ink-3)" }}>per sq ft · {kind}</span></div>
      <div className="flex items-center gap-2">
        <span className="text-lg" style={{ color: "var(--ink-3)" }}>₹</span>
        <NumBox key={kind} label={`Rate per sq ft for ${kind}`} value={rate} placeholder="0" className="w-32 text-xl font-semibold"
          onChange={(n) => setD((p) => ({ ...p, rates: { ...p.rates, [kind]: n } }))} />
        <span className="min-w-0 flex-1 text-right text-lg font-extrabold tabnum">{rate && area ? inr(rate * area) : ""}</span>
      </div>

      <button type="button" disabled={!ok} onClick={save} className="btn-primary mt-6 w-full py-3.5 text-base disabled:opacity-50">
        {start.w && filled.length <= 1 ? "Save" : filled.length > 1 ? `Add ${filled.length} sizes to quotation` : "Add to quotation"}
      </button>
      {onDelete && <button type="button" onClick={onDelete} className="btn-ghost mt-2 w-full py-2.5 text-sm" style={{ color: "var(--bad)" }}>Remove this item</button>}
    </Sheet>
  );
}

/* ————————————————— the page ————————————————— */

export default function QuotePage() {
  const [ready, setReady] = useState(false);
  const [shop, setShop] = useState<ShopProfile>({ name: "" });
  const [d, setD] = useState<QuoteDefaults>({ rates: {}, gst: false, includes: [], terms: "" });
  const [all, setAll] = useState<SavedQuote[]>([]);
  const [cur, setCur] = useState<SavedQuote | null>(null);
  const [edit, setEdit] = useState<{ item: QuickItem; isNew: boolean } | null>(null);

  // what this phone saved — read once the page is in the browser
  useEffect(() => {
    const qs = loadQuotes();
    /* eslint-disable react-hooks/set-state-in-effect */
    setShop(loadShop());
    setD(loadDefaults());
    setAll(qs);
    if (!qs.length) setCur(newQuote());
    setReady(true);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, []);
  useEffect(() => { if (ready) saveDefaults(d); }, [d, ready]);
  // a quotation with something in it is kept
  useEffect(() => {
    if (cur && (cur.items.length || cur.job.customer)) putQuote(cur);
  }, [cur]);

  const setJ = (f: (p: QuoteJob) => QuoteJob) => setCur((c) => (c ? { ...c, updated: Date.now(), job: f(c.job) } : c));
  const setItems = (f: (p: QuickItem[]) => QuickItem[]) => setCur((c) => (c ? { ...c, updated: Date.now(), items: f(c.items) } : c));
  const blank = (): QuickItem => {
    const last = readJSON<Record<string, string>>(LAST_KEY, {});
    const prev = cur?.items[cur.items.length - 1];
    return prev
      ? { ...prev, id: `i${Date.now().toString(36)}`, w: 0, h: 0, qty: 1 }
      : { id: `i${Date.now().toString(36)}`, type: "window", series: last.window ?? "Domal", tracks: 2, w: 0, h: 0, qty: 1 };
  };

  if (!ready) return <main className="mx-auto w-full max-w-xl flex-1 px-4 pt-3" />;

  /* the list of saved quotations */
  if (!cur) {
    return (
      <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-24 pt-3">
        <div className="flex items-center justify-between py-1">
          <Link href="/" className="btn-ghost px-3 py-2 text-sm">← Home</Link>
          <span className="text-base font-bold">Quotations</span>
          <span className="w-[72px]" />
        </div>
        <button type="button" onClick={() => setCur(newQuote())} className="btn-primary mt-3 flex w-full items-center justify-center gap-2 py-3.5 text-base">
          + New quotation
        </button>
        <div className="mb-1.5 mt-5 px-1 text-xs font-semibold" style={{ color: "var(--ink-3)" }}>Saved</div>
        <div className="card overflow-hidden">
          {all.map((q, i) => {
            const t = quoteTotals({ lines: q.items.map((it) => ({ id: it.id, kind: quickKind(it), qty: it.qty, sqft: sqftOf({ width: it.w, height: it.h }) })), rates: d.rates, extras: q.job.extras, discount: q.job.discount, gst: d.gst });
            return (
              <div key={q.id} className="flex items-center gap-2 pr-2" style={i ? { borderTop: "1px solid var(--line)" } : undefined}>
                <button type="button" onClick={() => setCur(q)} className="min-w-0 flex-1 px-4 py-3 text-left">
                  <div className="truncate text-sm font-semibold">{q.job.customer || "No name"}</div>
                  <div className="truncate text-xs tabnum" style={{ color: "var(--ink-3)" }}>
                    {q.job.no} · {new Date(q.updated).toLocaleDateString("en-GB", { day: "2-digit", month: "short" })} · {q.items.length} item{q.items.length === 1 ? "" : "s"}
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
    id: it.id, name: quickKind(it), detail: quickDetail(it), size: sizeText(it),
    drawing: <QuickSketch it={it} size={40} />,
    kind: quickKind(it), qty: it.qty, sqft: sqftOf({ width: it.w, height: it.h }),
  }));
  const totals = quoteTotals({ lines: rows, rates: d.rates, extras: cur.job.extras, discount: cur.job.discount, gst: d.gst });

  const itemsCard = (
    <div className="card overflow-hidden">
      <div className="px-4 pt-4 [&>div]:mb-2">
        <QuoteStep n={2} title="Windows, doors, partitions"
          right={rows.length > 0 ? <span className="text-xs tabnum" style={{ color: "var(--ink-3)" }}>{sq(totals.totalSqft)} sq ft</span> : undefined} />
      </div>
      {/* one card per item — one drawing — with every size of it underneath (founder 2026-11-30) */}
      {groupRows(rows).map((g) => {
        const first = cur.items[g.rows[0].index];
        const rate = totals.lines[g.rows[0].index].rate;
        const sum = g.rows.reduce((a, { index }) => a + totals.lines[index].amount, 0);
        return (
          <div key={g.key} style={{ borderTop: "1px solid var(--line)" }}>
            <button type="button" onClick={() => setEdit({ item: first, isNew: false })} className="flex w-full items-center gap-3 px-4 pb-1.5 pt-3 text-left">
              <QuickSketch it={first} size={44} />
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-bold leading-tight">{quickKind(first)}</span>
                <span className="block text-xs" style={{ color: "var(--ink-3)" }}>
                  {[quickDetail(first), rate ? `₹${rate}/sq ft` : ""].filter(Boolean).join(" · ") || " "}
                </span>
              </span>
              <span className="shrink-0 font-bold tabnum">{rate ? inr(sum) : <span style={{ color: "var(--bad)" }}>Add rate</span>}</span>
            </button>
            <div className="ml-[72px] mr-4 flex flex-col">
              {g.rows.map(({ index }) => {
                const it = cur.items[index], l = totals.lines[index];
                return (
                  <button key={it.id} type="button" onClick={() => setEdit({ item: it, isNew: false })}
                    className="flex items-baseline justify-between gap-2 py-1.5 text-left text-sm tabnum" style={{ borderTop: "1px dashed var(--line)" }}>
                    <span className="font-semibold">{sizeText(it)}{it.qty > 1 && <span style={{ color: "var(--accent)" }}> × {it.qty}</span>}</span>
                    <span className="text-xs" style={{ color: "var(--ink-3)" }}>{sq(l.sqft * l.qty)} sq ft{l.rate ? ` · ${inr(l.amount)}` : ""}</span>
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
          className={`${cur.items.length ? "btn-ghost py-2.5 text-sm" : "btn-primary py-3.5 text-base"} w-full font-bold`}
          style={cur.items.length ? { color: "var(--accent)" } : undefined}>
          + Add {cur.items.length ? "another item" : "window, door or partition"}
        </button>
      </div>
    </div>
  );

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-24 pt-3">
      <div className="flex items-center justify-between gap-2 py-1">
        {all.length ? (
          <button type="button" onClick={() => { setAll(loadQuotes()); setCur(null); }} className="btn-ghost px-3 py-2 text-sm">← Quotations</button>
        ) : (
          <Link href="/" className="btn-ghost px-3 py-2 text-sm">← Home</Link>
        )}
        <div className="min-w-0 text-center">
          <div className="truncate text-base font-bold">{cur.job.customer || "New quotation"}</div>
          <div className="text-xs tabnum" style={{ color: "var(--ink-3)" }}>{cur.job.no}</div>
        </div>
        <span className="w-[72px]" />
      </div>

      <div className="mt-2">
        <QuoteForm shop={shop} rows={rows} d={d} setD={setD} j={cur.job} setJ={setJ} rates={false} items={itemsCard} />
      </div>

      {edit && (
        <ItemSheet start={edit.item} d={d} setD={setD} onClose={() => setEdit(null)}
          onDelete={edit.isNew ? undefined : () => { setItems((p) => p.filter((x) => x.id !== edit.item.id)); setEdit(null); }}
          onSave={(list) => {
            setItems((p) => {
              if (edit.isNew) return [...p, ...list];
              // the changed item stays in its place; more sizes typed with it come right after
              const at = p.findIndex((x) => x.id === list[0].id);
              return at < 0 ? [...p, ...list] : [...p.slice(0, at), ...list, ...p.slice(at + 1)];
            });
            setEdit(null);
          }} />
      )}
    </main>
  );
}
