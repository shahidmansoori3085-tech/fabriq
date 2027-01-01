import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { PriceCalc } from "@/components/small-calcs";
import { Steps } from "@/components/guide-parts";
import { CHOOSING } from "@/lib/guide-families";
import { SERIES, answer } from "@/lib/guide-math";

const G = CHOOSING.find((x) => x.slug === "aluminium-window-ka-rate-kaise-nikale")!;
export const metadata = pageMeta(G);
export default function Page() {
  const a = answer(SERIES[0], 2, 5, 4), kg = Math.round(a.kg! * 10) / 10, gl = Math.round(a.glassSqft * 10) / 10;
  // round example rates, said to be only for the sum
  const R = { alu: 300, glass: 50, hw: 400, lab: 60, mar: 20 }, A = Math.round(kg * R.alu), B = Math.round(gl * R.glass), L = 20 * R.lab, cost = A + B + R.hw + L, sell = Math.round(cost * 1.2), inr = (n: number) => `₹ ${n.toLocaleString("en-IN")}`;
  return (
    <GuidePage page={G} lang="hi-Latn" h1="Aluminium window ka rate kaise nikale" action="Poore kaam ka rate nikalein" near={{ title: "Aur padhein", links: [{ href: "/aluminium-window-price-per-sq-ft", label: "Price per sq ft calculator" }, { href: "/aluminium-section-weight-chart", label: "Section weight chart" }, { href: "/aluminium-window-quotation-format", label: "Quotation format" }, { href: "/window-sq-ft-calculator", label: "Sq ft calculator" }] }}
      intro={<p>Doosre ka rate sun kar apna rate dena nuksaan ka raasta hai. Apna rate paanch cheezon se banta hai: aluminium ka wazan, glass, hardware, labour aur munafa. Neeche ek window par poora hisaab hai, phir apne rate daal kar dekhein.</p>}
      end={{ h: "Poori site ka hisaab ek saath", p: "FabriQ ki Job Costing me rate ek baar daaliye. Har kaam me kharcha aur munafa saamne dikhega, customer ko rate dene se pehle." }}>
      <Part title="Hisaab ka tareeka"><Steps list={[
        ["Pipe ka wazan", "Har section ke kitne foot lage, use per foot ke kilo se guna karein. Sab jodein."],
        ["Aluminium ka kharcha", "Kul kilo × aaj ka rate per kilo. Colour ke hisaab se rate alag hota hai."],
        ["Glass aur jali", "Glass ke asli size ke sq ft × glass ka rate."],
        ["Hardware", "Bearing, lock, rubber, wool pile, screw, silicone. Ek window ka ek andaaza bana lein aur har kuch mahine me badlein."],
        ["Labour aur aana-jaana", "Banane aur lagane ke din, gaadi, aur upar chadhaane ka kharcha."],
        ["Munafa", "Kul kharche par apna munafa jodein. Phir window ke sq ft se bhaag dein: yahi aapka per sq ft rate hai."],
      ]} /></Part>
      <Part title="Example: 5 × 4 ft, Normal 18 mm, 2 track">
        <p>Maan lijiye aluminium {inr(R.alu)} kilo, glass {inr(R.glass)} sq ft, hardware {inr(R.hw)} window ka, labour {inr(R.lab)} sq ft. <b>Ye rate sirf hisaab samjhane ke liye hain, bazaar ke nahi.</b></p>
        <Table head={["Cheez", "Hisaab", "Rupaye"]} rows={[["Aluminium", `${kg} kg × ${R.alu}`, inr(A)], ["Glass", `${gl} sq ft × ${R.glass}`, inr(B)], ["Hardware", "1 window", inr(R.hw)], ["Labour", `20 sq ft × ${R.lab}`, inr(L)], ["Kul kharcha", "", inr(cost)], ["20% munafa ke saath", `${inr(cost)} × 1.20`, inr(sell)], ["Per sq ft", `${inr(sell)} ÷ 20`, inr(Math.round(sell / 20))]]} />
      </Part>
      <Part title="Apne rate daal kar dekhein"><PriceCalc series={SERIES} start={{ id: "normal-18", tracks: 2, w: 5, h: 4 }} first={{ kg: a.kg!, glass: a.glassSqft, mesh: a.meshSqft }} /></Part>
      <Asked title="Aksar pooche jaane wale sawal" list={[
        ["Chhoti window ka rate zyada kyun?", "Lock, bearing aur mehnat utni hi lagti hai, par sq ft kam hote hain. Isliye chhoti window ka kam se kam sq ft tay rakhein."],
        ["Scrap ka kharcha kahan jodein?", "Jitna pipe kharida, uske wazan par hisaab karein, jitna laga us par nahi. Scrap apne aap jud jata hai."],
        ["Rate me GST jodein?", "GST alag likhein. Quotation me saaf likhein ki rate GST ke saath hai ya bina GST ke."],
      ]} />
    </GuidePage>
  );
}
