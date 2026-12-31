/**
 * What one page of a job hands to the next (founder 2026-12-31):
 *  - each job has its own quotation: two jobs of one customer never share a number or a discount,
 *    and a changed size loses nothing
 *  - a quotation number is used up only by a quotation that is kept
 *  - hardware saved from a window without mesh still lists the mesh and its rubber on the next one
 *  - the rate settled in the costing is the quotation's rate
 */
const mem: Record<string, string> = {};
(globalThis as unknown as { localStorage: unknown }).localStorage = {
  getItem: (k: string) => mem[k] ?? null, setItem: (k: string, v: string) => { mem[k] = String(v); }, removeItem: (k: string) => { delete mem[k]; },
  get length() { return Object.keys(mem).length; }, key: (i: number) => Object.keys(mem)[i] ?? null,
};
let fails = 0;
const check = (ok: boolean, msg: string) => { if (!ok) { fails++; console.error("FAIL", msg); } };

(async () => {
  const q = await import("../../lib/quote");
  const hw = await import("../../lib/hardware");
  const { registerProfiles } = await import("../../lib/studio/store");
  const { buildJobItem } = await import("../../lib/engine/quick-item");
  const { reviewEstimate } = await import("../../lib/engine/review");
  const { estimate } = await import("../../lib/engine/estimator");
  const { feet } = await import("../../lib/engine/units");
  registerProfiles([]);
  const win = (w: number, h: number, mix = "GG", system = "normal") => buildJobItem(1, "window", feet(w), feet(h), 1, { system, tracks: mix.length === 3 ? "3" : "2", mix });
  const counter = () => Number(mem["fabriq.quote.counter.v1"] ?? 0);

  // numbers: looking takes none
  for (let i = 0; i < 4; i++) { q.quotedForJob([win(6, 4)], "Sharma ji", "p-1"); q.newQuote(); q.loadJobQuote("p-1", [win(6, 4)], "Sharma ji"); }
  check(counter() === 0, `looking at quotations used up ${counter()} numbers`);

  // two jobs of one customer
  const a = q.loadJobQuote("p-1", [win(6, 4)], "Sharma ji");
  check(a.customer === "Sharma ji", "the job's customer is on its quotation");
  q.saveJobQuote("p-1", [win(6, 4)], "Sharma ji", { ...a, discount: { kind: "₹", value: 5000 }, extras: [{ name: "Fitting", amount: 3000 }] });
  const b = q.loadJobQuote("p-2", [win(3, 3)], "Sharma ji");
  check(b.no !== a.no && !b.extras.length && !b.discount.value, `the second job starts its own quotation (${a.no} / ${b.no})`);
  q.saveJobQuote("p-2", [win(3, 3)], "Sharma ji", b);
  const again = q.loadJobQuote("p-1", [win(6.5, 4), win(3, 3)], "Sharma ji sector 5");
  check(again.no === a.no && again.discount.value === 5000 && again.extras.length === 1, "a changed size or name keeps the quotation");
  check(counter() === 2, `two kept quotations used ${counter()} numbers`);
  const free = q.newQuote();
  check(free.job.no !== a.no && free.job.no !== b.no, "a new quotation does not repeat a number");
  q.putQuote({ ...free, items: [{ id: "i", type: "window", series: "Domal", w: 1, h: 1, qty: 1 }] });
  check(counter() === 3, "a kept stand-alone quotation takes its number");

  // one made before each job had its own
  q.saveJob(q.jobQuoteKey([win(5, 5)], "Old Verma"), { ...b, no: "Q-2611-90", customer: "Verma", discount: { kind: "%", value: 4 } });
  const old1 = q.loadJobQuote("p-8", [win(5, 5)], "Old Verma"), old2 = q.loadJobQuote("p-9", [win(5, 5)], "Old Verma");
  check(old1.no === "Q-2611-90" && old1.discount.value === 4, "a quotation kept the old way is found");
  check(old2.no !== old1.no && !old2.discount.value, "and goes to one job only");
  check(q.loadJobQuote("p-8", [win(5, 5)], "Old Verma").no === "Q-2611-90", "it stays with that job");

  // the costing's rate
  const r = q.ratesWith([win(6, 4)], 450, {});
  check(!!r && Object.values(r).join() === "450", "the settled rate goes on the job's one kind");
  check(q.ratesWith([win(6, 4)], 450, r!) === null && q.ratesWith([win(6, 4)], undefined, {}) === null, "nothing to change is said so");
  const two = q.ratesWith([win(6, 4), win(6, 4, "GG", "studio:euro-27")], 450, { "Normal Sliding": 380 });
  check(two?.["Normal Sliding"] === 380 && Object.values(two).includes(450), "with several kinds a rate already typed is kept");

  // hardware saved without mesh, then a mesh window
  const names = (g: ReturnType<typeof hw.hwGroups>) => hw.hwLines(g, (x) => hw.setFor(x)).map((l) => l.name);
  const plain = hw.hwGroups([win(6, 4, "GG", "studio:euro-27")])[0];
  hw.saveSet(plain.key, hw.standardSet(plain), plain.m);
  const mesh = hw.hwGroups([win(6, 4, "GGJ", "studio:euro-27")]);
  check(names(mesh).includes("Wire mesh") && names(mesh).some((n) => /spline/.test(n)), `mesh window lists its mesh and rubber (${names(mesh).join(", ")})`);
  hw.saveSet(mesh[0].key, hw.setFor(mesh[0])!.filter((x) => x.name !== "Wire mesh"), mesh[0].m);
  check(!names(mesh).includes("Wire mesh"), "taken out by the shop, it stays out");
  const part = (d: string) => hw.hwGroups([buildJobItem(1, "partition", feet(10), feet(8), 1, { partDoor: d })]);
  hw.saveSet(part("no")[0].key, [hw.newItem("Silicone", "job")].map((x) => ({ ...x, qty: 2 })), part("no")[0].m);
  check(hw.setFor(part("yes")[0])!.some((x) => x.name === "Hinges" && x.qty === 0), "a partition's door asks for its hinges");

  // said before cutting
  const say = (it: ReturnType<typeof win>) => reviewEstimate([it], estimate([it])).findings.map((f) => f.message).join(" | ");
  check(/one shutter/.test(say(buildJobItem(1, "door", feet(5), feet(7), 1, {}))), "a 5 ft door says it is one shutter");
  check(!/one shutter/.test(say(buildJobItem(1, "door", feet(3), feet(7), 1, {}))), "a 3 ft door says nothing");
  check(/one glass is/.test(say(buildJobItem(1, "window", feet(10), feet(6), 1, { system: "normal", tracks: "2", mix: "GG", domalFix: "yes", domalFixFt: "2" }))), "a 10 ft fixed glass is asked about");

  // a sent quotation keeps what the customer was told
  q.saveDefaults({ ...q.loadDefaults(), rates: { "Normal Sliding": 400 } });
  const sent = q.loadJobQuote("p-20", [win(6, 4)], "Khan");
  q.saveJobQuote("p-20", [win(6, 4)], "Khan", { ...q.asSent(sent, q.loadDefaults()), rates: { "Normal Sliding": 400 } });
  q.saveDefaults({ ...q.loadDefaults(), rates: { "Normal Sliding": 550 } });
  check(q.quotedForJob([win(6, 4)], "Khan", "p-20") === 9600, `the next job's rate leaves a sent quotation alone (${q.quotedForJob([win(6, 4)], "Khan", "p-20")})`);

  // a new phone: the quotations are back, the counter is not
  const top = Math.max(...q.loadQuotes().map((x) => Number(x.job.no.split("-")[2])), 3);
  delete mem["fabriq.quote.counter.v1"];
  check(Number(q.newQuote().job.no.split("-")[2]) > top, `numbers go on after a new login (${q.newQuote().job.no})`);

  // a job is stored with each series once, and comes back exactly
  const pr = await import("../../lib/projects");
  const { snapshot } = await import("../../lib/cloud/local");
  const many = Array.from({ length: 12 }, (_, i) => ({ ...win(4 + i / 4, 4, "GGJ", i % 2 ? "studio:euro-27" : "studio:domal-27"), id: `W${i + 1}` }));
  pr.saveProject({ id: "p-30", title: "t", created: 1, updated: 1, items: many, sqft: 1, scrapPct: 0, amount: 0 });
  const back = pr.loadProjects().find((x) => x.id === "p-30")!;
  check(JSON.stringify(back.items) === JSON.stringify(many), "a stored job reads back the same, key for key");
  check(JSON.stringify((snapshot()["project:p-30"] as typeof back).items) === JSON.stringify(many), "online save sees the whole job, as before");
  const size = mem["fabriq_projects"].length, loose = JSON.stringify([back]).length;
  check(size < loose / 3, `12 windows take ${Math.round(size / 1024)} KB, not ${Math.round(loose / 1024)}`);
  check(pr.jobsKept(), "it says the job is kept");
  const ls = (globalThis as unknown as { localStorage: { setItem: (k: string, v: string) => void } }).localStorage, real = ls.setItem;
  ls.setItem = () => { throw new Error("QuotaExceededError"); };
  pr.saveProject({ ...back, title: "again" });
  check(!pr.jobsKept(), "a full phone is said, not hidden");
  ls.setItem = real;
  q.saveJobQuote("p-30", many, "", { ...sent, no: "Q-2612-77" });
  pr.removeProject("p-30");
  check(!mem["fabriq.quote.job.v1.job:p-30"], "a deleted job takes its quotation with it");

  const { fileSlug } = await import("../../lib/slug");
  check(fileSlug("शर्मा जी") !== "" && fileSlug("शर्मा जी") !== fileSlug("वर्मा जी") && fileSlug("Sharma ji 2nd") === "sharma-ji-2nd", "Hindi names name their files");
  check(/only/.test(say(win(1.5, 4))) && !/only/.test(say(win(2, 2))), "an 18 inch wide sliding window is asked about, a 2 ft one is not");

  // an openable window: stays and hinges to add, no rollers; its rubber runs round the real shutters
  const z = { id: "W1", type: "window", width: 5 * 304800, height: 4 * 304800, qty: 2, system: "z_section", shutters: [{ kind: "glass" }, { kind: "glass" }],
    meta: { system: "z_section", zType: "openable", zSize: "light", zDoor: "no", zLayout: "openable", zSashCount: "2" } } as unknown as Parameters<typeof hw.hwGroups>[0][number];
  const zg = hw.hwGroups([z])[0], adds = hw.quickAddFor(zg).map((x) => x.name);
  check(adds.includes("Friction stay") && !adds.some((x) => /Roller|Wool/.test(x)), "openable window: friction stay offered, no rollers or wool pile");
  // 2 windows × 2 shutters, each a little under 2.5 × 4 ft
  check(zg.m.shutterEdge > 40 && zg.m.shutterEdge < 53, `openable window: rubber round every shutter is ${zg.m.shutterEdge} ft`);
  const slide = hw.hwGroups([win(5, 4)])[0];
  check(hw.quickAddFor(slide).some((x) => /Roller/.test(x.name)) && slide.m.shutterEdge > 0, "sliding window keeps rollers and wool pile");

  if (fails) process.exit(1);
  console.log("job pages: a job's own quotation, numbers, costing rate, hardware and warnings ✓");
})();
