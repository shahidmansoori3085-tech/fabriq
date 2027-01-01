import { ABOUT, FACTS, NOT_THE_OTHER, WHAT } from "@/lib/about";
import { CHOOSING, HUBS, MAKING, SOFTWARE, TOOLS } from "@/lib/guide-families";
import { LANG_PAGES } from "@/lib/guide-langs";
import { GUIDES, type Guide } from "@/lib/guides";
import { SITE_URL } from "@/lib/site";

/** A plain list of the site for AI tools that read /llms.txt (llmstxt.org). Google says it does not use one. */
export const dynamic = "force-static";
const part = (h: string, list: Pick<Guide, "slug" | "label" | "description">[]) => `## ${h}\n\n${list.map((g) => `- [${g.label}](${SITE_URL}/${g.slug}): ${g.description}`).join("\n")}\n`;
export function GET() {
  const text = [
    `# FabriQ\n\n> ${WHAT}\n\n${NOT_THE_OTHER}\n\n${FACTS.map(([k, v]) => `- ${k}: ${v}`).join("\n")}\n`,
    part("The app", [ABOUT, ...SOFTWARE]), part("Calculators and charts", [...GUIDES, ...TOOLS, ...Object.values(HUBS)]), part("How to make it", MAKING), part("Price, glass and choices", CHOOSING),
    part("In Indian languages", LANG_PAGES.map((p) => ({ slug: p.slug, label: p.native, description: p.description }))),
  ].join("\n");
  return new Response(text, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
