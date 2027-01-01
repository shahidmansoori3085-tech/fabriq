import { FamilyHub, Table, pageMeta } from "@/components/guide";
import { DOOR_SIZES, HUBS, doorSizePage } from "@/lib/guide-families";
import { answerOther } from "@/lib/guide-math";

export const metadata = pageMeta(HUBS.doors);
export default function Page() {
  return (
    <FamilyHub page={HUBS.doors} h1="Aluminium door size in feet" intro="Usual aluminium door sizes, with area, mm and the weight of pipe in 2½ inch section. Open a size for its cutting, sheet and glass."
      groups={[{ title: "Open a size", links: DOOR_SIZES.map((s) => ({ href: `/${doorSizePage(s).slug}`, label: `${s.w} × ${s.h} ft` })) }]}>
      <div className="mt-8"><Table head={["Size, ft", "Sq ft", "Size, mm", "Pipe, kg", "Used for"]} rows={DOOR_SIZES.map((s) => [`${s.w} × ${s.h}`, s.w * s.h, `${Math.round(s.w * 304.8)} × ${Math.round(s.h * 304.8)}`, answerOther("door", s.w, s.h, { palla: "60", chokhat: "needed", zonemix: "SS", rails: "1" }).kg!.toFixed(1), s.w <= 2.5 ? "Bathroom, toilet" : "Room, shop"])} note="Width × height, outside the frame." /></div>
    </FamilyHub>
  );
}
