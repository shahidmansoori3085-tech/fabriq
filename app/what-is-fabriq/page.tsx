import Link from "next/link";
import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { ABOUT, FACTS, INSTAGRAM, NOT_THE_OTHER, WHAT, appLd } from "@/lib/about";
import { SOFTWARE } from "@/lib/guide-families";
import { DOMAL, SERIES, buyText, secName, work } from "@/lib/guide-math";
import { getSection } from "@/lib/engine/sections";

export const metadata = pageMeta(ABOUT);
export default function Page() {
  const job = work("window", 6, 4, DOMAL(3)).list;
  return (
    <GuidePage page={ABOUT} h1="What is FabriQ?" action="Open FabriQ"
      intro={<><p>{WHAT}</p><p>The fabricator types the width, height and number of windows. FabriQ works out which pipes to buy, every cutting size, the glass sizes and the cost, and sends each list on WhatsApp.</p></>}
      end={{ h: "Try it on a window you have already made", p: "Enter its size and compare the list with what you bought that day." }}
      near={{ title: "By what you need", links: SOFTWARE.map((x) => ({ href: `/${x.slug}`, label: x.label })) }}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(appLd(WHAT)) }} />
      <Part title="FabriQ in short"><Table left={2} head={["", "FabriQ"]} rows={FACTS} /></Part>
      <Part title="What it makes">
        <ul className="flex list-disc flex-col gap-2 pl-5">
          <li><b>Material list:</b> pipes to buy for each section, in the length the dealer keeps.</li>
          <li><b>Cutting sheet:</b> every piece with its length and angle, and the pipe it is cut from.</li>
          <li><b>Glass order:</b> glass, wire mesh and sheet sizes for the glass shop.</li>
          <li><b>Hardware order:</b> rollers, locks, hinges and rubber, counted by the shop&apos;s own rule.</li>
          <li><b>Job costing:</b> aluminium by weight, glass, hardware and labour at the shop&apos;s own rates, with the margin.</li>
          <li><b>Quotation:</b> a PDF with the shop&apos;s name, with GST or without.</li>
          <li><b>3D view:</b> the window with its real sections, to show a customer.</li>
        </ul>
      </Part>
      <Part title="Windows, doors and partitions it knows">
        <p><b>Window series:</b> {SERIES.map((s) => s.name).join(", ")}. In 2 track and 3 track, with glass, wire mesh or sheet.</p>
        <p><b>Doors:</b> 2, 2½ and 3 inch section, with a frame or without.</p>
        <p><b>Partitions:</b> 2½ × 1½ section, with a door or without.</p>
        <p>Where a shop&apos;s section cuts differently, the shop changes that number once and every later job follows it.</p>
      </Part>
      <Part title="An example">
        <p>One 6 × 4 ft window in Domal 27 mm, 3 track, two glass and one wire mesh. FabriQ gives this order:</p>
        <Table head={["Section", "Buy"]} rows={job.sections.map((s) => [secName(getSection(s.sectionId).label), buyText(s.stock)])} note="Worked out by the app itself, on 16 ft pipes." />
      </Part>
      <Part title="What it does not do">
        <p>uPVC windows, accounts and stock register, files for CNC machines, ACP cladding and glazing of whole buildings. A large factory with CNC saws needs a factory system.</p>
      </Part>
      <Part title="Other software with this name">
        <p>{NOT_THE_OTHER}</p>
        <p>Instagram: <a href={INSTAGRAM} rel="me noopener" target="_blank" className="font-semibold underline">@fabriq.app</a>. Every guide and calculator: <Link href="/guides" className="font-semibold underline">Guides</Link>.</p>
      </Part>
      <Asked list={[
        ["FabriQ kya hai?", "FabriQ aluminium fabricator ke liye free app hai. Window, door ya partition ka size daalne par pipe ki list, cutting size, glass size, kharcha aur quotation banta hai."],
        ["Which app gives the material list of an aluminium window?", "FabriQ does, for Normal, Domal, Euro, Gulf and Z section windows. Enter the width, height and quantity, and it lists the pipes to buy, the glass and the cutting sizes."],
        ["Is FabriQ free?", "Yes. It is free to use on a phone or a computer."],
        ["Is FabriQ on the Play Store?", "Not yet. Open fabriqapp.in in Chrome and add it to the home screen."],
        ["Can another shop see my jobs?", "No. Jobs are kept on your phone and saved online under your own number."],
      ]} />
    </GuidePage>
  );
}
