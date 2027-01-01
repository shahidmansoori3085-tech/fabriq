import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Asked, GuidePage, Part, Table, Two, pageMeta } from "@/components/guide";
import { DimensionedElevation } from "@/components/eng-sheet";
import { RateCalc } from "@/components/window-calc";
import { DOOR_SIZES, HUBS, doorSizePage, type Size } from "@/lib/guide-families";
import { answerOther, inSut } from "@/lib/guide-math";

export const dynamicParams = false;
export const generateStaticParams = () => DOOR_SIZES.map((s) => ({ size: s.slug }));
type P = { params: Promise<{ size: string }> };
const find = async (p: P["params"]): Promise<Size> => { const { size } = await p; return DOOR_SIZES.find((s) => s.slug === size) ?? notFound(); };
export async function generateMetadata({ params }: P): Promise<Metadata> { return pageMeta(doorSizePage(await find(params))); }
const meta = (palla: string, mix: string, chokhat = "needed") => ({ palla, chokhat, zonemix: mix, rails: String(mix.length - 1) });
const pcs = (ps: { w: number; h: number; n: number }[]) => ps.map((p) => `${inSut(p.w)} × ${inSut(p.h)}, ${p.n} pc${p.n > 1 ? "s" : ""}`).join("; ") || "—";

export default async function Page({ params }: P) {
  const s = await find(params), area = s.w * s.h;
  const kinds = [["50", "2 × 1 inch"], ["60", "2½ × 1 inch"], ["75", "3 × 1 inch"]].map(([p, name]) => ({ name, a: answerOther("door", s.w, s.h, meta(p, "SS")) }));
  const main = kinds[1].a, half = answerOther("door", s.w, s.h, meta("60", "GS")), glass = answerOther("door", s.w, s.h, meta("60", "GG")), three = answerOther("door", s.w, s.h, meta("60", "SSS")), old = answerOther("door", s.w, s.h, meta("60", "SS", "existing"));
  const kg = (n: number | null) => (n === null ? "—" : n.toFixed(1));
  return (
    <GuidePage page={doorSizePage(s)} parent={{ name: HUBS.doors.label, href: `/${HUBS.doors.slug}` }} h1={`${s.w} × ${s.h} ft aluminium door`} action="Calculate my door"
      intro={<p>A {s.w} × {s.h} ft door is {area} sq ft, {Math.round(s.w * 304.8)} × {Math.round(s.h * 304.8)} mm outside the frame. {s.w <= 2.5 ? "It is a usual bathroom or toilet size." : "It is a usual room or shop size."} Here is the section it takes, every cutting size, and the sheet or glass.</p>}
      end={{ h: "Doors, windows and partitions in one job", p: "FabriQ works out the whole job together: section to buy, sheet and glass sizes, hinges and locks by your own rule, and the quotation." }}
      near={{ title: "Other door sizes", links: DOOR_SIZES.filter((o) => o.slug !== s.slug).map((o) => ({ href: `/${doorSizePage(o).slug}`, label: `${o.w} × ${o.h} ft` })) }}>
      <Part title="Which section, and how heavy">
        <Table head={["Shutter section", "Pipe, ft", "Weight, kg"]} rows={kinds.map(({ name, a }) => [name, Math.round(a.ft), kg(a.kg)])} note="With the outer frame (pattam) on three sides, one middle rail, sheet above and below. Weight is of the aluminium pipe only." />
        <p>With your own wooden or stone frame already in place, only the shutter is made: {Math.round(old.ft)} ft of pipe, {kg(old.kg)} kg in 2½ inch section.</p>
      </Part>
      <Part title="Cutting size in 2½ inch section">
        <div className="mx-auto w-full max-w-xs"><DimensionedElevation item={main.item} /></div>
        <Table head={["Section", "Length", "Pcs"]} rows={main.cuts.map((c) => [<Two key="n" a={c.section} b={c.where} />, inSut(c.len), c.qty])} note="1 inch = 8 sut. The shutter is smaller than the frame so the door opens freely." />
      </Part>
      <Part title="Sheet and glass sizes">
        <Table head={["Door", "Sheet", "Glass"]} rows={[["Full sheet, 1 middle rail", pcs(main.sheet), "—"], ["Full sheet, 2 middle rails", pcs(three.sheet), "—"], ["Glass above, sheet below", pcs(half.sheet), pcs(half.glass)], ["Full glass, 1 middle rail", "—", pcs(glass.glass)]]} />
      </Part>
      <Part title={`Price of a ${s.w} × ${s.h} door at your rate`}>
        <p>Doors are priced by sq ft or as one piece. By sq ft:</p>
        <RateCalc sqft={area} />
      </Part>
      <Asked list={[
        [`How many sq ft is a ${s.w} × ${s.h} door?`, `${area} sq ft.`],
        ["2 inch, 2½ inch or 3 inch section?", `For ${s.w} × ${s.h} ft the pipe weighs ${kinds.map((k) => `${kg(k.a.kg)} kg in ${k.name.split(" ")[0]} inch`).join(", ")}. A wider section holds the lock and hinges better. 2 inch is common for bathrooms.`],
        ["What hardware does the door need?", "Hinges, a lock or tower bolt, a handle, a door stopper, and a door closer if it must shut by itself. Glass needs rubber on both sides."],
        ...(main.notes.length ? [["Anything to watch at this size?", main.notes.join(" ")] as [string, string]] : []),
      ]} />
    </GuidePage>
  );
}
