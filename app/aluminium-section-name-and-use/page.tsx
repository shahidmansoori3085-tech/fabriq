import { Asked, GuidePage, Part, pageMeta } from "@/components/guide";
import { Shape } from "@/components/guide-parts";
import { kgPerFoot } from "@/lib/costing";
import { CHOOSING } from "@/lib/guide-families";
import { secName } from "@/lib/guide-math";
import { getSection } from "@/lib/engine/sections";

const G = CHOOSING.find((x) => x.slug === "aluminium-section-name-and-use")!;
export const metadata = pageMeta(G);
const GROUPS: [string, [string, string, string?][]][] = [
  ["Normal 18 mm sliding window", [["2t_top", "Frame: top and both sides of a 2 track window"], ["2t_bottom", "Bottom of the frame. Shutters roll on it, rain water drains from it"], ["3t_top", "Top and sides when a wire mesh shutter is added"], ["3t_bottom", "Bottom for 3 tracks"], ["handle_std", "The shutter's outer upright. The lock goes in it"], ["interlock", "The shutter's inner upright. Two of them hook together in the middle"], ["bearing", "Top and bottom of the shutter. The rollers sit in the lower one"]]],
  ["Domal window", [["domal_frame_2t", "Frame on all four sides, 2 track, cut at 45°"], ["domal_frame", "Frame on all four sides, 3 track"], ["domal_glass_shutter", "All four sides of the glass shutter"], ["domal_jali_shutter", "All four sides of the wire mesh shutter, with a groove for the spline"], ["domal_interlock", "Clip fixed where the two shutters meet, closes the gap"]]],
  ["Euro and Gulf window", [["el29_track_2t", "Track with a deep channel, all round", "Euro track, 2 track"], ["el29_clip", "Pressed into the track. The roller runs on it", "Track clip"], ["bh35_b2", "Top and bottom track of a Gulf window", "Gulf track, 2 track"]]],
  ["Z section (openable) window", [["z_outer_40", "Outer frame, fixed in the wall"], ["z_pipe_40", "The shutter that opens, closes over the frame"], ["z_center_55", "Upright between two shutters"], ["z_clip", "Holds the glass, pressed in after it"]]],
  ["Door", [["door_frame_pattam", "Frame (chokhat) on three sides"], ["door_palla_60", "All four sides of the door shutter, 2½ inch"], ["door_center_60", "Middle rail between two panels"]]],
  ["Partition", [["partition_frame", "Outside frame, groove on one side (single partition, SP)"], ["partition_divider", "Inside uprights and cross pieces, groove on both sides (double partition, DP)"], ["glazing_clip", "Pressed in on all four sides to hold glass or sheet"]]],
];
export default function Page() {
  return (
    <GuidePage page={G} h1="Aluminium section name and use, with pictures" action="See which sections my window needs" near={{ title: "See also", links: CHOOSING.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })) }}
      intro={<p>The name of each aluminium section used in windows, doors and partitions, how it looks when cut across, where it goes, its size in mm and its weight.</p>}
      end={{ h: "You need not remember them", p: "FabriQ shows the drawing of every section beside the quantity to buy, so the dealer and the karigar read the same thing." }}>
      {GROUPS.map(([name, list]) => (
        <Part key={name} title={name}>
          <ul className="flex flex-col">{list.map(([id, use, own], i) => { const s = getSection(id), k = kgPerFoot(id, {} as Parameters<typeof kgPerFoot>[1]), label = own ?? secName(s.label); return (
            <li key={id} className="flex items-center gap-4 py-4" style={i ? { borderTop: "1px solid var(--line)" } : undefined}><Shape id={id} name={label} />
              <div className="min-w-0"><h3 className="text-[16px] font-bold" style={{ color: "var(--ink)" }}>{label}</h3><p className="text-[15px]">{use}.</p><p className="mt-0.5 text-sm" style={{ color: "var(--ink-3)" }}>{[s.size ? `${s.size.replace(/x/g, "×")} mm` : "", k ? `${k.v.toFixed(3)} kg per ft` : ""].filter(Boolean).join(" · ")}</p></div></li>); })}</ul>
        </Part>
      ))}
      <Asked list={[["Why does my dealer use another name?", "Names change from city to city: handle is also lock section, bearing is also rail or roller section, pattam is also chokhat. The shape is the same. Show the drawing."], ["What do 18 mm and 27 mm mean?", "The thickness of the shutter. Normal is 18 mm thick, Domal commonly 27 mm."], ["What does gauge mean?", "The wall thickness of the section. The same section comes in lighter and heavier gauge, so its weight and price differ."]]} />
    </GuidePage>
  );
}
