"use client";
/**
 * The quotation form — three plain steps (founder 2026-11-29: "confusing — make it
 * professional and easy"): 1 customer, 2 items, 3 total (extra charges, discount and
 * GST inside it). The total and one button stay at the bottom; the button shows the
 * PDF the customer gets and sends it on WhatsApp from there.
 * Used by the job's Quotation tab and by the stand-alone quotation maker.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { saveShop, type ShopProfile } from "@/lib/shop";
import { INCLUDE_CHOICES, inr, quoteTotals, unitShort, type QuoteDefaults, type QuoteJob, type QuoteTotals } from "@/lib/quote";
import { QuoteDoc, QuoteDocFit, QUOTE_DOC_WIDTH, groupRows, type QuoteRow } from "@/components/quote-doc";
import { SendOrder } from "@/components/send-order";
import { Sheet } from "@/components/studio-ui";
import { elementToPdfBlob } from "@/lib/pdf";

export type QuoteFormRow = QuoteRow & { kind: string; qty: number; sqft: number };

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

function pdfFile(name: string): string {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  const date = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short" }).replace(/\s+/g, "").toLowerCase();
  return `${slug ? `${slug}-` : ""}quotation-${date}.pdf`;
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

export function QuoteForm({ shop: shopIn, rows, d, setD, j, setJ, items, rates = true, nameFallback = "", itemRates, onSent, onShop }: {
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
  const [more, setMore] = useState(false);
  // the shop's letterhead is filled in right here, on top (founder 2026-11-30)
  const [shop, setShop] = useState<ShopProfile>(shopIn);
  const changeShop = (next: ShopProfile) => { setShop(next); saveShop(next); onShop?.(next); };
  const kinds = [...new Set(rows.map((r) => r.kind))];
  const totals = quoteTotals({ lines: rows, rates: itemRates ?? d.rates, extras: j.extras, discount: j.discount, gst: d.gst });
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

  return (
    <div className="flex flex-col gap-3 pb-24">
      {/* who it is from: the letterhead */}
      <ShopCard shop={shop} onChange={changeShop} />

      {/* who it is for */}
      <div className="card p-4">
        <QuoteStep title="Customer" />
        <div className="flex flex-col gap-3">
          {input("customer", "Name", "e.g. Sharma ji")}
          <div className="flex gap-2">
            {input("phone", "Mobile", "Optional", "tel")}
            {input("site", "Site", "Optional")}
          </div>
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
                  onChange={(n) => setD((p) => ({ ...p, rates: { ...p.rates, [k]: n } }))} />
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
                className="dim-input min-w-0 flex-1 px-3 py-2 text-sm" />
              <NumBox label={`Amount for ${e.name || "charge"}`} value={e.amount} onChange={(n) => setExtra(i, { amount: n })} placeholder="₹ 0" className="w-24" />
              <button type="button" aria-label={`Remove ${e.name || "charge"}`} className="px-1 text-xl leading-none" style={{ color: "var(--ink-3)" }}
                onClick={() => setJ((p) => ({ ...p, extras: p.extras.filter((_, k) => k !== i) }))}>×</button>
            </div>
          ))}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 py-1.5 text-xs">
            <span style={{ color: "var(--ink-3)" }}>Add charge:</span>
            {["Fitting", "Transport", "Hardware", "Other"].filter((n) => n === "Other" || !j.extras.some((e) => e.name === n)).map((n) => (
              <button key={n} type="button" className="font-bold" style={{ color: "var(--accent)" }}
                onClick={() => setJ((p) => ({ ...p, extras: [...p.extras, { name: n === "Other" ? "" : n, amount: 0 }] }))}>
                + {n}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 py-1.5" style={{ borderTop: "1px solid var(--line)" }}>
            <span className="min-w-0 flex-1 text-sm" style={{ color: "var(--ink-2)" }}>Discount</span>
            <div className="flex rounded-full p-0.5" style={{ background: "var(--surface-3)" }}>
              {(["₹", "%"] as const).map((k) => (
                <button key={k} type="button" aria-pressed={j.discount.kind === k} className="rounded-full px-2.5 py-0.5 text-xs font-bold"
                  style={j.discount.kind === k ? { background: "var(--surface)" } : { color: "var(--ink-3)" }}
                  onClick={() => setJ((p) => ({ ...p, discount: { ...p.discount, kind: k } }))}>{k}</button>
              ))}
            </div>
            <NumBox label="Discount" value={j.discount.value} placeholder="0" className="w-24"
              onChange={(n) => setJ((p) => ({ ...p, discount: { ...p.discount, value: n } }))} />
          </div>
          <label className="flex items-center gap-3 py-1.5 text-sm" style={{ color: "var(--ink-2)" }}>
            <input type="checkbox" checked={d.gst} onChange={(e) => setD((p) => ({ ...p, gst: e.target.checked }))} className="h-5 w-5 accent-[var(--accent)]" />
            <span className="flex-1">GST 18%</span>
            <span className="font-semibold tabnum" style={{ color: "var(--ink)" }}>{d.gst ? inr(totals.gst) : "—"}</span>
          </label>

          <div className="mt-1 flex items-baseline justify-between pt-2.5" style={{ borderTop: "2px solid var(--ink)" }}>
            <span className="text-sm font-bold">Total{d.gst ? " incl. GST" : ""}</span>
            <span className="text-lg font-extrabold tabnum">{inr(totals.grand)}</span>
          </div>
        </div>
      )}

      {/* what the rate covers and the terms: set once, rarely touched */}
      {rows.length > 0 && (
        <div className="card overflow-hidden">
          <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} className="flex w-full items-center gap-3 px-4 py-3 text-left">
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold">Rate includes and terms</span>
              <span className="block truncate text-xs" style={{ color: "var(--ink-3)" }}>
                {d.includes.length ? d.includes.join(", ") : "Nothing marked"} · {d.terms.split("\n").filter((t) => t.trim()).length} terms
              </span>
            </span>
            <span className="text-sm font-semibold" style={{ color: "var(--accent)" }}>{more ? "Done" : "Change"}</span>
          </button>
          {more && (
            <div className="px-4 pb-4">
              <div className="flex flex-wrap gap-2">
                {INCLUDE_CHOICES.map((n) => {
                  const on = d.includes.includes(n);
                  return (
                    <button key={n} type="button" aria-pressed={on} className={`chip px-3 py-1.5 text-sm font-semibold ${on ? "selected" : ""}`}
                      onClick={() => setD((p) => ({ ...p, includes: on ? p.includes.filter((x) => x !== n) : INCLUDE_CHOICES.filter((x) => x === n || p.includes.includes(x)) }))}>
                      {on ? "✓ " : ""}{n}
                    </button>
                  );
                })}
              </div>
              <label className="mt-3 flex flex-col gap-1 text-xs font-semibold" style={{ color: "var(--ink-3)" }}>
                Terms · one per line
                <textarea value={d.terms} rows={4} onChange={(e) => setD((p) => ({ ...p, terms: e.target.value }))}
                  className="dim-input w-full px-3 py-2 text-sm font-normal leading-snug" style={{ color: "var(--ink)" }} />
              </label>
            </div>
          )}
        </div>
      )}


      {/* always in reach: the total and the one next step */}
      {rows.length > 0 && (
        <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 px-3 pt-2" style={{ paddingBottom: "calc(10px + env(safe-area-inset-bottom))" }}>
          <div className="pointer-events-auto mx-auto flex max-w-xl items-center gap-3 rounded-2xl p-2 pl-4"
            style={{ background: "var(--surface)", border: "1px solid var(--line)", boxShadow: "0 8px 24px rgba(15, 23, 42, 0.14)" }}>
            <span className="min-w-0 flex-1">
              <span className="block text-[10.5px] font-bold uppercase tracking-wider" style={{ color: "var(--ink-3)" }}>Total{d.gst ? " · incl. GST" : ""}</span>
              <span className="block text-[22px] font-extrabold leading-tight tabnum">{inr(totals.grand)}</span>
            </span>
            {ready ? (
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
function QuotePaper({ shop, rows, totals, j, d, nameFallback, below, onSent }: {
  shop: ShopProfile; rows: QuoteFormRow[]; totals: QuoteTotals; j: QuoteJob; d: QuoteDefaults; nameFallback: string;
  /** more buttons under Send (a saved quotation's Edit) */
  below?: ReactNode;
  onSent?: () => void;
}) {
  const docRef = useRef<HTMLDivElement>(null);
  const date = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const url = typeof window !== "undefined" ? window.location.origin : "";
  const waText = [
    `*Quotation ${j.no}*${shop.name ? ` — ${shop.name}` : ""}`,
    ...(j.customer ? [`For: ${j.customer}`] : []),
    `${rows.reduce((a, r) => a + r.qty, 0)} pcs${totals.totalSqft ? ` · ${sqText(totals.totalSqft)} sq ft` : ""}`,
    `*Total: ${inr(totals.grand)}*`,
    ...(url ? ["", `_Made with FabriQ — ${url}_`] : []),
  ].join("\n");
  return (
    <>
      <FitBox>
        {(w) => (
          <QuoteDocFit width={w}>
            <div ref={docRef}>
              <QuoteDoc shop={shop} no={j.no} date={date} customer={j.customer} phone={j.phone} site={j.site}
                rows={rows} totals={totals} extras={j.extras}
                discountLabel={j.discount.kind === "%" && j.discount.value ? ` ${j.discount.value}%` : ""}
                includes={d.includes} terms={d.terms} />
            </div>
          </QuoteDocFit>
        )}
      </FitBox>
      <div className="sticky bottom-0 -mx-5 mt-3 flex flex-col gap-2 px-5 pb-1 pt-2" style={{ background: "var(--surface)" }}>
        {totals.missing.length > 0 ? (
          <p className="text-center text-xs font-semibold" style={{ color: "var(--bad)" }}>Some items have no rate yet. Add it before sending.</p>
        ) : (
          <SendOrder label="Send on WhatsApp" sub={`${j.no} · ${inr(totals.grand)}`}
            filename={pdfFile(j.customer || nameFallback)} text={waText} onSent={onSent}
            build={async () => {
              // the PDF is the page at its full width: take the phone-fit zoom off while it is drawn
              const zoomed = docRef.current!.closest<HTMLElement>("[data-quote-zoom]");
              const was = zoomed?.style.zoom ?? "";
              if (zoomed) zoomed.style.zoom = "1";
              try { return await elementToPdfBlob(docRef.current!, { width: QUOTE_DOC_WIDTH }); }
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
export function QuoteView({ shop, rows, d, j, itemRates, nameFallback = "", onEdit, onSent }: {
  shop: ShopProfile; rows: QuoteFormRow[]; d: QuoteDefaults; j: QuoteJob;
  itemRates?: Record<string, number>; nameFallback?: string; onEdit: () => void; onSent?: () => void;
}) {
  const totals = quoteTotals({ lines: rows, rates: itemRates ?? d.rates, extras: j.extras, discount: j.discount, gst: d.gst });
  return (
    <div className="card p-5">
      <QuotePaper shop={shop} rows={rows} totals={totals} j={j} d={d} nameFallback={nameFallback} onSent={onSent}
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
function ShopCard({ shop, onChange }: { shop: ShopProfile; onChange: (s: ShopProfile) => void }) {
  const [open, setOpen] = useState(!shop.name.trim());
  const set = (k: "name" | "phone" | "gstin" | "address", v: string) => onChange({ ...shop, [k]: v });
  const field = (k: "name" | "phone" | "gstin" | "address", label: string, ph: string, mode?: "tel" | "text") => (
    <label className="flex min-w-0 flex-1 flex-col gap-1 text-xs font-semibold" style={{ color: "var(--ink-3)" }}>
      {label}
      <input value={shop[k] ?? ""} onChange={(e) => set(k, k === "gstin" ? e.target.value.toUpperCase().slice(0, 15) : e.target.value)}
        placeholder={ph} inputMode={mode} autoCapitalize={k === "gstin" ? "characters" : "words"}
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
          {[shop.phone, shop.gstin && `GSTIN ${shop.gstin}`, shop.address].filter(Boolean).join(" · ") || "Add mobile and address"}
        </span>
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
          {field("gstin", "GSTIN", "Optional")}
        </div>
        {field("address", "Address", "Shop address, city")}
      </div>
      {shop.name.trim() && (
        <button type="button" onClick={() => setOpen(false)} className="btn-ghost mt-3 w-full py-2.5 text-sm font-bold">Done</button>
      )}
    </div>
  );
}
