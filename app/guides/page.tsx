import type { Metadata } from "next";
import { GuideFoot, GuideList, GuideNav, NearLinks } from "@/components/guide";
import { CHOOSING, DOOR_SIZES, HUBS, MAKING, PARTITION_SIZES, SOFTWARE, TOOLS, WINDOW_SIZES, doorSizePage, partitionSizePage, seriesPage, windowSizePage, type Size } from "@/lib/guide-families";
import { ABOUT } from "@/lib/about";
import { LANG_PAGES } from "@/lib/guide-langs";
import { SERIES } from "@/lib/guide-math";

export const metadata: Metadata = {
  title: "Guides and calculators for aluminium fabricators | FabriQ",
  description: "Aluminium window, door and partition calculators and charts: material, cutting size, section weight, sq ft, quotation format, by size and by series, in ten Indian languages.",
  alternates: { canonical: "/guides" },
};
const links = (list: Size[], page: (s: Size) => { slug: string }, hub: { slug: string }, n: number) => [...list.slice(0, n).map((s) => ({ href: `/${page(s).slug}`, label: `${s.w} × ${s.h} ft` })), { href: `/${hub.slug}`, label: "All sizes" }];
const usual = WINDOW_SIZES.filter((s) => ["3x3", "4x3", "4x4", "5x4", "5x5", "6x4", "6x5", "8x5"].includes(`${s.w}x${s.h}`));

export default function Guides() {
  return (
    <div className="w-full flex-1" style={{ background: "var(--surface)" }}>
      <main className="mx-auto w-full max-w-2xl px-5 pb-16 pt-6">
        <GuideNav />
        <h1 className="mt-10 text-[31px] font-extrabold leading-tight tracking-tight sm:text-[42px]">Guides and calculators for aluminium fabricators</h1>
        <p className="mt-3 text-[17px] leading-relaxed" style={{ color: "var(--ink-2)" }}>Material, cutting, weight and quotation for windows, doors and partitions. Every number here is worked out by FabriQ itself.</p>
        <NearLinks title="Calculators" links={[{ href: "/aluminium-window-material-calculator", label: "Window material" }, ...TOOLS.map((t) => ({ href: `/${t.slug}`, label: t.label }))]} />
        <NearLinks title="Kaise banayein" links={MAKING.map((t) => ({ href: `/${t.slug}`, label: t.label }))} />
        <NearLinks title="Price, glass, sections and choices" links={CHOOSING.map((t) => ({ href: `/${t.slug}`, label: t.label }))} />
        <NearLinks title="The software" links={[ABOUT, ...SOFTWARE].map((t) => ({ href: `/${t.slug}`, label: t.label }))} />
        <NearLinks title="Windows by size" links={links(usual, windowSizePage, HUBS.windows, 8)} />
        <NearLinks title="Windows by series" links={[...SERIES.map((s) => ({ href: `/${seriesPage(s).slug}`, label: s.name })), { href: `/${HUBS.series.slug}`, label: "Compare all" }]} />
        <NearLinks title="Doors by size" links={links(DOOR_SIZES, doorSizePage, HUBS.doors, 8)} />
        <NearLinks title="Partitions by size" links={links(PARTITION_SIZES, partitionSizePage, HUBS.partitions, 6)} />
        <NearLinks title="In your language" links={LANG_PAGES.map((p) => ({ href: `/${p.slug}`, label: p.native }))} />
        <h2 className="-mb-8 mt-12 text-lg font-bold">Guides</h2>
        <GuideList />
        <GuideFoot />
      </main>
    </div>
  );
}
