import { FamilyHub, Table, pageMeta } from "@/components/guide";
import { HUBS, seriesPage } from "@/lib/guide-families";
import { SERIES, answer, inSut } from "@/lib/guide-math";

export const metadata = pageMeta(HUBS.series);
export default function Page() {
  const rows = SERIES.map((s) => ({ s, a: answer(s, 2, 5, 4), b: !s.casement && s.tracks.includes(3) ? answer(s, 3, 5, 4) : null }));
  return (
    <FamilyHub page={HUBS.series} h1="Aluminium window series compared" intro="The same 5 × 4 ft window in every series FabriQ knows: how heavy it is and what glass it takes. Open a series for its sections, weight and cutting formula."
      groups={[{ title: "Open a series", links: SERIES.map((s) => ({ href: `/${seriesPage(s).slug}`, label: s.name })) }]}>
      <div className="mt-8"><Table head={["Series", "2 track, kg", "3 track, kg", "Glass, 2 track"]} rows={rows.map(({ s, a, b }) => [<a key="a" className="underline" href={`/${seriesPage(s).slug}`}>{s.name}</a>, a.kg?.toFixed(1) ?? "—", b?.kg?.toFixed(1) ?? "—", `${inSut(a.glass[0].w)} × ${inSut(a.glass[0].h)}`])} note="Weight of pipe to buy for one window. 3 track has two glass and one wire mesh shutter. The Z section window opens on hinges, with two shutters." /></div>
    </FamilyHub>
  );
}
