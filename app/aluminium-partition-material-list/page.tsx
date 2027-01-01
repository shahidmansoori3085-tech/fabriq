import { Asked, GuidePage, Part, Table, Two, guideMeta } from "@/components/guide";
import { DimensionedElevation } from "@/components/eng-sheet";
import { buyText, cutRows, inSut, work } from "@/lib/guide-math";
import { getSection } from "@/lib/engine/sections";

const SLUG = "aluminium-partition-material-list";
export const metadata = guideMeta(SLUG);
const META = { partDoor: "yes", partDoorW: "3", partDoorH: "7", partSheetFt: "0", partBayFt: "2.5", partRowFt: "3.5" };
const USE: Record<string, string> = {
  partition_frame: "Outside frame: top, sides and bottom", partition_divider: "Inside: uprights, cross pieces and around the door",
  glazing_clip: "Holds the glass: one clip on each of the four sides of an opening",
};

/** the engine's own names for a partition's pieces, in plain words */
const plainWhere = (w: string) => [...new Set(w.split(", ").map((x) => x.replace(/^(SP|DP) /, "").replace(/ \d+( Clip)?$/, "$1").replace(/ Clip$/, "")
  .replace("Glass-row", "Cross piece").replace("Vertical", "Upright").replace("Door-jamb", "Beside the door").replace("Door-head", "Over the door")
  .replace(/^Door (Top|Bottom|Left|Right|Middle)$/, (_m, s: string) => `Door ${s.toLowerCase()}`)))].join(", ");

export default function Page() {
  const w = work("partition", 10, 8, META), plain = work("partition", 10, 8, { ...META, partDoor: "no" }), g = w.list;
  return (
    <GuidePage slug={SLUG} h1="Aluminium partition material list" action="Calculate my partition"
      intro={<p>What a 10 × 8 ft aluminium partition with a 3 × 7 ft door takes: sections to buy, every cutting size and the glass. Then how to work out any other size.</p>}
      end={{ h: "Any size, with a door or without", p: "Give the width, the height, the gap between uprights and the door. FabriQ draws the partition and gives its material, cutting sheet and glass order." }}>
      <Part title="Material for 10 × 8 ft with a door">
        <div className="mx-auto w-full max-w-sm"><DimensionedElevation item={w.item} /></div>
        <Table head={["Section", "Buy"]} rows={g.sections.map((s) => { const x = getSection(s.sectionId); return [<Two key="n" a={`${x.label.replace(/ \d+×\d+$/, "")}${x.size ? `, ${x.size} mm` : ""}`} b={USE[s.sectionId] ?? (/center|rail/i.test(x.label) ? "Middle of the door" : "The door's four sides")} />, buyText(s.stock)]; })}
          note="Uprights about 2½ ft apart, one cross piece, glass in every opening. Pipes of 16 ft, clip of 12 ft." />
      </Part>
      <Part title="Cutting sizes">
        <Table head={["Section", "Length", "Pcs"]} rows={cutRows(g).map((r) => [<Two key="n" a={r.section} b={plainWhere(r.where)} />, inSut(r.len), r.qty])} />
      </Part>
      <Part title="Glass">
        <Table head={["Glass size", "Pcs"]} rows={g.glass.map((x) => [`${inSut(x.width)} × ${inSut(x.height)}`, x.count])} note={`${g.glassSqft.toFixed(1)} sq ft in all. Sheet or board can be put in the lower openings in place of glass: the pipes stay the same.`} />
      </Part>
      <Part title="The same partition without a door">
        <Table head={["Section", "Buy"]} rows={plain.list.sections.map((s) => [getSection(s.sectionId).label, buyText(s.stock)])} />
      </Part>
      <Part title="How to calculate another size">
        <ol className="flex list-decimal flex-col gap-2 pl-5">
          <li>Frame: one piece of the full width on top, two sides, and the bottom between the uprights.</li>
          <li>Uprights: divide the width by the gap you keep, usually 2 to 3 ft. Keep the gap the same so the glass is one size.</li>
          <li>Cross pieces: one for every opening in each row, cut to the clear width between uprights.</li>
          <li>Clip: four sides of every opening.</li>
          <li>Glass: the clear opening less a little on each side, so it goes in without force.</li>
        </ol>
      </Part>
      <Asked list={[
        ["Which section is used for a partition?", "Mostly 2½ × 1½ inch: a single-groove section outside and a double-groove divider inside, with a glazing clip."],
        ["Does the door take its own section?", "Yes. The door is made of door sections, 2 or 2½ or 3 inch, with a middle rail. It hangs between two uprights."],
        ["What hardware does it need?", "Hinges or floor spring, lock, handle and door closer for the door, rubber for the glass, screws and wall plugs for the frame. FabriQ keeps your own hardware list for every partition."],
      ]} />
    </GuidePage>
  );
}
