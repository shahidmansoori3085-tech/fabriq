import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { CHOOSING } from "@/lib/guide-families";

const G = CHOOSING.find((x) => x.slug === "aluminium-window-glass-types")!;
export const metadata = pageMeta(G);
export default function Page() {
  return (
    <GuidePage page={G} h1="Aluminium window me kaun sa glass lagaye" action="Glass ka size nikalein" near={{ title: "See also", links: CHOOSING.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })) }}
      intro={<p>Which glass to use depends on the room, the size of the shutter and the sun on it. Here are the kinds used in aluminium windows, what each is good for, and the thickness usually fitted.</p>}
      end={{ h: "Size first, then the glass", p: "FabriQ gives the exact glass size for your series. If a glass comes out large for its thickness, it tells you." }}>
      <Part title="Kinds of glass"><Table left={2} head={["Glass", "Good for"]} rows={[
        ["Clear (plain)", "Most rooms. Cheapest, most light."], ["Tinted: brown, grey, green, blue", "Cuts glare. The room gets a little darker."], ["Reflective", "West and south sun, privacy by day. At night people can see in when lights are on."],
        ["Frosted or pinhead", "Bathroom, toilet, office partition."], ["Toughened", "Big shutters, doors, low windows, high floors. Breaks into small blunt pieces. Must be made to size."],
        ["Laminated", "Safety and sound. Two glasses with a film: stays in place when broken."], ["Double glass (DGU)", "Heat and sound. Thick and heavy, needs a section made for it."],
      ]} /></Part>
      <Part title="Thickness usually fitted"><Table left={2} head={["Where", "Usual glass"]} rows={[
        ["Small window, up to about 3 × 3 ft", "4 mm"], ["Ordinary bedroom or kitchen window", "5 mm"], ["Large shutter, about 3 ft wide or more", "6 mm, or 5 mm toughened"], ["Door panel", "5 or 6 mm, toughened is safer"], ["High floor or open, windy side", "6 mm or toughened, checked for wind"],
      ]} note="What shops usually fit, not a safety calculation. For high floors, big panes and railings, get the thickness checked by an engineer: wind load decides it." /></Part>
      <Part title="Check the section too"><p>The groove must take the glass and its rubber. Most Normal and Domal sections take 4 to 6 mm. Ask before you order 8 mm or double glass.</p></Part>
      <Asked list={[["Kaun sa glass garmi kam karta hai?", "Reflective and tinted cut some of the sun. Double glass helps with heat through the glass. Shade outside the window helps more than any glass."], ["Does thicker glass stop sound?", "A little. Laminated glass and a window that closes tight do more. Most sound comes through the gaps."], ["Is toughened glass needed at home?", "For doors, low windows where a child can fall against the glass, and large panes, yes, it is safer."]]} />
    </GuidePage>
  );
}
