/** The PDFs the app sends, made in a real Chrome: sharp, never black, and a lost picture is said. */
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { build } from "esbuild";

const CHROME = [process.env.CHROME_PATH, "/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium-browser",
  "C:/Program Files/Google/Chrome/Application/chrome.exe"].find((p) => p && existsSync(p));
interface Pic { w: number; paper: boolean; ink: number }
interface Res { error?: string; order: Pic[]; orderTall: number; sheet: Pic[]; big: Pic[]; parts: number[]; dropped: Pic[]; always: string }

(async () => {
  if (!CHROME) { console.log("pdf pictures: no Chrome here, skipped"); return; }
  const js = await build({ entryPoints: [join(__dirname, "page.ts")], bundle: true, format: "iife", write: false, logLevel: "error", define: { "process.env.NODE_ENV": '"production"' } });
  // the page is served from here and sends its result back when it is done
  let got: (r: Res) => void = () => undefined;
  const server = createServer((q, s) => {
    if (q.method === "POST") { let t = ""; q.on("data", (d) => (t += d)).on("end", () => { s.end(); got(JSON.parse(t) as Res); }); return; }
    if (q.url === "/t.js") { s.setHeader("content-type", "text/javascript"); s.end(js.outputFiles[0].text); return; }
    s.setHeader("content-type", "text/html");
    s.end('<!doctype html><meta charset="utf-8"><body style="margin:0;font-family:sans-serif"><script src="/t.js"></script>');
  });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok));
  const url = `http://127.0.0.1:${(server.address() as { port: number }).port}/`;
  let r: Res | null = null;
  for (let go = 0; go < 3 && !r; go++) {
    const dir = mkdtempSync(join(tmpdir(), "fabriq-pdf-"));
    const chrome = spawn(CHROME, ["--headless=new", "--no-sandbox", "--disable-gpu", "--disable-dev-shm-usage", "--no-first-run", `--user-data-dir=${dir}`, "--window-size=390,844", url], { stdio: "ignore" });
    r = await new Promise<Res | null>((ok) => { const t = setTimeout(() => ok(null), 60_000); got = (x) => { clearTimeout(t); ok(x); }; chrome.on("error", () => { clearTimeout(t); ok(null); }); });
    chrome.kill();
    await new Promise((ok) => setTimeout(ok, 700));
    try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { /* still open */ }
  }
  server.close();

  let fails = 0;
  const check = (ok: boolean, what: string) => { if (!ok) { fails++; console.error("✗ " + what); } };
  if (!r || r.error) { console.error("✗ the browser gave no result", r?.error ?? ""); process.exit(1); }
  const good = (p: Pic[]) => p.length > 0 && p.every((x) => x.paper) && p.some((x) => x.ink > 0.001);
  check(good(r.order) && r.order.every((x) => x.w === 1240), `an order is sharp: ${JSON.stringify(r.order)}`);
  check(r.orderTall < 3000, `a one-page order asks for a small picture (${r.orderTall} px tall)`);
  check(good(r.sheet) && r.sheet.every((x) => x.w >= 1140), `a cutting sheet is sharp: ${JSON.stringify(r.sheet.slice(0, 2))}`);
  check(good(r.big) && r.big.length > 8 && r.big.every((x) => x.w >= 1140), `a big job is sharp on all ${r.big.length} pages`);
  // the cards of other pages are left out while a page is drawn: every page must still have its own rows
  check(r.big.slice(0, -1).every((x) => x.ink > 0.004), `no page of a big job is empty: ${JSON.stringify(r.big.map((x) => +x.ink.toFixed(3)))}`);
  check(r.parts.length > 1 && r.parts.at(-1) === 100 && r.parts.every((n, i) => !i || n > r.parts[i - 1]), `it says how far it is: ${r.parts.join(", ")}`);
  check(good(r.dropped) && r.dropped.every((x) => x.w === 744), `a picture lost once is made again: ${JSON.stringify(r.dropped)}`);
  check(r.always === "said", "a picture that never comes is said, not sent black");
  if (fails) process.exit(1);
  console.log(`pdf pictures: order, cutting sheet and a ${r.big.length} page job are sharp, never black ✓`);
  process.exit(0);
})();
