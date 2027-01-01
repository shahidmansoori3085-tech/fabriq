import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Asked, GuidePage, Part, Table, Two, pageMeta } from "@/components/guide";
import { DimensionedElevation } from "@/components/eng-sheet";
import { WindowCalc } from "@/components/window-calc";
import { HUBS, WINDOW_SIZES, seriesPage, windowSizePage } from "@/lib/guide-families";
import { SERIES, answer, inSut, ruleOf, secName, seriesMeta, work, type SeriesInfo } from "@/lib/guide-math";
import { kgPerFoot } from "@/lib/costing";
import { getSection } from "@/lib/engine/sections";

export const dynamicParams = false;
export const generateStaticParams = () => SERIES.map((s) => ({ series: s.slug }));
type P = { params: Promise<{ series: string }> };
const find = async (p: P["params"]): Promise<SeriesInfo> => { const { series } = await p; return SERIES.find((s) => s.slug === series) ?? notFound(); };
export async function generateMetadata({ params }: P): Promise<Metadata> { return pageMeta(seriesPage(await find(params))); }

/** what is particular to the way each kind is built, as its section drawings show it */
const BUILD: Record<string, string> = {
  bombay: "The shutter is made of three different sections: handle on the lock side, interlock on the meeting side, and bearings on top and bottom. The track has a separate top and bottom.",
  domal: "One shutter section goes round all four sides, cut at 45°. The frame is one track section on all four sides. An interlock clip closes the gap where two shutters meet.",
  euro: "One track goes round all four sides at 45°, and the rollers run on a separate clip pressed into it. One shutter section on all four sides, with an interlock where the shutters meet.",
  gulf: "The top and bottom have a full track, and the left and right have a track with one groove. One shutter section on all four sides, with an interlock where the shutters meet.",
  casement: "The shutter opens on hinges or a friction stay in place of sliding. An outer frame and a Z pipe shutter, both cut at 45°, with a centre pipe between two shutters and a clip that holds the glass.",
};

export default async function Page({ params }: P) {
  const s = await find(params), t0 = s.casement ? 2 : 2, w0 = 5, h0 = 4, a = answer(s, t0, w0, h0), three = !s.casement && s.tracks.includes(3) ? answer(s, 3, w0, h0) : null;
  const ex = work("window", w0, h0, seriesMeta(s, t0));
  const ids = new Map<string, string>();
  for (const t of s.casement ? [2] : s.tracks) for (const x of work("window", w0, h0, seriesMeta(s, t)).list.sections) if (!ids.has(x.sectionId)) ids.set(x.sectionId, s.casement ? "" : `${t} track`);
  const both = new Set(s.casement || s.tracks.length < 2 ? [] : work("window", w0, h0, seriesMeta(s, 3)).list.sections.map((x) => x.sectionId).filter((i) => work("window", w0, h0, seriesMeta(s, 2)).list.sections.some((y) => y.sectionId === i)));
  const roles = [...new Map(ex.list.pieces.map((p) => [p.role.replace(/^S\d+\s+/, "").replace(/\s*\((Mesh|Glass)\)/, "").replace(/ \d+$/, ""), p])).keys()];
  const rules = roles.map((r) => { const rx = (q: string) => q.replace(/^S\d+\s+/, "").replace(/\s*\((Mesh|Glass)\)/, "").replace(/ \d+$/, "") === r; const p = ex.list.pieces.find((x) => rx(x.role))!; let rule = ""; try { rule = ruleOf(seriesMeta(s, t0), (l) => l.pieces.find((x) => rx(x.role))?.length); } catch { /* no single rule: only the example is shown */ } return { r, rule, len: p.length, sec: secName(getSection(p.sectionId).label) }; });
  const gl = (["width", "height"] as const).map((k) => { let rule = ""; try { rule = ruleOf(seriesMeta(s, t0), (l) => l.glass[0]?.[k]); } catch { /* as above */ } return { r: `Glass ${k}`, rule, len: ex.list.glass[0][k], sec: "" }; });
  const same = new Map<string, { names: string[]; sec: string; rule: string; len: number }>();
  for (const x of rules) { const k = `${x.sec}|${x.rule}|${x.len}`, y = same.get(k); if (y) y.names.push(x.r); else same.set(k, { names: [x.r], sec: x.sec, rule: x.rule, len: x.len }); }
  const sizes = WINDOW_SIZES.filter((z) => ["3x3", "4x3", "4x4", "5x4", "6x4", "6x5", "8x5"].includes(`${z.w}x${z.h}`)), kin = SERIES.filter((x) => x.kind === s.kind && x.id !== s.id);
  const kg = (n: number | null | undefined) => (n == null ? "—" : n.toFixed(1)), base = answer(SERIES[0], 2, w0, h0).kg!;
  return (
    <GuidePage page={seriesPage(s)} parent={{ name: HUBS.series.label, href: `/${HUBS.series.slug}` }} h1={`${s.name} ${s.casement ? "window" : "sliding window"}`} action={`Calculate in ${s.name}`}
      intro={<p>{BUILD[s.kind]} A 5 × 4 ft window in this series takes {Math.round(a.ft)} ft of pipe, {kg(a.kg)} kg{s.id === "normal-18" ? "." : `, against ${base.toFixed(1)} kg in Normal 18 mm.`}</p>}
      end={{ h: "Your section cuts a little differently?", p: "Change that one number in FabriQ and every next job follows it. The material list, glass and cutting sheet stay in step." }}
      near={{ title: "Other series", links: [...kin, ...SERIES.filter((x) => x.kind !== s.kind)].slice(0, 10).map((x) => ({ href: `/${seriesPage(x).slug}`, label: x.name })) }}>
      <div className="pb-10"><WindowCalc series={SERIES} start={{ id: s.id, tracks: t0, w: w0, h: h0 }} first={a} /></div>
      <Part title="Sections, size and weight">
        <Table head={["Section", "1 ft, kg", "16 ft, kg"]} rows={[...ids].map(([id, t]) => { const x = getSection(id), k = kgPerFoot(id, {} as Parameters<typeof kgPerFoot>[1]); return [<Two key="n" a={secName(x.label)} b={[x.size ? `${x.size.replace(/x/g, "×")} mm` : "", both.size && !both.has(id) ? t : ""].filter(Boolean).join(" · ")} />, k ? k.v.toFixed(3) : "—", k ? (k.v * 16).toFixed(2) : "—"]; })} note="Weight changes with the wall thickness. Weigh one pipe of yours to be sure." />
      </Part>
      <Part title="Cutting formula">
        <div className="mx-auto w-full max-w-sm"><DimensionedElevation item={ex.item} /></div>
        <Table head={["Piece", "Formula", "5 × 4 ft"]} rows={[...[...same.values()].map((x) => [<Two key="n" a={x.names.join(", ")} b={x.sec} />, x.rule || "—", inSut(x.len)]), ...gl.map((x) => [x.r, x.rule || "—", inSut(x.len)])]}
          note={`${s.casement ? "Two shutters" : "2 track, 2 glass shutters"}, width and height outside the frame. 1 inch = 8 sut. ${s.id === "normal-18" || s.id === "domal-27" || s.id === "z-40" ? "" : "Worked out from the section drawings: cut one window first and check it."}`} />
      </Part>
      <Part title={`Material for the usual sizes in ${s.name}`}>
        <Table head={["Size", "Pipe, ft", "Weight, kg", "Glass, sq ft"]} rows={sizes.map((z) => { const q = answer(s, t0, z.w, z.h); return [<a key="a" className="underline" href={`/${windowSizePage(z).slug}`}>{z.w} × {z.h} ft</a>, Math.round(q.ft), kg(q.kg), q.glassSqft.toFixed(1)]; })} note={s.casement ? "One window with two shutters." : "One window, 2 track."} />
      </Part>
      <Asked list={[
        [`What is the weight of a ${s.name} window?`, `${(a.kg! / (w0 * h0)).toFixed(2)} kg of aluminium per sq ft for a 5 × 4 ft window${three?.kg ? ` in 2 track, and ${(three.kg / (w0 * h0)).toFixed(2)} kg in 3 track with wire mesh` : ""}. Smaller windows weigh more per sq ft.`],
        ["What is the glass size?", `For 5 × 4 ft: ${a.glass.map((g) => `${g.n} pieces of ${inSut(g.w)} × ${inSut(g.h)}`).join(", ")}.`],
        ...(s.casement ? [] : [["Can it take a wire mesh shutter?", s.tracks.includes(3) ? "Yes, with a 3 track frame: two glass shutters and one wire mesh shutter." : "Not in the sections listed here."] as [string, string]]),
      ]} />
    </GuidePage>
  );
}
