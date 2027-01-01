/**
 * Tells Bing (and Yandex, Naver, Seznam) which pages exist or changed: indexnow.org. Bing's AI answers from
 * Bing's own list, and Google's Search Console says nothing to Bing. Run by hand once the pages are live:
 *   node scripts/indexnow.mjs                 every page of the live sitemap
 *   node scripts/indexnow.mjs what-is-fabriq  only these (no slash in front: Git Bash turns "/x" into a folder)
 * The key is public by design: the file public/<key>.txt proves the site is ours.
 */
const HOST = "fabriqapp.in", KEY = "9b895aa2ba87418d3fce42572bc4a08b", BASE = `https://${HOST}`;
const proof = await fetch(`${BASE}/${KEY}.txt`);
if (!proof.ok || (await proof.text()).trim() !== KEY) { console.error("The key file is not live yet."); process.exit(1); }
const only = process.argv.slice(2).map((p) => `${BASE}/${p}`);
const urlList = only.length ? only : [...(await (await fetch(`${BASE}/sitemap.xml`)).text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
const res = await fetch("https://api.indexnow.org/indexnow", { method: "POST", headers: { "Content-Type": "application/json; charset=utf-8" }, body: JSON.stringify({ host: HOST, key: KEY, keyLocation: `${BASE}/${KEY}.txt`, urlList }) });
console.log(`${urlList.length} pages sent: ${res.status} ${res.statusText}`, await res.text());
process.exit(res.ok ? 0 : 1);
