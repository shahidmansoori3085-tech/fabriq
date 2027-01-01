import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { BuyList, CutTable, Steps } from "@/components/guide-parts";
import { DimensionedElevation } from "@/components/eng-sheet";
import { MAKING } from "@/lib/guide-families";
import { DOMAL, SERIES, answer, work } from "@/lib/guide-math";

const G = MAKING.find((x) => x.slug === "domal-window-kaise-banate-hain")!;
export const metadata = pageMeta(G);
export default function Page() {
  const d = SERIES.find((s) => s.id === "domal-27")!, a = answer(d, 2, 5, 4), t = answer(d, 3, 5, 4);
  return (
    <GuidePage page={G} lang="hi-Latn" h1="Domal window kaise banate hain" action="Domal ki cutting nikalein" near={{ title: "Aur padhein", links: [...MAKING.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })), { href: "/aluminium-window-size-kaise-nikale", label: "Size kaise nikale" }] }}
      intro={<p>Domal me shutter ka ek hi section chaaron taraf lagta hai aur kone 45° par kaate jaate hain. Isliye cutting me ek sut ka farak bhi kone par dikhta hai. Yahan 27 mm domal ki 5 × 4 ft window ka poora tareeka hai.</p>}
      end={{ h: "45° ki cutting, bina ghalti", p: "FabriQ har piece ki bahar se bahar ki lambai deta hai, aur batata hai kaun sa 45° hai aur kaun sa seedha." }}>
      <Part title="Kya-kya lagega"><div className="mx-auto w-full max-w-sm"><DimensionedElevation item={work("window", 5, 4, DOMAL(2)).item} /></div><BuyList a={a} caption="5 × 4 ft, domal 27 mm, 2 track" />
        <p>Saath me: frame aur shutter ke kone ke cleat, 4 roller, lock, glass ka rubber, wool pile, screw aur silicone.</p></Part>
      <Part title="Cutting ki list"><CutTable a={a} /><p>45° wale piece ki lambai bahar ki taraf se naapein, lambi nok se lambi nok tak.</p></Part>
      <Part title="Banane ke kadam"><Steps list={[
        ["Machine ka kona jaanchein", "Do chhote tukde 45° par kaat kar jodein. Gunia rakh kar dekhein ki 90° banta hai. Nahi banta, to pehle machine theek karein."],
        ["Frame ke chaar piece", "Track ko 45° par kaatein. Aamne-saamne ke piece ek saath rakh kar lambai milayein."],
        ["Frame jodein", "Kono me cleat daal kar jodein aur kasein. Dono tirchhe naap barabar karein. Kone par patla silicone lagayein, paani wahin se aata hai."],
        ["Paani ke chhed", "Neeche ke track me bahar ki taraf chhed banayein."],
        ["Shutter kaatein", "Shutter ka section chaaron taraf 45° par. Neeche wale piece me roller aur khade piece me lock ki jagah banayein."],
        ["Glass ke saath shutter band karein", "Glass par rubber chadhayein, teen taraf ka shutter jodein, glass sarkaayein aur chautha piece laga kar kone kasein."],
        ["Interlock lagayein", "Jahan dono shutter milte hain, wahan dono par interlock clip lagayein. Clip seedhi (90°) kaati jaati hai."],
        ["Shutter daalein aur set karein", "Upar uthaakar track me daalein, roller se seedha karein, lock milayein, phir frame deewar me kasein."],
      ]} /></Part>
      <Part title="2 track ya 3 track me farak"><Table head={["5 × 4 ft domal", "Pipe, ft", "Kg"]} rows={[["2 track, 2 glass", Math.round(a.ft), a.kg!.toFixed(1)], ["3 track, 2 glass + 1 jali", Math.round(t.ft), t.kg!.toFixed(1)]]} /></Part>
      <Asked title="Aksar pooche jaane wale sawal" list={[
        ["Domal window kya hoti hai?", "Aisi sliding window jisme shutter ke chaaron taraf ek hi mota, gol kinare ka section lagta hai. 27 × 65 mm sabse zyada chalta hai."],
        ["Kone par gap kyun aata hai?", "Machine 45° par set nahi hai, ya aamne-saamne ke piece ki lambai alag hai. Dono jaanchein."],
        ["Domal me glass kitne mm ka lagta hai?", "Aam taur par 5 mm. Bade shutter me 6 mm ya toughened lagaya jata hai."],
      ]} />
    </GuidePage>
  );
}
