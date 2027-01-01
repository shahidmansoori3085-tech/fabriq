import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Asked, GuidePage, Part, Table, Two, pageMeta } from "@/components/guide";
import { DimensionedElevation } from "@/components/eng-sheet";
import { RateCalc } from "@/components/window-calc";
import { HUBS, PARTITION_SIZES, partitionSizePage, type Size } from "@/lib/guide-families";
import { answerOther, inSut, plainWhere } from "@/lib/guide-math";

export const dynamicParams = false;
export const generateStaticParams = () => PARTITION_SIZES.map((s) => ({ size: s.slug }));
type P = { params: Promise<{ size: string }> };
const find = async (p: P["params"]): Promise<Size> => { const { size } = await p; return PARTITION_SIZES.find((s) => s.slug === size) ?? notFound(); };
export async function generateMetadata({ params }: P): Promise<Metadata> { return pageMeta(partitionSizePage(await find(params))); }
const meta = (door: boolean, bay = "2.5", row = "3.5") => ({ partDoor: door ? "yes" : "no", partDoorW: "3", partDoorH: "7", partSheetFt: "0", partBayFt: bay, partRowFt: row });

export default async function Page({ params }: P) {
  const s = await find(params), area = s.w * s.h, door = answerOther("partition", s.w, s.h, meta(true)), plain = answerOther("partition", s.w, s.h, meta(false));
  const gaps = ["2", "2.5", "3", "4"].map((g) => ({ g, a: answerOther("partition", s.w, s.h, meta(true, g)) }))
    // two gaps that come to the same number of bays are one line
    .filter((x, i, all) => all.findIndex((y) => Math.round(y.a.ft) === Math.round(x.a.ft) && y.a.glass.length === x.a.glass.length && y.a.glass.every((q, k) => q.w === x.a.glass[k].w && q.n === x.a.glass[k].n)) === i);
  const names = [...new Set([...door.sections, ...plain.sections].map((x) => x.name))];
  const count = (a: typeof door) => a.glass.reduce((n, g) => n + g.n, 0);
  return (
    <GuidePage page={partitionSizePage(s)} parent={{ name: HUBS.partitions.label, href: `/${HUBS.partitions.slug}` }} h1={`${s.w} × ${s.h} ft aluminium partition`} action="Calculate my partition"
      intro={<p>A {s.w} × {s.h} ft partition is {area} sq ft. Here is its material in 2½ × 1½ inch section, with a 3 × 7 ft door and without, the glass sizes, and how the gap between uprights changes it.</p>}
      end={{ h: "Your own gap, door and height", p: "In FabriQ choose the gap between uprights, the rows of glass and the door. The drawing, material, glass order and cutting sheet follow." }}
      near={{ title: "Other partition sizes", links: PARTITION_SIZES.filter((o) => o.slug !== s.slug).map((o) => ({ href: `/${partitionSizePage(o).slug}`, label: `${o.w} × ${o.h} ft` })) }}>
      <Part title="Material to buy">
        <div className="mx-auto w-full max-w-md"><DimensionedElevation item={door.item} /></div>
        <Table head={["Section", "With door", "No door"]} rows={names.map((n) => { const a = door.sections.find((x) => x.name === n), b = plain.sections.find((x) => x.name === n); return [<Two key="n" a={n} b={(a ?? b)!.size ? `${(a ?? b)!.size.replace("x", "×")} mm` : ""} />, a?.buy ?? "—", b?.buy ?? "—"]; })} note="Uprights about 2½ ft apart, rows of glass about 3½ ft high, pipes of 16 ft, clip of 12 ft." />
      </Part>
      <Part title="Glass sizes">
        <Table head={["With door", "Pcs"]} rows={door.glass.map((g) => [`${inSut(g.w)} × ${inSut(g.h)}`, g.n])} note={`${door.glassSqft.toFixed(1)} sq ft of glass in ${count(door)} pieces.`} />
        <Table head={["Without a door", "Pcs"]} rows={plain.glass.map((g) => [`${inSut(g.w)} × ${inSut(g.h)}`, g.n])} note={`${plain.glassSqft.toFixed(1)} sq ft of glass in ${count(plain)} pieces.`} />
      </Part>
      {gaps.length > 1 && <Part title="What the gap between uprights does">
        <Table head={["Gap asked", "Pipe, ft", "Glass, pcs", "Widest glass"]} rows={gaps.map(({ g, a }) => [`${g} ft`, Math.round(a.ft), count(a), inSut(Math.max(...a.glass.map((x) => x.w)))])} note="Pipe and clip together, with the door. The gap is adjusted a little so every bay is equal." />
        <p>A wider gap saves pipe and clip, but the glass gets bigger and heavier. Choose thicker glass with it.</p>
      </Part>}
      <Part title="Cutting list, with the door">
        <Table head={["Section", "Length", "Pcs"]} rows={door.cuts.map((c) => [<Two key="n" a={c.section} b={plainWhere(c.where)} />, inSut(c.len), c.qty])} />
      </Part>
      <Part title={`Price of a ${s.w} × ${s.h} partition at your rate`}><RateCalc sqft={area} /></Part>
      <Asked list={[
        [`How many sq ft is a ${s.w} × ${s.h} partition?`, `${area} sq ft, door included. A 3 × 7 ft door is 21 sq ft of it; some shops charge the door separately.`],
        ["Can the lower part be sheet or board?", "Yes. The pipes stay the same, only the filling changes: sheet, board or frosted glass in the lower row."],
        ["How much clip is needed?", `${door.sections.find((x) => /clip/i.test(x.name))?.buy ?? "—"} with the door, ${plain.sections.find((x) => /clip/i.test(x.name))?.buy ?? "—"} without. It goes on all four sides of every glass.`],
      ]} />
    </GuidePage>
  );
}
