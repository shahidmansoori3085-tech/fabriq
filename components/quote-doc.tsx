/**
 * The quotation the customer gets — on screen and, as the same pixels, in the
 * PDF sent on WhatsApp. Two kinds (founder 2026-12-27: "GST quotation and without
 * GST, like a big software's, everything on it, but simple"):
 *  - GST: GSTINs, place of supply, HSN/SAC on every item, taxable value, CGST + SGST
 *    (or IGST for a site in another state), round off.
 *  - without GST: the same page with no tax words on it at all, and it says so once.
 * One order on both, the way a customer reads it: who, what, how much, how to pay,
 * what is covered, sign. Anything not filled in leaves no empty space.
 * Always drawn 760 px wide (the PDF width); the phone preview scales it down.
 * Fixed light colours so it prints the same in any phone theme.
 */
import type { CSSProperties, ReactNode } from "react";
import QRCode from "qrcode";
import type { ShopProfile } from "@/lib/shop";
import { advanceSplit, amountInWords, GST_PCT, inr, inr2, unitShort, type Extra, type QuoteTotals, type Unit } from "@/lib/quote";
import { cleanGstin, gstinState, stateName, stateTaxName } from "@/lib/gst";

export interface QuoteRow {
  id: string;
  name: string;
  detail: string;
  /** what it is made of, when the shop wrote it for this item */
  note?: string;
  /** HSN / SAC, on a GST quotation */
  code?: string;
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
    const key = `${row.name}|${row.detail}|${row.note ?? ""}`;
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

/** Scan-to-pay code, drawn as one vector path so the PDF keeps it sharp. */
function UpiCode({ upi, name, size }: { upi: string; name: string; size: number }) {
  const { size: n, data } = QRCode.create(`upi://pay?pa=${upi}&pn=${encodeURIComponent(name)}&cu=INR`, { errorCorrectionLevel: "M" }).modules;
  let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (data[y * n + x]) d += `M${x} ${y}h1v1h-1z`;
  return <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} width={size} height={size} role="img" aria-label="UPI code" shapeRendering="crispEdges" style={{ display: "block" }}><rect x={-2} y={-2} width={n + 4} height={n + 4} fill="#fff" /><path d={d} fill={INK} /></svg>;
}
export const upiOk = (v?: string) => /^[\w.-]{2,}@[a-zA-Z][\w.]+$/.test((v ?? "").trim());

export interface QuoteDocProps {
  shop: ShopProfile;
  /** a GST quotation, or one without GST */
  gst: boolean;
  no: string;
  date: string;
  validTill?: string;
  customer: string;
  phone: string;
  site: string;
  custGstin?: string;
  /** GST state code of the site; none = the shop's own */
  siteState?: string;
  rows: QuoteRow[];
  totals: QuoteTotals;
  extras: Extra[];
  /** HSN / SAC of the extra charges */
  extraCode?: string;
  discountLabel: string;
  /** glass, colour, hardware: [label, value] */
  spec: [string, string][];
  includes: string[];
  excludes: string[];
  advance: number;
  /** when the balance is due: on fitting, or on delivery */
  balanceOn: string;
  delivery?: string;
  terms: string;
}

export function QuoteDoc({ shop, gst, no, date, validTill, customer, phone, site, custGstin, siteState, rows, totals, extras, extraCode, discountLabel, spec, includes, excludes, advance, balanceOn, delivery, terms }: QuoteDocProps) {
  const shownExtras = extras.filter((e) => e.amount > 0);
  const groups = groupRows(rows);
  const cols = gst ? 8 : 7;
  const th: CSSProperties = { ...cap, padding: "9px 8px", background: HEAD, borderBottom: `1px solid ${LINE}`, textAlign: "left", whiteSpace: "nowrap" };
  const td: CSSProperties = { padding: "11px 8px", borderBottom: `1px solid ${LINE}`, fontSize: 13.5, color: BODY, verticalAlign: "middle" };
  const sumLine = (label: string, value: string, tone?: string, strong?: boolean) => (
    <tr>
      <td style={{ padding: "4px 0", fontSize: 13.5, color: strong ? INK : MUT, fontWeight: strong ? 700 : 400 }}>{label}</td>
      <td style={{ padding: "4px 0", fontSize: 13.5, color: tone ?? INK, fontWeight: strong ? 700 : 400, ...num }}>{value}</td>
    </tr>
  );
  const metaLine = (label: string, value: string) => (
    <tr><td style={{ color: MUT, paddingRight: 12, textAlign: "right" }}>{label}</td><td style={{ fontWeight: 700, ...num }}>{value}</td></tr>
  );
  const termList = terms.split("\n").map((t) => t.trim()).filter(Boolean);
  const ownState = gstinState(shop.gstin);
  const place = siteState || ownState;
  const inter = totals.taxes.length === 1;
  const pcs = totals.lines.reduce((a, l) => a + l.qty, 0);
  const pay = advanceSplit(totals.grand, advance);
  const bank = shop.bank ?? {};
  const upi = upiOk(bank.upi) ? bank.upi!.trim() : "";
  const bankLines = ([["Name", bank.account || upi ? bank.holder || shop.name : ""], ["Bank", bank.bankName], ["Account no.", bank.account], ["IFSC", bank.ifsc], ["UPI", upi]] as [string, string | undefined][]).filter(([, v]) => v?.trim());
  const hasBank = !!(bank.account?.trim() || upi);
  const box: CSSProperties = { border: `1px solid ${LINE}`, borderRadius: 4, padding: "11px 13px", fontSize: 12.5, color: BODY, boxSizing: "border-box" };
  const money = gst ? inr2 : inr;
  /** money in the table: to the paisa on a GST quotation, so the lines add up to the taxable value */
  const amt = (n: number) => (gst ? n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : Math.round(n).toLocaleString("en-IN"));

  return (
    <div style={{ width: QUOTE_DOC_WIDTH, background: "#fff", color: INK, padding: "26px 38px 18px", boxSizing: "border-box",
      fontFamily: "system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif", lineHeight: 1.45 }}>

      {/* shop and quotation number */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 24 }}>
        <div style={{ minWidth: 0 }}>
          {/* the shop is the letterhead; with no name yet the page carries the word QUOTATION once, on the right */}
          {shop.name && <div style={{ fontSize: 25, fontWeight: 800, lineHeight: 1.2 }}>{shop.name}</div>}
          {shop.tagline && <div style={{ fontSize: 12.5, color: BODY, marginTop: 2 }}>{shop.tagline}</div>}
          <div style={{ fontSize: 12.5, color: MUT, marginTop: 5 }}>
            {shop.address && <div>{shop.address}</div>}
            {shop.phone && <div>Mobile: {shop.phone}</div>}
            {gst && shop.gstin && <div style={{ color: INK, fontWeight: 700, marginTop: 2 }}>GSTIN: {cleanGstin(shop.gstin)}{ownState && <span style={{ color: MUT, fontWeight: 400 }}> · {stateName(ownState)} ({ownState})</span>}</div>}
          </div>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div style={{ fontSize: 20, fontWeight: 800, letterSpacing: "0.1em", color: ACCENT }}>{gst ? "GST QUOTATION" : "QUOTATION"}</div>
          <table style={{ marginTop: 6, marginLeft: "auto", borderCollapse: "collapse", fontSize: 12.5 }}>
            <tbody>
              {metaLine("Quotation no.", no)}
              {metaLine("Date", date)}
              {validTill && metaLine("Valid till", validTill)}
            </tbody>
          </table>
        </div>
      </div>

      <div style={{ height: 2, background: INK, margin: "16px 0 14px" }} />

      {/* who it is for — left out until there is a name, a mobile or a site */}
      {(customer || phone || site || (gst && (custGstin || place)) || delivery) && <div style={{ display: "flex", gap: 24 }}>
        {(customer || phone || (gst && custGstin)) && <div style={{ flex: 1, minWidth: 0 }}>
          <div style={cap}>Quotation for</div>
          {customer && <div style={{ fontSize: 16, fontWeight: 700, marginTop: 3 }}>{customer}</div>}
          {phone && <div style={{ fontSize: 13, color: BODY }}>Mobile: {phone}</div>}
          {gst && custGstin && <div style={{ fontSize: 13, color: BODY }}>GSTIN: {cleanGstin(custGstin)}</div>}
        </div>}
        {(site || (gst && place) || delivery) && <div style={{ flex: 1, minWidth: 0, fontSize: 13, color: BODY }}>
          <div style={cap}>{site ? "Site" : "Details"}</div>
          {site && <div style={{ fontSize: 13.5, marginTop: 3 }}>{site}</div>}
          {gst && place && <div style={{ marginTop: site ? 0 : 3 }}>Place of supply: {stateName(place)} ({place})</div>}
          {delivery && <div style={{ marginTop: site || (gst && place) ? 0 : 3 }}>Completion: {delivery}</div>}
        </div>}
      </div>}

      {/* the items */}
      <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 18, border: `1px solid ${LINE}` }}>
        <thead>
          <tr>
            <th style={{ ...th, width: 20 }}>#</th>
            <th style={th}>Item</th>
            {gst && <th style={{ ...th, width: 58 }}>HSN/SAC</th>}
            <th style={{ ...th, width: 104 }}>Size</th>
            <th style={{ ...th, width: 30, textAlign: "right" }}>Pcs</th>
            <th style={{ ...th, width: 78, textAlign: "right" }}>{rows.every((r) => (r.unit ?? "sqft") === "sqft") ? "Area" : "Quantity"}</th>
            <th style={{ ...th, width: 88, textAlign: "right" }}>Rate (₹)</th>
            <th style={{ ...th, width: 86, textAlign: "right" }}>Amount (₹)</th>
          </tr>
        </thead>
        <tbody>
          {/* one item, one drawing; its sizes one under the other */}
          {groups.map((g, gi) => g.rows.map(({ row: r, index }, si) => {
            const l = totals.lines[index];
            const last = si === g.rows.length - 1;
            // inside an item the sizes are parted by a faint line; items by the full line
            const cell: CSSProperties = { ...td, verticalAlign: "top", borderBottom: last ? `1px solid ${LINE}` : "1px dashed #eef0f3", paddingTop: si ? 7 : 11, paddingBottom: last ? 11 : 7 };
            return (
              // a page may end above an item, so its drawing and sizes stay together
              <tr key={r.id} data-pdf-break={gi > 0 && si === 0 ? "" : undefined}>
                {si === 0 && (
                  <>
                    <td rowSpan={g.rows.length} style={{ ...td, color: MUT, verticalAlign: "top" }}>{gi + 1}</td>
                    <td rowSpan={g.rows.length} style={{ ...td, verticalAlign: "top" }}>
                      <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                        {r.drawing && <div style={{ width: 48, flexShrink: 0 }}>{r.drawing}</div>}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontWeight: 700, color: INK }}>{r.name}</div>
                          {r.detail && <div style={{ fontSize: 12, color: MUT }}>{r.detail}</div>}
                          {r.note && <div style={{ fontSize: 12, color: BODY }}>{r.note}</div>}
                          {g.rows.length > 1 && <div style={{ fontSize: 11.5, color: MUT, marginTop: 2 }}>{g.rows.length} sizes</div>}
                        </div>
                      </div>
                    </td>
                    {gst && <td rowSpan={g.rows.length} style={{ ...td, verticalAlign: "top", fontVariantNumeric: "tabular-nums" }}>{r.code || "—"}</td>}
                  </>
                )}
                <td style={{ ...cell, whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{r.size}</td>
                <td style={{ ...cell, ...num }}>{l.qty}</td>
                <td style={{ ...cell, ...num }}>{r.unit === "nos" ? `${l.qty} nos` : `${sq(l.sqft * l.qty)} ${unitShort(r.unit)}`}</td>
                <td style={{ ...cell, ...num }}>{l.rate ? <>{l.rate.toLocaleString("en-IN")}<span style={{ color: MUT, fontSize: 11 }}> /{unitShort(r.unit)}</span></> : "—"}</td>
                <td style={{ ...cell, ...num, fontWeight: 700, color: INK }}>{l.rate ? amt(l.amount) : "—"}</td>
              </tr>
            );
          }))}
          {shownExtras.map((e, i) => (
            <tr key={`x${i}`}>
              <td style={{ ...td, color: MUT }}>{groups.length + i + 1}</td>
              <td style={{ ...td, fontWeight: 700, color: INK }} colSpan={gst ? 1 : cols - 2}>{e.name || "Other charge"}</td>
              {gst && <td style={{ ...td, fontVariantNumeric: "tabular-nums" }}>{extraCode || "—"}</td>}
              {gst && <td style={td} colSpan={4} />}
              <td style={{ ...td, ...num, fontWeight: 700, color: INK }}>{amt(e.amount)}</td>
            </tr>
          ))}
          <tr>
            <td style={{ ...td, borderBottom: "none", background: HEAD, padding: "8px", fontSize: 12.5, color: MUT }} colSpan={cols - 1}>
              {pcs} {pcs === 1 ? "piece" : "pieces"}{totals.totalSqft > 0 && <> · Total area <b style={{ color: INK }}>{sq(totals.totalSqft)} sq ft</b></>}
            </td>
            <td style={{ ...td, borderBottom: "none", background: HEAD, padding: "8px", ...num, fontWeight: 700, color: INK }}>{amt(totals.subtotal)}</td>
          </tr>
        </tbody>
      </table>

      {/* what it is made of on the left, the money on the right */}
      <div data-pdf-break style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 28, marginTop: 16 }}>
        <div style={{ flex: 1, minWidth: 0, fontSize: 12.5, color: BODY }}>
          {spec.length > 0 && (
            <div style={{ marginBottom: 12 }}>
              <div style={{ ...cap, marginBottom: 4 }}>Material</div>
              <table style={{ borderCollapse: "collapse" }}><tbody>
                {spec.map(([k, v]) => <tr key={k}><td style={{ color: MUT, padding: "1px 14px 1px 0", verticalAlign: "top", whiteSpace: "nowrap" }}>{k}</td><td style={{ color: INK, fontWeight: 600, padding: "1px 0" }}>{v}</td></tr>)}
              </tbody></table>
            </div>
          )}
          {includes.length > 0 && <div><span style={{ fontWeight: 700, color: INK }}>Rate includes: </span>{includes.join(", ")}</div>}
          {excludes.length > 0 && <div style={{ marginTop: 3 }}><span style={{ fontWeight: 700, color: INK }}>Not included: </span>{excludes.join(", ")}</div>}
          <div style={{ marginTop: spec.length || includes.length || excludes.length ? 12 : 4 }}>
            <div style={{ color: MUT }}>Amount in words</div>
            <div style={{ fontWeight: 700, color: INK }}>{amountInWords(totals.grand)}</div>
          </div>
          {termList.length > 0 && (
            <div style={{ marginTop: 14 }}>
              <div style={{ fontWeight: 700, color: INK }}>Terms &amp; conditions</div>
              {termList.map((t, i) => <div key={i} style={{ display: "flex", gap: 6, marginTop: 2 }}><span style={{ color: MUT }}>{i + 1}.</span><span>{t}</span></div>)}
            </div>
          )}
        </div>
        <div style={{ width: 300, flexShrink: 0 }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <tbody>
              {totals.discount > 0 && sumLine("Subtotal", money(totals.subtotal))}
              {totals.discount > 0 && sumLine(`Discount${discountLabel}`, `− ${money(totals.discount)}`, "#15803d")}
              {gst && sumLine("Taxable value", inr2(totals.taxable), undefined, true)}
              {gst && inter && sumLine(`IGST ${GST_PCT}%`, inr2(totals.taxes[0]))}
              {gst && !inter && totals.taxes.length > 0 && sumLine(`CGST ${GST_PCT / 2}%`, inr2(totals.taxes[0]))}
              {gst && !inter && totals.taxes.length > 0 && sumLine(`${stateTaxName(place)} ${GST_PCT / 2}%`, inr2(totals.taxes[1]))}
              {gst && Math.abs(totals.roundOff) >= 0.005 && sumLine("Round off", `${totals.roundOff < 0 ? "− " : "+ "}${inr2(Math.abs(totals.roundOff))}`)}
            </tbody>
          </table>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 6, padding: "10px 12px", background: INK, borderRadius: 4 }}>
            <span style={{ fontSize: 13.5, fontWeight: 700, color: "#fff" }}>{gst ? "Total with GST" : "Total"}</span>
            <span style={{ fontSize: 20, fontWeight: 800, color: "#fff", fontVariantNumeric: "tabular-nums" }}>{inr(totals.grand)}</span>
          </div>
          {!gst && <div style={{ fontSize: 11.5, color: MUT, textAlign: "right", marginTop: 4 }}>GST is not included in this price.</div>}
          {pay && (
            <table style={{ width: "100%", borderCollapse: "collapse", marginTop: 8 }}>
              <tbody>
                {sumLine(`Advance with order (${advance}%)`, inr(pay.advance), undefined, true)}
                {pay.balance > 0 && sumLine(`Balance ${balanceOn}`, inr(pay.balance))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* how to pay, the customer's yes, and the shop */}
      <div data-pdf-break style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 20, marginTop: 20, fontSize: 12.5, color: BODY }}>
        {hasBank && (
          <div style={{ ...box, width: 326, flexShrink: 0, display: "flex", gap: 10, justifyContent: "space-between" }}>
            <div style={{ minWidth: 0 }}>
              <div style={{ ...cap, marginBottom: 4 }}>Pay to</div>
              {bankLines.map(([k, v]) => <div key={k} style={{ fontSize: 12, overflowWrap: "anywhere" }}><span style={{ color: MUT }}>{k}: </span><b style={{ color: INK }}>{v}</b></div>)}
            </div>
            {upi && <div style={{ flexShrink: 0, textAlign: "center" }}><UpiCode upi={upi} name={bank.holder || shop.name || "Shop"} size={92} /><div style={{ fontSize: 10, color: MUT }}>Scan to pay</div></div>}
          </div>
        )}
        <div style={{ width: hasBank ? 150 : 220, textAlign: "center", paddingTop: 56 }}>
          <div style={{ borderTop: `1px solid ${BODY}`, paddingTop: 5 }}>Customer signature</div>
        </div>
        <div style={{ width: hasBank ? 158 : 220, textAlign: "center" }}>
          <div style={{ minHeight: 56, fontWeight: 700, color: INK }}>{shop.name ? `For ${shop.name}` : ""}</div>
          <div style={{ borderTop: `1px solid ${BODY}`, paddingTop: 5 }}>Authorised signature</div>
        </div>
      </div>
      {gst && <div style={{ marginTop: 16, fontSize: 11, color: MUT, textAlign: "center" }}>This is a quotation, not a tax invoice.</div>}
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
