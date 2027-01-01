import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { Steps } from "@/components/guide-parts";
import { MAKING } from "@/lib/guide-families";
import { DOMAL, NORMAL, SERIES, answer, inSut, ruleOf } from "@/lib/guide-math";

const G = MAKING.find((x) => x.slug === "aluminium-window-me-glass-kaise-lagaye")!;
export const metadata = pageMeta(G);
const IN = { w: "Window ki chaudai", h: "Window ki unchai" };
export default function Page() {
  const d = answer(SERIES.find((s) => s.id === "domal-27")!, 2, 5, 4).glass[0], n = answer(SERIES[0], 2, 5, 4).glass[0];
  return (
    <GuidePage page={G} lang="hi-Latn" h1="Aluminium window me glass kaise lagaye" action="Glass ka size nikalein" near={{ title: "Aur padhein", links: [...MAKING.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })), { href: "/glass-weight-calculator", label: "Glass weight calculator" }] }}
      intro={<p>Nayi window me glass shutter banate waqt hi lagta hai. Toota glass badalna ho to shutter kholna padta hai. Dono ka tareeka aur glass ka sahi size yahan hai.</p>}
      end={{ h: "Glass shop ko seedha order", p: "FabriQ poore kaam ke glass ek size ke ek saath jod kar WhatsApp order bana deta hai." }}>
      <Part title="Glass ka size kaise nikalein"><Table head={["", "Chaudai", "Unchai", "5 × 4 ft me"]} rows={[
        ["Normal 18 mm", ruleOf(NORMAL(2), (l) => l.glass[0]?.width, IN).replace("Window ki chaudai", "W"), ruleOf(NORMAL(2), (l) => l.glass[0]?.height, IN).replace("Window ki unchai", "H"), `${inSut(n.w)} × ${inSut(n.h)}`],
        ["Domal 27 mm", ruleOf(DOMAL(2), (l) => l.glass[0]?.width, IN).replace("Window ki chaudai", "W"), ruleOf(DOMAL(2), (l) => l.glass[0]?.height, IN).replace("Window ki unchai", "H"), `${inSut(d.w)} × ${inSut(d.h)}`],
      ]} note="W aur H window ke frame ki bahar se bahar ki chaudai aur unchai hai. 2 track, 2 glass." />
        <p><b>Purana glass badalna ho:</b> toote glass ke tukde na naapein. Shutter ki khuli jagah naapein aur dono taraf jhirri ki gehraai jodein, phir 2 se 3 sut kam karein taaki glass aasani se baithe.</p></Part>
      <Part title="Naye shutter me glass"><Steps list={[
        ["Glass aur rubber jaanchein", "Glass ke kinare ghise hue hon. Rubber glass ki motai ka ho: 4 mm, 5 mm aur 6 mm ka alag aata hai."],
        ["Rubber chadhayein", "Glass ke chaaron taraf rubber chadhayein. Kone par halka cut dein taaki rubber ikattha na ho."],
        ["Shutter ke piece baithayein", "Normal me bearing upar-neeche, handle aur interlock side se. Domal me teen taraf band karke glass sarkaayein, phir chautha piece."],
        ["Kone kasein", "Dono tirchhe naap barabar karke screw kasein. Glass par seedhi chot na lage, lakdi ya rubber ka hathoda lein."],
      ]} /></Part>
      <Part title="Toota glass badalna"><Steps list={[
        ["Shutter utaarein", "Shutter ko upar uthaakar neeche se bahar nikaalein. Dastaane aur chashma pehnein."],
        ["Tukde nikaalein", "Glass par tape chipkaayein, phir ek side ka pipe kholein. Jhirri se saare tukde aur purana rubber nikaalein."],
        ["Naya glass", "Nayi rubber ke saath glass daalein, pipe band karein, screw kasein aur shutter wapas lagayein."],
      ]} /></Part>
      <Asked title="Aksar pooche jaane wale sawal" list={[
        ["Glass kitne mm ka lagayein?", "Aam window me 4 ya 5 mm. Bada shutter, oonchi manzil ya tez hawa ho to 6 mm ya toughened."],
        ["Glass hilta kyun hai?", "Rubber glass se patla hai ya purana ho gaya hai. Sahi size ka rubber lagayein, silicone se kaam na chalayein."],
        ["Toughened glass kaat sakte hain?", "Nahi. Toughened glass pehle size me kaata jata hai, phir toughened kiya jata hai. Isliye uska size bilkul sahi dein."],
      ]} />
    </GuidePage>
  );
}
