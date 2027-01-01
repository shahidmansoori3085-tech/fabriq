import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { CHOOSING } from "@/lib/guide-families";
import { NORMAL, work } from "@/lib/guide-math";

const G = CHOOSING.find((x) => x.slug === "aluminium-sliding-window-hardware-list")!;
export const metadata = pageMeta(G);
export default function Page() {
  const get = (w: number, h: number, t: 2 | 3, q = 1) => work("window", w, h, NORMAL(t), q).list.hardware, a = get(5, 4, 2), b = get(5, 4, 3), ten = get(5, 4, 3, 10);
  const names = [...new Set(b.map((x) => x.name))], unit = (u: string, n: number) => (u === "nos" ? (n === 1 ? "pc" : "pcs") : u === "rft" ? "ft" : u), q = (l: typeof a, n: string) => { const x = l.find((y) => y.name === n); return x ? `${x.qty} ${unit(x.unit, x.qty)}` : "—"; };
  return (
    <GuidePage page={G} h1="Aluminium sliding window hardware list" action="Hardware for my job" near={{ title: "See also", links: CHOOSING.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })) }}
      intro={<p>What a sliding window needs besides aluminium and glass, and how many of each. Counts are for a 5 × 4 ft window. They change with the number of shutters and the size.</p>}
      end={{ h: "Your own rule, once", p: "Every shop fits hardware its own way. Set yours in FabriQ one time: 2 rollers per shutter, 1 lock per window. Every job after that is counted by it." }}>
      <Part title="How many"><Table head={["Item", "2 track", "3 track", "10 windows, 3 track"]} rows={names.map((n) => [n.replace("Cleats (cast)", "Corner cleats").replace("Rollers / Bearings", "Bearings (rollers)"), q(a, n), q(b, n), q(ten, n)])} note="5 × 4 ft, Normal 18 mm. Wool pile and spline in running feet, 5% extra for cutting." /></Part>
      <Part title="What each one does"><Table left={2} head={["Item", "Use and what to check"]} rows={[
        ["Bearing (roller)", "Two under each shutter. Nylon is quiet, steel carries more. Match it to the weight of the glass."], ["Lock", "On the handle section. Touch lock, star lock or a handle lock for Domal."], ["Wool pile", "The brush in the handle and interlock. Stops dust, wind and rattling."],
        ["Glass rubber", "Round every glass. Its size follows the glass thickness."], ["Spline rubber", "Holds the wire mesh in its groove."], ["Corner cleats", "Join 45° corners, mainly in Domal and Euro."], ["Stopper", "Keeps a shutter from hitting the frame or coming off."], ["Screws and plugs", "Stainless or plated. Plain iron rusts and stains the window."], ["Silicone", "Between frame and wall, inside and outside."],
      ]} /></Part>
      <Asked list={[["How many bearings in one sliding window?", "Two for every shutter: 4 in a 2 track, 6 in a 3 track window with a mesh shutter."], ["Which bearing for Domal?", "One made for the 27 mm shutter and the height of its groove. Take a cut piece of the section to the shop."], ["How often do they wear out?", "It depends on dust and weight. When a shutter turns heavy, clean the track first, then change the bearing."]]} />
    </GuidePage>
  );
}
