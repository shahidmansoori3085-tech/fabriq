import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { Steps } from "@/components/guide-parts";
import { MAKING, WINDOW_SIZES } from "@/lib/guide-families";
import { SERIES, answer, inSut } from "@/lib/guide-math";

const G = MAKING.find((x) => x.slug === "aluminium-window-me-jali-kaise-lagaye")!;
export const metadata = pageMeta(G);
export default function Page() {
  const d = SERIES.find((s) => s.id === "domal-27")!, sizes = WINDOW_SIZES.filter((s) => ["4x3", "4x4", "5x4", "6x4", "6x5"].includes(`${s.w}x${s.h}`));
  return (
    <GuidePage page={G} lang="hi-Latn" h1="Aluminium window me jali kaise lagaye" action="Jali ka size nikalein" near={{ title: "Aur padhein", links: MAKING.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })) }}
      intro={<p>Jali theek se lagi ho to na dheeli hoti hai, na kinare se nikalti hai. Do baatein zaroori hain: jali ka size sahi ho, aur spline rubber jhirri me poora baithe.</p>}
      end={{ h: "Glass aur jali, dono ke size ek saath", p: "FabriQ 3 track window me glass aur jali ka size alag-alag deta hai, aur jali ki shutter ki cutting bhi." }}>
      <Part title="Jali ka size"><Table head={["Window", "Normal 18 mm me jali", "Domal 27 mm me jali"]} rows={sizes.map((s) => { const a = answer(SERIES[0], 3, s.w, s.h).mesh[0], b = answer(d, 3, s.w, s.h).mesh[0]; return [`${s.w} × ${s.h} ft`, `${inSut(a.w)} × ${inSut(a.h)}`, `${inSut(b.w)} × ${inSut(b.h)}`]; })} note="3 track window, jali ka ek shutter. Jali kaatte waqt har taraf 1 se 2 inch zyada rakhein, baad me kinara kaat dein." /></Part>
      <Part title="Lagane ka tareeka"><Steps list={[
        ["Shutter seedha rakhein", "Jali ka shutter samtal jagah par rakhein. Kone kase hue hon aur tirchha naap barabar ho."],
        ["Jali failayein", "Jali ko shutter ke upar failayein, dhaage seedhe chaukhat ke saath chalne chahiye. Tirchhi jali baad me jhol khaati hai."],
        ["Pehli lambi side", "Spline rubber ko roller se jhirri me dabaayein, ek kone se doosre kone tak."],
        ["Saamne ki side", "Ab saamne ki side. Jali ko halka sa kheenchein, zyada nahi. Zyada kheenchne se patla section andar ko mud jata hai."],
        ["Chhoti do side", "Phir upar aur neeche. Kone par rubber kaatein nahi, mod kar chalayein, ya saaf kaat kar milayein."],
        ["Kinara kaatein", "Tez blade se bachi hui jali rubber ke bahar se kaatein, rubber na kate."],
      ]} /></Part>
      <Part title="Window me jali ke liye jagah na ho to">
        <p><b>Purani 2 track window:</b> usme jali ki apni patri nahi hoti. Teen raaste hain: bahar se alag jali ka frame kasna, magnet ya velcro wali jali, ya frame badal kar 3 track lagana.</p>
        <p><b>Nayi window ban rahi ho:</b> shuru se 3 track rakhein. Ek hi baar ka kharcha hai.</p>
      </Part>
      <Asked title="Aksar pooche jaane wale sawal" list={[
        ["Kaun si jali achhi hai?", "Fiberglass jali narm aur sasti hoti hai. Steel (SS) ki jali zyada chalti hai aur chuha ya billi us par nahi chadhti. Aluminium ki jali beech me hai."],
        ["Spline rubber kaun sa size?", "Jhirri ke hisaab se. Dealer ke paas section ka chhota tukda le jaakar milayein."],
        ["Domal window me jali lag sakti hai?", "Haan, 3 track frame me. Uska jali ka shutter section alag aata hai."],
      ]} />
    </GuidePage>
  );
}
