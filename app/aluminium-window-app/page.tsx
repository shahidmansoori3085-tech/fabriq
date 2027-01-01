import { Asked, GuidePage, Part, Table, pageMeta } from "@/components/guide";
import { SOFTWARE } from "@/lib/guide-families";

const G = SOFTWARE.find((x) => x.slug === "aluminium-window-app")!;
export const metadata = pageMeta(G);
export default function Page() {
  return (
    <GuidePage page={G} h1="Aluminium window app for fabricators" action="Open the app"
      intro={<p>Measure at the site, and have the material, glass, cutting and quotation ready before you reach the shop. FabriQ runs on any Android phone or iPhone. It opens in the browser, and goes on the home screen with one tap.</p>}
      end={{ h: "Nothing to install first", p: "Open it, enter one window and see. Put it on the home screen only if you like it." }}
      near={{ title: "By what you need", links: SOFTWARE.filter((x) => x.slug !== G.slug).map((x) => ({ href: `/${x.slug}`, label: x.label })) }}>
      <Part title="A day with it">
        <Table left={2} head={["Where", "What you do"]} rows={[
          ["At the site", "Type sizes in feet, inch-sut or mm as you measure. Works without internet."], ["With the customer", "Show the window in 3D. Send the quotation on WhatsApp."], ["To the dealer", "Send the aluminium order, section by section."],
          ["To the glass shop", "Send the glass sizes, mesh and sheet apart."], ["In the workshop", "Send the cutting sheet to the karigar."],
        ]} />
      </Part>
      <Part title="Put it on an Android phone">
        <ol className="flex list-decimal flex-col gap-2 pl-5"><li>Open fabriqapp.in in Chrome.</li><li>Tap Download at the top, then Install in the phone&apos;s own box.</li><li>The FabriQ icon comes on the home screen.</li></ol>
      </Part>
      <Part title="Put it on an iPhone">
        <ol className="flex list-decimal flex-col gap-2 pl-5"><li>Open fabriqapp.in in Safari.</li><li>Tap the Share button.</li><li>Tap Add to Home Screen, then Add.</li></ol>
      </Part>
      <Part title="Why it is not an APK">
        <p>An APK from an unknown site can carry anything, and has to be downloaded again for every update. FabriQ updates by itself when it is opened with internet, and takes little space on the phone.</p>
      </Part>
      <Asked list={[
        ["Is it on the Play Store?", "Not yet. Open fabriqapp.in and install from there."], ["Does it work without internet?", "Yes, after it has been opened once with internet. Jobs made offline are saved online later."],
        ["What if my phone is lost?", "Log in with the same mobile number on another phone. Your saved jobs and quotations come back."], ["Which language is it in?", "Questions are in simple Hinglish with pictures. Lists and PDFs are in English."],
      ]} />
    </GuidePage>
  );
}
