import { Asked, GuidePage, Part, Table, Two, guideMeta } from "@/components/guide";
import { DimensionedElevation } from "@/components/eng-sheet";
import { DOMAL, NORMAL, cutRows, inSut, work, type Worked } from "@/lib/guide-math";
import { getSection } from "@/lib/engine/sections";
import { toFeet } from "@/lib/engine/units";

const SLUG = "aluminium-window-cutting-list";
export const metadata = guideMeta(SLUG);

function CutTable({ w, caption }: { w: Worked; caption: string }) {
  const g = w.list.glass[0];
  return <Table caption={caption} head={["Section", "Length", "Angle", "Pcs"]} rows={cutRows(w.list).map((r) => [<Two key="n" a={r.section} b={r.where === r.section ? "" : r.where} />, inSut(r.len), `${r.deg}°`, r.qty])}
    note={`Glass: ${g.count} pieces of ${inSut(g.width)} × ${inSut(g.height)}. 1 inch = 8 sut.`} />;
}

export default function Page() {
  const normal = work("window", 5, 4, NORMAL(2)), domal = work("window", 6, 4, DOMAL(3)), job = work("window", 5, 4, NORMAL(2), 4);
  const packed = job.list.bars.map((b) => ({ name: getSection(b.sectionId).label, ft: toFeet(b.barLength), line: [...b.pieces.reduce((m, p) => m.set(p.length, (m.get(p.length) ?? 0) + 1), new Map<number, number>())].map(([l, n]) => `${inSut(l)}${n > 1 ? ` × ${n}` : ""}`).join(" + "), left: inSut(b.waste) }));
  return (
    <GuidePage slug={SLUG} h1="Aluminium window cutting list" action="Make my cutting list"
      intro={<p>A cutting list tells the karigar every piece of the window: which section, how long, straight or 45°, and how many. Here are two ready ones, for Normal 18 mm and Domal 27 mm.</p>}
      end={{ h: "A cutting list for your own sizes", p: "Enter the sizes in FabriQ. You get every piece, which pipe to cut it from and a drawing of each window, as one PDF for the workshop." }}>
      <Part title="Normal 18 mm, 2 track, 5 × 4 ft">
        <div className="mx-auto w-full max-w-sm"><DimensionedElevation item={normal.item} /></div>
        <CutTable w={normal} caption="One window, 60″ × 48″" />
        <p>The side tracks are cut to the full height. The top and bottom tracks fit between them, so they are a little short of the width. Handle and interlock are the shutter&apos;s height. Bearings go between them.</p>
      </Part>
      <Part title="Domal 27 mm, 3 track with mesh, 6 × 4 ft">
        <div className="mx-auto w-full max-w-sm"><DimensionedElevation item={domal.item} /></div>
        <CutTable w={domal} caption="One window, 72″ × 48″" />
        <p>In Domal the frame and the shutters are cut at 45°, so all four sides are measured outside to outside. The interlock clip is cut straight.</p>
      </Part>
      <Part title="Which pipe to cut each piece from">
        <p>The list is half the work. The other half is the order of cutting. For four windows of 5 × 4 ft in Normal 18 mm, from 16 ft pipes:</p>
        <Table head={["Section", "Pipe", "Cut from it", "Left"]} left={1} rows={packed.map((b) => [b.name, `${b.ft}′`, b.line, b.left])}
          note="The last pipe of a section is bought only as long as it is needed. Pipes come a few mm longer than 16 ft, which covers the blade where the pieces fit exactly." />
      </Part>
      <Asked list={[
        ["Is the cutting size the same for every company's section?", "No. The minus changes with the section, by a few sut. Cut one window first and check it. In FabriQ you can change any minus once, and every next job follows it."],
        ["90° or 45° cutting for Normal sections?", "Both are made. At 90° the top and bottom track fit between the sides. At 45° all four sides are cut to full length. FabriQ gives the list either way."],
        ["Can I get the cutting list in mm?", "Yes, sizes can be typed in feet, inch-sut or mm."],
      ]} />
    </GuidePage>
  );
}
