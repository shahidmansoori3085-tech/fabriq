import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { ShapeCalc } from "@/components/small-calcs";
import { WEIGHT_HUB, weightPage } from "@/lib/guide-families";
import { SHAPES, kgPerM, possible, type Shape } from "@/lib/shapes-weight";

export const dynamicParams = false;
export const generateStaticParams = () => SHAPES.map((s) => ({ shape: s.id }));
type P = { params: Promise<{ shape: string }> };
const find = async (p: P["params"]): Promise<Shape> => { const { shape } = await p; return SHAPES.find((s) => s.id === shape) ?? notFound(); };
export async function generateMetadata({ params }: P): Promise<Metadata> { return pageMeta(weightPage(await find(params))); }

export default async function Page({ params }: P) {
  const s = await find(params), ex = s.start, m = kgPerM(s, ex), two = s.fields.some((f) => f.k === "b"), title = s.name.toLowerCase().replace("aluminium ", "");
  const dim = (a: number, b: number) => (two ? `${a} × ${b}` : s.id === "square-pipe" ? `${a} × ${a}` : String(a)), walls = s.walls.length ? s.walls : [0];
  const exText = `${dim(ex.a, ex.b)} mm${ex.t ? `, ${ex.t} mm thick` : ""}`;
  return (
    <GuidePage page={weightPage(s)} parent={{ name: WEIGHT_HUB.label, href: `/${WEIGHT_HUB.slug}` }} h1={`${s.name} weight calculator`} action="Cost a whole window by weight"
      intro={<p>Weight of {s.name.toLowerCase()} ({s.also}) in kg for any size, and a chart for the usual sizes. {exText[0].toUpperCase() + exText.slice(1)} weighs {m.toFixed(3)} kg per metre, or {(m * 3.6576).toFixed(2)} kg for 12 ft.</p>}
      end={{ h: "Window and door sections by weight", p: "FabriQ knows the weight of window, door and partition sections and adds up the whole job in kg, with your rate." }}
      near={{ title: "Other shapes", links: SHAPES.filter((x) => x.id !== s.id).map((x) => ({ href: `/${weightPage(x).slug}`, label: x.name.replace("Aluminium ", "").replace(/^./, (c) => c.toUpperCase()) })) }}>
      <div className="pb-10"><ShapeCalc id={s.id} /></div>
      <Part title="Weight per metre, in kg">
        <Table head={["Size, mm", ...walls.map((w) => (w ? `${w} mm` : "kg per m"))]} rows={s.sizes.map(([a, b]) => [dim(a, b), ...walls.map((t) => { const v = { a, b: b || (s.id === "square-pipe" ? a : 0), t }; return possible(s, v) ? kgPerM(s, v).toFixed(3) : "—"; })])} note={`${s.walls.length ? "Across: thickness. " : ""}Worked out at 2.7 g per cm³ for sharp corners. A real pipe with rounded corners is a little lighter.`} />
      </Part>
      <Part title="Weight of one 12 ft length, in kg">
        <Table head={["Size, mm", ...walls.map((w) => (w ? `${w} mm` : "kg"))]} rows={s.sizes.map(([a, b]) => [dim(a, b), ...walls.map((t) => { const v = { a, b: b || (s.id === "square-pipe" ? a : 0), t }; return possible(s, v) ? (kgPerM(s, v) * 3.6576).toFixed(2) : "—"; })])} note="For 16 ft, multiply by 1.333." />
      </Part>
      <Part title="The formula">
        <p><b>Weight per metre, kg = {s.formula}</b>, with every size in mm.</p>
        <p>Example, {exText}: {m.toFixed(3)} kg per metre. Divide by 3.281 for one foot: {(m * 0.3048).toFixed(3)} kg.</p>
      </Part>
      <Asked list={[
        [`Why does my ${title} weigh less than the chart?`, "The wall is usually thinner than the name says. Measure it with a calliper at the cut end, or weigh one full length and divide."],
        ["Is the weight the same for every alloy?", "Nearly. 6063 and 6061, used for most sections, are both about 2.7 g per cm³. Powder coating adds a little."],
        ["How is the price worked out from weight?", "Kg × the day's rate per kg. Dealers quote the rate with the finish: mill, powder coated or anodised. Type it above to see the price."],
      ]} />
    </GuidePage>
  );
}
