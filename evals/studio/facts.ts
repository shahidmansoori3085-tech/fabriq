/** The numbers on the login screen are true. npx tsx evals/studio/facts.ts */
import { FACTS } from "../../lib/facts";
import { WINDOW_SYSTEMS } from "../../lib/studio/runtime";
import { BUILT_IN_PROFILES } from "../../lib/studio/templates";
const systems = new Set(WINDOW_SYSTEMS.map((s) => JSON.stringify(s))).size;
const sections = new Set(BUILT_IN_PROFILES.map((p) => p.id)).size;
console.log(WINDOW_SYSTEMS.map((s) => (typeof s === "string" ? s : (s as { name?: string; id?: string }).name ?? (s as { id?: string }).id)).join(" | "));
if (systems < FACTS.systems || sections < FACTS.sections) { console.error("facts: the login screen claims more than the app has", { systems, sections }); process.exit(1); }
console.log(`facts: ${systems} window systems, ${sections} sections ✓`);
