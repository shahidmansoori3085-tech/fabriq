import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { CHOOSING, WINDOW_SIZES } from "@/lib/guide-families";
import { SERIES, answer } from "@/lib/guide-math";

const G = CHOOSING.find((x) => x.slug === "2-track-vs-3-track-window")!;
export const metadata = pageMeta(G);
export default function Page() {
  const sizes = WINDOW_SIZES.filter((s) => ["4x4", "5x4", "6x4", "6x5", "8x5"].includes(`${s.w}x${s.h}`)), n = SERIES[0];
  return (
    <GuidePage page={G} h1="2 track vs 3 track window" action="Compare for my size" near={{ title: "See also", links: CHOOSING.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })) }}
      intro={<p>A 2 track window has two glass shutters. A 3 track window has one more track, usually for a wire mesh shutter. That one track decides whether you can keep the window open in the evening without mosquitoes.</p>}
      end={{ h: "See both for your own size", p: "Switch between 2 track and 3 track in FabriQ: pipes, glass, weight and cutting change at once." }}>
      <Part title="Side by side"><Table left={2} head={["", "2 track", "3 track"]} rows={[["Shutters", "2 glass", "2 glass + 1 mesh, or 3 glass"], ["Opens", "Half", "Half with mesh, about two thirds with 3 glass"], ["Mosquito mesh", "No track for it", "Slides on its own track"], ["Depth in the wall", "Less", "More: check the wall thickness"], ["Cleaning", "Easier", "One more track to clean"]].map((r) => [r[0], r[1], r[2]])} /></Part>
      <Part title="Extra weight, Normal 18 mm"><Table head={["Size", "2 track, kg", "3 track, kg", "More"]} rows={sizes.map((s) => { const a = answer(n, 2, s.w, s.h).kg!, b = answer(n, 3, s.w, s.h).kg!; return [`${s.w} × ${s.h} ft`, a.toFixed(1), b.toFixed(1), `${Math.round((b / a - 1) * 100)}%`]; })} /></Part>
      <Part title="Extra weight by series, 5 × 4 ft"><Table head={["Series", "2 track, kg", "3 track, kg"]} rows={SERIES.filter((s) => !s.casement).map((s) => [s.name, answer(s, 2, 5, 4).kg!.toFixed(1), answer(s, 3, 5, 4).kg!.toFixed(1)])} /></Part>
      <Part title="Which one to choose"><ul className="flex list-disc flex-col gap-2 pl-5"><li><b>Bedroom, hall, kitchen:</b> 3 track with mesh. It is used every evening.</li><li><b>Shop, office with AC:</b> 2 track is enough.</li><li><b>Under 3 ft wide:</b> 2 track. With three tracks the shutters become narrow.</li><li><b>Wide opening to a balcony:</b> 3 track with three glass shutters opens more.</li></ul></Part>
      <Asked list={[["Can mesh be added to a 2 track window later?", "Not inside the track. A separate mesh frame, magnetic mesh or a new 3 track frame are the ways."], ["How deep is the frame?", "For Normal 18 mm the 2 track section is 62 mm and the 3 track section 92 mm."], ["Is 3 track weaker?", "No. The shutters are the same. The frame is wider."]]} />
    </GuidePage>
  );
}
