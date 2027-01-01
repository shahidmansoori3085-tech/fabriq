import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { QuoteSample, type SampleRow } from "@/components/quote-sample";
import { SOFTWARE } from "@/lib/guide-families";
import { DOMAL, NORMAL, work } from "@/lib/guide-math";

const G = SOFTWARE.find((x) => x.slug === "aluminium-window-quotation-software")!;
export const metadata = pageMeta(G);
export default function Page() {
  const rows: SampleRow[] = [
    { id: "a", name: "Domal 27 mm sliding window", detail: "3 track · 2 glass + 1 wire mesh", size: "5' × 4'", qty: 4, sqft: 20, rate: 500, item: work("window", 5, 4, DOMAL(3)).item },
    { id: "b", name: "Normal 18 mm sliding window", detail: "2 track · 2 glass", size: "3' × 3'", qty: 2, sqft: 9, rate: 400, item: work("window", 3, 3, NORMAL(2)).item },
  ];
  return (
    <GuidePage page={G} h1="Aluminium window quotation software" action="Make a quotation" actionHref="/quote"
      intro={<p>Sizes, rate, your shop&apos;s name. Out comes a clean PDF for WhatsApp, while the customer is still on the phone. With GST or without, for windows, doors, partitions, railing and other work.</p>}
      end={{ h: "Send the first one today", p: "Type the sizes and your rate. Your shop's details are typed once and stay for the next quotation." }}
      near={{ title: "By what you need", links: [...SOFTWARE.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })), { href: "/aluminium-window-quotation-format", label: "Quotation format explained" }, { href: "/window-sq-ft-calculator", label: "Sq ft calculator" }] }}>
      <Part title="The PDF your customer gets">
        <QuoteSample gst rows={rows} />
        <p className="text-sm" style={{ color: "var(--ink-3)" }}>A sample. The rates are only to fill it. A quotation without GST has no tax lines at all.</p>
      </Part>
      <Part title="What it does">
        <Table left={2} head={["Part", "In FabriQ"]} rows={[
          ["Pricing", "Per sq ft, running foot or piece, item by item"], ["GST", "GSTIN, HSN or SAC, CGST + SGST, or IGST for another state"], ["Discount and extras", "In percent or rupees; transport, fitting, scaffolding"],
          ["Payment", "Advance and balance, bank details, UPI code to scan"], ["Drawing", "A small drawing of each window beside its size"], ["Follow up", "Draft, sent and won, with the month's total"],
        ]} />
      </Part>
      <Part title="From quotation to material, without typing again">
        <p>When the customer says yes, the same sizes become a job: pipes to buy, glass order and cutting sheet. Before that, Job Costing shows what the work costs you, so the rate you give leaves something.</p>
      </Part>
      <Asked list={[
        ["Is there a limit on free quotations?", "No."], ["Can I change a quotation after sending it?", "Yes. Open it, change the size or the rate and send it again with the same number."],
        ["Can I put my logo?", "Your shop's name, address, mobile and GSTIN print on top. A logo picture is not there yet."],
        ["Word or Excel format?", "It makes a PDF. If you need to write one by hand, see the quotation format page for every line it should have."],
      ]} />
    </GuidePage>
  );
}
