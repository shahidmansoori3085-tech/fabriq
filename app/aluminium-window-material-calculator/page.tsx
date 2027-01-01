import { Asked, GuidePage, Part, Table, guideMeta } from "@/components/guide";
import { WindowCalc } from "@/components/window-calc";
import { DOMAL, NORMAL, SERIES, answer, buyText, inSut, listKg, work } from "@/lib/guide-math";
import { getSection } from "@/lib/engine/sections";
import { PIPE_KG } from "@/lib/section-weights";

const SLUG = "aluminium-window-material-calculator";
export const metadata = guideMeta(SLUG);
const SIZES: [number, number][] = [[3, 3], [4, 3], [4, 4], [5, 4], [6, 4], [6, 5], [8, 5]];
const kg = (n: number | null) => (n === null ? "—" : n.toFixed(1));

export default function Page() {
  const sizeRows = (meta: Record<string, string>) => SIZES.map(([w, h]) => {
    const { list } = work("window", w, h, meta), feet = list.totals.totalPipeFt;
    return [`${w} × ${h} ft`, Math.round(feet), kg(listKg(list)), list.glassSqft.toFixed(1), list.mesh.sqft.toFixed(1)];
  });
  const head = ["Window", "Pipe, ft", "Weight, kg", "Glass, sq ft", "Mesh, sq ft"];
  const ex = work("window", 6, 4, NORMAL(3)), ten = work("window", 6, 4, NORMAL(3), 10);
  const one = listKg(ex.list)!, many = listKg(ten.list)!;
  const g = ex.list.glass[0];
  return (
    <GuidePage slug={SLUG} h1="Aluminium window material calculator" action="Calculate my window"
      intro={<>
        <p>Choose the series, type the size, and see the pipes to buy, weight, glass and every cutting size. {SERIES.length} series, from Normal 18 mm to Gulf 35 mm. No login needed here.</p>
      </>}
      end={{ h: "Your sizes, your series", p: "Enter width, height and quantity. FabriQ gives pipes to buy for the whole job, glass sizes, weight, cutting sheet and the order on WhatsApp. Free to use." }}>
      <div className="pb-10"><WindowCalc series={SERIES} start={{ id: "normal-18", tracks: 3, w: 4, h: 4 }} first={answer(SERIES[0], 3, 4, 4)} /></div>
      <Part title="Normal 18 mm, 3 track with wire mesh">
        <Table head={head} rows={sizeRows(NORMAL(3))} caption="2 glass shutters + 1 wire mesh shutter" note="For one window, with the cut piece bought to the foot. Glass and mesh are the cut sizes, not the window's area." />
      </Part>
      <Part title="Domal 27 mm, 3 track with wire mesh">
        <Table head={head} rows={sizeRows(DOMAL(3))} caption="2 glass shutters + 1 wire mesh shutter" note="27 × 65 mm shutter on all four sides, 45° frame, interlock clip where the shutters meet." />
      </Part>
      <Part title="One window, worked out in full">
        <p>A 6 × 4 ft window in Normal 18 mm, 3 track, with two glass shutters and one wire mesh shutter:</p>
        <Table head={["Section", "Buy", "Weight, kg"]} rows={ex.list.sections.map((s) => [getSection(s.sectionId).label, buyText(s.stock), (PIPE_KG[s.sectionId] / 16 * s.stock.reduce((a, x) => a + x.full * x.ft + x.pieces.reduce((p, q) => p + q, 0), 0)).toFixed(1)])}
          note={`Glass: ${g.count} pieces of ${inSut(g.width)} × ${inSut(g.height)}. Wire mesh: 1 piece of the same size. Pipes are 16 ft.`} />
        <p><b>For ten windows, do not multiply by ten.</b> Ten times {one.toFixed(1)} kg is {(one * 10).toFixed(0)} kg, but ten of this window take {many.toFixed(0)} kg. On a job the pipes are bought full, and how the pieces fit in them decides the quantity. So work out the whole job together, not window by window.</p>
      </Part>
      <Part title="How to calculate it by hand">
        <ol className="flex list-decimal flex-col gap-2 pl-5">
          <li>Write every piece with its cutting size: track on four sides, then handle, interlock and bearings of each shutter.</li>
          <li>Put the same section together, across all windows of the job.</li>
          <li>Fit the pieces into 16 ft (or 12, 15 ft) pipes, longest first. What is left at the end is scrap, or a piece for the next job.</li>
          <li>Weight = running feet × kg per foot of that section.</li>
          <li>Glass is the shutter&apos;s inside size plus what goes into the groove, not the window size.</li>
        </ol>
      </Part>
      <Asked list={[
        ["How many pipes for a 5 × 4 window?", `In Normal 18 mm, 2 track: about ${Math.round(work("window", 5, 4, NORMAL(2)).list.totals.totalPipeFt)} ft in five sections. In 3 track with mesh: about ${Math.round(work("window", 5, 4, NORMAL(3)).list.totals.totalPipeFt)} ft.`],
        ["How much wastage should I keep?", `Do not add a fixed percent. It depends on how the pieces fit in the pipe. For ten windows of 6 × 4 ft in Normal 18 mm, 3 track, FabriQ's cutting leaves ${ten.list.totals.scrapPct}% scrap. Another size can leave more or less.`],
        ["Is the calculator free?", "Yes. It opens in the browser on any phone. You can use it once without login, then with your mobile number."],
      ]} />
    </GuidePage>
  );
}
