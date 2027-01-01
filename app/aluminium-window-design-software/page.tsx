import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { Demo3D } from "@/components/demo-3d";
import { DimensionedElevation } from "@/components/eng-sheet";
import { SOFTWARE } from "@/lib/guide-families";
import { DOMAL, SERIES, work } from "@/lib/guide-math";

const G = SOFTWARE.find((x) => x.slug === "aluminium-window-design-software")!;
export const metadata = pageMeta(G);
export default function Page() {
  return (
    <GuidePage page={G} h1="Aluminium window design software" action="Design my window"
      intro={<p>Choose the series, the track and the size. FabriQ draws the window to scale and builds it in 3D from its real sections, so you and the customer see the same window before a pipe is cut. Open one below and turn it with a finger.</p>}
      end={{ h: "Show it at the site", p: "Type the customer's own size, open 3D and change the colour in front of him. The material list for that window is already made." }}
      near={{ title: "By what you need", links: SOFTWARE.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })) }}>
      <div className="pb-10"><Demo3D series={SERIES} /></div>
      <Part title="What you can choose">
        <Table left={2} head={["Choice", "Options"]} rows={[
          ["Series", `${SERIES.length}, from Normal 18 mm to Gulf 35 mm and Z section`], ["Track", "2 or 3, and up to 5 in Domal 35 mm"], ["Each shutter", "Glass, wire mesh or sheet"], ["Opening", "Half, or wider with three glass shutters"],
          ["Top", "Full sliding, or fixed glass above"], ["Colour in 3D", "Anthracite grey, black, silver, champagne, white"],
        ]} />
      </Part>
      <Part title="A drawing with sizes, for every window">
        <div className="mx-auto w-full max-w-md"><DimensionedElevation item={work("window", 6, 5, { ...DOMAL(3), domalFix: "yes", domalFixFt: "1.5" }).item} /></div>
        <p>6 × 5 ft in Domal 27 mm with 1½ ft fixed glass on top. The drawing goes on the cutting sheet and a small one on the quotation.</p>
      </Part>
      <Part title="Design that can be made">
        <p>A picture program draws any window. Here the drawing comes from the section sizes, so the same design also gives its cutting, glass and weight. If a shutter would be too narrow or the glass too large, it says so.</p>
        <p>It is not a CAD program: it does not make DWG files or plans of a whole building.</p>
      </Part>
      <Asked list={[
        ["Does 3D work on a phone?", "Yes, on most phones of the last few years, in Chrome or Safari."], ["Can I add my own section?", "Yes. In Window settings a section can be added with its size, and a series can be made from your own sections."],
        ["Is there grill design?", "No. FabriQ covers the aluminium window, door and partition, not MS grills."],
      ]} />
    </GuidePage>
  );
}
