import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { Steps } from "@/components/guide-parts";
import { MAKING } from "@/lib/guide-families";

const G = MAKING.find((x) => x.slug === "aluminium-fabrication-ka-kaam-kaise-shuru-kare")!;
export const metadata = pageMeta(G);
export default function Page() {
  return (
    <GuidePage page={G} lang="hi-Latn" h1="Aluminium fabrication ka kaam kaise shuru kare" action="Pehli window ka hisaab karein" near={{ title: "Kaam seekhein", links: [...MAKING.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })), { href: "/aluminium-window-ka-rate-kaise-nikale", label: "Rate kaise nikale" }] }}
      intro={<p>Is kaam me machine se pehle do cheezein chahiye: sahi naap aur sahi hisaab. Jo naap aur cutting pakka kar leta hai, wo chhoti dukaan se bhi achha kaam nikaal leta hai. Yahan shuruaat ka seedha raasta hai.</p>}
      end={{ h: "Hisaab me galti na ho", p: "Shuru me sabse zyada nuksaan galat cutting aur galat rate se hota hai. FabriQ dono ka hisaab free me deta hai." }}>
      <Part title="Seedha raasta"><Steps list={[
        ["Kisi dukaan par seekhein", "Kuch mahine kisi chalti dukaan me kaam karein. Naap lena, cutting, track jodna aur fitting, chaaron haath se karein. Video dekhne se haath nahi baithta."],
        ["Ek series pakdein", "Pehle Normal 18 mm sliding. Phir darwaza aur partition. Domal ki 45° cutting baad me."],
        ["Dealer se baat karein", "Apne ilaake me kaun si series, kitne ft ka pipe aur kaun se colour milte hain, ye pata karein. Wahi sections kaam me lein jo aasani se mil jaayein."],
        ["Chhota kaam lein", "Pehle bathroom ka darwaza, ek-do window. Time par dein. Agla kaam wahin se aata hai."],
        ["Har kaam ka hisaab likhein", "Kitna maal laga, kitna bacha, kitne din lage. Teesre-chauthe kaam se aapka apna rate ban jata hai."],
      ]} /></Part>
      <Part title="Auzaar: pehle kya, baad me kya"><Table left={2} head={["Auzaar", "Kis kaam ka"]} rows={[
        ["Aluminium cutting machine (chop saw)", "Seedhi aur 45° cutting. Aluminium ka blade alag aata hai."], ["Drill aur screw machine", "Jodna aur fitting"], ["Hammer drill", "Deewar me chhed"], ["Tape, gunia, level, sahul", "Naap aur seedhai"],
        ["Rivet gun, file, hacksaw", "Chhote kaam aur kinare saaf karna"], ["Rubber ka hathoda, spline roller", "Glass aur jali"], ["Silicone gun", "Kinare band karna"], ["Chashma, dastaane, kaan ka bachaav", "Har roz, pehle din se"],
        ["Baad me: punching ya lock cutting machine", "Jab roz kai window banne lagein"],
      ]} /></Part>
      <Part title="Galtiyan jinse nuksaan hota hai"><ul className="flex list-disc flex-col gap-2 pl-5">
        <li>Andaaze se maal mangwana. Zyada pipe kone me pada rehta hai, kam pade to kaam rukta hai.</li><li>Rate per sq ft doosre se sun kar dena, apna kharcha jode bina.</li><li>Quotation me series aur glass na likhna. Baad me customer mehnga wala maangta hai.</li><li>Advance liye bina maal kharidna.</li><li>Ek galat naap se saari window kaat dena. Pehle ek kaat kar lagayein.</li></ul></Part>
      <Asked title="Aksar pooche jaane wale sawal" list={[
        ["Kya course zaroori hai?", "Zaroori nahi. ITI ya sarkari skill centre ka course mil jaye to achha hai, par asli kaam dukaan par hi aata hai."],
        ["GST number chahiye?", "Seema se kam kaam ho to shuru me zaroori nahi hota. Seema aur niyam badalte hain, apne CA se poochhein."],
        ["Kitne paise lagte hain?", "Shehar, machine aur dukaan par nirbhar hai, isliye yahan number nahi likha. Shuru me machine kiraye par ya purani lekar bhi kaam chalta hai."],
      ]} />
    </GuidePage>
  );
}
