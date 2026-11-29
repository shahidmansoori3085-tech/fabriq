/**
 * The quotation as the customer sees it — on screen and, as the same pixels,
 * in the PDF sent on WhatsApp. Premium and plain (founder 2026-11-29: "premium,
 * simple, clean, easy to understand"): the shop on top, each window as one
 * card — its drawing, size, sq ft × rate and amount — then one clear total.
 * Fixed light colours so it prints the same in any phone theme.
 */
import type { ReactNode } from "react";
import type { ShopProfile } from "@/lib/shop";
import { amountInWords, GST_PCT, inr, type Extra, type QuoteTotals } from "@/lib/quote";

export interface QuoteRow {
  id: string;
  name: string;
  detail: string;
  size: string;
  drawing?: ReactNode;
}

const INK = "#0f172a";   // near-black navy
const BODY = "#334155";
const MUT = "#64748b";
const LINE = "#e2e8f0";
const SOFT = "#f8fafc";
const GOLD = "#b7893a";  // one quiet accent
const num: React.CSSProperties = { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap" };
const sq = (n: number) => (Math.round(n * 100) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const label: React.CSSProperties = { fontSize: 10.5, fontWeight: 700, letterSpacing: "0.12em", color: MUT, textTransform: "uppercase" };

export function QuoteDoc({ shop, no, date, customer, phone, site, rows, totals, extras, discountLabel, includes, terms }: {
  shop: ShopProfile;
  no: string;
  date: string;
  customer: string;
  phone: string;
  site: string;
  rows: QuoteRow[];
  totals: QuoteTotals;
  extras: Extra[];
  discountLabel: string;
  includes: string[];
  terms: string;
}) {
  const shownExtras = extras.filter((e) => e.amount > 0);
  const line = (l: string, v: string, tone?: string) => (
    <div style={{ display: "flex", justifyContent: "space-between", gap: 16, padding: "5px 0", fontSize: 13.5, color: tone ?? BODY }}>
      <span>{l}</span><span style={{ ...num, fontWeight: 600 }}>{v}</span>
    </div>
  );

  return (
    <div style={{ background: "#fff", color: INK, border: `1px solid ${LINE}`, borderRadius: 14, overflow: "hidden",
      fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif", lineHeight: 1.45 }}>
      <div style={{ height: 5, background: `linear-gradient(90deg, ${INK}, ${GOLD})` }} />

      <div style={{ padding: "22px 22px 8px" }}>
        {/* shop */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
          <div style={{ minWidth: 0 }}>
            {shop.name && <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: "-0.01em", lineHeight: 1.15 }}>{shop.name}</div>}
            <div style={{ fontSize: 12.5, color: MUT, marginTop: 4 }}>
              {[shop.address, shop.phone && `Mob. ${shop.phone}`].filter(Boolean).join("  ·  ")}
              {shop.gstin && <div>GSTIN {shop.gstin}</div>}
            </div>
          </div>
          <div style={{ fontSize: 13, fontWeight: 800, letterSpacing: "0.22em", color: GOLD, paddingTop: 6 }}>QUOTATION</div>
        </div>

        {/* who it is for, which quotation */}
        <div style={{ display: "flex", gap: 12, marginTop: 18, padding: "12px 14px", background: SOFT, borderRadius: 10, flexWrap: "wrap" }}>
          <div style={{ flex: "1 1 180px", minWidth: 0 }}>
            <div style={label}>For</div>
            <div style={{ fontSize: 15.5, fontWeight: 700, marginTop: 2 }}>{customer || "—"}</div>
            {(phone || site) && <div style={{ fontSize: 12.5, color: MUT }}>{[phone, site].filter(Boolean).join("  ·  ")}</div>}
          </div>
          <div style={{ textAlign: "right", fontSize: 12.5, color: MUT, ...num }}>
            <div style={label}>No. {no}</div>
            <div style={{ marginTop: 4 }}>{date}</div>
          </div>
        </div>

        {/* one card per window */}
        <div style={{ marginTop: 18 }}>
          {rows.map((r, i) => {
            const l = totals.lines[i];
            return (
              <div key={r.id} style={{ display: "flex", gap: 14, alignItems: "center", padding: "12px 0", borderBottom: `1px solid ${LINE}` }}>
                {r.drawing && <div style={{ flexShrink: 0, width: 60 }}>{r.drawing}</div>}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 15, fontWeight: 700 }}>{r.name}</div>
                  {r.detail && <div style={{ fontSize: 12.5, color: MUT }}>{r.detail}</div>}
                  <div style={{ fontSize: 13, color: BODY, marginTop: 3, ...num, whiteSpace: "normal" }}>
                    <b style={{ color: INK }}>{r.size}</b>
                    {l.qty > 1 && <> &nbsp;×&nbsp; {l.qty} pcs</>}
                    <span style={{ color: MUT }}> &nbsp;·&nbsp; {sq(l.sqft * l.qty)} sq ft{l.rate ? ` × ${inr(l.rate)}` : ""}</span>
                  </div>
                </div>
                <div style={{ fontSize: 16, fontWeight: 800, ...num }}>{l.rate ? inr(l.amount) : "—"}</div>
              </div>
            );
          })}
          {shownExtras.map((e, i) => (
            <div key={`x${i}`} style={{ display: "flex", justifyContent: "space-between", gap: 14, padding: "11px 0", borderBottom: `1px solid ${LINE}` }}>
              <span style={{ fontSize: 14, fontWeight: 600 }}>{e.name || "Other"}</span>
              <span style={{ fontSize: 15, fontWeight: 700, ...num }}>{inr(e.amount)}</span>
            </div>
          ))}
        </div>

        {/* totals */}
        <div style={{ marginTop: 12, marginLeft: "auto", maxWidth: 340 }}>
          {line(`Total area`, `${sq(totals.totalSqft)} sq ft`, MUT)}
          {(totals.discount > 0 || totals.gst > 0) && line("Subtotal", inr(totals.subtotal))}
          {totals.discount > 0 && line(`Discount${discountLabel}`, `− ${inr(totals.discount)}`, "#15803d")}
          {totals.gst > 0 && line(`GST ${GST_PCT}% (CGST ${GST_PCT / 2}% + SGST ${GST_PCT / 2}%)`, inr(totals.gst))}
        </div>
        <div style={{ marginTop: 10, background: INK, color: "#fff", borderRadius: 12, padding: "14px 18px",
          display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", color: "#cbd5e1" }}>TOTAL AMOUNT</div>
            <div style={{ fontSize: 11.5, color: "#94a3b8", marginTop: 2 }}>{amountInWords(totals.grand)}</div>
          </div>
          <div style={{ fontSize: 26, fontWeight: 800, color: "#fff", ...num }}>{inr(totals.grand)}</div>
        </div>

        {/* what the rate covers */}
        {(includes.length > 0 || !totals.gst) && (
          <div style={{ marginTop: 16, display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center", fontSize: 12.5 }}>
            {includes.length > 0 && <span style={{ color: MUT, marginRight: 2 }}>Rate includes</span>}
            {includes.map((n) => (
              <span key={n} style={{ border: `1px solid ${LINE}`, borderRadius: 999, padding: "2px 10px", color: BODY }}>✓ {n}</span>
            ))}
            {!totals.gst && <span style={{ color: MUT, marginLeft: includes.length ? 6 : 0 }}>GST extra, if applicable</span>}
          </div>
        )}

        {/* terms */}
        {terms.trim() && (
          <div style={{ marginTop: 16, paddingTop: 12, borderTop: `1px solid ${LINE}` }}>
            <div style={label}>Terms</div>
            <ul style={{ margin: "6px 0 0", paddingLeft: 16, color: MUT, fontSize: 12 }}>
              {terms.split("\n").map((t) => t.trim()).filter(Boolean).map((t, i) => <li key={i} style={{ marginTop: 2 }}>{t}</li>)}
            </ul>
          </div>
        )}

        <div style={{ margin: "26px 0 14px", display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 16 }}>
          <div style={{ fontSize: 13, color: BODY }}>Thank you for your enquiry.</div>
          <div style={{ textAlign: "center", fontSize: 12, color: MUT }}>
            <div style={{ width: 160, borderTop: `1px solid ${BODY}`, paddingTop: 4 }}>{shop.name ? `For ${shop.name}` : "Signature"}</div>
          </div>
        </div>
      </div>
    </div>
  );
}
