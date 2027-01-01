import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { CHOOSING } from "@/lib/guide-families";

const G = CHOOSING.find((x) => x.slug === "aluminium-vs-upvc-window")!;
export const metadata = pageMeta(G);
export default function Page() {
  return (
    <GuidePage page={G} h1="Aluminium vs uPVC window" action="Cost an aluminium window" near={{ title: "See also", links: CHOOSING.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })) }}
      intro={<p>Both are good windows when made well, and both are poor when made light. FabriQ is a tool for aluminium work, so take this page with that in mind. We have put down where uPVC is better too.</p>}
      end={{ h: "If you choose aluminium", p: "See the weight and the material of your own window in each series, so you know what you are being quoted for." }}>
      <Part title="Point by point"><Table left={2} head={["", "Aluminium", "uPVC"]} rows={[
        ["Strength", "Stiffer, so thinner frames and bigger openings", "Needs steel inside for big sizes"], ["Heat through the frame", "Conducts heat, unless the section has a thermal break", "Better insulator"], ["Sound and dust", "Good in well sealed series", "Often better, corners are welded"], ["Strong sun", "Does not soften. Powder coat can fade slowly", "Good grades are made for it, poor ones yellow"],
        ["Sea air", "Needs good coating or anodising", "Does not corrode"], ["Look", "Slim, many colours", "Thicker frame, mostly white or wood film"], ["Repair", "Any aluminium shop, parts everywhere", "The maker or a uPVC dealer"], ["Change later", "Can be cut and made again", "Cannot be altered"], ["At the end", "Sells as scrap", "Little scrap value"],
      ]} /></Part>
      <Part title="Which suits what"><ul className="flex list-disc flex-col gap-2 pl-5"><li><b>Wide opening, slim look:</b> aluminium.</li><li><b>Bedroom on a noisy road:</b> uPVC or a well sealed aluminium series, with laminated glass. The glass matters more than the frame.</li><li><b>By the sea:</b> uPVC, or aluminium with a proper coating.</li><li><b>Shop front, partition, office:</b> aluminium.</li><li><b>Small budget, small window:</b> Normal aluminium.</li></ul></Part>
      <Part title="Compare the right things"><p>Ask for the wall thickness and the weight per sq ft of both. A light uPVC frame with no steel and a light gauge aluminium section are both a false saving.</p></Part>
      <Asked list={[["Which is cheaper?", "Simple Normal aluminium is usually the cheapest window. Good uPVC and Domal or Euro aluminium often come close to each other. Take two quotations for the same size and glass."], ["Which lasts longer?", "Both can last decades. Rollers, locks and rubber wear out first in either, so ask whether they can be replaced."], ["Does aluminium rust?", "It does not rust like iron. Near the sea it can pit if the coating is poor."]]} />
    </GuidePage>
  );
}
