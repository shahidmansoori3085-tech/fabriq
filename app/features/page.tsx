/**
 * What FabriQ does, for a fabricator deciding whether it is worth his time
 * (founder 2026-12-01: "not our own praise — written the way a top expert would,
 * so the fabricator sees how much it helps; keep the brand premium, not cheap").
 *
 * How it is written:
 *  - it starts from where a workshop loses money, in his words, not from us;
 *  - every claim is a mechanism he can check (what goes in, what comes out),
 *    never "best" or "No. 1", and no testimonials;
 *  - one real example worked out by the app's own engine, not typed numbers;
 *  - what it does not do yet, said plainly — confidence reads as quality;
 *  - the last step is a test he runs himself on a window he has already made.
 * Headings in Hinglish (how he thinks), the lines under them in plain English.
 */
import type { Metadata } from "next";
import { SITE_PHOTO, SITE_PHOTO_LD, SITE_URL } from "@/lib/site";
import Link from "next/link";
import { buildJobItem } from "@/lib/engine/quick-item";
import { estimate } from "@/lib/engine/estimator";
import { feet, formatFtInSut } from "@/lib/engine/units";
import { getSection } from "@/lib/engine/sections";

const TITLE = "FabriQ for aluminium workshops — material list, cutting sheet and quotation";
const DESCRIPTION =
  "Pipes to buy per section in 12, 15 or 16 ft, a cutting sheet the karigar can read, glass sizes, a hardware order, quotations with GST, and WhatsApp orders — for Normal, Domal, Euro, Gulf and Z-section windows, doors and partitions.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  alternates: { canonical: "/features" },
  openGraph: { title: "Naap se maal tak, ek pakka hisaab — FabriQ", description: DESCRIPTION, siteName: "FabriQ", type: "website" },
};

/** what Google reads about the app (no ratings: there are none to show yet) */
const APP_LD = {
  "@context": "https://schema.org",
  "@type": "SoftwareApplication",
  name: "FabriQ",
  applicationCategory: "BusinessApplication",
  operatingSystem: "Web, Android, iOS",
  url: `${SITE_URL}/`,
  description: DESCRIPTION,
  inLanguage: ["en-IN", "hi-IN"],
  offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
  image: SITE_PHOTO_LD,
  screenshot: SITE_PHOTO_LD,
};
const PAGE_LD = { "@context": "https://schema.org", "@type": "WebPage", url: `${SITE_URL}/features`, name: TITLE, primaryImageOfPage: SITE_PHOTO_LD };

/* ——— one real window, worked out by the app's engine when the page is built ——— */
type ExampleRow = { name: string; buy: string };
function workedExample(): { rows: ExampleRow[]; glass: string; scrap: number } | null {
  try {
    const it = buildJobItem(1, "window", feet(6), feet(4), 1, { system: "studio:domal-27", tracks: "3", mix: "GGJ" });
    const list = estimate([it]);
    const rows = list.sections.map((s) => {
      const name = getSection(s.sectionId).label;
      const parts = s.stock.flatMap((x) => [
        ...(x.full ? [`${x.full} × ${x.ft}′`] : []),
        ...x.pieces.map((p) => `${p}′ piece`),
      ]);
      return { name, buy: parts.join(" + ") || "—" };
    });
    const g = list.glass[0];
    return { rows, glass: g ? `${formatFtInSut(g.width)} × ${formatFtInSut(g.height)} — ${g.count} pcs` : "", scrap: list.totals.scrapPct };
  } catch {
    return null; // the page stands without its example
  }
}

const LEAKS = [
  { h: "Zyada pipe mangwa liye", p: "An order written by guess. Extra pipes wait in a corner; one short pipe stops the work for a day." },
  { h: "Ek galat cut, har window me", p: "A wrong number repeats on every window of the job — and becomes scrap." },
  { h: "Quotation der se pahunchi", p: "The customer went with the rate that reached him first." },
];

const PARTS: { n: string; h: string; lead: string; points: string[]; why: string }[] = [
  {
    n: "01", h: "Pipe utne hi, jitne lagenge",
    lead: "Enter the sizes. FabriQ works out every section the job needs.",
    points: [
      "Pipes to buy for each section, in the length your dealer keeps — 12, 15 or 16 ft — with cut pieces shown apart.",
      "Glass sizes for the glass shop, apart from the aluminium.",
      "A leftover long enough to use is marked “keep for the next job”. Scrap is shown in percent.",
    ],
    why: "The shop owner can check the karigar's order against it in a minute.",
  },
  {
    n: "02", h: "Cutting jo karigar padh sake",
    lead: "One sheet for the workshop, the way it is cut on the machine.",
    points: [
      "Every piece in feet-inch-sut or in mm, and which pipe it is cut from.",
      "A drawing of each window beside its cuts.",
      "Sent to the workshop on WhatsApp as a PDF.",
    ],
    why: "Less reading out loud, fewer “kitna kaatna tha?” calls.",
  },
  {
    n: "03", h: "Hardware, aapke hisaab se",
    lead: "Every shop fits hardware its own way. Set yours once for each system — every job after that is counted by it.",
    points: [
      "Windows, doors and partitions each have their own rules: “2 rollers per shutter”, “3 hinges per door”, “1 lock per door in a partition”, wool pile around every shutter.",
      "While you set it, the total for the job in front of you shows beside each line.",
      "The job's hardware goes to the hardware shop as its own order — no prices on it.",
    ],
    why: "The same check the owner does for pipes, now for locks, rollers and hinges.",
  },
  {
    n: "04", h: "Aapke section, aapke cut",
    lead: "Indian window systems are built in, piece by piece from their section drawings.",
    points: [
      "Normal 18 mm (1½″ and 2½″ shutter), Domal 20, 22, 27 and 35, Euro, Gulf, Z-section and casement — 2 and 3 track, with wire mesh.",
      "Doors and partitions, including partitions with a door.",
      "If your section cuts differently, change that number once in your system. Every next job follows it.",
    ],
    why: "The numbers stay with your shop — not with a formula someone else wrote.",
  },
  {
    n: "05", h: "Quotation pehle, kaam aapka",
    lead: "A clean quotation on your own letterhead while the customer is still deciding.",
    points: [
      "Two kinds: a GST quotation with GSTIN, HSN/SAC and tax, or a simple one without GST. Rate by sq ft, running ft or piece.",
      "Each quotation shows where it stands: Draft, Sent, Won.",
      "A won quotation becomes the material list without typing the sizes again.",
    ],
    why: "The first clear quotation is often the one that gets the work.",
  },
  {
    n: "06", h: "Customer ko window dikhao",
    lead: "Every window of the job can be seen in 3D, right beside its material list.",
    points: [
      "The window puts itself together on screen — frame, then shutters, then glass.",
      "Turn it with a finger; slide the shutters; try five finishes.",
    ],
    why: "A customer who can see it decides faster.",
  },
];

const WAYS = [
  { h: "Ek sawaal, ek baar", p: "One question per screen, in Hinglish, each with a picture." },
  { h: "Jaise naapte ho, waise likho", p: "Feet-inch-sut, inch or mm." },
  { h: "Install ki zaroorat nahi", p: "Opens in the browser; add it to the home screen if you like. Works without internet after the first open." },
  { h: "Kaam aapke phone me", p: "Your jobs and quotations stay on your phone." },
];

const NOT_YET = [
  "No accounting or ledger — on purpose. FabriQ stays with the work: sizes, cuts, material, quotation.",
  "uPVC windows are not in it yet.",
  "Check your first window's cuts against your own sections. If one differs, set it once in your system.",
];

function Cta({ children = "Open FabriQ" }: { children?: React.ReactNode }) {
  return (
    <Link href="/" className="inline-flex items-center justify-center gap-2 rounded-xl px-6 py-3.5 text-[15px] font-bold text-white"
      style={{ background: "var(--ink)" }}>
      {children}
      <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
    </Link>
  );
}

export default function FeaturesPage() {
  const ex = workedExample();
  return (
    <div className="w-full flex-1" style={{ background: "var(--surface)" }}>
    <main className="mx-auto w-full max-w-2xl px-5 pb-20 pt-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify([APP_LD, PAGE_LD]) }} />

      <nav className="flex items-center justify-between">
        <Link href="/" className="text-lg font-extrabold tracking-tight">Fabri<span style={{ color: "var(--accent)" }}>Q</span></Link>
        <Link href="/" className="text-sm font-semibold" style={{ color: "var(--ink-2)" }}>Open app →</Link>
      </nav>

      {/* the promise */}
      <header className="pb-14 pt-16">
        <p className="text-xs font-bold uppercase tracking-[0.18em]" style={{ color: "var(--ink-3)" }}>For aluminium workshops</p>
        <h1 className="mt-4 text-[33px] font-extrabold leading-[1.08] tracking-tight sm:text-[52px]">
          Naap se maal tak,<br />ek pakka hisaab.
        </h1>
        <p className="mt-5 max-w-xl text-[17px] leading-relaxed" style={{ color: "var(--ink-2)" }}>
          The customer&apos;s quotation, the dealer&apos;s order and the karigar&apos;s cutting — worked out from the same sizes, in one place.
          So the list you send is the list you need.
        </p>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Cta />
          <a href="#example" className="text-sm font-semibold" style={{ color: "var(--ink-2)" }}>See a worked example ↓</a>
        </div>
        <p className="mt-5 text-xs" style={{ color: "var(--ink-3)" }}>Free to use · Login with your mobile number · Works without internet once opened</p>
        {/* the app itself, three real screens of one job */}
        {/* eslint-disable-next-line @next/next/no-img-element -- one plain file with a lasting address, for Google's picture search */}
        <img src={SITE_PHOTO.path} width={SITE_PHOTO.width} height={SITE_PHOTO.height} alt={SITE_PHOTO.alt} className="mt-10 h-auto w-full rounded-2xl" />
      </header>

      {/* where the money goes */}
      <section className="border-t py-14" style={{ borderColor: "var(--line)" }}>
        <h2 className="text-[13px] font-bold uppercase tracking-[0.16em]" style={{ color: "var(--ink-3)" }}>Workshop me paisa kahan nikalta hai</h2>
        <div className="mt-6 grid gap-6 sm:grid-cols-3">
          {LEAKS.map((l) => (
            <div key={l.h}>
              <div className="text-[17px] font-bold leading-snug">{l.h}</div>
              <p className="mt-1.5 text-sm leading-relaxed" style={{ color: "var(--ink-3)" }}>{l.p}</p>
            </div>
          ))}
        </div>
        <p className="mt-8 text-[15px] font-semibold">FabriQ is built around these three.</p>
      </section>

      {/* what it does about each */}
      {PARTS.map((s) => (
        <section key={s.n} className="border-t py-12" style={{ borderColor: "var(--line)" }}>
          <div className="flex items-baseline gap-4">
            <span className="text-sm font-bold tabnum" style={{ color: "var(--accent)" }}>{s.n}</span>
            <h2 className="text-[26px] font-extrabold leading-tight tracking-tight">{s.h}</h2>
          </div>
          <div className="mt-3 pl-9">
            <p className="text-[16px] leading-relaxed" style={{ color: "var(--ink-2)" }}>{s.lead}</p>
            <ul className="mt-4 flex flex-col gap-2.5">
              {s.points.map((p) => (
                <li key={p} className="flex gap-3 text-[15px] leading-relaxed">
                  <span aria-hidden className="mt-[9px] h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: "var(--ink)" }} />
                  <span>{p}</span>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm font-semibold" style={{ color: "var(--ink-3)" }}>{s.why}</p>
          </div>
        </section>
      ))}

      {/* one window, worked out by the app itself */}
      {ex && (
        <section id="example" className="border-t py-12" style={{ borderColor: "var(--line)" }}>
          <h2 className="text-[13px] font-bold uppercase tracking-[0.16em]" style={{ color: "var(--ink-3)" }}>Ek window, poora hisaab</h2>
          <div className="mt-5 overflow-hidden rounded-2xl" style={{ border: "1px solid var(--line)" }}>
            <div className="flex items-center gap-4 px-5 py-4" style={{ background: "var(--surface-2)" }}>
              <svg aria-hidden viewBox="0 0 72 48" width="72" height="48">
                <rect x="1.5" y="1.5" width="69" height="45" rx="1.5" fill="#f8fafc" stroke="#334155" strokeWidth="3" />
                {[0, 1, 2].map((i) => <rect key={i} x={6 + i * 20.3} y="6" width="19.3" height="36" fill={i === 2 ? "#e5e7eb" : "#dbeafe"} stroke="#334155" strokeWidth="1.4" />)}
              </svg>
              <div>
                <div className="text-[15px] font-bold">6 × 4 ft window · Domal 27</div>
                <div className="text-xs" style={{ color: "var(--ink-3)" }}>3 track · 2 glass + 1 wire mesh</div>
              </div>
            </div>
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-[11px] uppercase tracking-wider" style={{ color: "var(--ink-3)" }}>
                  <th className="px-5 py-2.5 font-bold">Section</th>
                  <th className="px-5 py-2.5 text-right font-bold">Pipes to buy</th>
                </tr>
              </thead>
              <tbody>
                {ex.rows.map((r) => (
                  <tr key={r.name} style={{ borderTop: "1px solid var(--line)" }}>
                    <td className="px-5 py-2.5 font-semibold">{r.name}</td>
                    <td className="px-5 py-2.5 text-right tabnum">{r.buy}</td>
                  </tr>
                ))}
                {ex.glass && (
                  <tr style={{ borderTop: "1px solid var(--line)" }}>
                    <td className="px-5 py-2.5 font-semibold">Glass</td>
                    <td className="px-5 py-2.5 text-right tabnum">{ex.glass}</td>
                  </tr>
                )}
              </tbody>
            </table>
            <div className="flex items-baseline justify-between px-5 py-3 text-sm" style={{ borderTop: "1px solid var(--line)", background: "var(--surface-2)" }}>
              <span style={{ color: "var(--ink-3)" }}>Scrap on this window</span>
              <span className="font-bold tabnum">{ex.scrap}%</span>
            </div>
          </div>
          <p className="mt-3 text-xs leading-relaxed" style={{ color: "var(--ink-3)" }}>
            Worked out by FabriQ itself, for its built-in Domal 27 sections, on 16 ft pipes. Your sections may cut a little differently — that is what step 04 is for.
          </p>
        </section>
      )}

      {/* built the way the work is done */}
      <section className="border-t py-12" style={{ borderColor: "var(--line)" }}>
        <h2 className="text-[13px] font-bold uppercase tracking-[0.16em]" style={{ color: "var(--ink-3)" }}>Kaam ke tareeke se bana</h2>
        <div className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2">
          {WAYS.map((w) => (
            <div key={w.h}>
              <div className="text-[16px] font-bold">{w.h}</div>
              <p className="mt-1 text-sm leading-relaxed" style={{ color: "var(--ink-3)" }}>{w.p}</p>
            </div>
          ))}
        </div>
      </section>

      {/* said plainly */}
      <section className="border-t py-12" style={{ borderColor: "var(--line)" }}>
        <h2 className="text-[13px] font-bold uppercase tracking-[0.16em]" style={{ color: "var(--ink-3)" }}>Abhi kya nahi karta</h2>
        <ul className="mt-5 flex flex-col gap-3">
          {NOT_YET.map((t) => (
            <li key={t} className="flex gap-3 text-[15px] leading-relaxed" style={{ color: "var(--ink-2)" }}>
              <span aria-hidden className="shrink-0" style={{ color: "var(--ink-3)" }}>—</span>
              <span>{t}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* the test he runs himself */}
      <section className="mt-4 rounded-3xl px-6 py-12 text-center" style={{ background: "var(--surface-2)", border: "1px solid var(--line)" }}>
        <h2 className="text-[30px] font-extrabold leading-tight tracking-tight">Ek purani window se<br />aazmaa kar dekhiye.</h2>
        <p className="mx-auto mt-4 max-w-md text-[15px] leading-relaxed" style={{ color: "var(--ink-2)" }}>
          Take a window you have already made. Enter its size in FabriQ and compare the list with what you ordered that day.
        </p>
        <div className="mt-7"><Cta /></div>
      </section>

      <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 text-xs" style={{ color: "var(--ink-3)" }}>
        <span>FabriQ · made in India for aluminium fabricators</span>
        <span className="flex gap-4">
          <Link href="/quote">Quotation</Link>
          <Link href="/privacy">Privacy</Link>
        </span>
      </footer>
    </main>
    </div>
  );
}
