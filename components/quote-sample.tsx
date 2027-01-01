"use client";
/** A sample quotation on the public page: the same paper the app makes, with nobody's real details on it. */
import { useEffect, useRef, useState } from "react";
import { MiniElevation } from "@/components/diagrams";
import { QuoteDoc, QuoteDocFit, type QuoteRow } from "@/components/quote-doc";
import { DEFAULT_TERMS, quoteTotals, taxCode } from "@/lib/quote";
import type { JobItem } from "@/lib/engine/types";

export interface SampleRow { id: string; name: string; detail: string; size: string; qty: number; sqft: number; rate: number; item: JobItem }

export function QuoteSample({ gst, rows }: { gst: boolean; rows: SampleRow[] }) {
  const box = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(350);
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setW(el.clientWidth));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const includes = ["Glass", "Hardware", "Fitting"];
  const code = taxCode({ includes }, { extras: [] });
  const totals = quoteTotals({ lines: rows.map((r) => ({ id: r.id, kind: r.id, qty: r.qty, sqft: r.sqft })), rates: Object.fromEntries(rows.map((r) => [r.id, r.rate])), extras: [], discount: { kind: "%", value: 0 }, gst });
  const paper: QuoteRow[] = rows.map((r) => ({ id: r.id, name: r.name, detail: r.detail, size: r.size, drawing: <MiniElevation item={r.item} size={48} />, ...(gst ? { code } : {}) }));
  return (
    <div ref={box} className="overflow-hidden">
      <QuoteDocFit width={w}>
        <QuoteDoc shop={{ name: "Your shop name", address: "Shop address, city", phone: "Your mobile number" } as Parameters<typeof QuoteDoc>[0]["shop"]} gst={gst} no="Q-01" date="Date" validTill="15 days from date"
          customer="Customer name" phone="" site="Site address" rows={paper} totals={totals} extras={[]} discountLabel="" spec={[["Glass", "5 mm clear"], ["Colour", "Powder coated white"]]}
          includes={includes} excludes={["Scaffolding"]} advance={50} balanceOn="on fitting" terms={DEFAULT_TERMS} />
      </QuoteDocFit>
    </div>
  );
}
