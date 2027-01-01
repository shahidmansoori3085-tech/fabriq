import type { Metadata } from "next";
import { GuideFoot, GuideList, GuideNav } from "@/components/guide";

export const metadata: Metadata = {
  title: "Guides for aluminium fabricators: material, cutting, weight, quotation | FabriQ",
  description: "Aluminium window material list, cutting size formula, section weight chart, partition material and quotation format, each with a worked example.",
  alternates: { canonical: "/guides" },
};

export default function Guides() {
  return (
    <div className="w-full flex-1" style={{ background: "var(--surface)" }}>
      <main className="mx-auto w-full max-w-2xl px-5 pb-16 pt-6">
        <GuideNav />
        <h1 className="mt-10 text-[31px] font-extrabold leading-tight tracking-tight sm:text-[42px]">Guides for aluminium fabricators</h1>
        <p className="mt-3 text-[17px] leading-relaxed" style={{ color: "var(--ink-2)" }}>Material, cutting, weight and quotation for windows, doors and partitions. Every number here is worked out by FabriQ itself.</p>
        <div className="-mt-4"><GuideList /></div>
        <GuideFoot />
      </main>
    </div>
  );
}
