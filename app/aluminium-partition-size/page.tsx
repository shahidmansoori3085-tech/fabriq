import { FamilyHub, Table, pageMeta } from "@/components/guide";
import { HUBS, PARTITION_SIZES, partitionSizePage } from "@/lib/guide-families";
import { answerOther } from "@/lib/guide-math";

export const metadata = pageMeta(HUBS.partitions);
const M = { partDoor: "yes", partDoorW: "3", partDoorH: "7", partSheetFt: "0", partBayFt: "2.5", partRowFt: "3.5" };
export default function Page() {
  return (
    <FamilyHub page={HUBS.partitions} h1="Aluminium partition by size" intro="Pipe and glass for the usual partition sizes, with a 3 × 7 ft door. Open a size for its sections, glass sizes and cutting list."
      groups={[{ title: "Open a size", links: PARTITION_SIZES.map((s) => ({ href: `/${partitionSizePage(s).slug}`, label: `${s.w} × ${s.h} ft` })) }]}>
      <div className="mt-8"><Table head={["Size, ft", "Sq ft", "Pipe, ft", "Glass, sq ft", "Glass, pcs"]} rows={PARTITION_SIZES.map((s) => { const a = answerOther("partition", s.w, s.h, M); return [`${s.w} × ${s.h}`, s.w * s.h, Math.round(a.ft), a.glassSqft.toFixed(0), a.glass.reduce((n, g) => n + g.n, 0)]; })} note="Pipe includes the glazing clip. Uprights about 2½ ft apart." /></div>
    </FamilyHub>
  );
}
