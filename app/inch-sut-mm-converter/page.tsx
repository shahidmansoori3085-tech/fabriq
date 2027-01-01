import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { SutCalc } from "@/components/small-calcs";
import { TOOLS } from "@/lib/guide-families";

const G = TOOLS.find((t) => t.slug === "inch-sut-mm-converter")!;
export const metadata = pageMeta(G);
export default function Page() {
  return (
    <GuidePage page={G} h1="1 sut kitna hota hai? Inch, sut aur mm converter" action="Use sut in a real window"
      intro={<p><b>1 sut = 1/8 inch = 3.175 mm.</b> So 8 sut make 1 inch, and 96 sut make 1 foot. Type any value below and the rest follow. Sut is also written soot, suta or sooter.</p>}
      end={{ h: "Type 46.3, get 46 inch 3 sut", p: "FabriQ takes sizes in feet, inch.sut or mm and gives every cutting size in inch and sut, the way it is read out in a workshop." }}>
      <div className="pb-10"><SutCalc /></div>
      <Part title="Sut to inch and mm">
        <Table head={["Sut", "Inch", "Decimal inch", "mm"]} rows={[1, 2, 3, 4, 5, 6, 7, 8].map((s) => [`${s} sut`, ["", "1/8", "1/4", "3/8", "1/2", "5/8", "3/4", "7/8", "1"][s], (s / 8).toFixed(3), (s * 3.175).toFixed(3).replace(/0+$/, "").replace(/\.$/, "")])} />
      </Part>
      <Part title="Inch to sut and mm">
        <Table head={["Inch", "Sut", "mm", "Feet"]} rows={Array.from({ length: 12 }, (_, i) => i + 1).map((n) => [`${n} inch`, n * 8, (n * 25.4).toFixed(1), (n / 12).toFixed(3)])} />
      </Part>
      <Part title="mm to inch and sut">
        <Table head={["mm", "Inch and sut", "Exact inch"]} rows={[5, 10, 12, 16, 18, 19, 20, 25, 30, 35, 40, 45, 50, 60, 65, 75, 100, 150, 200, 300, 600, 900, 1200, 1500, 1800, 2100].map((m) => { const t = Math.round(m / 3.175), i = Math.floor(t / 8), s = t % 8; return [`${m} mm`, [i ? `${i} inch` : "", s ? `${s} sut` : ""].filter(Boolean).join(" ") || "0", (m / 25.4).toFixed(3)]; })} note="Inch and sut are rounded to the nearest sut, so they can differ from the mm by up to 1.6 mm." />
      </Part>
      <Part title="How to read and write it">
        <p>A carpenter or aluminium karigar writes 46 inch 3 sut as <b>46.3</b> or <b>46″3</b>. Be careful: 46.3 in decimal inches is 46 inch and about 2½ sut. In FabriQ, 46.3 means 46 inch 3 sut.</p>
        <p>On a tape, the small lines between two inches are sixteenths. Two of them are one sut.</p>
      </Part>
      <Asked list={[
        ["1 inch me kitne sut hote hain?", "8 sut."], ["1 sut me kitne mm hote hain?", "3.175 mm. Roz ke kaam me 3 mm maana jata hai, par 8 sut me ye farak 1.4 mm ho jata hai."],
        ["Aadha inch kitne sut?", "4 sut, yaani 12.7 mm."], ["1 foot me kitne sut?", "96 sut. 12 inch × 8."],
      ]} />
    </GuidePage>
  );
}
