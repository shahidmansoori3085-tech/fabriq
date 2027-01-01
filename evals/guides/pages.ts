/** The public pages: every guide has its page, its words for Google fit, and its formulas come out of the engine. */
import { existsSync, readFileSync } from "node:fs";
const m: Record<string, string> = {};
(globalThis as unknown as { localStorage: unknown }).localStorage = { getItem: (k: string) => m[k] ?? null, setItem: () => undefined, removeItem: () => undefined };
(async () => {
  const { GUIDES } = await import("../../lib/guides");
  const g = await import("../../lib/guide-math");
  const sitemap = (await import("../../app/sitemap")).default().map((x) => x.url);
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
  if (fails) process.exit(1);
  console.log(`public pages: ${GUIDES.length} guides with their page, sitemap line and engine formulas ✓`);
})();
