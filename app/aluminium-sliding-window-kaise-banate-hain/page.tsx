import { Asked, GuidePage, Part, pageMeta } from "@/components/guide";
import { BuyList, CutTable, Steps } from "@/components/guide-parts";
import { DimensionedElevation } from "@/components/eng-sheet";
import { MAKING } from "@/lib/guide-families";
import { NORMAL, SERIES, answer, work } from "@/lib/guide-math";

const G = MAKING.find((x) => x.slug === "aluminium-sliding-window-kaise-banate-hain")!;
export const metadata = pageMeta(G);
export default function Page() {
  const a = answer(SERIES[0], 2, 5, 4);
  return (
    <GuidePage page={G} lang="hi-Latn" h1="Aluminium sliding window kaise banate hain" action="Meri window ki cutting nikalein" near={{ title: "Aur padhein", links: [...MAKING.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })), { href: "/aluminium-window-size-kaise-nikale", label: "Size kaise nikale" }] }}
      intro={<p>Normal 18 mm section ki 2 track sliding window, 5 × 4 ft, shuru se aakhir tak. Pehle material aur cutting, phir banane ke kadam. Apne size ki cutting FabriQ se nikal sakte hain.</p>}
      end={{ h: "Cutting galat, to sab galat", p: "Chaudai aur unchai daaliye. Har piece ki lambai, glass ka size aur kaun sa piece kis pipe se, sab taiyaar milega. Free hai." }}>
      <Part title="Kya-kya lagega"><div className="mx-auto w-full max-w-sm"><DimensionedElevation item={work("window", 5, 4, NORMAL(2)).item} /></div><BuyList a={a} caption="5 × 4 ft, 2 track, 2 glass" />
        <p>Saath me: {2 * 2} bearing (roller), lock, glass ka rubber, wool pile, screw aur silicone.</p></Part>
      <Part title="Cutting ki list"><CutTable a={a} /></Part>
      <Part title="Banane ke kadam"><Steps list={[
        ["Naap aur cutting", "Deewar ka naap teen jagah se lein, sabse chhota rakhein. Upar ki list ke hisaab se pipe kaatein. Ek jaise piece saath rakh kar lambai milayein."],
        ["Track ka frame jodein", "Dono side ke track khade, upar aur neeche ka track unke beech me. Kono par screw se kasein. Dono konon ka tirchha naap (diagonal) barabar hona chahiye, tabhi frame seedha hai."],
        ["Neeche ke track me paani ke chhed", "Neeche ke track me bahar ki taraf chhote chhed ya kaat banayein, taaki baarish ka paani bahar nikle aur andar na aaye."],
        ["Shutter ki taiyaari", "Neeche wale bearing section me roller lagayein. Handle section me lock ki jagah kaatein. Handle aur interlock ki jhirri me wool pile daalein."],
        ["Glass par shutter baithayein", "Glass ke chaaron taraf rubber chadhayein. Phir upar-neeche bearing aur daayein-baayein handle aur interlock dabaakar baithayein aur screw se kasein."],
        ["Shutter track me daalein", "Shutter ko pehle upar ke track me uthaayein, phir neeche utaarein. Dono shutter ke interlock beech me ek doosre me phansne chahiye."],
        ["Roller set karein", "Roller ke screw se shutter ko thoda upar-neeche karke seedha karein. Shutter ek ungli se chalna chahiye aur band hone par side se sata hona chahiye."],
        ["Deewar me fitting", "Frame ko deewar me rakh kar level dekhein. Screw se kasein. Bahar aur andar silicone lagayein, par neeche ke paani wale chhed band na karein."],
      ]} /></Part>
      <Asked title="Aksar pooche jaane wale sawal" list={[
        ["5 × 4 ft ki window me kitna pipe lagta hai?", `Normal 18 mm, 2 track me kareeb ${Math.round(a.ft)} ft, yaani ${a.kg!.toFixed(1)} kg.`],
        ["Shutter bhaari kyun chalta hai?", "Aksar roller theek set nahi hota, neeche ke track me masala ya mitti hoti hai, ya frame tirchha kasa hota hai."],
        ["Paani andar kyun aata hai?", "Neeche ke track ke chhed band hain, ya frame aur deewar ke beech silicone kam hai. Pehle chhed saaf karein."],
      ]} />
    </GuidePage>
  );
}
