/* eslint-disable @next/next/no-img-element -- small captures of the app, already the right size */
import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { SOFTWARE } from "@/lib/guide-families";
import { SERIES, buyText, work, DOMAL } from "@/lib/guide-math";
import { getSection } from "@/lib/engine/sections";
import { SITE_PHOTO_LD, SITE_URL } from "@/lib/site";

const G = SOFTWARE.find((x) => x.slug === "aluminium-fabrication-software")!;
export const metadata = pageMeta(G);
const APP = { "@context": "https://schema.org", "@type": "SoftwareApplication", name: "FabriQ", applicationCategory: "BusinessApplication", operatingSystem: "Web, Android, iOS, Windows", url: `${SITE_URL}/`, description: G.description, offers: { "@type": "Offer", price: "0", priceCurrency: "INR" }, image: SITE_PHOTO_LD };
export default function Page() {
  const job = work("window", 6, 4, DOMAL(2), 4).list;
  return (
    <GuidePage page={G} h1="Aluminium fabrication software for Indian workshops" action="Open FabriQ, free"
      intro={<p>FabriQ is made for shops that make aluminium windows, doors and partitions. Type the sizes once. It gives the pipes to buy, every cutting size, the glass order, the cost and the quotation, on the phone you already have.</p>}
      end={{ h: "Try it on a window you have already made", p: "Enter its size and compare the list with what you bought that day. You can use the whole app once without login." }}
      near={{ title: "By what you need", links: SOFTWARE.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })) }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(APP) }} />
      <Part title="What goes in, what comes out">
        <Table left={2} head={["You give", "You get"]} rows={[
          ["Width, height, quantity", "Pipes to buy, section by section, in 12, 15 or 16 ft"],
          ["Series and track", "Every cutting size in inch-sut or mm, at 45° or 90°"],
          ["Glass or mesh", "Glass and mesh sizes, as an order for the glass shop"],
          ["Your rate per kg and glass rate", "Cost of the job and your margin"],
          ["Your rate per sq ft", "Quotation PDF, with GST or without"],
          ["Your hardware rule, once", "Rollers, locks, hinges and rubber for every job"],
        ]} />
      </Part>
      <Part title="One job, as the app gives it">
        <p>Four windows of 6 × 4 ft in Domal 27 mm, 2 track. The dealer&apos;s order:</p>
        <Table head={["Section", "Buy"]} rows={job.sections.map((s) => [getSection(s.sectionId).label, buyText(s.stock)])} note={`Scrap on this job: ${job.totals.scrapPct}%.`} />
        <p>This is the same job in the app, with the section&apos;s own drawing beside each line:</p>
        <img src="/clips/list.webp" alt="FabriQ material list: Domal track, glass shutter and interlock with the pipes to buy and a button to send the order" width={980} height={1029} loading="lazy" className="mx-auto w-full max-w-sm rounded-2xl" />
        <img src="/clips/cut.webp" alt="FabriQ cutting sheet: lengths, pieces and which pipe each piece is cut from" width={980} height={991} loading="lazy" className="mx-auto w-full max-w-sm rounded-2xl" />
      </Part>
      <Part title="What it covers">
        <p><b>Windows:</b> {SERIES.map((s) => s.name).join(", ")}. Glass, wire mesh or sheet shutters, fixed glass on top, half or wider opening.</p>
        <p><b>Doors:</b> 2, 2½ and 3 inch section, with frame or without, glass and sheet panels.</p>
        <p><b>Partitions:</b> 2½ × 1½ section, any size, with a door or without.</p>
        <p>If your section cuts differently, change that number once. It stays with your shop.</p>
      </Part>
      <Part title="What it does not do">
        <ul className="flex list-disc flex-col gap-2 pl-5"><li>uPVC windows.</li><li>Accounts, ledger and stock register.</li><li>Files for CNC machines.</li><li>ACP cladding and glazing of whole buildings.</li></ul>
        <p>If you run a large plant with CNC saws, you need a factory system. FabriQ is for the shop that measures, cuts and fits.</p>
      </Part>
      <Part title="How to choose any fabrication software">
        <ol className="flex list-decimal flex-col gap-2 pl-5">
          <li>Take one window you have made and know the cuts of. Enter it. If the cutting size is wrong and cannot be corrected, stop there.</li>
          <li>See whether it speaks in your unit: inch and sut, feet, or mm.</li>
          <li>See whether it has your series, not only a general &ldquo;sliding window&rdquo;.</li>
          <li>Check what happens without internet at the site.</li>
          <li>Ask what it costs after the trial, per month and per phone.</li>
        </ol>
      </Part>
      <Asked list={[
        ["What does FabriQ cost?", "It is free to use."], ["Does it run on a computer?", "Yes. Open fabriqapp.in in Chrome or Edge on Windows. Log in with the same number and your jobs are there."],
        ["Is my data safe?", "Jobs are kept on your phone and saved online under your number. No other shop can see them. You can delete everything from Settings."],
        ["Do I need training?", "No. It asks one question per screen, with a picture, in simple Hinglish."],
      ]} />
    </GuidePage>
  );
}
