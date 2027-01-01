import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { CHOOSING } from "@/lib/guide-families";

const G = CHOOSING.find((x) => x.slug === "aluminium-window-hsn-code")!;
export const metadata = pageMeta(G);
export default function Page() {
  return (
    <GuidePage page={G} h1="Aluminium window HSN code" action="Make a GST quotation" actionHref="/quote" near={{ title: "See also", links: CHOOSING.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })) }}
      intro={<p><b>Aluminium windows, doors and their frames come under HSN 7610</b> (7610 10 00 in eight digits). The sections, glass and hardware you buy have their own codes, and supply with fitting may be billed as a service. The list is below.</p>}
      end={{ h: "GST worked out for you", p: "FabriQ puts the code on each line, splits CGST and SGST, or IGST for another state, and makes the PDF." }}>
      <Part title="Codes used in aluminium work"><Table left={2} head={["Item", "HSN / SAC"]} rows={[
        ["Aluminium window, door, frame, threshold", "7610"], ["Aluminium partition and other structures", "7610"], ["Aluminium section, profile, bar, rod", "7604"], ["Aluminium sheet and plate above 0.2 mm", "7606"], ["Aluminium pipe and tube", "7608"],
        ["Plain (float) glass", "7005"], ["Toughened or laminated glass", "7007"], ["Lock", "8301"], ["Hinges, handles, fittings for windows and doors", "8302"], ["Aluminium composite panel (ACP)", "7606 or 7610 as supplied: ask"], ["Supply with fitting, as construction work", "SAC 9954"],
      ]} note="Headings of the customs tariff used for GST. Your supplier's bill shows the code for what you bought." /></Part>
      <Part title="GST rate"><p>18% is the rate usually shown for windows, sections, glass and fittings: CGST 9% and SGST 9% within the state, IGST 18% to another state. Older pages still show 28% for doors and windows, from before the change of September 2025.</p><p>Rates are changed by notification. Confirm the day&apos;s rate on the GST portal or with your accountant before billing.</p></Part>
      <Part title="Goods or works contract?"><p>If you only make and sell the window, it is a supply of goods under 7610. If you measure, make and fix it in the customer&apos;s building at one price, it is often treated as a works contract under a service code. The rate can be the same while the code and the input credit rules differ. This is the question to take to your accountant.</p></Part>
      <Asked list={[["HSN code for a 3 track sliding window?", "7610, the same as for any aluminium window."], ["HSN code for aluminium section scrap?", "7602 covers aluminium waste and scrap."], ["How many digits must I print?", "It depends on your yearly turnover. Four digits is enough for many small shops, larger ones need six. Your accountant can tell you which applies."]]} />
    </GuidePage>
  );
}
