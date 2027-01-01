import { Asked, GuidePage, Part, Table, guideMeta } from "@/components/guide";
import { DOMAL, NORMAL, inSut, pieceLen, ruleOf, work } from "@/lib/guide-math";

const SLUG = "aluminium-window-size-kaise-nikale";
export const metadata = guideMeta(SLUG);
const IN = { w: "Chaudai", h: "Unchai" };

export default function Page() {
  const n2 = NORMAL(2), d2 = DOMAL(2), nx = work("window", 5, 4, n2).list, dx = work("window", 5, 4, d2).list;
  const rows = (meta: Record<string, string>, ex: typeof nx, parts: [string, RegExp][]) => [
    ...parts.map(([name, rx]) => [name, ruleOf(meta, pieceLen(rx), IN), inSut(pieceLen(rx)(ex)!)]),
    ["Glass ki chaudai", ruleOf(meta, (l) => l.glass[0]?.width, IN), inSut(ex.glass[0].width)],
    ["Glass ki unchai", ruleOf(meta, (l) => l.glass[0]?.height, IN), inSut(ex.glass[0].height)],
  ];
  const head = ["Piece", "Formula", "5 × 4 ft me"];
  return (
    <GuidePage slug={SLUG} lang="hi-Latn" h1="Aluminium window ka size kaise nikale" action="Apni window ka size nikalein"
      intro={<p>Deewar ka naap mil gaya, ab pipe kitna kaatna hai? Har piece ka ek formula hota hai: poori chaudai ya unchai me se thoda minus. Neeche Normal 18 mm aur Domal 27 mm ka formula hai, 5 × 4 ft window ke example ke saath.</p>}
      end={{ h: "Har baar minus mat lagaiye", p: "FabriQ me chaudai aur unchai daaliye. Har piece ka cutting size, glass ka size aur kitne pipe lagenge, sab ek saath aa jata hai. Free hai." }}>
      <Part title="Pehle naap sahi lein">
        <ol className="flex list-decimal flex-col gap-2 pl-5">
          <li>Chaudai teen jagah naapein: upar, beech aur neeche. Sabse chhota naap lein.</li>
          <li>Unchai bhi teen jagah naapein: baayein, beech aur daayein. Sabse chhota naap lein.</li>
          <li>Fitting ke liye jitni jagah aap chhodte hain, utna kam karein. Jo bacha, wahi window ka size hai.</li>
        </ol>
        <p>1 inch me 8 sut hote hain. Neeche ke saare naap inch aur sut me hain.</p>
      </Part>
      <Part title="Normal 18 mm, 2 track ka formula">
        <Table head={head} rows={rows(n2, nx, [["Track upar aur neeche", /^Top$/], ["Track side (2)", /^Left Side$/], ["Handle", /Handle/], ["Interlock", /Interlock/], ["Bearing", /Bearing Top/]])}
          note="90° cutting, 1½ × ¾ inch ka handle, interlock aur bearing. Side ka track poori unchai ka, upar-neeche ka track uske beech me." />
        <p>Handle aur interlock ki lambai ek hi hoti hai. Ek shutter me ek handle, ek interlock aur do bearing lagte hain.</p>
      </Part>
      <Part title="Domal 27 mm, 2 track ka formula">
        <Table head={head} rows={rows(d2, dx, [["Frame upar aur neeche", /Frame Top/], ["Frame side (2)", /Frame Left/], ["Shutter upar aur neeche", /Shutter Top/], ["Shutter side", /Shutter Left/]])}
          note="45° cutting, 27 × 65 mm ka shutter chaaron taraf. Dono shutter beech me ek doosre par chadhte hain." />
      </Part>
      <Part title="3 track me kya badalta hai">
        <p>Jali wala teesra shutter ho, to 3 track ki window me bhi har shutter aadhi chaudai ka hi banta hai. Formula wahi rehta hai, bas track 3 track ka lagta hai aur ek shutter badh jata hai.</p>
        <p>Teeno shutter glass ke hon aur window zyada kholni ho (66%), to chaudai teen hisson me bantti hai. Tab shutter ka size alag nikalta hai. FabriQ ye poochh kar hi hisaab karta hai.</p>
      </Part>
      <Asked title="Aksar pooche jaane wale sawal" list={[
        ["Kya ye formula har section par chalega?", "Nahi. Section badalne par minus kuch sut badal jata hai. Pehli window bana kar milayein. FabriQ me aap apna minus ek baar set kar sakte hain."],
        ["Glass ka size shutter se kitna chhota hota hai?", `Normal 18 mm me 5 × 4 ft window ka shutter ${inSut(pieceLen(/Handle/)(nx)!)} uncha hai aur glass ${inSut(nx.glass[0].height)}. Glass groove ke andar tak jata hai, isliye khule hisse se thoda bada kaata jata hai.`],
        ["Jali ka size kaise nikalein?", "Normal 18 mm me jali ka size glass ke barabar hota hai. Uske upar spline rubber lagta hai."],
      ]} />
    </GuidePage>
  );
}
