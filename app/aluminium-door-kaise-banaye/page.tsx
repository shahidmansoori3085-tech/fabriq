import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { CutTable, Steps } from "@/components/guide-parts";
import { DimensionedElevation } from "@/components/eng-sheet";
import { MAKING } from "@/lib/guide-families";
import { answerOther } from "@/lib/guide-math";

const G = MAKING.find((x) => x.slug === "aluminium-door-kaise-banaye")!;
export const metadata = pageMeta(G);
const M = { palla: "60", chokhat: "needed", zonemix: "GS", rails: "1" };
export default function Page() {
  const a = answerOther("door", 3, 7, M), s = a.sheet[0], g = a.glass[0], inch = (n: number) => (n / 25400).toFixed(1);
  return (
    <GuidePage page={G} lang="hi-Latn" h1="Aluminium door kaise banaye" action="Mere darwaze ki cutting nikalein" near={{ title: "Aur padhein", links: [...MAKING.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })), { href: "/aluminium-window-size-kaise-nikale", label: "Size kaise nikale" }] }}
      intro={<p>Upar glass, neeche sheet, beech me ek rail: 3 × 7 ft ka aam aluminium darwaza. Section, cutting aur banane ka tareeka yahan hai.</p>}
      end={{ h: "Chokhat ho ya na ho", p: "FabriQ me batayein ki chokhat lagani hai ya pehle se hai, kitne rail hain aur kahan glass, kahan sheet. Cutting usi hisaab se aati hai." }}>
      <Part title="Kya-kya lagega"><div className="mx-auto w-full max-w-xs"><DimensionedElevation item={a.item} /></div>
        <Table caption="3 × 7 ft, 2½ inch section" head={["Section", "Kharidein", "Kg"]} rows={a.sections.map((x) => [x.name, x.buy, x.kg?.toFixed(1) ?? "—"])} note={`Sheet: ${s.n} pc, ${inch(s.w)} × ${inch(s.h)} inch. Glass: ${g.n} pc, ${inch(g.w)} × ${inch(g.h)} inch.`} />
        <p>Saath me: 3 kabze (hinges), lock ya kundi, handle, stopper, glass ka rubber, screw. Apne aap band karna ho to door closer.</p></Part>
      <Part title="Cutting ki list"><CutTable a={a} angle={false} where={(w) => w.replace(/Frame /g, "Chokhat ").replace(/Shutter /g, "Palla ").replace(/Top/g, "upar").replace(/Bottom/g, "neeche").replace(/Left/g, "baayan").replace(/Right/g, "daayan").replace(/Center Rail \d*/g, "beech ka rail")} /></Part>
      <Part title="Banane ke kadam"><Steps list={[
        ["Jagah ka naap", "Chaudai neeche, beech aur upar se lein. Unchai dono taraf se. Farsh tedha ho sakta hai, isliye neeche ki jagah sabse oonche farsh se chhodein."],
        ["Chokhat", "Upar ek aur side me do piece. Kone par kas kar deewar me bithaayein. Dono khade piece bilkul seedhe (sahul me) hone chahiye."],
        ["Palla ka frame", "Do khade aur do aade piece, beech me rail. Kone andar se angle ya cleat aur screw se kasein. Tirchha naap milayein."],
        ["Sheet aur glass", "Panel ko jhirri me rubber ke saath baithayein. Neeche sheet aur upar glass rakhne se glass tootne ka darr kam rehta hai."],
        ["Kabze", "3 kabze lagayein: upar, neeche aur beech me. Bhaari palle me beech wala kabza thoda upar ki taraf rakhein."],
        ["Lock, handle aur stopper", "Lock handle ki unchai par, farsh se kareeb 3 ft. Darwaza bina ragde band ho, tab lock ka doosra hissa chokhat me lagayein."],
      ]} /></Part>
      <Asked title="Aksar pooche jaane wale sawal" list={[
        ["Bathroom ke liye kaun sa section?", "2 inch ya 2½ inch, poori sheet ke saath. Neeche ka hissa paani se bachane ke liye farsh se thoda upar rakhein."],
        ["Palla chokhat se kitna chhota?", "Itna ki bina ragde khule. Upar ki list me 3 × 7 ft ke liye exact lambai di hai."],
        ["Darwaza neeche kyun latak jata hai?", "Kabze dheele hain ya kone theek se kase nahi gaye. Pehle kone jaanchein."],
      ]} />
    </GuidePage>
  );
}
