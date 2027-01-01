import { FamilyHub, Table, pageMeta } from "@/components/guide";
import { ShapeCalc } from "@/components/small-calcs";
import { WEIGHT_HUB, weightPage } from "@/lib/guide-families";
import { SHAPES, kgPerM } from "@/lib/shapes-weight";

export const metadata = pageMeta(WEIGHT_HUB);
export default function Page() {
  return (
    <FamilyHub page={WEIGHT_HUB} h1="Aluminium weight calculator" intro="Weight in kg for square pipe. For other shapes, open the one you need: each has its own calculator, chart and formula."
      groups={[{ title: "Choose a shape", links: SHAPES.map((s) => ({ href: `/${weightPage(s).slug}`, label: s.name.replace("Aluminium ", "").replace(/^./, (c) => c.toUpperCase()) })) }, { title: "Window, door and partition sections", links: [{ href: "/aluminium-section-weight-chart", label: "Section weight chart" }, { href: "/aluminium-window-series", label: "Weight by window series" }] }]}>
      <div className="mt-8"><ShapeCalc id="square-pipe" /></div>
      <div className="mt-8"><Table head={["Shape", "Example, mm", "1 m, kg", "1 ft, kg"]} rows={SHAPES.map((s) => { const m = kgPerM(s, s.start); return [<a key="a" className="underline" href={`/${weightPage(s).slug}`}>{s.name}</a>, [s.start.a, s.fields.some((f) => f.k === "b") ? s.start.b : "", s.start.t || ""].filter(Boolean).join(" × "), m.toFixed(3), (m * 0.3048).toFixed(3)]; })} note="Weight = area of the section in mm² × 0.0027 kg per metre." /></div>
    </FamilyHub>
  );
}
