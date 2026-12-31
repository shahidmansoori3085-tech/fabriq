"use client";
/**
 * The quotation form. First the kind — GST, or without GST (founder 2026-12-27) — then
 * plain steps (founder 2026-11-29: "confusing — make it
 * professional and easy"): 1 customer, 2 items, 3 total (extra charges, discount and
 * GST inside it). The total and one button stay at the bottom; the button shows the
 * PDF the customer gets and sends it on WhatsApp from there.
 * Used by the job's Quotation tab and by the stand-alone quotation maker.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { saveShop, type ShopProfile } from "@/lib/shop";
import {
  advanceSplit, dateOf, EXCLUDE_CHOICES, GST_PCT, gstOf, INCLUDE_CHOICES, inr, inr2, keepGstOfOld, ownOf, quoteTotals, settingsOf, taxCode, TERM_IDEAS, unitShort, withFitting,
  type QuoteDefaults, type QuoteJob, type QuoteTotals,
} from "@/lib/quote";
import { cleanGstin, gstinOk, gstinProblem, gstinState, isInterState, STATES, stateName, stateTaxName } from "@/lib/gst";
import { QuoteDoc, QuoteDocFit, QUOTE_DOC_WIDTH, groupRows, upiOk, type QuoteRow } from "@/components/quote-doc";
import { SendOrder } from "@/components/send-order";
import { Sheet } from "@/components/studio-ui";
import { elementToPdfBlob } from "@/lib/pdf";
import { fileSlug } from "@/lib/slug";
import { SITE_URL } from "@/lib/site";

export type QuoteFormRow = QuoteRow & {
  kind: string; qty: number; sqft: number;
  /** railing, hardware…: its HSN is not the one of a window */
  other?: boolean;
};

/** The sums of one quotation, by its own kind (GST or not) and the state its site is in. */
function totalsOf(shop: ShopProfile, rows: QuoteFormRow[], d: QuoteDefaults, j: QuoteJob, itemRates?: Record<string, number>): QuoteTotals {
  return quoteTotals({
    lines: rows, rates: itemRates ?? d.rates, extras: j.extras, discount: j.discount, gst: gstOf(j, d), inter: isInterState(gstinState(shop.gstin), j.siteState),
  });
}
/** Only a registered shop may charge GST: without a good GSTIN a GST quotation does not go out. */
const gstBlock = (shop: ShopProfile, d: QuoteDefaults, j: QuoteJob): string | null => (gstOf(j, d) ? gstinProblem(shop.gstin) : null);
const longDate = (t: number) => new Date(t).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const GLASS = ["4 mm clear", "5 mm clear", "5 mm frosted", "5 mm tinted", "5 mm reflective", "8 mm toughened", "12 mm toughened"];
const COLOURS = ["White", "Brown", "Black", "Grey", "Champagne", "Wood finish", "Anodised"];

/** A money or number box that lets "12." be typed on the way to "12.5". */
export function NumBox({ value, onChange, placeholder, label, className }: {
  value: number; onChange: (n: number) => void; placeholder?: string; label: string; className?: string;
}) {
  // the box is the only thing that changes this number, so its own text is the truth
  const [text, setText] = useState(value ? String(value) : "");
  return (
    <input aria-label={label} inputMode="decimal" value={text} placeholder={placeholder}
      onChange={(e) => {
        const t = e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1");
        setText(t);
        onChange(parseFloat(t) || 0);
      }}
      className={`dim-input px-3 py-2 text-right text-base tabnum ${className ?? "w-28"}`} />
  );
}

const sqText = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

function pdfFile(name: string, gst: boolean): string {
  const slug = fileSlug(name);
  const date = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short" }).replace(/\s+/g, "").toLowerCase();
  return `${slug ? `${slug}-` : ""}${gst ? "gst-" : ""}quotation-${date}.pdf`;
}

/** Hands its children the width it has, so the quotation can be fitted to the phone. */
function FitBox({ children }: { children: (width: number) => ReactNode }) {
  const [w, setW] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return <div ref={ref} className="w-full">{w > 0 && children(w)}</div>;
}

/** A section heading — a plain title, no numbers (founder 2026-11-30: "remove the numbering"). */
export function QuoteStep({ title, right }: { title: string; right?: ReactNode }) {
  return (
    <div className="mb-3 flex items-baseline justify-between gap-2">
      <span className="text-base font-bold">{title}</span>
      {right}
    </div>
  );
}

export function QuoteForm({ shop: shopIn, rows, d: usual, setD: setUsual, j, setJ, items, rates = true, nameFallback = "", itemRates, onSent, onShop }: {
  shop: ShopProfile;
  /** the PDF went out on WhatsApp */
  onSent?: () => void;
  /** the shop changed its own details here */
  onShop?: (s: ShopProfile) => void;
  rows: QuoteFormRow[];
  d: QuoteDefaults;
  setD: (f: (p: QuoteDefaults) => QuoteDefaults) => void;
  j: QuoteJob;
  setJ: (f: (p: QuoteJob) => QuoteJob) => void;
  /** step 2 drawn by the page itself (the quotation maker's items) */
  items?: ReactNode;
  /** step 2 as one rate per kind, for a job's own windows */
  rates?: boolean;
  nameFallback?: string;
  /** each row's own rate by its kind (the quotation maker prices every item separately) */
  itemRates?: Record<string, number>;
}) {
  const [preview, setPreview] = useState(false);
  // the shop's usual settings, with this quotation's own over them; a change is for this one and the next new ones
  const d = settingsOf(usual, j);
  const setD = (f: (p: QuoteDefaults) => QuoteDefaults) => {
    // this quotation's own rates stay its own
    setUsual((p) => ({ ...f(settingsOf(p, j)), rates: p.rates }));
    setJ((p) => ({ ...p, own: ownOf(f(settingsOf(usual, p))) }));
  };
  // the shop's letterhead is filled in right here, on top (founder 2026-11-30)
  const [shop, setShop] = useState<ShopProfile>(shopIn);
  const changeShop = (next: ShopProfile) => { setShop(next); saveShop(next); onShop?.(next); };
  const kinds = [...new Set(rows.map((r) => r.kind))];
  const gst = gstOf(j, d);
  const totals = totalsOf(shop, rows, d, j, itemRates);
  const shopState = gstinState(shop.gstin);
  const place = j.siteState || shopState;
  /** this quotation's kind, and the one the next new quotation starts with */
  const setGst = (on: boolean) => {
    if (on === gst) return;
    keepGstOfOld(usual.gst);
    setJ((p) => ({ ...p, gst: on }));
    setUsual((p) => ({ ...p, gst: on }));
  };
  const noGstin = gstBlock(shop, d, j);
  const [askGstin, setAskGstin] = useState(0);
  const pay = advanceSplit(totals.grand, d.advance);
  /** the items still without a rate, by name */
  const missingNames = [...new Set(rows.filter((r) => totals.missing.includes(r.kind)).map((r) => r.name))];
  const setExtra = (i: number, patch: Partial<{ name: string; amount: number }>) =>
    setJ((p) => ({ ...p, extras: p.extras.map((e, k) => (k === i ? { ...e, ...patch } : e)) }));
  const input = (k: "customer" | "phone" | "site", label: string, ph: string, mode?: "tel") => (
    <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-semibold" style={{ color: "var(--ink-3)" }}>
      {label}
      <input value={j[k]} onChange={(e) => setJ((p) => ({ ...p, [k]: e.target.value }))} placeholder={ph} inputMode={mode}
        className="dim-input w-full px-3 py-2.5 text-base font-normal" style={{ color: "var(--ink)" }} />
    </label>
  );
  const ready = rows.length > 0 && totals.missing.length === 0;
  const spec = specOf(j);

  return (
    <div className="flex flex-col gap-3 pb-24">
      {/* which quotation: two proper kinds */}
      <div className="card p-4">
        <div role="radiogroup" aria-label="Kind of quotation" className="grid grid-cols-2 gap-2">
          {([[true, "GST quotation", "GSTIN, HSN and 18% tax"], [false, "Without GST", "Simple price, no tax"]] as const).map(([on, name, sub]) => (
            <button key={name} type="button" role="radio" aria-checked={gst === on} onClick={() => setGst(on)}
              className="flex items-start gap-2 rounded-xl p-3 text-left"
              style={gst === on ? { border: "2px solid var(--accent)", background: "var(--accent-soft)" } : { border: "2px solid var(--line)" }}>
              <span aria-hidden className="mt-0.5 grid h-4 w-4 shrink-0 place-items-center rounded-full" style={{ border: `2px solid ${gst === on ? "var(--accent)" : "var(--ink-3)"}` }}>
                {gst === on && <span className="h-2 w-2 rounded-full" style={{ background: "var(--accent)" }} />}
              </span>
              <span className="min-w-0">
                <span className="block text-[14.5px] font-bold leading-tight">{name}</span>
                <span className="mt-0.5 block text-xs leading-snug" style={{ color: "var(--ink-3)" }}>{sub}</span>
              </span>
            </button>
          ))}
        </div>
        <NumberAndDate j={j} setJ={setJ} validDays={d.validDays} />
      </div>

      {/* who it is from: the letterhead */}
      <ShopCard key={askGstin} startOpen={askGstin > 0} gst={gst} shop={shop} onChange={changeShop} />

      {/* who it is for */}
      <div className="card p-4">
        <QuoteStep title="Customer" />
        <div className="flex flex-col gap-3">
          {input("customer", "Name", "e.g. Sharma ji")}
          <div className="flex gap-2">
            {input("phone", "Mobile", "Optional", "tel")}
            {input("site", "Site", "Optional")}
          </div>
          {gst && (
            <div className="flex gap-2">
              <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-semibold" style={{ color: "var(--ink-3)" }}>
                Customer GSTIN
                <input value={j.custGstin ?? ""} onChange={(e) => setJ((p) => ({ ...p, custGstin: cleanGstin(e.target.value) }))} placeholder="Optional" autoCapitalize="characters"
                  className="dim-input w-full px-2 py-2.5 text-base font-normal tracking-tight" style={{ color: "var(--ink)", height: 46 }} />
              </label>
              <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-semibold" style={{ color: "var(--ink-3)" }}>
                Site state
                <select value={place ?? ""} onChange={(e) => setJ((p) => ({ ...p, siteState: e.target.value === shopState ? undefined : e.target.value || undefined }))}
                  className="dim-input w-full px-2 py-2.5 text-base font-normal" style={{ color: "var(--ink)", height: 46 }}>
                  {!place && <option value="">Choose</option>}
                  {STATES.map(([c, n]) => <option key={c} value={c}>{n}</option>)}
                </select>
              </label>
            </div>
          )}
          {gst && !!j.custGstin && !gstinOk(j.custGstin) && <p className="-mt-1 text-xs font-semibold" style={{ color: "var(--bad)" }}>{gstinProblem(j.custGstin)}</p>}
        </div>
      </div>

      {/* what is quoted */}
      {items ?? (rates && rows.length > 0 && (
        <div className="card p-4">
          <QuoteStep title="Rate per sq ft" right={<span className="text-xs" style={{ color: "var(--ink-3)" }}>saved for next time</span>} />
          <div className="flex flex-col gap-2">
            {kinds.map((k) => (
              <div key={k} className="flex items-center gap-3">
                <span className="min-w-0 flex-1 text-sm font-semibold">{k}</span>
                <span className="text-sm" style={{ color: "var(--ink-3)" }}>₹</span>
                <NumBox label={`Rate per sq ft for ${k}`} value={d.rates[k] ?? 0} placeholder="0"
                  onChange={(n) => { setUsual((p) => ({ ...p, rates: { ...p.rates, [k]: n } })); setJ((p) => ({ ...p, rates: { ...p.rates, [k]: n } })); }} />
              </div>
            ))}
          </div>
          <div className="mt-3 flex flex-col">
            {/* one item, one drawing, its sizes under it — as on the quotation */}
            {groupRows(rows).map((g) => {
              const head = g.rows[0].row;
              return (
                <div key={g.key} className="flex gap-3 py-2 text-sm" style={{ borderTop: "1px solid var(--line)" }}>
                  <span className="w-12 shrink-0">{head.drawing}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-tight">{head.name}</span>
                    {head.detail && <span className="block text-xs" style={{ color: "var(--ink-3)" }}>{head.detail}</span>}
                    {g.rows.map(({ row: r, index }) => {
                      const l = totals.lines[index];
                      return (
                        <span key={r.id} className="mt-1 flex justify-between gap-2 text-xs tabnum">
                          <span>{r.size}{l.qty > 1 ? ` × ${l.qty}` : ""} · {r.unit === "nos" ? `${l.qty} nos` : `${sqText(l.sqft * l.qty)} ${unitShort(r.unit)}`}</span>
                          <span className="font-bold">{l.rate ? inr(l.amount) : "—"}</span>
                        </span>
                      );
                    })}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ))}

      {/* what it is made of: the customer compares this first */}
      {rows.length > 0 && (
        <Fold title="Glass, colour and hardware" sub={spec.length ? spec.map(([, v]) => v).join(" · ") : "Customer sees what he pays for"} add={!spec.length}>
          <Pick label="Glass" value={j.glass ?? ""} choices={GLASS} onChange={(v) => setJ((p) => ({ ...p, glass: v }))} />
          <Pick label="Aluminium colour" value={j.colour ?? ""} choices={COLOURS} onChange={(v) => setJ((p) => ({ ...p, colour: v }))} />
          <Pick label="Hardware" value={j.hardware ?? ""} choices={[]} placeholder="Brand or type" onChange={(v) => setJ((p) => ({ ...p, hardware: v }))} />
          <p className="mt-3 text-xs" style={{ color: "var(--ink-3)" }}>Printed once for the whole quotation. If one item is different, write it in that item.</p>
        </Fold>
      )}

      {/* the money — everything that changes it in one place, read like a bill */}
      {rows.length > 0 && (
        <div className="card p-4">
          <QuoteStep title="Total" />
          <div className="flex items-center justify-between py-1.5 text-sm">
            <span style={{ color: "var(--ink-2)" }}>Items{totals.totalSqft > 0 && <span className="tabnum" style={{ color: "var(--ink-3)" }}> ({sqText(totals.totalSqft)} sq ft)</span>}</span>
            <span className="font-semibold tabnum">{inr(totals.windows)}</span>
          </div>

          {j.extras.map((e, i) => (
            <div key={i} className="flex items-center gap-2 py-1">
              <input aria-label="Charge name" value={e.name} onChange={(ev) => setExtra(i, { name: ev.target.value })} placeholder="Charge name"
                className="dim-input min-w-0 flex-1 px-3 py-2 text-base" />
              <NumBox label={`Amount for ${e.name || "charge"}`} value={e.amount} onChange={(n) => setExtra(i, { amount: n })} placeholder="₹ 0" className="w-24" />
              <button type="button" aria-label={`Remove ${e.name || "charge"}`} className="-mr-2 grid h-10 w-9 shrink-0 place-items-center text-xl leading-none" style={{ color: "var(--ink-3)" }}
                onClick={() => setJ((p) => ({ ...p, extras: p.extras.filter((_, k) => k !== i) }))}>×</button>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-x-1 py-0.5 text-[13px]">
            <span style={{ color: "var(--ink-3)" }}>Add charge:</span>
            {["Fitting", "Transport", "Hardware", "Other"].filter((n) => n === "Other" || !j.extras.some((e) => e.name === n)).map((n) => (
              <button key={n} type="button" className="h-10 px-2 font-bold" style={{ color: "var(--accent)" }}
                onClick={() => setJ((p) => ({ ...p, extras: [...p.extras, { name: n === "Other" ? "" : n, amount: 0 }] }))}>
                + {n}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 py-1.5" style={{ borderTop: "1px solid var(--line)" }}>
            <span className="min-w-0 flex-1 text-sm" style={{ color: "var(--ink-2)" }}>Discount</span>
            <div className="flex rounded-full p-0.5" style={{ background: "var(--surface-3)" }}>
              {(["₹", "%"] as const).map((k) => (
                <button key={k} type="button" aria-pressed={j.discount.kind === k} className="h-8 rounded-full px-3.5 text-sm font-bold"
                  style={j.discount.kind === k ? { background: "var(--surface)" } : { color: "var(--ink-3)" }}
                  onClick={() => setJ((p) => ({ ...p, discount: { ...p.discount, kind: k } }))}>{k}</button>
              ))}
            </div>
            <NumBox label="Discount" value={j.discount.value} placeholder="0" className="w-24"
              onChange={(n) => setJ((p) => ({ ...p, discount: { ...p.discount, value: n } }))} />
          </div>
          {gst && (
            <div className="flex flex-col gap-1 py-1.5 text-sm" style={{ borderTop: "1px solid var(--line)", color: "var(--ink-2)" }}>
              <div className="flex justify-between"><span>Taxable value</span><span className="font-semibold tabnum" style={{ color: "var(--ink)" }}>{inr2(totals.taxable)}</span></div>
              {(totals.taxes.length === 1 ? [`IGST ${GST_PCT}%`] : [`CGST ${GST_PCT / 2}%`, `${stateTaxName(place)} ${GST_PCT / 2}%`]).map((n, i) => (
                <div key={n} className="flex justify-between"><span>{n}</span><span className="font-semibold tabnum" style={{ color: "var(--ink)" }}>{inr2(totals.taxes[i] ?? 0)}</span></div>
              ))}
              {totals.taxes.length === 1 && <p className="text-xs" style={{ color: "var(--ink-3)" }}>Site is in {stateName(place)}, so it is one IGST.</p>}
            </div>
          )}

          <div className="mt-1 flex items-baseline justify-between pt-2.5" style={{ borderTop: "2px solid var(--ink)" }}>
            <span className="text-sm font-bold">{gst ? "Total with GST" : "Total"}</span>
            <span className="text-lg font-extrabold tabnum">{inr(totals.grand)}</span>
          </div>

          {/* the advance in rupees: nobody has to work it out on site */}
          <div className="mt-3 flex items-center gap-2 text-sm">
            <span className="shrink-0" style={{ color: "var(--ink-2)" }}>Advance</span>
            <span className="flex flex-1 flex-wrap justify-end gap-1.5">
              {[0, 25, 50, 75].map((n) => (
                <button key={n} type="button" aria-pressed={d.advance === n} className={`chip h-9 px-3 text-[13px] font-bold ${d.advance === n ? "selected" : ""}`}
                  onClick={() => setD((p) => ({ ...p, advance: n }))}>{n ? `${n}%` : "None"}</button>
              ))}
            </span>
          </div>
          {pay && <p className="mt-1 text-right text-xs tabnum" style={{ color: "var(--ink-3)" }}>{inr(pay.advance)} with order, {inr(pay.balance)} {withFitting(d, j) ? "on fitting" : "on delivery"}</p>}
        </div>
      )}

      {/* what the rate covers and the terms: set once, rarely touched */}
      {rows.length > 0 && (
        <Fold title="Rate includes and terms"
          sub={`${d.includes.length ? d.includes.join(", ") : "Nothing marked"} · ${((n) => `${n} term${n === 1 ? "" : "s"}`)(d.terms.split("\n").filter((t) => t.trim()).length)}${d.validDays ? ` · ${d.validDays} days` : ""}`}>
          <Marks label="Rate includes" all={INCLUDE_CHOICES} on={d.includes}
            onChange={(includes) => setD((p) => ({ ...p, includes, excludes: p.excludes.filter((x) => !includes.includes(x)) }))} />
          <Marks label="Not included" all={EXCLUDE_CHOICES} on={d.excludes}
            onChange={(excludes) => setD((p) => ({ ...p, excludes, includes: p.includes.filter((x) => !excludes.includes(x)) }))} />
          <div className="mt-4 text-xs font-semibold" style={{ color: "var(--ink-3)" }}>Price valid for</div>
          <div className="mt-1.5 flex flex-wrap gap-2">
            {[0, 7, 15, 30].map((n) => (
              <button key={n} type="button" aria-pressed={d.validDays === n} className={`chip px-3 py-1.5 text-sm font-semibold ${d.validDays === n ? "selected" : ""}`}
                onClick={() => setD((p) => ({ ...p, validDays: n }))}>{n ? `${n} days` : "No limit"}</button>
            ))}
          </div>
          <TextLine label="Completion time" value={j.delivery ?? ""} placeholder="e.g. 15 days after advance" onChange={(v) => setJ((p) => ({ ...p, delivery: v }))} />
          {gst && <TextLine label={`HSN / SAC · now ${taxCode(d, j) || "empty"} (${withFitting(d, j) ? "material with fitting" : "material only"})`} value={d.hsn ?? ""} placeholder="Leave empty to fill by itself"
            onChange={(v) => setD((p) => ({ ...p, hsn: v.replace(/\D/g, "").slice(0, 8) || undefined }))} />}
          <label className="mt-4 flex flex-col gap-1 text-xs font-semibold" style={{ color: "var(--ink-3)" }}>
            Terms · one per line
            <textarea value={d.terms} rows={4} onChange={(e) => setD((p) => ({ ...p, terms: e.target.value }))}
              className="dim-input w-full px-3 py-2 text-base font-normal leading-snug" style={{ color: "var(--ink)" }} />
          </label>
          <div className="mt-2 flex flex-col items-start gap-1.5">
            {TERM_IDEAS.filter((t) => !d.terms.includes(t)).map((t) => (
              <button key={t} type="button" className="text-left text-xs font-semibold" style={{ color: "var(--accent)" }}
                onClick={() => setD((p) => ({ ...p, terms: [p.terms.trimEnd(), t].filter(Boolean).join("\n") }))}>+ {t}</button>
            ))}
          </div>
        </Fold>
      )}

      {/* where the customer pays */}
      {rows.length > 0 && <BankFold shop={shop} onChange={changeShop} />}

      {/* always in reach: the total and the one next step */}
      {rows.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pt-2" style={{ paddingBottom: "calc(10px + env(safe-area-inset-bottom))" }}>
          <div className="pointer-events-auto mx-auto flex max-w-xl items-center gap-3 rounded-2xl p-2 pl-4"
            style={{ background: "var(--surface)", border: "1px solid var(--line)", boxShadow: "0 8px 24px rgba(15, 23, 42, 0.14)" }}>
            <span className="min-w-0 flex-1">
              <span className="block text-[10.5px] font-bold uppercase tracking-wider" style={{ color: "var(--ink-3)" }}>{gst ? "Total with GST" : "Total"}</span>
              <span className="block text-[22px] font-extrabold leading-tight tabnum">{inr(totals.grand)}</span>
            </span>
            {ready && noGstin ? (
              <button type="button" onClick={() => { setAskGstin((n) => n + 1); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                className="max-w-[58%] rounded-xl px-3 py-2.5 text-left text-[13px] font-bold leading-snug" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
                {shop.gstin ? "Check your GSTIN" : "Add your GSTIN"}
              </button>
            ) : ready ? (
              <button type="button" onClick={() => setPreview(true)}
                className="flex items-center gap-2 rounded-xl px-4 py-3 text-[15px] font-bold text-white" style={{ background: "var(--ink)" }}>
                <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5" /><path d="M9 13h6M9 17h4" />
                </svg>
                View quotation
              </button>
            ) : (
              <span className="max-w-[55%] text-right text-xs font-semibold leading-snug" style={{ color: "var(--bad)" }}>Add the rate for {missingNames.join(", ")}</span>
            )}
          </div>
        </div>
      )}

      {preview && (
        <Sheet title="Your quotation" sub={`${j.no} · ${inr(totals.grand)}`} onClose={() => setPreview(false)}>
          <QuotePaper shop={shop} rows={rows} totals={totals} j={j} d={d} nameFallback={nameFallback} onSent={onSent} />
        </Sheet>
      )}
    </div>
  );
}

/** The quotation page itself, fitted to the phone, with the WhatsApp button under it. */
function QuotePaper({ shop, rows, totals, j, d: usual, nameFallback, below, onSent, onWithoutGst }: {
  /** a GST quotation with no GSTIN: one tap makes it one without GST, instead of a dead end */
  onWithoutGst?: () => void;
  shop: ShopProfile; rows: QuoteFormRow[]; totals: QuoteTotals; j: QuoteJob; d: QuoteDefaults; nameFallback: string;
  /** more buttons under Send (a saved quotation's Edit) */
  below?: ReactNode;
  onSent?: () => void;
}) {
  const docRef = useRef<HTMLDivElement>(null);
  const d = settingsOf(usual, j);
  const gst = gstOf(j, d), date = dateOf(j), noGstin = gstBlock(shop, d, j);
  const waText = [
    `*${gst ? "GST quotation" : "Quotation"} ${j.no}*${shop.name ? ` — ${shop.name}` : ""}`,
    ...(j.customer ? [`For: ${j.customer}`] : []),
    `${rows.reduce((a, r) => a + r.qty, 0)} pcs${totals.totalSqft ? ` · ${sqText(totals.totalSqft)} sq ft` : ""}`,
    `*Total: ${inr(totals.grand)}${gst ? " with GST" : ""}*`,
    "", `_Made with FabriQ — ${SITE_URL}_`,
  ].join("\n");
  return (
    <>
      <FitBox>
        {(w) => (
          <QuoteDocFit width={w}>
            <div ref={docRef}>
              <QuoteDoc shop={shop} gst={gst} no={j.no} date={longDate(date)} validTill={d.validDays ? longDate(date + d.validDays * 86400000) : undefined}
                customer={j.customer} phone={j.phone} site={j.site} custGstin={gstinOk(j.custGstin) ? j.custGstin : undefined} siteState={j.siteState}
                rows={gst ? rows.map((r) => ({ ...r, code: taxCode(d, j, r.other) })) : rows} totals={totals} extras={j.extras} extraCode={taxCode(d, j, true)}
                discountLabel={j.discount.kind === "%" && j.discount.value ? ` ${j.discount.value}%` : ""}
                spec={specOf(j)} includes={d.includes} excludes={d.excludes} advance={d.advance} balanceOn={withFitting(d, j) ? "on fitting" : "on delivery"}
                delivery={j.delivery?.trim()} terms={d.terms} />
            </div>
          </QuoteDocFit>
        )}
      </FitBox>
      <div className="sticky bottom-0 -mx-5 mt-3 flex flex-col gap-2 px-5 pb-1 pt-2" style={{ background: "var(--surface)" }}>
        {!rows.length ? (
          // a name alone is not a quotation: an empty ₹0 page went to a customer (2026-12-31)
          <p className="text-center text-[13px] font-semibold" style={{ color: "var(--bad)" }}>No items yet. Add one before sending.</p>
        ) : totals.missing.length > 0 ? (
          <p className="text-center text-xs font-semibold" style={{ color: "var(--bad)" }}>Some items have no rate yet. Add it before sending.</p>
        ) : noGstin ? (
          <>
            <p className="text-center text-[13px] font-semibold" style={{ color: "var(--bad)" }}>GST quotation needs your GSTIN. {noGstin === "Add the GSTIN" ? "Tap Edit to add it." : `${noGstin}.`}</p>
            {onWithoutGst && <button type="button" onClick={onWithoutGst} className="btn-primary w-full py-3.5 text-base">Make it without GST</button>}
          </>
        ) : (
          <SendOrder label="Send on WhatsApp" sub={`${j.no} · ${inr(totals.grand)}`}
            filename={pdfFile(j.customer || nameFallback, gst)} text={waText} onSent={onSent} stamp={JSON.stringify([j, d, shop])}
            build={async () => {
              // the PDF is the page at its full width: take the phone-fit zoom off while it is drawn
              const zoomed = docRef.current!.closest<HTMLElement>("[data-quote-zoom]");
              const was = zoomed?.style.zoom ?? "";
              if (zoomed) zoomed.style.zoom = "1";
              try { return await elementToPdfBlob(docRef.current!, { width: QUOTE_DOC_WIDTH, keepEnd: true }); }
              finally { if (zoomed) zoomed.style.zoom = was; }
            }} />
        )}
        {below}
      </div>
    </>
  );
}

/**
 * A saved quotation opened from the list (founder 2026-11-30: tap a saved quotation to
 * see it, edit it and send it): the page as the customer gets it, Send on WhatsApp, Edit.
 */
export function QuoteView({ shop, rows, d, j, itemRates, nameFallback = "", onEdit, onSent, onWithoutGst }: {
  onWithoutGst?: () => void;
  shop: ShopProfile; rows: QuoteFormRow[]; d: QuoteDefaults; j: QuoteJob;
  itemRates?: Record<string, number>; nameFallback?: string; onEdit: () => void; onSent?: () => void;
}) {
  const totals = totalsOf(shop, rows, d, j, itemRates);
  return (
    <div className="card p-5">
      <QuotePaper shop={shop} rows={rows} totals={totals} j={j} d={d} nameFallback={nameFallback} onSent={onSent} onWithoutGst={onWithoutGst}
        below={
          <button type="button" onClick={onEdit} className="btn-ghost flex w-full items-center justify-center gap-2 py-3 text-[15px] font-bold">
            <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M14 6l4 4" /></svg>
            Edit quotation
          </button>
        } />
    </div>
  );
}

/**
 * The shop's own details, at the top of the quotation page (founder 2026-11-30: "fill the
 * shop name and details on the page itself, professionally — the shop on top, the customer
 * under it"). Empty: a short form. Filled: one line, the way it prints, with Change.
 * Saved on this phone at once and used on every quotation, order and sheet.
 */
function ShopCard({ shop, onChange, gst, startOpen }: {
  shop: ShopProfile; onChange: (s: ShopProfile) => void;
  /** a GST quotation: the GSTIN is asked for, and checked */
  gst: boolean;
  startOpen?: boolean;
}) {
  const [open, setOpen] = useState(!shop.name.trim() || !!startOpen);
  const problem = gst ? gstinProblem(shop.gstin) : null;
  const set = (k: "name" | "phone" | "gstin" | "address", v: string) => onChange({ ...shop, [k]: v });
  const field = (k: "name" | "phone" | "gstin" | "address", label: string, ph: string, mode?: "tel" | "text") => (
    <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-semibold" style={{ color: "var(--ink-3)" }}>
      {label}
      <input value={shop[k] ?? ""} onChange={(e) => set(k, k === "gstin" ? cleanGstin(e.target.value) : e.target.value)}
        placeholder={ph} inputMode={mode} autoFocus={startOpen && k === "gstin"} autoCapitalize={k === "gstin" ? "characters" : "words"}
        className="dim-input w-full px-3 py-2.5 text-base font-normal" style={{ color: "var(--ink)" }} />
    </label>
  );
  if (!open) return (
    <div className="card flex items-center gap-3 p-4">
      <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-base font-extrabold"
        style={{ background: "var(--ink)", color: "#fff" }}>{shop.name.trim().charAt(0).toUpperCase()}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[10.5px] font-bold uppercase tracking-wider" style={{ color: "var(--ink-3)" }}>From</span>
        <span className="block truncate text-[15px] font-bold leading-tight">{shop.name}</span>
        <span className="block truncate text-xs tabnum" style={{ color: "var(--ink-3)" }}>
          {[shop.phone, gst && shop.gstin && `GSTIN ${shop.gstin}`, shop.address].filter(Boolean).join(" · ") || "Add mobile and address"}
        </span>
        {problem && <span className="block text-xs font-bold" style={{ color: "var(--bad)" }}>{problem}</span>}
      </span>
      <button type="button" onClick={() => setOpen(true)} className="shrink-0 text-sm font-semibold" style={{ color: "var(--accent)" }}>Change</button>
    </div>
  );
  return (
    <div className="card p-4">
      <QuoteStep title="Your shop" right={<span className="text-xs" style={{ color: "var(--ink-3)" }}>prints on top</span>} />
      <div className="flex flex-col gap-3">
        {field("name", "Shop name", "e.g. Sharma Aluminium")}
        <div className="flex gap-2">
          {field("phone", "Mobile", "98xxxxxxxx", "tel")}
        </div>
        {gst && <div className="flex">{field("gstin", "GSTIN", "15 characters")}</div>}
        {gst && (problem
          ? <p className="-mt-1 text-xs font-semibold" style={{ color: "var(--bad)" }}>{problem}. No GSTIN? Choose Without GST above.</p>
          : <p className="-mt-1 text-xs font-semibold" style={{ color: "var(--good)" }}>✓ {stateName(gstinState(shop.gstin))}</p>)}
        {field("address", "Address", "Shop address, city")}
      </div>
      {shop.name.trim() && (
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost mt-3 w-full py-2.5 text-sm font-bold">Done</button>
      )}
    </div>
  );
}

/** What it is made of, in the order it prints; only what the shop filled in. */
const specOf = (j: QuoteJob): [string, string][] =>
  ([["Glass", j.glass], ["Colour", j.colour], ["Hardware", j.hardware]] as [string, string | undefined][]).filter((x): x is [string, string] => !!x[1]?.trim()).map(([k, v]) => [k, v.trim()]);

/** A card that opens on a tap: one line says what is in it. */
function Fold({ title, sub, add, children }: { title: string; sub: string; add?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="card overflow-hidden">
      <button type="button" onClick={() => setOpen((m) => !m)} aria-expanded={open} className="flex w-full items-center gap-3 px-4 py-3 text-left">
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">{title}</span>
          <span className="line-clamp-2 text-xs leading-snug" style={{ color: "var(--ink-3)" }}>{sub}</span>
        </span>
        <span className="text-sm font-semibold" style={{ color: "var(--accent)" }}>{open ? "Done" : add ? "Add" : "Change"}</span>
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </div>
  );
}

function TextLine({ label, value, placeholder, onChange, mode }: { label: string; value: string; placeholder?: string; onChange: (v: string) => void; mode?: "numeric" }) {
  return (
    <label className="mt-3 flex min-w-0 flex-1 flex-col gap-1 text-xs font-semibold" style={{ color: "var(--ink-3)" }}>
      {label}
      <input value={value} placeholder={placeholder} inputMode={mode} onChange={(e) => onChange(e.target.value)}
        className="dim-input w-full px-3 py-2.5 text-base font-normal" style={{ color: "var(--ink)" }} />
    </label>
  );
}

/** Usual answers to tap, and a box that takes any other words. */
function Pick({ label, value, choices, placeholder, onChange }: { label: string; value: string; choices: string[]; placeholder?: string; onChange: (v: string) => void }) {
  return (
    <div className="mt-3 first:mt-0">
      <div className="text-xs font-semibold" style={{ color: "var(--ink-3)" }}>{label}</div>
      {choices.length > 0 && (
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {choices.map((c) => (
            <button key={c} type="button" aria-pressed={value === c} className={`chip px-2.5 py-1.5 text-[13px] font-semibold ${value === c ? "selected" : ""}`}
              onClick={() => onChange(value === c ? "" : c)}>{c}</button>
          ))}
        </div>
      )}
      <input aria-label={`${label}, in your words`} value={value} placeholder={placeholder ?? "Or type it"} onChange={(e) => onChange(e.target.value)}
        className="dim-input mt-1.5 w-full px-3 py-2 text-base" />
    </div>
  );
}

function Marks({ label, all, on, onChange }: { label: string; all: readonly string[]; on: string[]; onChange: (v: string[]) => void }) {
  return (
    <div className="mt-4 first:mt-0">
      <div className="text-xs font-semibold" style={{ color: "var(--ink-3)" }}>{label}</div>
      <div className="mt-1.5 flex flex-wrap gap-2">
        {all.map((n) => {
          const is = on.includes(n);
          return (
            <button key={n} type="button" aria-pressed={is} className={`chip px-3 py-1.5 text-sm font-semibold ${is ? "selected" : ""}`}
              onClick={() => onChange(all.filter((x) => (x === n ? !is : on.includes(x))))}>{is ? "✓ " : ""}{n}</button>
          );
        })}
      </div>
    </div>
  );
}

/** The number and the date: made by themselves, changed only by a shop that keeps its own series. */
function NumberAndDate({ j, setJ, validDays }: { j: QuoteJob; setJ: (f: (p: QuoteJob) => QuoteJob) => void; validDays: number }) {
  const [open, setOpen] = useState(false);
  const t = dateOf(j), at = new Date(t);
  const iso = `${at.getFullYear()}-${String(at.getMonth() + 1).padStart(2, "0")}-${String(at.getDate()).padStart(2, "0")}`;
  return (
    <div className="mt-3">
      <div className="flex items-center justify-between gap-2 text-xs tabnum" style={{ color: "var(--ink-3)" }}>
        <span className="min-w-0"><b style={{ color: "var(--ink-2)" }}>{j.no}</b> · {longDate(t)}{validDays ? ` · valid till ${longDate(t + validDays * 86400000)}` : ""}</span>
        <button type="button" onClick={() => setOpen((o) => !o)} className="-my-2 -mr-2 h-10 shrink-0 px-2 text-[13px] font-semibold" style={{ color: "var(--accent)" }}>{open ? "Done" : "Change"}</button>
      </div>
      {open && (
        <div className="flex gap-2">
          <TextLine label="Quotation no." value={j.no} onChange={(v) => setJ((p) => ({ ...p, no: v.slice(0, 24) }))} />
          <label className="mt-3 flex min-w-0 flex-1 flex-col gap-1 text-xs font-semibold" style={{ color: "var(--ink-3)" }}>
            Date
            <input type="date" value={iso} onChange={(e) => { const v = e.target.value; if (v) setJ((p) => ({ ...p, date: new Date(`${v}T12:00:00`).getTime() })); }}
              className="dim-input w-full px-3 py-2.5 text-base font-normal" style={{ color: "var(--ink)" }} />
          </label>
        </div>
      )}
    </div>
  );
}

/** Bank and UPI, kept with the shop: filled once, printed on every quotation. */
function BankFold({ shop, onChange }: { shop: ShopProfile; onChange: (s: ShopProfile) => void }) {
  const b = shop.bank ?? {};
  const set = (k: keyof NonNullable<ShopProfile["bank"]>, v: string) => onChange({ ...shop, bank: { ...b, [k]: v } });
  const has = !!(b.account?.trim() || b.upi?.trim());
  const badUpi = !!b.upi?.trim() && !upiOk(b.upi), badIfsc = !!b.ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/.test(b.ifsc);
  return (
    <Fold title="Bank and UPI" sub={has ? [b.upi, b.account && `A/c ${b.account}`].filter(Boolean).join(" · ") : "So the advance comes to you easily"} add={!has}>
      <TextLine label="UPI ID" value={b.upi ?? ""} placeholder="e.g. 98xxxxxxxx@upi" onChange={(v) => set("upi", v.replace(/\s/g, ""))} />
      <p className="mt-1 text-xs font-semibold" style={{ color: badUpi ? "var(--bad)" : "var(--ink-3)" }}>{badUpi ? "A UPI ID looks like name@bank" : "Prints a code the customer can scan to pay"}</p>
      <TextLine label="Account name" value={b.holder ?? ""} placeholder={shop.name || "Name on the account"} onChange={(v) => set("holder", v)} />
      <TextLine label="Account number" mode="numeric" value={b.account ?? ""} placeholder="Optional" onChange={(v) => set("account", v.replace(/\D/g, "").slice(0, 18))} />
      <div className="flex gap-2">
        <TextLine label="Bank" value={b.bankName ?? ""} placeholder="e.g. SBI, Sikar" onChange={(v) => set("bankName", v)} />
        <TextLine label="IFSC" value={b.ifsc ?? ""} placeholder="11 characters" onChange={(v) => set("ifsc", v.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 11))} />
      </div>
      {badIfsc && <p className="mt-1 text-xs font-semibold" style={{ color: "var(--bad)" }}>An IFSC has 11 characters, like SBIN0001234</p>}
    </Fold>
  );
}
