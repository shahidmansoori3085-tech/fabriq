/** Quotation sums (founder 2026-11-29): sq ft × rate, extras, discount, GST, words. */
import { amountInWords, quickPricing, quoteTotals, sqftOf, type QuickItem } from "../../lib/quote";

let fails = 0;
const check = (ok: boolean, msg: string) => { if (!ok) { fails++; console.error("FAIL", msg); } };
const FT = 304800;

check(sqftOf({ width: 4 * FT, height: 5 * FT }) === 20, "4 × 5 ft = 20 sq ft");
check(sqftOf({ width: 4.5 * FT, height: 3 * FT }) === 13.5, "4'6\" × 3 ft = 13.5 sq ft");

const base = {
  lines: [
    { id: "W1", kind: "Domal", qty: 2, sqft: 20 },
    { id: "W2", kind: "Normal Sliding", qty: 1, sqft: 12 },
  ],
  rates: { Domal: 500, "Normal Sliding": 350 },
  extras: [{ name: "Fitting", amount: 1000 }, { name: "Transport", amount: 0 }],
  discount: { kind: "₹" as const, value: 0 },
  gst: false,
};
const t = quoteTotals(base);
check(t.windows === 2 * 20 * 500 + 12 * 350, `windows ${t.windows}`);
check(t.subtotal === 25200 && t.grand === 25200, `subtotal ${t.subtotal}`);
check(t.totalSqft === 52, `area ${t.totalSqft}`);
check(t.missing.length === 0, "all rates given");

const g = quoteTotals({ ...base, discount: { kind: "%", value: 10 }, gst: true });
check(g.discount === 2520 && g.taxable === 22680, `10% discount ${g.discount}`);
check(g.gst === 4082.4 && g.grand === 26762, `GST ${g.gst}, grand ${g.grand}`);

const big = quoteTotals({ ...base, discount: { kind: "₹", value: 999999 } });
check(big.grand === 0, "a discount never takes the total below zero");

const miss = quoteTotals({ ...base, rates: { Domal: 500 } });
check(miss.missing.join() === "Normal Sliding", "a kind without a rate is reported");

check(amountInWords(125700) === "One Lakh Twenty Five Thousand Seven Hundred Rupees Only", amountInWords(125700));
check(amountInWords(10000000) === "One Crore Rupees Only", "one crore");

// each quick item at its own typed rate; an old item without one takes the shop rate of its kind
{
  const a: QuickItem = { id: "a", type: "window", series: "Domal", tracks: 2, w: 4 * FT, h: 5 * FT, qty: 1, rate: 500 };
  const b: QuickItem = { ...a, id: "b", rate: 450 };
  const c: QuickItem = { ...a, id: "c", rate: undefined };
  const t = quoteTotals({ ...quickPricing([a, b, c], { "Domal Window": 400 }), extras: [], discount: { kind: "₹", value: 0 }, gst: false });
  check(t.windows === 20 * 500 + 20 * 450 + 20 * 400, `own rates ${t.windows}`);
  const m = quoteTotals({ ...quickPricing([c], {}), extras: [], discount: { kind: "₹", value: 0 }, gst: false });
  check(m.missing.join() === "c", "an item with no rate is reported");
}

if (fails) process.exit(1);
console.log("quotation: sq ft × rate, extras, discount, GST and words ✓");
