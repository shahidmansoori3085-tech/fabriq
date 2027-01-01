import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { SqftCalc } from "@/components/small-calcs";
import { TOOLS, WINDOW_SIZES, windowSizePage } from "@/lib/guide-families";

const G = TOOLS.find((t) => t.slug === "window-sq-ft-calculator")!;
export const metadata = pageMeta(G);
export default function Page() {
  return (
    <GuidePage page={G} h1="Window sq ft calculator" action="Make a quotation" actionHref="/quote"
      intro={<p>Width × height in feet gives the sq ft of a window. With inches it is easy to go wrong: 4 ft 6 inch is 4.5 ft, not 4.6. Type feet and inches separately and see the area and the price.</p>}
      end={{ h: "Every window of the site in one quotation", p: "Type the sizes as you measured them. FabriQ adds the sq ft, applies your rate and makes a PDF for WhatsApp." }}>
      <div className="pb-10"><SqftCalc /></div>
      <Part title="Inches as a part of a foot">
        <Table head={["Inches", "In feet"]} rows={Array.from({ length: 11 }, (_, i) => i + 1).map((n) => [`${n} inch`, (n / 12).toFixed(3)])} note="Example: 5 ft 9 inch = 5 + 0.75 = 5.75 ft." />
      </Part>
      <Part title="Sq ft of the usual windows">
        <Table head={["Size", "Sq ft", "Sq m"]} rows={WINDOW_SIZES.map((s) => [<a key="a" className="underline" href={`/${windowSizePage(s).slug}`}>{s.w} × {s.h} ft</a>, s.w * s.h, (s.w * s.h * 0.092903).toFixed(2)])} />
      </Part>
      <Asked list={[
        ["Is the window measured inside or outside the frame?", "Usually outside the frame, because that is what is made. Write it on the quotation, so the final bill is measured the same way."],
        ["Do shops round the size up?", "Many round each side up to the next 3 or 6 inches for glass. For the window itself it is a matter between you and the customer: say it before the work."],
        ["How many sq ft in one sq metre?", "10.764 sq ft."],
      ]} />
    </GuidePage>
  );
}
