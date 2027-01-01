import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Asked, GuidePage, Part, Table, Two, pageMeta } from "@/components/guide";
import { RateCalc, WindowCalc } from "@/components/window-calc";
import { HUBS, WINDOW_SIZES, seriesPage, windowSizePage, type Size } from "@/lib/guide-families";
import { SERIES, answer, inSut, type Answer } from "@/lib/guide-math";

export const dynamicParams = false;
export const generateStaticParams = () => WINDOW_SIZES.map((s) => ({ size: s.slug }));
type P = { params: Promise<{ size: string }> };
const find = async (p: P["params"]): Promise<Size> => { const { size } = await p; return WINDOW_SIZES.find((s) => s.slug === size) ?? notFound(); };
export async function generateMetadata({ params }: P): Promise<Metadata> { return pageMeta(windowSizePage(await find(params))); }

const kg = (a: Answer | null) => (a?.kg == null ? "—" : a.kg.toFixed(1));
const tryIt = (i: number, tracks: number, w: number, h: number) => { try { return answer(SERIES[i], tracks, w, h); } catch { return null; } };

export default async function Page({ params }: P) {
  const s = await find(params), area = s.w * s.h;
  // 3 tracks only where the app itself does not advise against it
  const t = s.w >= 4 ? 3 : 2, sliding = SERIES.filter((x) => !x.casement), one = answer(SERIES[0], t, s.w, s.h), domal = tryIt(SERIES.findIndex((x) => x.id === "domal-27"), t, s.w, s.h);
  const all = sliding.map((x) => ({ x, two: tryIt(SERIES.indexOf(x), 2, s.w, s.h), three: tryIt(SERIES.indexOf(x), 3, s.w, s.h) }));
  const by = all.filter((r) => r.two?.kg).sort((a, b) => a.two!.kg! - b.two!.kg!), light = by[0], heavy = by[by.length - 1];
  const wider = tryIt(0, t, s.w + 1, s.h), taller = tryIt(0, t, s.w, s.h + 1);
  const shutterIn = one.glass[0] ? inSut(one.glass[0].w) : "";
  const near = WINDOW_SIZES.filter((o) => o.slug !== s.slug && Math.abs(o.w - s.w) + Math.abs(o.h - s.h) <= 2).slice(0, 10);
  return (
    <GuidePage page={windowSizePage(s)} parent={{ name: HUBS.windows.label, href: `/${HUBS.windows.slug}` }} h1={`${s.w} × ${s.h} ft aluminium window`} action="Work out my whole job"
      intro={<p>A {s.w} × {s.h} ft window is {area} sq ft: {s.w * 12} × {s.h * 12} inch, or {Math.round(s.w * 304.8)} × {Math.round(s.h * 304.8)} mm. Here is what it takes in each series: pipe, weight, glass and cutting size.</p>}
      end={{ h: "Many sizes in one job?", p: "Enter them all in FabriQ. Pieces of different windows are cut from the same pipe, so the total is not the sum of single windows. You get the order, the cutting sheet and the quotation." }}
      near={{ title: "Sizes near this one", links: near.map((o) => ({ href: `/${windowSizePage(o).slug}`, label: `${o.w} × ${o.h} ft` })) }}>
      <div className="pb-10"><WindowCalc series={SERIES} start={{ id: "normal-18", tracks: t, w: s.w, h: s.h }} first={one} /></div>

      <Part title={`${s.w} × ${s.h} ft in every sliding series`}>
        <Table head={["Series", "2 track, kg", "3 track, kg", "Glass size"]} rows={all.map(({ x, two, three }) => [x.name, kg(two), kg(three), two?.glass[0] ? `${inSut(two.glass[0].w)} × ${inSut(two.glass[0].h)}` : "—"])}
          note="Weight of the pipe to buy for one window. 2 track: 2 glass shutters. 3 track: 2 glass and 1 wire mesh. Glass size is for 2 track." />
        {light && heavy && <p>The lightest is <b>{light.x.name}</b> at {kg(light.two)} kg. The heaviest is <b>{heavy.x.name}</b> at {kg(heavy.two)} kg, {(heavy.two!.kg! / light.two!.kg!).toFixed(1)} times as much. So before comparing two quotations for a {s.w} × {s.h} window, ask which series each one is for.</p>}
      </Part>

      <Part title={`Price of a ${s.w} × ${s.h} window at your rate`}>
        <p>Sliding windows are priced by sq ft. This one is {area} sq ft. The rate changes by city, series, glass and finish, so put the one you work at.</p>
        <RateCalc sqft={area} />
      </Part>

      <Part title={`Cutting size, Normal 18 mm, ${t} track`}>
        <Table head={["Section", "Length", "Angle", "Pcs"]} rows={one.cuts.map((c) => [<Two key="n" a={c.section} b={c.where === c.section ? "" : c.where} />, inSut(c.len), `${c.deg}°`, c.qty])}
          note={`Glass: ${one.glass.map((g) => `${g.n} pcs of ${inSut(g.w)} × ${inSut(g.h)}`).join(", ")}. 1 inch = 8 sut.`} />
      </Part>
      {domal && <Part title={`Cutting size, Domal 27 mm, ${t} track`}>
        <Table head={["Section", "Length", "Angle", "Pcs"]} rows={domal.cuts.map((c) => [<Two key="n" a={c.section} b={c.where === c.section ? "" : c.where} />, inSut(c.len), `${c.deg}°`, c.qty])}
          note={`Glass: ${domal.glass.map((g) => `${g.n} pcs of ${inSut(g.w)} × ${inSut(g.h)}`).join(", ")}.`} />
      </Part>}

      <Asked list={[
        [`How many sq ft is a ${s.w} × ${s.h} window?`, `${area} sq ft (${(area * 0.092903).toFixed(2)} sq m). Some shops bill glass separately by its own size, which here is ${one.glassSqft.toFixed(1)} sq ft in Normal 18 mm.`],
        [`2 track or 3 track for ${s.w} × ${s.h}?`, s.w < 4 ? `At ${s.w} ft wide, 2 track is usually enough. A third track adds weight and a wire mesh shutter, but the opening stays small.` : `3 track, if you want a wire mesh that stays in place. In Normal 18 mm it weighs ${kg(tryIt(0, 3, s.w, s.h))} kg against ${kg(tryIt(0, 2, s.w, s.h))} kg for 2 track.`],
        ["How much more for one foot extra?", `${wider ? `One foot wider: ${kg(wider)} kg of pipe in place of ${kg(one)}. ` : ""}${taller ? `One foot taller: ${kg(taller)} kg.` : ""} Glass grows with it.`],
        ["How wide does it open?", `Half. Each shutter covers half the window and slides behind the other, so about ${(s.w / 2).toFixed(1)} ft stays open. Each glass is ${shutterIn} wide.`],
        ...(one.notes.length ? [["Anything to watch at this size?", one.notes.join(" ")] as [string, string]] : []),
      ]} />
      <p className="pb-10 text-sm" style={{ color: "var(--ink-3)" }}>See also: {sliding.slice(0, 5).map((x, i) => <span key={x.id}>{i ? ", " : ""}<a className="underline" href={`/${seriesPage(x).slug}`}>{x.name}</a></span>)}.</p>
    </GuidePage>
  );
}
