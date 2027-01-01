import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { PriceCalc } from "@/components/small-calcs";
import { CHOOSING } from "@/lib/guide-families";
import { SERIES, answer } from "@/lib/guide-math";

const G = CHOOSING.find((x) => x.slug === "aluminium-window-price-per-sq-ft")!;
export const metadata = pageMeta(G);
export default function Page() {
  const a = answer(SERIES[0], 2, 5, 4), list = SERIES.filter((s) => !s.casement), small = answer(SERIES[0], 2, 3, 3), big = answer(SERIES[0], 2, 8, 5);
  return (
    <GuidePage page={G} h1="Aluminium window price per sq ft" action="Cost a whole job"
      intro={<><p>There is no single price per sq ft. It follows from five things: the weight of aluminium, the glass, the hardware, the labour and the margin. Type the rates of your city and see the price for your size and series.</p><p>We do not print a market rate here, because aluminium changes from day to day and a wrong number would cost you.</p></>}
      near={{ title: "See also", links: [...CHOOSING.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label }))] }}
      end={{ h: "For a full site", p: "FabriQ adds the weight, glass and hardware of every window in the job, with your rates, and shows what is left for you before you give a price." }}>
      <div className="pb-10"><PriceCalc series={SERIES} start={{ id: "normal-18", tracks: 2, w: 5, h: 4 }} first={{ kg: a.kg!, glass: a.glassSqft, mesh: a.meshSqft }} /></div>
      <Part title="Why two rates for the same window differ">
        <p>Mostly because of the series. This is the aluminium in a 5 × 4 ft window, per sq ft:</p>
        <Table head={["Series", "2 track, kg per sq ft", "3 track, kg per sq ft"]} rows={list.map((s) => [s.name, (answer(s, 2, 5, 4).kg! / 20).toFixed(2), (answer(s, 3, 5, 4).kg! / 20).toFixed(2)])} note="Multiply by your rate per kg to get the aluminium cost of one sq ft." />
      </Part>
      <Part title="Small windows cost more per sq ft"><Table head={["Normal 18 mm, 2 track", "Kg", "Kg per sq ft"]} rows={[["3 × 3 ft", small.kg!.toFixed(1), (small.kg! / 9).toFixed(2)], ["5 × 4 ft", a.kg!.toFixed(1), (a.kg! / 20).toFixed(2)], ["8 × 5 ft", big.kg!.toFixed(1), (big.kg! / 40).toFixed(2)]]} /><p>A small window has nearly as many pieces and the same lock and bearings. Many shops set a minimum, for example charging at least 9 or 10 sq ft.</p></Part>
      <Part title="What to ask before you compare quotations"><ul className="flex list-disc flex-col gap-2 pl-5"><li>Which series, and is the section light or heavy gauge?</li><li>2 track or 3 track with mesh?</li><li>Glass: how many mm, plain or toughened?</li><li>Colour: powder coated, anodised or wood finish?</li><li>Are fitting, silicone and transport included? And GST?</li></ul></Part>
      <Asked list={[
        ["How is the price of a 4 × 4 window worked out?", "4 × 4 = 16 sq ft, multiplied by the rate per sq ft. Or from cost: kg × rate per kg, plus glass, hardware, labour and margin. The calculator above does both."],
        ["Does the rate include glass?", "Usually yes for windows, but ask. Some shops quote the frame and glass apart."],
        ["Is Domal costlier than Normal?", `It has more aluminium: ${(answer(SERIES.find((s) => s.id === "domal-27")!, 2, 5, 4).kg! / a.kg!).toFixed(1)} times as much in a 5 × 4 ft 2 track window.`],
      ]} />
    </GuidePage>
  );
}
