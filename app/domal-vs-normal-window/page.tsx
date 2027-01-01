import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { CHOOSING } from "@/lib/guide-families";
import { SERIES, answer, inSut } from "@/lib/guide-math";

const G = CHOOSING.find((x) => x.slug === "domal-vs-normal-window")!;
export const metadata = pageMeta(G);
export default function Page() {
  const n = SERIES[0], d = SERIES.find((s) => s.id === "domal-27")!, S = [[4, 4], [5, 4], [6, 5]] as const;
  return (
    <GuidePage page={G} h1="Domal window vs normal aluminium window" action="Compare for my size" near={{ title: "See also", links: CHOOSING.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })) }}
      intro={<p>Both slide and both can take the same kind of glass. The difference is in the shutter: Normal is made of thin 18 mm sections joined straight, Domal of one rounded 27 mm section joined at 45°. That changes the weight, the look and the price.</p>}
      end={{ h: "Give the customer both", p: "Make the same window in both series in FabriQ and send two quotations. The customer sees what the extra money buys." }}>
      <Part title="Same window, both series"><Table head={["2 track", "Normal 18, kg", "Domal 27, kg", "Domal is"]} rows={S.map(([w, h]) => { const a = answer(n, 2, w, h).kg!, b = answer(d, 2, w, h).kg!; return [`${w} × ${h} ft`, a.toFixed(1), b.toFixed(1), `${(b / a).toFixed(1)} times`]; })} /></Part>
      <Part title="Point by point"><Table left={2} head={["", "Normal 18 mm", "Domal 27 mm"]} rows={[
        ["Shutter", "Handle, interlock, two bearings", "One section, all four sides"], ["Corners", "90°, screwed", "45°, with corner cleats"], ["Shutter pipe seen", "40 mm wide", "65 mm wide, rounded"], ["Glass, 5 × 4 ft", ...[n, d].map((s) => { const g = answer(s, 2, 5, 4).glass[0]; return `${inSut(g.w)} × ${inSut(g.h)}`; })],
        ["To make", "Simple machine, quick", "Needs exact 45° cutting"], ["Repair", "Any shop", "Most shops"],
      ]} /></Part>
      <Part title="Which one"><ul className="flex list-disc flex-col gap-2 pl-5"><li><b>Normal:</b> rented house, shop, small window, tight budget.</li><li><b>Domal:</b> own home, front side, shutter wider than about 2½ ft, or where a stiffer feel is wanted.</li><li><b>Neither:</b> for very large openings look at 35 mm Domal, Euro or Gulf sections.</li></ul></Part>
      <Asked list={[["Is Domal stronger?", "The shutter section is thicker and closed on all sides, so it bends less. Gauge matters too: a light Domal can be weaker than it looks."], ["Does Domal stop more dust and water?", "It can, because of the interlock clip and wider overlap. Good wool pile and clean drain holes matter as much."], ["Is a Domal window a system window?", "No. System windows come as tested sets from one maker, with their own hardware. Domal is a section series any fabricator can use."]]} />
    </GuidePage>
  );
}
