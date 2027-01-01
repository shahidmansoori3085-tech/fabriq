import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { GlassCalc } from "@/components/small-calcs";
import { CHOOSING, WINDOW_SIZES } from "@/lib/guide-families";
import { SERIES, answer, inSut } from "@/lib/guide-math";

const G = CHOOSING.find((x) => x.slug === "glass-weight-calculator")!;
export const metadata = pageMeta(G);
const SQM = 0.092903;
export default function Page() {
  const sizes = WINDOW_SIZES.filter((s) => ["3x3", "4x4", "5x4", "6x4", "6x5", "8x5"].includes(`${s.w}x${s.h}`));
  return (
    <GuidePage page={G} h1="Glass weight calculator" action="Get my glass sizes" near={{ title: "See also", links: CHOOSING.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })) }}
      intro={<p><b>Glass weighs 2.5 kg per square metre for every mm of thickness.</b> So 5 mm glass is 12.5 kg per sq m, or {(5 * 2.5 * SQM).toFixed(2)} kg per sq ft. Type a size to see its weight.</p>}
      end={{ h: "Glass for the whole job", p: "FabriQ works out the glass size of every window and gives one order for the glass shop, equal sizes together." }}>
      <div className="pb-10"><GlassCalc /></div>
      <Part title="Glass weight chart"><Table head={["Thickness", "1 sq ft, kg", "1 sq m, kg", "10 sq ft, kg"]} rows={[3, 3.5, 4, 5, 6, 8, 10, 12, 15, 19].map((t) => [`${t} mm`, (t * 2.5 * SQM).toFixed(2), (t * 2.5).toFixed(1), (t * 25 * SQM).toFixed(1)])} note="Plain and toughened glass of the same thickness weigh the same. For laminated or double glass, add the thickness of both glasses." /></Part>
      <Part title="Weight of glass in a sliding window"><Table head={["Window", "One glass", "5 mm, kg", "6 mm, kg"]} rows={sizes.map((s) => { const g = answer(SERIES[0], 2, s.w, s.h).glass[0], m = (g.w / 1e6) * (g.h / 1e6) * 2.5; return [`${s.w} × ${s.h} ft`, `${inSut(g.w)} × ${inSut(g.h)}`, (m * 5).toFixed(1), (m * 6).toFixed(1)]; })} note="One shutter, Normal 18 mm, 2 track. The roller carries this and the shutter's own pipe." /></Part>
      <Part title="Formula"><p>Weight in kg = width (m) × height (m) × thickness (mm) × 2.5.</p><p>Example: 24 × 48 inch, 5 mm. 0.6096 × 1.2192 × 5 × 2.5 = {(0.6096 * 1.2192 * 12.5).toFixed(2)} kg.</p></Part>
      <Asked list={[["How much does 8 mm glass weigh per sq ft?", `${(8 * 2.5 * SQM).toFixed(2)} kg.`], ["And 10 mm and 12 mm?", `${(25 * SQM).toFixed(2)} kg and ${(30 * SQM).toFixed(2)} kg per sq ft.`], ["Why does the weight matter?", "For the roller, the hinge and the people who carry it. A heavy glass on a light roller makes the shutter hard to slide."]]} />
    </GuidePage>
  );
}
