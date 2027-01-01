import { Asked, GuidePage, Part, Table, Two, guideMeta } from "@/components/guide";
import { getSection } from "@/lib/engine/sections";
import { BUILT_IN_PROFILES } from "@/lib/studio/templates";
import { sectionTitle } from "@/lib/studio/format";
import { PIPE_KG } from "@/lib/section-weights";

const SLUG = "aluminium-section-weight-chart";
export const metadata = guideMeta(SLUG);

const GROUPS: [string, string[]][] = [
  ["Normal 18 mm sliding window", ["2t_top", "2t_bottom", "3t_top", "3t_bottom", "handle_std", "interlock", "bearing", "handle_60", "interlock_60", "bearing_60"]],
  ["Domal 27 mm window", ["domal_frame_2t", "domal_frame", "domal_glass_shutter", "domal_jali_shutter", "domal_interlock"]],
  ["Z section window", ["z_outer_40", "z_pipe_40", "z_center_55", "z_outer_55", "z_pipe_55", "z_center_70", "z_clip"]],
  ["Door sections", ["door_frame_pattam", "door_palla_50", "door_center_50", "door_palla_60", "door_center_60", "door_palla_75", "door_center_75"]],
  ["Partition sections, 2½ × 1½", ["partition_frame", "partition_divider"]],
];
function naming(id: string): { name: string; size: string } {
  const p = BUILT_IN_PROFILES.find((x) => x.id === id);
  try { const s = getSection(id); return { name: s.label, size: s.size ?? p?.size ?? "" }; } catch { return { name: sectionTitle(p?.name ?? id), size: p?.size ?? "" }; }
}

export default function Page() {
  const t = PIPE_KG["3t_top"];
  return (
    <GuidePage slug={SLUG} h1="Aluminium section weight chart" action="Cost a window by weight"
      intro={<p>Weight of the sections used in aluminium windows, doors and partitions: for a 16 ft pipe, per foot and per metre. These are the weights one aluminium shop in India sells by. Yours can differ a little with the wall thickness.</p>}
      end={{ h: "Kg × rate, for the whole job", p: "FabriQ adds up the weight of every section in the job. Type your rate per kg and see the aluminium cost, glass, hardware and your margin before you give a rate." }}>
      {GROUPS.map(([name, ids]) => (
        <Part key={name} title={name}>
          <Table head={["Section", "16 ft, kg", "12 ft, kg", "1 ft, kg", "1 m, kg"]}
            rows={ids.map((id) => { const s = naming(id), k = PIPE_KG[id]; return [<Two key="n" a={s.name.replace(/ \d+×\d+$/, "")} b={`${s.size.replace("x", "×")} mm`} />, k.toFixed(2), (k * 0.75).toFixed(2), (k / 16).toFixed(3), (k / 16 / 0.3048).toFixed(3)]; })} />
        </Part>
      ))}
      <Part title="How to work out the weight of any section">
        <p><b>From the drawing:</b> weight per metre in kg = area of the section in mm² × 0.0027. Aluminium weighs 2.7 grams per cm³.</p>
        <p><b>From a pipe:</b> weigh one full pipe and divide by its length. This is the surest way, because wall thickness changes from one make to another.</p>
        <p><b>Example:</b> a 3 track top of 16 ft weighs {t} kg. One foot is {(t / 16).toFixed(3)} kg. For 14 ft you pay for {(t / 16 * 14).toFixed(2)} kg.</p>
      </Part>
      <Asked list={[
        ["Why is my pipe lighter or heavier than this chart?", "Wall thickness. The same section is sold in light and heavy gauge. Powder coating also adds a little. Weigh one pipe of your own and use that."],
        ["How many kg of aluminium in one window?", "It depends on the series and the size. The material calculator page gives it for the usual sizes, and FabriQ for any size."],
        ["Is the rate per kg the same for all sections?", "Usually it changes with the finish: mill, powder coated, anodised or wood finish. Ask your dealer for the day's rate."],
      ]} />
    </GuidePage>
  );
}
