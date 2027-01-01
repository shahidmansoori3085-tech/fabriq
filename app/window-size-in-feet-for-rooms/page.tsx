import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { CHOOSING, WINDOW_SIZES, windowSizePage } from "@/lib/guide-families";

const G = CHOOSING.find((x) => x.slug === "window-size-in-feet-for-rooms")!;
export const metadata = pageMeta(G);
const ROOMS: [string, number, number][] = [["10 × 10 ft", 10, 10], ["10 × 12 ft", 10, 12], ["12 × 12 ft", 12, 12], ["12 × 14 ft", 12, 14], ["14 × 16 ft", 14, 16]];
export default function Page() {
  const fits = (sq: number) => WINDOW_SIZES.filter((s) => s.h === 4 && s.w * s.h >= sq).sort((a, b) => a.w - b.w)[0];
  return (
    <GuidePage page={G} h1="Window size in feet for each room" action="Material for my window" near={{ title: "See also", links: CHOOSING.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })) }}
      intro={<p>The usual window sizes in an Indian home, room by room, and how to tell how much window a room needs. Sizes are width × height of the opening.</p>}
      end={{ h: "Size decided?", p: "Put it in FabriQ and see the window drawn, its sq ft, and what it takes in each series." }}>
      <Part title="Usual sizes"><Table head={["Room", "Usual window", "Bottom from the floor"]} rows={[["Bedroom", "4 × 4 or 5 × 4 ft", "2½ to 3 ft"], ["Hall, living room", "6 × 4 to 8 × 5 ft", "2 to 2½ ft"], ["Kitchen", "3 × 3 or 4 × 3 ft", "3½ to 4 ft, above the platform"], ["Bathroom, toilet", "2 × 2 ft, or a 2 × 1½ ft ventilator", "5½ to 6 ft"], ["Staircase", "3 × 4 ft", "3 ft or more"], ["Child's room", "4 × 4 ft", "3 ft, with a grill"]]} note="What is commonly built, not a rule. Tops of windows and doors are usually kept in one line, at 7 ft." /></Part>
      <Part title="How much window does a room need"><p>Many building rules in India ask for openings of at least one tenth of the floor area for light and air, and more in humid places. The local rule of your city decides. By one tenth:</p>
        <Table head={["Room", "Floor, sq ft", "At least, sq ft", "For example"]} rows={ROOMS.map(([n, a, b]) => { const need = (a * b) / 10, f = fits(need); return [n, a * b, need.toFixed(1), f ? <a key="a" className="underline" href={`/${windowSizePage(f).slug}`}>{f.w} × {f.h} ft</a> : "Two windows"]; })} note="A sliding window opens only half, so for air take a bigger one, or two on different walls." /></Part>
      <Part title="Before you fix the size"><ul className="flex list-disc flex-col gap-2 pl-5"><li>Put the bed and cupboard on the plan first. A window behind a cupboard is money lost.</li><li>Two windows on different walls move more air than one large one.</li><li>On the west side keep glass smaller, or give it a shade.</li><li>Leave about ½ inch on each side of the opening for fitting.</li></ul></Part>
      <Asked list={[["What is a W1, W2 window on a plan?", "Only the architect's label for each size. The size itself is in the schedule on the drawing."], ["Mosquito mesh size for a window?", "With a 3 track window the mesh is a shutter of its own, half the width. The mesh page gives its exact size."], ["Is 4 × 4 enough for a 10 × 10 room?", "It gives 16 sq ft against the 10 sq ft of the one tenth rule. As a sliding window, half of it, 8 sq ft, opens."]]} />
    </GuidePage>
  );
}
