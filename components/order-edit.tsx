"use client";
/**
 * An order opened before it goes to WhatsApp (founder 2026-12-26: "edit karne ka option nahi,
 * isliye log bhejte nahi"). The counts come from the job; the shop makes them what it really
 * wants to buy: fewer pipes when some lie in the shop, its own name for a section, one more
 * item, a line for the dealer. Only this order changes, never the job or its cutting sheet.
 * What was changed is kept with the job, until the job itself changes.
 */
import { useMemo, useRef, useState, type ReactNode } from "react";
import { SendOrder, WhatsAppMark } from "@/components/send-order";
import { SupplierOrderDoc, type SupplierOrderLine } from "@/components/supplier-doc";
import { Sheet } from "@/components/studio-ui";
import { UNITS } from "@/lib/hardware";
import { elementToPdfBlob } from "@/lib/pdf";
import { loadProjects, patchProject } from "@/lib/projects";
import { markStep } from "@/lib/track";
import type { ShopProfile } from "@/lib/shop";

/** One count on a line: "2 × 16 ft pipe", "1 × 8 ft piece", "6 pcs". */
export interface OrderPart { n: number; unit: string; /** a pipe's or a cut piece's length */ ft?: number; piece?: boolean }
export interface OrderRow {
  id: string; name: string; sub?: string; parts: OrderPart[];
  /** the section, for its drawing */
  section?: string;
  /** sq ft of one panel */
  each?: number;
  /** added by the shop: its unit can be changed */
  mine?: boolean;
}
export interface SavedOrder { base: string; rows: OrderRow[]; note: string }
export interface OrderTotal { label: string; value: string; sub?: string }

/** glass, wire mesh, sheet: the kinds of panel on an order, from each size's own id */
export const panelKinds = (rows: OrderRow[]) => [...new Set(rows.filter((r) => r.each).map((r) => r.id.split("|")[0]))];

export const partText = (p: OrderPart) => `${p.n.toLocaleString("en-IN", { maximumFractionDigits: 1 })} ${p.n === 1 && p.unit === "pcs" ? "pc" : p.unit}`;
const has = (r: OrderRow) => r.parts.some((p) => p.n > 0);

export function OrderSend({ kind, title, sub, base, picture, qty, total, columns, note: small, rename = true, shop, jobName, jobId, filename, intro, brand, compact }: {
  kind: "aluminium" | "glass" | "hardware";
  title: string; sub: string;
  /** the job's own counts */
  base: OrderRow[];
  picture?: (r: OrderRow) => ReactNode;
  /** a line's quantity on the paper; else its parts as they read */
  qty?: (r: OrderRow) => { qty: string; sub?: string };
  total: (rows: OrderRow[]) => OrderTotal;
  columns: [string, string];
  /** small print on the paper */
  note?: string;
  /** a size is changed in the job, not here */
  rename?: boolean;
  shop: ShopProfile; jobName: string; jobId: () => string | null;
  filename: string; intro: string; brand: (lines: string[]) => string[];
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const show = () => { markStep("order-open"); setOpen(true); };
  return (
    <>
      {compact ? (
        <button type="button" onClick={show} aria-label={`${title}: edit and send on WhatsApp`}
          className="no-print flex h-9 shrink-0 items-center gap-1.5 rounded-full pl-2.5 pr-3.5 text-sm font-bold text-white" style={{ background: "var(--wa)" }}>
          <WhatsAppMark size={16} />Edit &amp; send
        </button>
      ) : (
        <button type="button" onClick={show} className="no-print flex w-full items-center gap-3 rounded-[var(--radius)] px-4 py-2.5 text-left text-white" style={{ background: "var(--wa)" }}>
          <WhatsAppMark />
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold leading-tight">{title}: edit &amp; send</span>
            <span className="block text-xs opacity-90">{sub} · PDF</span>
          </span>
        </button>
      )}
      {open && <Editor {...{ kind, title, base, picture, qty, total, columns, small, rename, shop, jobName, jobId, filename, intro, brand }} onClose={() => setOpen(false)} />}
    </>
  );
}

type Props = Parameters<typeof OrderSend>[0];
function Editor({ kind, title, base, picture, qty, total, columns, small, rename, shop, jobName, jobId, filename, intro, brand, onClose }: Pick<Props, "kind" | "title" | "base" | "picture" | "qty" | "total" | "columns" | "rename" | "shop" | "jobName" | "jobId" | "filename" | "intro" | "brand"> & { small?: string; onClose: () => void }) {
  const sig = useMemo(() => JSON.stringify(base.map((r) => [r.id, r.parts])), [base]);
  const [saved] = useState(() => { const id = jobId(); return loadProjects().find((p) => p.id === id)?.orders?.[kind]; });
  // the job changed since: its counts are new, the shop's own names and items stay
  const stale = !!saved && saved.base !== sig;
  const [rows, setRows] = useState<OrderRow[]>(() => (!saved ? base : !stale ? saved.rows : [
    ...base.map((r) => { const was = saved.rows.find((x) => x.id === r.id); return rename && was?.name.trim() ? { ...r, name: was.name } : r; }),
    ...saved.rows.filter((r) => r.mine),
  ]));
  const [seen, setSeen] = useState(false);
  const [note, setNote] = useState(saved?.note ?? "");
  const [added, setAdded] = useState<string | null>(null);
  const doc = useRef<HTMLDivElement>(null);
  const keep = (next: OrderRow[], text = note) => {
    setRows(next); setNote(text); setSeen(true);
    const id = jobId(); if (!id) return;
    patchProject(id, { orders: { ...loadProjects().find((p) => p.id === id)?.orders, [kind]: { base: sig, rows: next, note: text } } });
  };
  const set = (id: string, patch: Partial<OrderRow>) => keep(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  const setPart = (r: OrderRow, i: number, patch: Partial<OrderPart>) => set(r.id, { parts: r.parts.map((p, k) => (k === i ? { ...p, ...patch } : p)) });
  const changed = JSON.stringify(rows) !== JSON.stringify(base);
  const add = () => {
    const id = `my-${Date.now().toString(36)}`;
    keep([...rows, { id, name: "", parts: [{ n: 1, unit: "pcs" }], mine: true }]); setAdded(id);
  };

  // what goes on the paper: lines with something to buy, and a name
  const out = rows.filter((r) => has(r) && r.name.trim());
  const say = (r: OrderRow) => (qty && !r.mine ? qty(r) : { qty: r.parts.filter((p) => p.n > 0).map(partText).join(" + ") });
  const lines: SupplierOrderLine[] = out.map((r) => ({ picture: r.section ? picture?.(r) : undefined, label: r.name.trim(), sub: r.sub, ...(({ qty: q, sub }) => ({ qty: q, qtySub: sub }))(say(r)) }));
  const sum = total(out);
  /** two different sections can share a name ("Interlock"): the message then says which by its size */
  const said = (r: OrderRow) => {
    const n = r.name.trim();
    if (r.each) return panelKinds(out).length > 1 ? `${r.id.split("|")[0]} ${n}` : n;
    return r.sub && out.some((x) => x !== r && x.name.trim().toLowerCase() === n.toLowerCase()) ? `${n} (${r.sub})` : n;
  };
  const text = brand([
    `*${intro}${shop.name ? ` — ${shop.name}` : ""}*`, ...(jobName ? [`Job: ${jobName}`] : []), "",
    ...out.map((r) => `• ${said(r)} — ${qty && !r.mine ? say(r).sub ?? say(r).qty : say(r).qty}`),
    "", `*${sum.label}: ${sum.value}*${sum.sub ? ` (${sum.sub})` : ""}`, ...(note.trim() ? ["", `Note: ${note.trim()}`] : []),
  ]).join("\n");
  const today = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

  return (
    <Sheet title={title} sub="Changes are only for this order. Your job stays the same." onClose={onClose}>
      <div aria-hidden style={{ position: "fixed", left: -9999, top: 0, width: 620 }}>
        <div ref={doc}>
          <SupplierOrderDoc shop={shop} title={title} date={today} job={jobName || undefined} columns={columns} lines={lines}
            totalLabel={sum.label} totalValue={sum.value} totalSub={sum.sub} message={note.trim() || undefined} note={small} />
        </div>
      </div>

      {stale && !seen && (
        <p className="mb-3 rounded-lg px-3 py-2 text-sm" style={{ background: "var(--surface-2)", color: "var(--ink-2)" }}>The job has changed since this order was edited. Quantities are from the new sizes.</p>
      )}
      <div className="-mx-5 -mt-1">
        {rows.map((r) => {
          const off = !has(r);
          return (
            <div key={r.id} className="flex gap-3 px-5 py-3" style={{ borderTop: "1px solid var(--line)" }}>
              {r.section && picture && <span className="grid h-11 w-14 shrink-0 place-items-center" style={{ opacity: off ? 0.3 : 1 }}>{picture(r)}</span>}
              <div className="min-w-0 flex-1">
                <div className="flex items-start gap-1">
                  <span className="min-w-0 flex-1">
                    {rename || r.mine ? (
                      <input value={r.name} onChange={(e) => set(r.id, { name: e.target.value })} aria-label="Item name" placeholder="Item name" maxLength={60}
                        ref={(el) => { if (el && added === r.id) { el.focus(); setAdded(null); } }}
                        className="w-full rounded-none border-b border-dashed bg-transparent pb-0.5 text-base font-bold outline-none focus:border-solid" style={{ borderColor: "var(--steel)" }} />
                    ) : <span className="block text-[15px] font-bold tabnum">{r.name}</span>}
                    {r.sub && <span className="mt-0.5 block text-xs" style={{ color: "var(--ink-3)" }}>{r.sub}</span>}
                  </span>
                  <button type="button" onClick={() => keep(rows.filter((x) => x.id !== r.id))} aria-label={`Remove ${r.name || "item"}`}
                    className="-mr-2 -mt-1.5 grid h-9 w-9 shrink-0 place-items-center text-lg" style={{ color: "var(--ink-3)" }}>×</button>
                </div>
                <div className="mt-2 flex flex-col gap-2">
                  {r.parts.map((p, i) => (
                    <div key={i} className="flex items-center gap-2.5">
                      <Count n={p.n} label={`${r.name} ${p.unit}`} onSet={(n) => setPart(r, i, { n })} />
                      {r.mine ? (
                        <select value={p.unit} onChange={(e) => setPart(r, i, { unit: e.target.value })} aria-label="Unit" className="dim-input h-10 px-2 text-base">
                          {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
                        </select>
                      ) : <span className="text-sm font-semibold" style={{ color: p.n ? "var(--ink-2)" : "var(--ink-3)" }}>{p.unit}</span>}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
        <div className="flex items-center justify-between px-5 py-2" style={{ borderTop: "1px solid var(--line)" }}>
          <button type="button" onClick={add} className="py-2 text-[15px] font-bold" style={{ color: "var(--accent)" }}>+ Add item</button>
          {changed && <button type="button" onClick={() => keep(base)} className="py-2 text-sm font-semibold" style={{ color: "var(--ink-3)" }}>Undo all changes</button>}
        </div>
      </div>

      <label className="mt-1 block">
        <span className="text-xs font-semibold" style={{ color: "var(--ink-2)" }}>Note for the dealer</span>
        <textarea value={note} onChange={(e) => keep(rows, e.target.value)} rows={2} maxLength={300} placeholder="Colour, delivery date…" className="dim-input mt-1 w-full resize-none px-3 py-2 text-base" />
      </label>

      <div className="sticky -mx-5 mt-3 px-5 pt-3" style={{ bottom: "calc(-20px - env(safe-area-inset-bottom))", marginBottom: "calc(-20px - env(safe-area-inset-bottom))", paddingBottom: "calc(16px + env(safe-area-inset-bottom))", background: "var(--surface)", borderTop: "1px solid var(--line)" }}>
        <div className="mb-2 flex items-baseline justify-between gap-3 text-sm">
          <span className="font-semibold" style={{ color: "var(--ink-3)" }}>{sum.label}</span>
          <span className="text-right font-bold tabnum">{sum.value}</span>
        </div>
        {out.length ? (
          <SendOrder label="Send on WhatsApp" sub={`${out.length} item${out.length === 1 ? "" : "s"}`} filename={filename} text={text} build={(tell) => elementToPdfBlob(doc.current!, { onPart: tell })} />
        ) : <p className="py-2 text-center text-sm" style={{ color: "var(--ink-3)" }}>Nothing left to order.</p>}
      </div>
    </Sheet>
  );
}

/** − 2 +, and a tap on the number types it. */
function Count({ n, label, onSet }: { n: number; label: string; onSet: (n: number) => void }) {
  const [raw, setRaw] = useState<string | null>(null);
  const step = (d: number) => { setRaw(null); onSet(Math.max(0, Math.round((n + d) * 10) / 10)); };
  const btn = (d: 1 | -1) => (
    <button type="button" onClick={() => step(d)} disabled={d < 0 && n <= 0} aria-label={`${label}: one ${d < 0 ? "less" : "more"}`}
      className="grid h-10 w-10 place-items-center disabled:opacity-30" style={{ color: "var(--ink-2)" }}>
      <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d={d < 0 ? "M5 12h14" : "M12 5v14M5 12h14"} /></svg>
    </button>
  );
  return (
    <span className="flex shrink-0 items-center rounded-xl" style={{ border: "1px solid var(--line)" }}>
      {btn(-1)}
      <input value={raw ?? String(n)} inputMode="decimal" aria-label={label} onFocus={(e) => e.target.select()}
        onChange={(e) => { const t = e.target.value.replace(/[^\d.]/g, "").slice(0, 6); setRaw(t); onSet(Math.min(99999, parseFloat(t) || 0)); }} onBlur={() => setRaw(null)}
        className="h-10 w-11 bg-transparent text-center text-[17px] font-bold tabnum outline-none" />
      {btn(1)}
    </span>
  );
}
