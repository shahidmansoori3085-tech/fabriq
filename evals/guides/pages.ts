/** The public pages: every guide has its page, its words for Google fit, and its formulas come out of the engine. */
import { existsSync, readFileSync } from "node:fs";
const m: Record<string, string> = {};
(globalThis as unknown as { localStorage: unknown }).localStorage = { getItem: (k: string) => m[k] ?? null, setItem: () => undefined, removeItem: () => undefined };
(async () => {
  const { GUIDES } = await import("../../lib/guides");
  const g = await import("../../lib/guide-math");
  const sitemap = (await (await import("../../app/sitemap")).default()).map((x) => x.url);
  let fails = 0;
  const check = (ok: boolean, what: string) => { if (!ok) { fails++; console.error("✗ " + what); } };
  for (const x of GUIDES) {
    const f = `app/${x.slug}/page.tsx`;
    check(existsSync(f) && readFileSync(f, "utf8").includes(`"${x.slug}"`), `${x.slug}: has its page`);
    check(sitemap.some((u) => u.endsWith(`/${x.slug}`)), `${x.slug}: in the sitemap`);
    check(x.title.length <= 80 && x.description.length >= 110 && x.description.length <= 190, `${x.slug}: title ${x.title.length}, description ${x.description.length} letters`);
  }
  check(new Set(GUIDES.map((x) => x.title)).size === GUIDES.length, "no two pages share a title");
  const IN = { w: "W", h: "H" };
  // the same minus as the founder's own Normal 18 and Domal 27 windows; 3 track must not change them
  for (const t of [2, 3] as const) {
    check(g.ruleOf(g.NORMAL(t), g.pieceLen(/Handle/), IN) === "H − 1″ 5 sut", `Normal ${t} track handle: ${g.ruleOf(g.NORMAL(t), g.pieceLen(/Handle/), IN)}`);
    check(g.ruleOf(g.NORMAL(t), g.pieceLen(/Bearing Top/), IN) === "W ÷ 2 − 3″ 1 sut", `Normal ${t} track bearing: ${g.ruleOf(g.NORMAL(t), g.pieceLen(/Bearing Top/), IN)}`);
    check(g.ruleOf(g.NORMAL(t), (l) => l.glass[0]?.width, IN) === "W ÷ 2 − 2″ 4 sut", "Normal glass width");
    check(g.ruleOf(g.DOMAL(t), g.pieceLen(/Shutter Left/), IN) === "H − 2″ 5 sut", `Domal ${t} track shutter side: ${g.ruleOf(g.DOMAL(t), g.pieceLen(/Shutter Left/), IN)}`);
  }
  check(g.listKg(g.work("window", 6, 4, g.NORMAL(3)).list) !== null && g.listKg(g.work("window", 6, 4, g.DOMAL(3)).list) !== null, "every section on the calculator page has a weight");
  // the families: every page has its own words, and its own numbers behind it
  const fam = await (await import("../../lib/guide-families")).familyPages(), all = [...GUIDES, ...fam];
  for (const k of ["slug", "title", "description"] as const) { const seen = new Map<string, string>(); for (const x of all) { if (seen.has(x[k])) check(false, `${x.slug} and ${seen.get(x[k])} share their ${k}`); seen.set(x[k], x.slug); } }
  for (const x of fam) check(sitemap.some((u) => u.endsWith(`/${x.slug}`)) && x.title.length <= 95 && x.description.length >= 90 && x.description.length <= 215, `${x.slug}: sitemap, title ${x.title.length}, description ${x.description.length}`);
  check(new Set(sitemap).size === sitemap.length, "no address twice in the sitemap");
  const { WINDOW_SIZES, PARTITION_SIZES, DOOR_SIZES } = await import("../../lib/guide-families");
  const { SOFTWARE, MAKING, CHOOSING } = await import("../../lib/guide-families");
  const { ABOUT, FACTS, WHAT } = await import("../../lib/about");
  const llms = await (await import("../../app/llms.txt/route")).GET().text();
  check([ABOUT, ...GUIDES, ...SOFTWARE, ...MAKING, ...CHOOSING].every((x) => llms.includes(`/${x.slug})`)) && llms.includes(WHAT) && FACTS.every(([, v]) => llms.includes(v)) && !/undefined|\[object/.test(llms), "llms.txt names every guide and fact");
  const { aiSource } = await import("../../lib/track");
  const from: [string | null, string, string | null][] = [["chatgpt.com", "", "ai-chatgpt"], [null, "https://chatgpt.com/", "ai-chatgpt"], [null, "https://www.perplexity.ai/", "ai-perplexity"], [null, "https://gemini.google.com/app", "ai-gemini"], [null, "https://www.google.com/", null], [null, "", null], ["instagram", "https://chatgpt.com/", null], [null, "https://notclaude.ai/", null]];
  for (const [u, r, want] of from) check(aiSource(u, r) === want, `came from ${u ?? r}: ${aiSource(u, r)}`);
  const { cameFrom, deviceOf, readCame } = await import("../../lib/track");
  check(readCame("instagram") === null && readCame("{}") === null && readCame('{"from":"google","page":"/","at":1}')?.from === "google", "a broken note of the source is dropped");
  check(JSON.stringify([deviceOf("Mozilla/5.0 (Linux; Android 14) Chrome/130 Mobile Safari/537.36", null), deviceOf("Mozilla/5.0 (iPhone) Version/17 Safari/604", null), deviceOf("Mozilla/5.0 (Linux; Android 14; wv) Chrome/130 Instagram 300", "Instagram"), deviceOf("Mozilla/5.0 (Windows NT 10.0) Chrome/130 Safari/537.36", null)].map((d) => [d.phone, d.browser]))
    === JSON.stringify([["Android", "Chrome"], ["iPhone", "Safari"], ["Android", "Instagram app"], ["Computer", "Chrome"]]), "the phone and browser of a login");
  for (const [u, r, app, want] of [
    [null, "https://www.google.com/", null, "google"], [null, "https://www.google.co.in/", null, "google"], [null, "android-app://com.google.android.googlequicksearchbox/", null, "google"],
    [null, "https://l.instagram.com/", "Instagram", "instagram"], [null, "", "Instagram", "instagram"], [null, "https://lm.facebook.com/", null, "facebook"], [null, "https://facebook.com/", null, "facebook"],
    [null, "android-app://com.google.android.youtube/", null, "youtube"], [null, "https://www.youtube.com/", null, "youtube"], [null, "android-app://com.whatsapp/", null, "whatsapp"], [null, "https://chatgpt.com/", null, "ai-chatgpt"],
    [null, "https://gemini.google.com/", null, "ai-gemini"], ["diwali_box", "https://www.google.com/", null, "diwali_box"], ["open-in-chrome", "", null, "direct"], ["facebook", "", null, "facebook"],
    [null, "https://fabriqapp.in/guides", null, "direct"], [null, "", "this app", "direct"], [null, "", null, "direct"], [null, "https://www.bing.com/", null, "bing.com"], [null, "https://notgoogle.com/", null, "notgoogle.com"],
  ] as [string | null, string, string | null, string][]) check(cameFrom(u, r, app, "fabriqapp.in") === want, `login from ${u ?? r} ${app ?? ""}: ${cameFrom(u, r, app, "fabriqapp.in")}`);
  const ping = readFileSync("scripts/indexnow.mjs", "utf8").match(/KEY = "([0-9a-f]{32})"/)?.[1];
  check(!!ping && existsSync(`public/${ping}.txt`) && readFileSync(`public/${ping}.txt`, "utf8") === ping, "the IndexNow key has its file");
  for (const s of [ABOUT, ...SOFTWARE, ...MAKING, ...CHOOSING]) check(existsSync(`app/${s.slug}/page.tsx`), `${s.slug}: has its page`);
  const numbers = new Set<string>();
  for (const s of WINDOW_SIZES) {
    for (const x of g.SERIES.filter((y) => !y.casement)) { const a = g.answer(x, 2, s.w, s.h); check(a.kg !== null && a.kg > 1 && a.glass.length > 0 && a.glassSqft < s.w * s.h * 1.1, `${s.slug} ${x.slug}: weight ${a.kg}, glass ${a.glassSqft}`); }
    numbers.add(g.answer(g.SERIES[0], 2, s.w, s.h).cuts.map((c) => c.len).join());
  }
  check(numbers.size === WINDOW_SIZES.length, "no two window sizes give the same page");
  for (const s of PARTITION_SIZES) check(g.answerOther("partition", s.w, s.h, { partDoor: "yes", partDoorW: "3", partDoorH: "7", partSheetFt: "0", partBayFt: "2.5", partRowFt: "3.5" }).glass.length > 0, `${s.slug} partition has glass`);
  for (const s of DOOR_SIZES) check(g.answerOther("door", s.w, s.h, { palla: "60", chokhat: "needed", zonemix: "SS", rails: "1" }).sheet.length > 0, `${s.slug} door has sheet`);
  // plain shapes against known weights: 25 × 25 × 1.2 pipe, 25 × 25 × 3 angle, 50 × 25 × 2 pipe
  const { SHAPES, kgPerM } = await import("../../lib/shapes-weight"), kg = (id: string, a: number, b: number, t: number) => kgPerM(SHAPES.find((x) => x.id === id)!, { a, b, t });
  check(Math.abs(kg("square-pipe", 25, 25, 1.2) - 0.3084) < 0.001 && Math.abs(kg("angle", 25, 25, 3) - 0.3807) < 0.001 && Math.abs(kg("rectangular-pipe", 50, 25, 2) - 0.7668) < 0.001 && Math.abs(kg("sheet", 1000, 0, 1) - 2.7) < 0.001, "weight of plain shapes");
  const { cutPlan } = await import("../../lib/pipe-plan");
  check(cutPlan([{ inch: "48", qty: 8 }], 16)!.full === 2 && cutPlan([{ inch: "59.2", qty: 1 }], 12)!.rest === 5 && cutPlan([], 16) === null, "pipe cutting plan");
  const { LANG_PAGES } = await import("../../lib/guide-langs");
  for (const p of LANG_PAGES) check(Object.entries(p).every(([, v]) => JSON.stringify(v).length > 2) && p.faq.length === 3 && p.steps.length === 3 && /5 × 4/.test(p.priceText), `${p.lang}: nothing left empty`);

  if (fails) process.exit(1);
  console.log(`public pages: ${GUIDES.length} guides and ${fam.length} pages by size, series, shape and language, each with its own numbers ✓`);
})();
