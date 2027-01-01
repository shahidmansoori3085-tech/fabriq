import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { BuyList, CutTable, Steps } from "@/components/guide-parts";
import { DimensionedElevation } from "@/components/eng-sheet";
import { MAKING } from "@/lib/guide-families";
import { NORMAL, SERIES, answer, work } from "@/lib/guide-math";

const G = MAKING.find((x) => x.slug === "3-track-window-kaise-banaye")!;
export const metadata = pageMeta(G);
export default function Page() {
  const a = answer(SERIES[0], 3, 6, 4), two = answer(SERIES[0], 2, 6, 4), d = answer(SERIES.find((s) => s.id === "domal-27")!, 3, 6, 4);
  return (
    <GuidePage page={G} lang="hi-Latn" h1="3 track sliding window kaise banaye" action="3 track ki cutting nikalein" near={{ title: "Aur padhein", links: [...MAKING.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })), { href: "/aluminium-window-size-kaise-nikale", label: "Size kaise nikale" }] }}
      intro={<p>3 track me teen alag patri hoti hai: do glass ke shutter aur ek jali ka. Jali alag patri par chalti hai, isliye glass khula ho tab bhi macchar andar nahi aate. Yahan 6 × 4 ft ka poora hisaab hai.</p>}
      end={{ h: "2 glass + 1 jali, ya teeno glass", p: "FabriQ me dono chun sakte hain. Shutter ka size, jali, glass aur pipe usi hisaab se badal jaate hain." }}>
      <Part title="Kya-kya lagega"><div className="mx-auto w-full max-w-sm"><DimensionedElevation item={work("window", 6, 4, NORMAL(3)).item} /></div><BuyList a={a} caption="6 × 4 ft, Normal 18 mm, 3 track" /></Part>
      <Part title="Cutting ki list"><CutTable a={a} /><p>Jali ke shutter ki cutting glass ke shutter jaisi hi hai. Bas andar glass ki jagah jali aur spline rubber lagta hai.</p></Part>
      <Part title="Banane ke kadam"><Steps list={[
        ["Tay karein ki kaun si patri kiski", "Aam taur par jali sabse andar ya sabse bahar ki patri par rakhte hain, dono glass baaki do par. Customer se poochh lein, baad me badalna mushkil hai."],
        ["3 track ka frame", "Upar aur side me 3 track top, neeche 3 track bottom. Kone kasein aur tirchha naap milayein. Neeche paani ke chhed banayein."],
        ["Do glass ke shutter", "Do handle, do interlock aur chaar bearing se do shutter. Glass rubber ke saath."],
        ["Jali ka shutter", "Ek aur shutter usi size ka. Jali ko shutter ke upar failayein, spline rubber ko roller se jhirri me dabaayein, phir bachi hui jali kaat dein."],
        ["Interlock ki disha", "Dono glass ke interlock beech me ek doosre me phansne chahiye. Jali ke shutter ka interlock glass se takraana nahi chahiye."],
        ["Shutter daalein", "Pehle andar ki patri ka, phir beech ka, phir bahar ka. Har shutter alag chala kar dekhein."],
      ]} /></Part>
      <Part title="Kitna badhta hai"><Table head={["6 × 4 ft", "Pipe, ft", "Kg"]} rows={[["Normal, 2 track", Math.round(two.ft), two.kg!.toFixed(1)], ["Normal, 3 track", Math.round(a.ft), a.kg!.toFixed(1)], ["Domal 27, 3 track", Math.round(d.ft), d.kg!.toFixed(1)]]} /></Part>
      <Asked title="Aksar pooche jaane wale sawal" list={[
        ["3 track me window kitni khulti hai?", "Do glass aur ek jali ho to aadhi. Teeno glass ho to zyada, kareeb do-tihai (66%)."],
        ["Kya 2 track ko 3 track bana sakte hain?", "Nahi, frame hi badalna padta hai. Purani 2 track me alag jali lagane ke doosre tareeke hain."],
      ]} />
    </GuidePage>
  );
}
