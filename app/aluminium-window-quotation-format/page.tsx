import { Asked, GuidePage, Part, Table, guideMeta } from "@/components/guide";
import { QuoteSample, type SampleRow } from "@/components/quote-sample";
import { DOMAL, NORMAL, work } from "@/lib/guide-math";

const SLUG = "aluminium-window-quotation-format";
export const metadata = guideMeta(SLUG);

export default function Page() {
  const rows: SampleRow[] = [
    { id: "a", name: "Domal 27 mm sliding window", detail: "3 track · 2 glass + 1 wire mesh", size: "6' × 4'", qty: 2, sqft: 24, rate: 500, item: work("window", 6, 4, DOMAL(3)).item },
    { id: "b", name: "Normal 18 mm sliding window", detail: "2 track · 2 glass", size: "4' × 4'", qty: 3, sqft: 16, rate: 400, item: work("window", 4, 4, NORMAL(2)).item },
    { id: "c", name: "Aluminium door", detail: "Glass above, sheet below", size: "3' × 7'", qty: 1, sqft: 21, rate: 450, item: work("door", 3, 7, { palla: "60", chokhat: "needed", zonemix: "GS", rails: "1" }).item },
  ];
  return (
    <GuidePage slug={SLUG} h1="Aluminium window quotation format" action="Make my quotation" actionHref="/quote"
      intro={<p>A clear quotation tells the customer what he gets, in which size, at what rate, and how he pays. Here is the format in two kinds: a simple one without GST, and a GST quotation.</p>}
      end={{ h: "Your quotation in two minutes", p: "Sizes and rate go in, a clean PDF with your shop's name comes out, ready for WhatsApp. When the customer says yes, the same quotation becomes the material list." }}>
      <Part title="Without GST">
        <QuoteSample gst={false} rows={rows} />
        <p className="text-sm" style={{ color: "var(--ink-3)" }}>The rates are only to fill the sample. Put your own.</p>
      </Part>
      <Part title="With GST">
        <QuoteSample gst rows={rows} />
        <p className="text-sm" style={{ color: "var(--ink-3)" }}>Your GSTIN prints under the shop&apos;s name. For a customer in another state, IGST comes in place of CGST and SGST.</p>
      </Part>
      <Part title="What to write, line by line">
        <Table left={2} head={["Line", "Why it matters"]} rows={[
          ["Number and date", "You and the customer talk about the same paper when the rate is revised."],
          ["Valid till", "Aluminium rates move. After this date you can change yours."],
          ["Series and track", "“Domal 27 mm, 3 track, 2 glass + 1 mesh”. Two rates can only be compared when this is written."],
          ["Size, pieces, sq ft", "Each opening on its own line, so a changed size changes only that line."],
          ["Rate and what it includes", "Glass, hardware, fitting. Write what is not included too: scaffolding, civil work."],
          ["Glass, colour, hardware", "Thickness and finish in words, so there is no argument at fitting."],
          ["Advance and balance", "How much with the order, how much on fitting."],
          ["Final measurement", "Billing is on the size measured at site, not on the quotation's size."],
        ]} />
      </Part>
      <Part title="How sq ft is worked out">
        <p>Width × height in feet, then × pieces. A 6 × 4 ft window is 24 sq ft; two of them are 48 sq ft. At ₹500 a sq ft that is ₹24,000. Railing and ventilators are often priced by running foot, and some items by the piece.</p>
      </Part>
      <Asked list={[
        ["Which HSN code is used for aluminium windows?", "Aluminium doors, windows and their frames come under HSN 7610. When fitting is part of the work, it may be billed as a works contract under a service code. Confirm yours with your accountant."],
        ["Is GST on aluminium windows 18%?", "FabriQ works with 18% by default, as CGST 9% + SGST 9% within the state. Confirm the rate for your kind of work with your accountant."],
        ["Can I download the quotation as PDF?", "Yes. In FabriQ the quotation is made as a PDF and sent on WhatsApp. You can change it and send it again."],
      ]} />
    </GuidePage>
  );
}
