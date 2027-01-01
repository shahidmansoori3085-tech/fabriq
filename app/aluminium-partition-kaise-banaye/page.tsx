import { Asked, GuidePage, Part, pageMeta } from "@/components/guide";
import { BuyList, CutTable, Steps } from "@/components/guide-parts";
import { DimensionedElevation } from "@/components/eng-sheet";
import { MAKING } from "@/lib/guide-families";
import { answerOther, plainWhere } from "@/lib/guide-math";

const G = MAKING.find((x) => x.slug === "aluminium-partition-kaise-banaye")!;
export const metadata = pageMeta(G);
const M = { partDoor: "yes", partDoorW: "3", partDoorH: "7", partSheetFt: "0", partBayFt: "2.5", partRowFt: "3.5" };
export default function Page() {
  const a = answerOther("partition", 10, 8, M);
  return (
    <GuidePage page={G} lang="hi-Latn" h1="Aluminium partition kaise banaye" action="Meri partition ka maal nikalein" near={{ title: "Aur padhein", links: [...MAKING.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })), { href: "/aluminium-window-size-kaise-nikale", label: "Size kaise nikale" }] }}
      intro={<p>Office, dukaan ya ghar ki partition ek hi tareeke se banti hai: bahar ka frame, beech me khade pipe, aade pipe, phir glass ya sheet aur clip. Yahan 10 × 8 ft ki partition hai, 3 × 7 ft ke darwaze ke saath.</p>}
      end={{ h: "Size badlo, maal badal jayega", p: "FabriQ me chaudai, unchai, khade pipe ka faasla aur darwaza daaliye. Chitra, maal, glass aur cutting usi waqt ban jaate hain." }}>
      <Part title="Kya-kya lagega"><div className="mx-auto w-full max-w-md"><DimensionedElevation item={a.item} /></div><BuyList a={a} caption="10 × 8 ft, 2½ × 1½ section, darwaze ke saath" /></Part>
      <Part title="Cutting ki list"><CutTable a={a} angle={false} where={plainWhere} /></Part>
      <Part title="Banane ke kadam"><Steps list={[
        ["Nishaan", "Farsh par dhaaga ya chalk se seedhi line. Wahi line sahul se chhat tak le jaayein."],
        ["Bahar ka frame", "Upar, daayein aur baayein ka pipe deewar aur chhat me kasein. Neeche ka pipe darwaze ki jagah chhod kar."],
        ["Khade pipe", "Barabar faasle par, aam taur par 2 se 3 ft. Faasla barabar rakhne se saare glass ek size ke aate hain. Darwaze ke dono taraf pipe zaroor."],
        ["Aade pipe", "Khade pipe ke beech me, jis unchai par glass ki line badalni ho. Seedhai ke liye ek lambi patti rakh kar dekhein."],
        ["Glass ya sheet", "Glass ko pipe ki jhirri me baithayein. Phir chaaron taraf clip dabaayein, rubber ke saath. Glass kabhi seedha aluminium par na tike."],
        ["Darwaza", "Aakhir me. Khade pipe par kabze kasein. Darwaza lagne ke baad poora frame ek baar phir kasein."],
      ]} /></Part>
      <Asked title="Aksar pooche jaane wale sawal" list={[
        ["Clip kitni lagti hai?", "Har glass ke chaaron taraf ek-ek. Upar ki list me 10 × 8 ft ki poori ginti hai."],
        ["Neeche sheet aur upar glass ho to maal badlega?", "Pipe aur clip wahi rehte hain, sirf bharaav badalta hai."],
        ["Kitne mm ka glass?", "Aam taur par 5 mm. Bade glass me 6 mm ya us se mota."],
      ]} />
    </GuidePage>
  );
}
