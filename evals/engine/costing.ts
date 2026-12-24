/**
 * What a job costs and leaves (lib/costing.ts), by hand from the catalogue weights.
 *   npx tsx evals/engine/costing.ts
 */
import { buildJobItem } from "../../lib/engine/quick-item";
import { estimate } from "../../lib/engine/estimator";
import { hwGroups, hwLines, standardSet } from "../../lib/hardware";
import { glassArea, jobCost, profit, weightsFromBill, usualOf, type CostSheet } from "../../lib/costing";
import { totalSqft } from "../../lib/projects";
import type { JobItem } from "../../lib/engine/types";

const IN = 25400, fails: string[] = [];
const expect = (ok: boolean, msg: string) => { if (!ok) fails.push(msg); };
const near = (a: number | null, b: number, d = 0.5) => a !== null && Math.abs(a - b) <= d;
const cost = (items: JobItem[], s: CostSheet) => jobCost(estimate(items), hwLines(hwGroups(items), standardSet), { pcs: items.reduce((a, i) => a + i.qty, 0), sqft: totalSqft(items) }, s);
const domal = (mix: string, tracks: string, qty = 4) => [buildJobItem(1, "window", 72 * IN, 48 * IN, qty, { system: "domal", tracks, mix, domalFix: "no" })];

// 1. Domal 27, 6 × 4 ft × 4: track 80 ft × 3.2/15, shutter 112 ft × 3.2/15, interlock 32 ft × 0.88/12
const kg = (80 * 3.2) / 15 + (112 * 3.2) / 15 + (32 * 0.88) / 12, glass = estimate(domal("GG", "2")).glassSqft;
const full: CostSheet = { alu: 300, glass: 50, hwEach: 450, extras: [{ id: "l", name: "Labour", by: "sqft", rate: 40 }, { id: "c", name: "Coating", by: "kg", rate: 35 }, { id: "t", name: "Transport", by: "job", rate: 800 }] };
const a = cost(domal("GG", "2"), full);
expect(near(a.alu.qty, kg, 0.01) && near(a.aluTotal, kg * 300), `aluminium ${a.alu.qty} kg, want ${kg}`);
expect(near(a.panelTotal, glass * 50), "glass = sq ft × rate");
expect(a.hwTotal === 1800, "hardware per window × 4");
expect(near(a.extraTotal, 96 * 40 + kg * 35 + 800), "labour by sq ft, coating by kg, transport for the job");
expect(near(a.total, kg * 335 + glass * 50 + 1800 + 3840 + 800) && a.missing.length === 0, "total is the sum, nothing missing");
expect(near(cost(domal("GG", "2"), { ...full, gst: true }).gst, (kg * 300 + glass * 50 + 1800) * 0.18), "GST on what is bought, not on labour");

// 2. no rates: no money, never the app's own rate
const c = cost(domal("GG", "2"), {});
expect(c.total === 0 && c.alu.amount === null && c.missing.includes("Glass"), "no rate, no amount, and it is named");

// 3. the shop's changes: its own quantity, a line left out
const d = cost(domal("GG", "2"), { ...full, qty: { alu: 50 }, off: ["glass"] });
expect(d.aluTotal === 15000 && near(d.alu.appQty, kg, 0.01) && d.panelTotal === 0 && !d.missing.includes("Glass"), "changed quantity and a left-out line");
expect(near(d.extras[1].amount, 50 * 35), "coating follows the changed weight");

// 4. by the pipe: bought feet over the pipe's length × its price
const e = cost(domal("GG", "2"), { aluBy: "pipe", pipe: { domal_frame_2t: 1000, domal_glass_shutter: 1100 } });
expect(near(e.aluTotal, 5 * 1000 + 7 * 1100) && e.missing.includes("Interlock"), "pipes × price; an unpriced section is named");

// 4b. the cut piece is paid for: one 4½ × 5 ft window = track 16 + 5, shutter 16 + 14, interlock a 10 ft piece
const one = [buildJobItem(1, "window", 54 * IN, 60 * IN, 1, { system: "domal", tracks: "2", mix: "GG", domalFix: "no" })];
expect(near(cost(one, { alu: 480 }).aluTotal, ((21 * 3.2) / 15 + (30 * 3.2) / 15 + (10 * 0.88) / 12) * 480), "by weight, the cut piece is in the money");
expect(near(cost(one, { aluBy: "pipe", pipe: { domal_frame_2t: 1600, domal_glass_shutter: 1600, domal_interlock: 800 } }).aluTotal, 2100 + 3000 + 500), "by the pipe, the cut piece is paid by its feet");

// 5. jali: a panel when hardware is one figure per window, on the hardware list when item by item — never both
expect(cost(domal("GGJ", "3", 1), {}).panels.some((p) => p.key === "mesh"), "jali has its own line");
const j = cost(domal("GGJ", "3", 1), { hwBy: "item" });
expect(!j.panels.some((p) => p.key === "mesh") && j.hardware.some((h) => /jali cloth/i.test(h.name)), "jali is not charged twice");

// 6. a section with no weight is named, never guessed; the shop's weight brings it in, and wins over the catalogue
const door = [buildJobItem(1, "door", 36 * IN, 84 * IN, 1, {})], f = cost(door, { alu: 300 });
expect(f.unknown.length > 0 && f.missing.length > 0, "door sections without a weight are named");
const g = cost(door, { alu: 300, kg: Object.fromEntries(f.unknown.map((s) => [s.id, { value: 4, perFt: 16 }])) });
expect(cost(door, { alu: 300, qty: { alu: 20 } }).missing.every((m) => !f.unknown.some((x) => x.name === m)), "the whole weight typed by hand needs no section weights");
expect(g.unknown.length === 0 && near(g.alu.qty, g.sections.reduce((s, x) => s + x.boughtFt / 4, 0), 0.01), "the shop's weight is used");
expect(near(cost(domal("GG", "2"), { kg: { domal_frame_2t: { value: 1.6, perFt: 16 } } }).sections.find((s) => s.id === "domal_frame_2t")!.kg, 8, 0.01), "the shop's weight wins");

// 6b. the dealer's bill: 10% heavier than the catalogue → every pipe 10% heavier, and the same list now weighs the bill
const bill = weightsFromBill(a.sections, kg * 1.1)!;
expect(near(cost(domal("GG", "2"), { kg: bill }).alu.qty, kg * 1.1, 0.05), "weights learned from the bill give the bill's kilos");
expect(weightsFromBill(a.sections, kg * 3) === null && weightsFromBill(f.sections, 50) === null, "a bill for something else, or a list with unknown weights, teaches nothing");
// 6c. glass counted up to the next 3 inch, by hand: 6 × 4 ft Domal glass 32 × 41⅜ → 33 × 42
const gl = estimate(domal("GG", "2")), up = (um: number, n: number) => Math.ceil(um / IN / n - 1e-6) * n;
expect(near(glassArea(gl, 3), gl.glass.reduce((s, x) => s + (up(x.width, 3) * up(x.height, 3) * x.count) / 144, 0), 0.001) && glassArea(gl, 3) > gl.glassSqft && glassArea(gl, 0) === gl.glassSqft, "glass as billed");

// 7. what is left, and what goes on to the next job
expect(profit(400, 500).left === 100 && profit(400, 500).pct === 20 && profit(500, 400).left === -100, "profit, and a loss");
const u = usualOf({ ...full, qty: { alu: 50 }, off: ["glass"], sell: 480 });
expect(!u.qty && !u.off && !u.sell && u.extras!.length === 2 && u.alu === 300, "rates carry on; this job's quantities and one-off amounts do not");

if (fails.length) { console.error("costing FAILED:\n - " + fails.join("\n - ")); process.exit(1); }
console.log("costing: weight, pipe price, glass, hardware, own costs, changes, profit, no guessed weights or rates ✓");
