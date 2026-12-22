/**
 * The phone's 50-job limit against cloud save: job 51 pushes the oldest off the
 * phone, and it must stay online; a job the shop deletes must go online too.
 *   npx tsx evals/cloud/trim.ts
 */
const mem = new Map<string, string>();
(globalThis as { localStorage?: unknown }).localStorage = {
  getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v),
  removeItem: (k: string) => void mem.delete(k), key: (i: number) => [...mem.keys()][i] ?? null,
  get length() { return mem.size; },
};
import { saveProject, removeProject, loadProjects } from "../../lib/projects";
import { snapshot } from "../../lib/cloud/local";
import { reconcile, emptyState } from "../../lib/cloud/sync";
import { loadTrimmed } from "../../lib/trimmed";

const rec = (i: number) => ({ id: `p${i}`, title: `Job ${i}`, created: i, updated: i, items: [], sqft: 0, scrapPct: 0, amount: 0 });
mem.set("fabriq_projects", JSON.stringify(Array.from({ length: 50 }, (_, i) => rec(i))));
const first = reconcile(snapshot(), emptyState(), [], 1000);
saveProject(rec(50));
removeProject("p7");
const next = reconcile(snapshot(), first.state, [], 2000, new Set(loadTrimmed()));
const gone = next.push.filter((r) => r.deleted_at).map((r) => r.id);
if (first.push.length !== 50 || loadProjects().length !== 49 || gone.join() !== "p7" || !next.push.some((r) => r.id === "p50")) {
  console.error("cloud trim: failed", { first: first.push.length, kept: loadProjects().length, gone }); process.exit(1);
}
console.log("cloud trim: job 51 leaves the oldest online, a deleted job goes ✓");
