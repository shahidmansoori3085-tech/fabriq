/* eslint-disable @next/next/no-img-element -- a small capture of the app, already the right size */
import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { WindowCalc } from "@/components/window-calc";
import { HUBS, SOFTWARE } from "@/lib/guide-families";
import { SERIES, answer, inSut, work, NORMAL } from "@/lib/guide-math";

const G = SOFTWARE.find((x) => x.slug === "aluminium-window-cutting-software")!;
export const metadata = pageMeta(G);
export default function Page() {
  const one = work("window", 5, 4, NORMAL(3)).list, ten = work("window", 5, 4, NORMAL(3), 10).list, a = answer(SERIES[0], 3, 5, 4);
  return (
    <GuidePage page={G} h1="Aluminium window cutting software" action="Make a cutting sheet"
      intro={<p>Type the size of the window. FabriQ gives the length of every piece, its angle, and the pipe to cut it from, so the karigar cuts from a sheet and not from memory. Try it right here.</p>}
      end={{ h: "The whole site on one cutting sheet", p: "Add every window of the job. Pieces of the same section are cut together from the same pipes. Send the sheet to the workshop as a PDF." }}
      near={{ title: "By what you need", links: [...SOFTWARE.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })), { href: "/aluminium-pipe-cutting-calculator", label: "Pipe cutting calculator" }, { href: `/${HUBS.series.slug}`, label: "Cutting formula by series" }] }}>
      <div className="pb-10"><WindowCalc series={SERIES} start={{ id: "normal-18", tracks: 3, w: 5, h: 4 }} first={a} /></div>
      <Part title="What is on the cutting sheet">
        <img src="/clips/cut.webp" alt="Cutting sheet: 72 inch at 45°, 8 pieces, and the plan for each 16 ft pipe" width={980} height={991} loading="lazy" className="mx-auto w-full max-w-sm rounded-2xl" />
        <ul className="flex list-disc flex-col gap-2 pl-5"><li>Each length once, with the number of pieces and what it is for.</li><li>45° or 90° written beside the length.</li><li>Pipe 1, pipe 2, pipe 3: what to cut from each, longest first.</li><li>What is left: scrap, or a piece to keep.</li><li>A drawing of each window with its own cuts.</li></ul>
      </Part>
      <Part title="Why the plan matters as much as the sizes">
        <Table head={["5 × 4 ft, Normal 18, 3 track", "Pipe, ft", "Scrap"]} rows={[["1 window", Math.round(one.totals.totalPipeFt), `${one.totals.scrapPct}%`], ["10 windows together", Math.round(ten.totals.totalPipeFt), `${ten.totals.scrapPct}%`]]} note={`${ten.pieces.length} pieces in the ten windows, fitted into pipes by the software.`} />
        <p>By hand, that many pieces are often cut in the order they are read out. The software tries many orders and keeps the one that buys the least.</p>
      </Part>
      <Part title="Your own minus">
        <p>In Normal 18 mm the handle is {inSut(304800 * 4 - a.cuts.find((c) => c.section === "Handle")!.len)} less than the height. Your section may need a sut more or less. Change it once in Window settings: the glass, the interlock and every next job follow.</p>
      </Part>
      <Asked list={[
        ["Is it free?", "Yes."], ["Do I have to download it?", "No. It opens in the browser. You can add it to the home screen, and then it opens without internet too."],
        ["Does it work with a cutting machine?", "It gives the lengths and angles to set on any machine. It does not send files to a CNC saw."],
        ["Inch-sut or mm?", "Both. Sizes can be typed in feet, inch-sut or mm."],
      ]} />
    </GuidePage>
  );
}
