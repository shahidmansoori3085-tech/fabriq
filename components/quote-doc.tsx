/**
 * The quotation the customer gets — on screen and, as the same pixels, in the
 * PDF sent on WhatsApp. Laid out like a proper business quotation (founder
 * 2026-11-29: "professional, everything clear — item, size, rate — nothing
 * cluttered, nothing unnecessary"): shop on top, who it is for, one clean table
 * (Item · Size · Qty · Area · Rate · Amount), the totals, then terms.
 * Always drawn 760 px wide (the PDF width); the phone preview scales it down.
 * Fixed light colours so it prints the same in any phone theme.
 */
import type { CSSProperties, ReactNode } from "react";
import type { ShopProfile } from "@/lib/shop";
import { amountInWords, GST_PCT, inr, unitShort, type Extra, type QuoteTotals, type Unit } from "@/lib/quote";

export interface QuoteRow {
  id: string;
  name: string;
  detail: string;
  size: string;
  drawing?: ReactNode;
  /** what the rate is per (none = sq ft) */
  unit?: Unit;
}

/**
 * Sizes of the same item together (founder 2026-11-30: "one window has many sizes —
 * every size makes a new item and a new drawing"): rows with the same name and
 * detail become one item with one drawing and its sizes under it, in the order
 * the item first appears. `index` is each row's place in the input (and in the totals).
 */
export function groupRows<T extends QuoteRow>(rows: T[]): { key: string; rows: { row: T; index: number }[] }[] {
  const groups = new Map<string, { row: T; index: number }[]>();
  rows.forEach((row, index) => {
    const key = `${row.name}|${row.detail}`;
    const g = groups.get(key);
    if (g) g.push({ row, index }); else groups.set(key, [{ row, index }]);
  });
  return [...groups.entries()].map(([key, rs]) => ({ key, rows: rs }));
}

export const QUOTE_DOC_WIDTH = 760;

const INK = "#111827";
const BODY = "#374151";
const MUT = "#6b7280";
const LINE = "#e5e7eb";
const HEAD = "#f3f4f6";
const ACCENT = "#c2410c";
const num: CSSProperties = { fontVariantNumeric: "tabular-nums", whiteSpace: "nowrap", textAlign: "right" };
const sq = (n: number) => (Math.round(n * 100) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
const cap: CSSProperties = { fontSize: 10.5, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: MUT };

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
  const groups = groupRows(rows);
  const th: CSSProperties = { ...cap, padding: "9px 10px", background: HEAD, borderBottom: `1px solid ${LINE}`, textAlign: "left" };
  const td: CSSProperties = { padding: "11px 10px", borderBottom: `1px solid ${LINE}`, fontSize: 13.5, color: BODY, verticalAlign: "middle" };
  const sumLine = (label: string, value: string, tone?: string) => (
    <tr>
      <td style={{ padding: "5px 0", fontSize: 13.5, color: MUT }}>{label}</td>
      <td style={{ padding: "5px 0", fontSize: 13.5, color: tone ?? INK, ...num }}>{value}</td>
    </tr>
  );
  const termList = terms.split("\n").map((t) => t.trim()).filter(Boolean);

  return (
    <div style={{ width: QUOTE_DOC_WIDTH, background: "#fff", color: INK, padding: "34px 38px 30px", boxSizing: "border-box",
      fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif", lineHeight: 1.45 }}>

      {/* shop and quotation number */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 24 }}>
        <div style={{ minWidth: 0 }}>
          {/* the shop is the letterhead; with no name yet the page carries the word QUOTATION once, on the right */}
          {shop.name && <div style={{ fontSize: 24, fontWeight: 800, lineHeight: 1.2 }}>{shop.name}</div>}
          {shop.tagline && <div style={{ fontSize: 12.5, color: BODY, marginTop: 2 }}>{shop.tagline}</div>}
          <div style={{ fontSize: 12.5, color: MUT, marginTop: 4 }}>
            {shop.address && <div>{shop.address}</div>}
            {(shop.phone || shop.gstin) && <div>{[shop.phone && `Mobile: ${shop.phone}`, shop.gstin && `GSTIN: ${shop.gstin}`].filter(Boolean).join("   ·   ")}</div>}
          </div>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: "0.12em", color: ACCENT }}>QUOTATION</div>
          <table style={{ marginTop: 6, marginLeft: "auto", borderCollapse: "collapse", fontSize: 12.5 }}>
            <tbody>
              <tr><td style={{ color: MUT, paddingRight: 10 }}>Quotation no.</td><td style={{ fontWeight: 700, ...num }}>{no}</td></tr>
              <tr><td style={{ color: MUT, paddingRight: 10 }}>Date</td><td style={{ fontWeight: 700, ...num }}>{date}</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ height: 2, background: INK, margin: "18px 0 16px" }} />

      {/* who it is for — left out until there is a name, a mobile or a site */}
      {(customer || phone || site) && <div style={{ display: "flex", gap: 24 }}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={cap}>Quotation for</div>
          {customer && <div style={{ fontSize: 16, fontWeight: 700, marginTop: 3 }}>{customer}</div>}
          {phone && <div style={{ fontSize: 13, color: BODY }}>Mobile: {phone}</div>}
        </div>
        {site && (
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={cap}>Site</div>
            <div style={{ fontSize: 13.5, color: BODY, marginTop: 3 }}>{site}</div>
          </div>
        )}
      </div>}

      {/* the items */}
      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 20, border: `1px solid ${LINE}` }}>
        <thead>
          <tr>
            <th style={{ ...th, width: 28 }}>#</th>
            <th style={th}>Item</th>
            <th style={{ ...th, width: 108 }}>Size</th>
            <th style={{ ...th, width: 40, textAlign: "right" }}>Qty</th>
            <th style={{ ...th, width: 84, textAlign: "right" }}>Quantity</th>
            <th style={{ ...th, width: 96, textAlign: "right" }}>Rate (₹)</th>
            <th style={{ ...th, width: 96, textAlign: "right" }}>Amount (₹)</th>
          </tr>
        </thead>
        <tbody>
          {/* one item, one drawing; its sizes one under the other */}
          {groups.map((g, gi) => g.rows.map(({ row: r, index }, si) => {
            const l = totals.lines[index];
            const last = si === g.rows.length - 1;
            // inside an item the sizes are parted by a faint line; items by the full line
            const cell: CSSProperties = { ...td, borderBottom: last ? `1px solid ${LINE}` : "1px dashed #eef0f3", paddingTop: si ? 7 : 11, paddingBottom: last ? 11 : 7 };
            return (
              <tr key={r.id}>
                {si === 0 && (
                  <>
                    <td rowSpan={g.rows.length} style={{ ...td, color: MUT, verticalAlign: "top" }}>{gi + 1}</td>
                    <td rowSpan={g.rows.length} style={{ ...td, verticalAlign: "top" }}>
                      <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                        {r.drawing && <div style={{ width: 40, flexShrink: 0 }}>{r.drawing}</div>}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, color: INK }}>{r.name}</div>
                          {r.detail && <div style={{ fontSize: 12, color: MUT }}>{r.detail}</div>}
                          {g.rows.length > 1 && <div style={{ fontSize: 11.5, color: MUT, marginTop: 2 }}>{g.rows.length} sizes</div>}
                        </div>
                      </div>
                    </td>
                  </>
                )}
                <td style={{ ...cell, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{r.size}</td>
                <td style={{ ...cell, ...num }}>{l.qty}</td>
                <td style={{ ...cell, ...num }}>{r.unit === "nos" ? `${l.qty} nos` : `${sq(l.sqft * l.qty)} ${unitShort(r.unit)}`}</td>
                <td style={{ ...cell, ...num }}>{l.rate ? <>{l.rate.toLocaleString("en-IN")}<span style={{ color: MUT, fontSize: 11 }}> /{unitShort(r.unit)}</span></> : "—"}</td>
                <td style={{ ...cell, ...num, fontWeight: 700, color: INK }}>{l.rate ? Math.round(l.amount).toLocaleString("en-IN") : "—"}</td>
              </tr>
            );
          }))}
          {shownExtras.map((e, i) => (
            <tr key={`x${i}`}>
              <td style={{ ...td, color: MUT }}>{groups.length + i + 1}</td>
              <td style={{ ...td, fontWeight: 700, color: INK }} colSpan={5}>{e.name || "Other charge"}</td>
              <td style={{ ...td, ...num, fontWeight: 700, color: INK }}>{Math.round(e.amount).toLocaleString("en-IN")}</td>
            </tr>
          ))}
        </tbody>
      </table>

      {/* totals */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 24, marginTop: 14 }}>
        <div style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: MUT, paddingTop: 6 }}>
          {totals.totalSqft > 0 && <>Total area: <b style={{ color: INK }}>{sq(totals.totalSqft)} sq ft</b></>}
        </div>
        <div style={{ width: 290 }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <tbody>
              {sumLine("Subtotal", inr(totals.subtotal))}
              {totals.discount > 0 && sumLine(`Discount${discountLabel}`, `− ${inr(totals.discount)}`, "#15803d")}
              {totals.gst > 0 && sumLine(`CGST ${GST_PCT / 2}%`, inr(totals.gst / 2))}
              {totals.gst > 0 && sumLine(`SGST ${GST_PCT / 2}%`, inr(totals.gst / 2))}
            </tbody>
          </table>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 6, padding: "10px 12px",
            background: HEAD, borderTop: `2px solid ${INK}`, borderRadius: 4 }}>
            <span style={{ fontSize: 13.5, fontWeight: 700, color: INK }}>Total</span>
            <span style={{ fontSize: 20, fontWeight: 800, color: INK, fontVariantNumeric: "tabular-nums" }}>{inr(totals.grand)}</span>
          </div>
          {!totals.gst && <div style={{ fontSize: 11.5, color: MUT, textAlign: "right", marginTop: 4 }}>GST extra, if applicable</div>}
        </div>
      </div>
      <div style={{ fontSize: 12.5, color: BODY, marginTop: 10 }}>
        <span style={{ color: MUT }}>Amount in words: </span><b>{amountInWords(totals.grand)}</b>
      </div>

      {/* what the rate covers, and the terms */}
      {(includes.length > 0 || termList.length > 0) && (
        <div style={{ marginTop: 22, paddingTop: 14, borderTop: `1px solid ${LINE}`, fontSize: 12.5, color: BODY }}>
          {includes.length > 0 && (
            <div><span style={{ fontWeight: 700, color: INK }}>Rate includes: </span>{includes.join(", ")}</div>
          )}
          {termList.length > 0 && (
            <div style={{ marginTop: includes.length ? 10 : 0 }}>
              <div style={{ fontWeight: 700, color: INK }}>Terms &amp; conditions</div>
              <ol style={{ margin: "4px 0 0", paddingLeft: 18 }}>
                {termList.map((t, i) => <li key={i} style={{ marginTop: 2 }}>{t}</li>)}
              </ol>
            </div>
          )}
        </div>
      )}

      {/* sign-off */}
      <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 40 }}>
        <div style={{ width: 200, textAlign: "center", fontSize: 12.5, color: BODY }}>
          <div style={{ borderTop: `1px solid ${BODY}`, paddingTop: 5 }}>{shop.name ? `For ${shop.name}` : "Authorised signature"}</div>
        </div>
      </div>
    </div>
  );
}

/** The quotation as it will print, shrunk to fit a phone-width box (CSS zoom, so the
 *  layout shrinks too). The PDF is made with the zoom taken off for a moment. */
export function QuoteDocFit({ width, children }: { width: number; children: ReactNode }) {
  const k = width > 0 ? Math.min(1, width / QUOTE_DOC_WIDTH) : 1;
  return (
    <div data-quote-zoom style={{ zoom: k, width: QUOTE_DOC_WIDTH, border: `1px solid ${LINE}`, borderRadius: 8, overflow: "hidden", background: "#fff" }}>
      {children}
    </div>
  );
}
