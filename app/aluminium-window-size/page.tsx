import { FamilyHub, Table, pageMeta } from "@/components/guide";
import { HUBS, WINDOW_SIZES, windowSizePage } from "@/lib/guide-families";
import { SERIES, answer } from "@/lib/guide-math";

export const metadata = pageMeta(HUBS.windows);
export default function Page() {
  const dom = SERIES.find((x) => x.id === "domal-27")!;
  return (
    <FamilyHub page={HUBS.windows} h1="Aluminium window size chart" intro="Usual window sizes in feet, with area, mm and the weight of aluminium in two common series. Open a size for its pipe, glass and cutting list in all 16 series."
      groups={[{ title: "Open a size", links: WINDOW_SIZES.map((s) => ({ href: `/${windowSizePage(s).slug}`, label: `${s.w} × ${s.h} ft` })) }]}>
      <div className="mt-8">
        <Table head={["Size, ft", "Sq ft", "Size, mm", "Normal 18, kg", "Domal 27, kg"]} rows={WINDOW_SIZES.map((s) => [<a key="a" className="underline" href={`/${windowSizePage(s).slug}`}>{s.w} × {s.h}</a>, s.w * s.h, `${Math.round(s.w * 304.8)} × ${Math.round(s.h * 304.8)}`, answer(SERIES[0], 2, s.w, s.h).kg!.toFixed(1), answer(dom, 2, s.w, s.h).kg!.toFixed(1)])}
          note="Width × height. Weight of pipe for one 2 track window with two glass shutters." />
      </div>
    </FamilyHub>
  );
}
