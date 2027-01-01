import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { SOFTWARE } from "@/lib/guide-families";

const G = SOFTWARE.find((x) => x.slug === "aluminium-window-software-free-download")!;
export const metadata = pageMeta(G);
export default function Page() {
  return (
    <GuidePage page={G} h1="Aluminium window software, free" action="Use it now"
      intro={<p>You do not need to download an exe, an APK or a crack. FabriQ is free and opens at fabriqapp.in on a phone or a computer. This page says what is free, how to keep it on your device, and what it does not do.</p>}
      end={{ h: "Open it and enter one window", p: "You can use the whole app once without login. After that it asks for your mobile number, so your jobs can be kept for you." }}
      near={{ title: "By what you need", links: SOFTWARE.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })) }}>
      <Part title="What is free">
        <Table head={["Work", "Free"]} rows={[["Material list for windows, doors, partitions", "Yes"], ["Cutting sheet with the plan for every pipe", "Yes"], ["Glass and hardware order", "Yes"], ["Quotation PDF, GST and without", "Yes"], ["Job costing by weight", "Yes"], ["3D view", "Yes"], ["Number of jobs", "No limit"]]} />
      </Part>
      <Part title="On a Windows computer">
        <ol className="flex list-decimal flex-col gap-2 pl-5"><li>Open fabriqapp.in in Chrome or Edge.</li><li>At the right of the address bar, click the install sign. In Edge it is under the menu: Apps, then Install this site as an app.</li><li>It opens in its own window from the desktop, like any program.</li></ol>
      </Part>
      <Part title="On a phone">
        <p>Android: open it in Chrome and tap Download at the top. iPhone: open it in Safari, tap Share, then Add to Home Screen.</p>
      </Part>
      <Part title="Be careful with cracked software">
        <p>Sites that offer paid window software &ldquo;full version with crack&rdquo; often add a virus. It can lock every file on the computer, your customers&apos; details included. If a paid program suits you, ask its maker for a trial.</p>
      </Part>
      <Part title="Excel sheet or software?">
        <p>An Excel sheet can work out one window of one series. It becomes hard when a job has many sizes, because the pieces have to be fitted into pipes together, and one wrong cell repeats in every window. Use Excel if you make a single series and like to see the formula. Use software when the job has different sizes and sections.</p>
      </Part>
      <Asked list={[
        ["Is there a paid version?", "Not today. What is listed above is free to use."], ["Does it need a good computer?", "No. Any computer or phone with an up to date Chrome, Edge or Safari."],
        ["Does it do uPVC windows?", "No, only aluminium."], ["Can I take my data out?", "The orders, the cutting sheet and the quotations can be saved as PDFs. Your own series can be exported as a file."],
      ]} />
    </GuidePage>
  );
}
