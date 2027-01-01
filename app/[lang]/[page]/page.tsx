import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { DimensionedElevation } from "@/components/eng-sheet";
import { RateCalc, WindowCalc } from "@/components/window-calc";
import { TOOLS, WINDOW_SIZES, windowSizePage } from "@/lib/guide-families";
import { LANG_PAGES, type LangPage } from "@/lib/guide-langs";
import { NORMAL, SERIES, answer, inSut, pieceLen, ruleOf, work } from "@/lib/guide-math";
import { SITE_URL } from "@/lib/site";

export const dynamicParams = false;
export const generateStaticParams = () => LANG_PAGES.map((p) => { const [lang, page] = p.slug.split("/"); return { lang, page }; });
type P = { params: Promise<{ lang: string; page: string }> };
const find = async (p: P["params"]): Promise<LangPage> => { const { lang, page } = await p; return LANG_PAGES.find((x) => x.slug === `${lang}/${page}`) ?? notFound(); };
const asGuide = (p: LangPage) => ({ slug: p.slug, title: p.title, description: p.description, label: p.h1, sub: "" });
export async function generateMetadata({ params }: P): Promise<Metadata> {
  const p = await find(params);
  return { ...pageMeta(asGuide(p)), alternates: { canonical: `/${p.slug}`, languages: Object.fromEntries(LANG_PAGES.map((x) => [`${x.lang}-IN`, `${SITE_URL}/${x.slug}`])) } };
}

export default async function Page({ params }: P) {
  const p = await find(params), m = NORMAL(2), ex = work("window", 5, 4, m), g = ex.list.glass[0], say = (t: string) => t.replace(/sut/g, p.sut);
  const rule = (pick: Parameters<typeof ruleOf>[1]) => say(ruleOf(m, pick, { w: p.W, h: p.H }));
  const piece = (name: string, rx: RegExp) => [name, rule(pieceLen(rx)), say(inSut(pieceLen(rx)(ex.list)!))];
  const sizes = WINDOW_SIZES.filter((s) => ["3x3", "4x3", "4x4", "5x4", "5x5", "6x4", "6x5", "8x5"].includes(`${s.w}x${s.h}`));
  const kg = (n: number | null) => (n === null ? "—" : n.toFixed(1));
  return (
    <GuidePage page={asGuide(p)} lang={p.lang} h1={p.h1} action={p.action} intro={<p>{p.intro}</p>} end={{ h: p.endH, p: p.endP }}
      near={{ title: p.tools, links: [{ href: "/aluminium-window-material-calculator", label: "Window calculator" }, ...TOOLS.map((t) => ({ href: `/${t.slug}`, label: t.label })), ...LANG_PAGES.filter((x) => x.lang !== p.lang).map((x) => ({ href: `/${x.slug}`, label: x.native }))] }}>
      <Part title={p.measure}>
        <ol className="flex list-decimal flex-col gap-2 pl-5">{p.steps.map((s) => <li key={s}>{s}</li>)}</ol>
        <p><b>{p.eight}</b></p>
      </Part>
      <Part title={p.formula}>
        <div className="mx-auto w-full max-w-sm"><DimensionedElevation item={ex.item} /></div>
        <Table head={p.cols} rows={[piece(p.pieces.top, /^Top$/), piece(p.pieces.side, /^Left Side$/), piece(p.pieces.handle, /Handle/), piece(p.pieces.interlock, /Interlock/), piece(p.pieces.bearing, /Bearing Top/), [p.pieces.gw, rule((l) => l.glass[0]?.width), say(inSut(g.width))], [p.pieces.gh, rule((l) => l.glass[0]?.height), say(inSut(g.height))]]} note={p.formulaNote} />
      </Part>
      <div className="pb-10"><WindowCalc series={SERIES} start={{ id: "normal-18", tracks: 2, w: 5, h: 4 }} first={answer(SERIES[0], 2, 5, 4)} /></div>
      <Part title={p.material}>
        <Table head={p.mcols} rows={sizes.map((s) => { const a = answer(SERIES[0], 2, s.w, s.h); return [<a key="a" className="underline" href={`/${windowSizePage(s).slug}`}>{s.w} × {s.h}</a>, Math.round(a.ft), kg(a.kg), a.glassSqft.toFixed(1)]; })} note={p.materialNote} />
      </Part>
      <Part title={p.series}>
        <Table head={p.scols} rows={SERIES.filter((s) => !s.casement).map((s) => [s.name, kg(answer(s, 2, 5, 4).kg), kg(answer(s, 3, 5, 4).kg)])} note={p.seriesNote} />
      </Part>
      <Part title={p.price}><p>{p.priceText}</p><RateCalc sqft={20} ask={p.priceAsk} /></Part>
      <Asked title={p.asked} list={p.faq} />
    </GuidePage>
  );
}
