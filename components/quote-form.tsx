"use client";
/**
 * The quotation form — customer, rates, extra charges, discount, GST, what the
 * rate covers, terms — then the green Send button and the page the customer
 * gets. Used by the job's Quotation tab and by the stand-alone quotation maker.
 */
import { useRef, useState, type ReactNode } from "react";
import type { ShopProfile } from "@/lib/shop";
import { INCLUDE_CHOICES, inr, quoteTotals, type QuoteDefaults, type QuoteJob } from "@/lib/quote";
import { QuoteDoc, type QuoteRow } from "@/components/quote-doc";
import { SendOrder } from "@/components/send-order";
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

export function QuoteForm({ shop, rows, d, setD, j, setJ, items, rates = true, nameFallback = "" }: {
  shop: ShopProfile;
  rows: QuoteFormRow[];
  d: QuoteDefaults;
  setD: (f: (p: QuoteDefaults) => QuoteDefaults) => void;
  j: QuoteJob;
  setJ: (f: (p: QuoteJob) => QuoteJob) => void;
  /** the windows section, when the page draws its own (the quotation maker) */
  items?: ReactNode;
  /** show the "rate per sq ft" card with one rate per kind */
  rates?: boolean;
  nameFallback?: string;
}) {
  const docRef = useRef<HTMLDivElement>(null);
  const kinds = [...new Set(rows.map((r) => r.kind))];
  const totals = quoteTotals({ lines: rows, rates: d.rates, extras: j.extras, discount: j.discount, gst: d.gst });
  const date = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });
  const setExtra = (i: number, patch: Partial<{ name: string; amount: number }>) =>
    setJ((p) => ({ ...p, extras: p.extras.map((e, k) => (k === i ? { ...e, ...patch } : e)) }));
  const field = (k: "customer" | "phone" | "site", label: string, ph: string, mode?: "tel") => (
    <label className="flex flex-col gap-1 text-xs font-semibold" style={{ color: "var(--ink-2)" }}>
      {label}
      <input value={j[k]} onChange={(e) => setJ((p) => ({ ...p, [k]: e.target.value }))} placeholder={ph} inputMode={mode}
        className="dim-input w-full px-3 py-2.5 text-base font-normal" />
    </label>
  );
  const head = (t: string, sub?: string) => (
    <div className="mb-2">
      <div className="text-sm font-bold">{t}</div>
      {sub && <div className="text-xs" style={{ color: "var(--ink-3)" }}>{sub}</div>}
    </div>
  );
  const url = typeof window !== "undefined" ? window.location.origin : "";
  const waText = [
    `*Quotation ${j.no}*${shop.name ? ` — ${shop.name}` : ""}`,
    ...(j.customer ? [`For: ${j.customer}`] : []),
    `${rows.reduce((a, r) => a + r.qty, 0)} pcs · ${sqText(totals.totalSqft)} sq ft`,
    `*Total: ${inr(totals.grand)}*`,
    ...(url ? ["", `_Made with FabriQ — ${url}_`] : []),
  ].join("\n");

  return (
    <div className="flex flex-col gap-3">
      {!shop.name && (
        <p className="card p-3 text-sm" style={{ borderColor: "var(--accent)" }}>
          Add your shop name and mobile in <b>Settings</b> (⚙ on the first screen). They print on top of the quotation.
        </p>
      )}
      <div className="card p-4">
        {head("Customer")}
        <div className="flex flex-col gap-3">
          {field("customer", "Name", "e.g. Sharma ji")}
          {field("phone", "Mobile", "Optional", "tel")}
          {field("site", "Site address", "Optional")}
        </div>
      </div>

      {items}

      {rates && rows.length > 0 && (
        <div className="card p-4">
          {head("Rate per sq ft", "Saved for your next jobs.")}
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
            {rows.map((r, i) => {
              const l = totals.lines[i];
              return (
                <div key={r.id} className="flex items-center gap-3 py-2 text-sm" style={{ borderTop: "1px solid var(--line)" }}>
                  <span className="w-14 shrink-0">{r.drawing}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold leading-tight">{r.name}</span>
                    <span className="block text-xs tabnum" style={{ color: "var(--ink-3)" }}>
                      {r.size} · {l.qty} pc · {sqText(l.sqft * l.qty)} sq ft
                    </span>
                  </span>
                  <span className="shrink-0 font-bold tabnum">{l.rate ? inr(l.amount) : "—"}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {rows.length > 0 && (<>
        <div className="card p-4">
          {head("Extra charges", "Fitting, transport, hardware — anything not in the rate.")}
          <div className="flex flex-col gap-2">
            {j.extras.map((e, i) => (
              <div key={i} className="flex items-center gap-2">
                <input aria-label="Charge name" value={e.name} onChange={(ev) => setExtra(i, { name: ev.target.value })} placeholder="Name"
                  className="dim-input min-w-0 flex-1 px-3 py-2 text-base" />
                <span className="text-sm" style={{ color: "var(--ink-3)" }}>₹</span>
                <NumBox label={`Amount for ${e.name || "charge"}`} value={e.amount} onChange={(n) => setExtra(i, { amount: n })} placeholder="0" />
                <button type="button" aria-label={`Remove ${e.name || "charge"}`} className="px-1 text-xl leading-none" style={{ color: "var(--ink-3)" }}
                  onClick={() => setJ((p) => ({ ...p, extras: p.extras.filter((_, k) => k !== i) }))}>×</button>
              </div>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {["Fitting", "Transport", "Hardware", "Other"].filter((n) => n === "Other" || !j.extras.some((e) => e.name === n)).map((n) => (
              <button key={n} type="button" className="chip px-3 py-1.5 text-sm font-semibold"
                onClick={() => setJ((p) => ({ ...p, extras: [...p.extras, { name: n === "Other" ? "" : n, amount: 0 }] }))}>+ {n}</button>
            ))}
          </div>
        </div>

        <div className="card p-4">
          {head("Discount and GST")}
          <div className="flex items-center gap-2">
            <span className="min-w-0 flex-1 text-sm font-semibold">Discount</span>
            <div className="flex rounded-full p-0.5" style={{ background: "var(--surface-3)" }}>
              {(["₹", "%"] as const).map((k) => (
                <button key={k} type="button" aria-pressed={j.discount.kind === k} className="rounded-full px-3 py-1 text-sm font-bold"
                  style={j.discount.kind === k ? { background: "var(--surface)" } : { color: "var(--ink-3)" }}
                  onClick={() => setJ((p) => ({ ...p, discount: { ...p.discount, kind: k } }))}>{k}</button>
              ))}
            </div>
            <NumBox label="Discount" value={j.discount.value} placeholder="0"
              onChange={(n) => setJ((p) => ({ ...p, discount: { ...p.discount, value: n } }))} />
          </div>
          <label className="mt-3 flex items-center gap-3 text-sm font-semibold">
            <input type="checkbox" checked={d.gst} onChange={(e) => setD((p) => ({ ...p, gst: e.target.checked }))} className="h-5 w-5 accent-[var(--accent)]" />
            <span className="flex-1">Add GST 18%</span>
            {d.gst && <span className="tabnum">{inr(totals.gst)}</span>}
          </label>
          <div className="mt-3 flex items-baseline justify-between pt-3" style={{ borderTop: "1px solid var(--line)" }}>
            <span className="text-sm font-bold">Total</span>
            <span className="text-xl font-extrabold tabnum">{inr(totals.grand)}</span>
          </div>
        </div>

        <div className="card p-4">
          {head("Rate includes", "Printed so the customer knows what the rate covers.")}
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
          <label className="mt-4 flex flex-col gap-1 text-xs font-semibold" style={{ color: "var(--ink-2)" }}>
            Terms · one per line
            <textarea value={d.terms} rows={4} onChange={(e) => setD((p) => ({ ...p, terms: e.target.value }))}
              className="dim-input w-full px-3 py-2 text-sm font-normal leading-snug" />
          </label>
        </div>

        {totals.missing.length > 0
          ? <p className="card p-3 text-center text-sm font-semibold" style={{ color: "var(--bad)" }}>Add the rate for {totals.missing.join(", ")} to send the quotation.</p>
          : <SendOrder label="Send quotation" sub={`${j.no} · ${inr(totals.grand)}`}
              filename={pdfFile(j.customer || nameFallback)} text={waText}
              build={() => elementToPdfBlob(docRef.current!, { width: 760 })} />}

        <div className="mt-1 text-xs font-semibold" style={{ color: "var(--ink-3)" }}>The customer gets this</div>
        <div ref={docRef}>
          <QuoteDoc shop={shop} no={j.no} date={date} customer={j.customer} phone={j.phone} site={j.site}
            rows={rows} totals={totals} extras={j.extras}
            discountLabel={j.discount.kind === "%" && j.discount.value ? ` ${j.discount.value}%` : ""}
            includes={d.includes} terms={d.terms} />
        </div>
      </>)}
    </div>
  );
}
