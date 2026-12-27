/** Quotation sums (founder 2026-11-29): sq ft × rate, extras, discount, GST, words. */
const mem = new Map<string, string>();
(globalThis as unknown as { localStorage: unknown }).localStorage = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
import { advanceSplit, amountInWords, asSent, dateOf, DEFAULT_TERMS, gstOf, keepGstOfOld, loadDefaults, loadJob, loadQuotes, newQuote, putQuote, quickPricing, quoteTotals, saveDefaults, settingsOf, settle, sqftOf, taxCode, type QuickItem, type SavedQuote } from "../../lib/quote";
import { gstinOk, gstinProblem, gstinState, isInterState, stateTaxName, STATES } from "../../lib/gst";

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

// the tax lines always add up to the total, to the paisa, in both kinds of GST
for (const taxable of [1, 99.99, 1234.57, 22680, 14900, 78999.31, 1000000.05]) for (const inter of [false, true]) {
  const x = quoteTotals({ lines: [{ id: "a", kind: "k", qty: 1, sqft: 1 }], rates: { k: taxable }, extras: [], discount: { kind: "₹", value: 0 }, gst: true, inter });
  const sum = x.taxable + x.taxes.reduce((a, n) => a + n, 0) + x.roundOff;
  check(Math.abs(sum - x.grand) < 0.001, `adds up ${taxable} ${inter}: ${sum} vs ${x.grand}`);
  check(Math.abs(x.roundOff) <= 0.5 && Number.isInteger(x.grand), `rounded to a rupee ${taxable}`);
  check(x.taxes.length === (inter ? 1 : 2) && (inter || x.taxes[0] === x.taxes[1]), `one IGST or two equal halves ${taxable}`);
}
check(t.taxes.length === 0 && t.gst === 0 && t.roundOff === 0, "without GST: no tax at all");

// GSTIN: real ones pass, one changed letter does not
check(gstinOk("27AAPFU0939F1ZV") && gstinState("27aapfu0939f1zv") === "27", "a real GSTIN and its state");
check(!gstinOk("27AAPFU0939F1ZW") && !gstinOk("27AAPFU0993F1ZV") && !gstinOk("99AAPFU0939F1ZV"), "a mistyped GSTIN is caught");
check(gstinProblem("") === "Add the GSTIN" && /has 4/.test(gstinProblem("27AA") ?? ""), "says what is missing");
check(new Set(STATES.map(([c]) => c)).size === 36, `36 states and territories ${STATES.length}`);
check(isInterState("08", "23") && !isInterState("08", "08") && !isInterState("08", undefined) && !isInterState(undefined, "08"), "IGST only for a site in another state");
check(stateTaxName("08") === "SGST" && stateTaxName("04") === "UTGST" && stateTaxName("07") === "SGST", "UTGST only in territories without an assembly");

// HSN / SAC: fitting is a works contract, material alone is goods, anything unsure stays empty
check(taxCode({ includes: ["Fitting"] }, { extras: [] }) === "9954", "with fitting 9954");
check(taxCode({ includes: [] }, { extras: [{ name: "Fitting", amount: 500 }] }) === "9954", "fitting charged apart 9954");
check(taxCode({ includes: ["Glass"] }, { extras: [{ name: "Fitting", amount: 0 }] }) === "7610", "material only 7610");
check(taxCode({ includes: [] }, { extras: [] }, true) === "", "a railing sold loose: no guess");
check(taxCode({ includes: [], hsn: "7308" }, { extras: [] }, true) === "7308", "the shop's own code wins");

const adv = advanceSplit(14901, 50)!;
check(adv.advance + adv.balance === 14901, "advance and balance make the total");
check(advanceSplit(1000, 0) === null, "no advance asked, none printed");

// the two old term lines become settings, with the same promise
const D = "fabriq.quote.defaults.v1";
const OLD = "50% advance with the order, balance on fitting.\nSizes may change after final site measurement; billing on final size.\nTransportation Extra.\nThis quotation is valid for 15 days.";
{
  const d0 = loadDefaults();
  check(d0.advance === 50 && d0.validDays === 15 && d0.terms === DEFAULT_TERMS && !d0.gst, "a new shop");
  mem.set(D, JSON.stringify({ rates: { a: 1 }, gst: true, includes: ["Glass"], terms: OLD }));
  const d1 = loadDefaults();
  check(d1.advance === 50 && d1.validDays === 15 && d1.terms.split("\n").length === 2 && d1.terms.includes("Transportation Extra."), `old terms kept ${d1.terms}`);
  mem.set(D, JSON.stringify({ rates: {}, gst: false, includes: [], terms: "Full payment first." }));
  const d2 = loadDefaults();
  check(d2.advance === 0 && d2.validDays === 0 && d2.terms === "Full payment first.", "a shop that removed them gets neither back");
  saveDefaults({ ...d1, advance: 25 }); check(loadDefaults().advance === 25, "the new setting is kept");
}

// each quotation keeps its own kind, date and terms
{
  mem.clear();
  const job = { no: "Q-1", customer: "A", phone: "", site: "", extras: [], discount: { kind: "₹" as const, value: 0 } };
  const old = { id: "q1", updated: 5, job, items: [] } as SavedQuote;
  putQuote(old); putQuote({ ...old, id: "q2", job: { ...job, gst: true } });
  keepGstOfOld(false); saveDefaults({ ...loadDefaults(), gst: true });
  const by = (id: string) => loadQuotes().find((q) => q.id === id)!;
  check(gstOf(by("q1").job, loadDefaults()) === false && gstOf(by("q2").job, loadDefaults()) === true, "switching to GST leaves older quotations as they were");
  check(newQuote().job.gst === true && loadJob("x").gst === true, "a new one starts as the last kind used");
  check(settle({ ...old, sentAt: 777 }).job.date === 777 && dateOf({ date: undefined }, 777) === 777, "an old sent quotation keeps the day it was sent");
  const d = loadDefaults(), sent = asSent(job, { ...d, advance: 50, terms: "One" });
  check(settingsOf({ ...d, advance: 75, terms: "Two" }, sent).advance === 50 && settingsOf({ ...d, terms: "Two" }, sent).terms === "One", "a sent quotation keeps its terms");
}

if (fails) process.exit(1);
console.log("quotation: sq ft × rate, extras, discount, GST and words ✓");
