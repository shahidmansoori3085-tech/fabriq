import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { PipeCalc } from "@/components/small-calcs";
import { TOOLS } from "@/lib/guide-families";
import { cutPlan } from "@/lib/pipe-plan";

const G = TOOLS.find((t) => t.slug === "aluminium-pipe-cutting-calculator")!;
export const metadata = pageMeta(G);
const JOB = [{ inch: "59.2", qty: 3 }, { inch: "48", qty: 6 }, { inch: "26.7", qty: 8 }];
export default function Page() {
  const first = cutPlan(JOB, 16)!, used = (3 * (59 + 2 / 8) + 6 * 48 + 8 * (26 + 7 / 8)) / 12,
    by = [12, 15, 16, 18, 20].map((f) => { const p = cutPlan(JOB, f)!, n = p.full + (p.rest ? 1 : 0); return { f, n, left: (1 - used / (n * f)) * 100 }; });
  return (
    <GuidePage page={G} h1="Aluminium pipe cutting calculator" action="Get the lengths from my window sizes"
      intro={<p>Type the cut lengths and how many of each. The calculator fits them into pipes so that the least is bought, and tells which piece to cut from which pipe. Works for any pipe, angle, channel or section.</p>}
      end={{ h: "You need not type the lengths at all", p: "Give FabriQ the window sizes. It works out every cut of every section, fits them into your dealer's pipe lengths and makes the cutting sheet." }}>
      <div className="pb-10"><PipeCalc first={first} /></div>
      <Part title="Why the pipe length matters">
        <p>Many dealers sell full pipes only. Then the same {JOB.reduce((a, r) => a + r.qty, 0)} pieces as above leave very different scrap, by the length you order:</p>
        <Table head={["Pipe", "Full pipes", "Feet bought", "Left over"]} rows={by.map(({ f, n, left }) => [`${f} ft`, n, n * f, `${left.toFixed(1)}%`])} note="For another list of lengths another pipe can be best. Try them above before you order." />
      </Part>
      <Part title="How to cut with less scrap">
        <ol className="flex list-decimal flex-col gap-2 pl-5">
          <li>Write all lengths of the same section together, for the whole job.</li>
          <li>Start every pipe with the longest piece that still fits.</li>
          <li>Fill what is left with a shorter piece, not with the next one on the list.</li>
          <li>Leave about 5 mm for the blade at each cut.</li>
          <li>Mark and keep any end over two feet. It often makes a bearing or a clip on the next job.</li>
        </ol>
      </Part>
      <Asked list={[
        ["How many pieces can I type?", "Up to 600 pieces at a time here. FabriQ takes a full job with all its sections."],
        ["Can I use it for MS or SS pipe?", "Yes. Only the lengths matter."],
        ["Does it count the blade?", "Yes, 5 mm at each cut. Pipes usually come a few mm longer than their name, which is counted too."],
      ]} />
    </GuidePage>
  );
}
