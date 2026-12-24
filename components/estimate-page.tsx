"use client";
/**
 * The job's Estimate page (founder 2026-12-24): what the job costs the shop, and what is
 * left at the customer's rate. Read in the order a fabricator thinks with the customer in
 * front of him: my cost → how low can I go → what is it made of. Quantities are the app's
 * own; rates are the shop's, typed once. Every line opens and can be changed for this job.
 * It is on no order and no quotation. The arithmetic is lib/costing.ts.
 */
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { jobCost, weightsFromBill, loadUsual, profit, saveUsual, usualOf, type CostRow, type CostSheet, type ExtraBy, type JobCost, type SectionCost } from "@/lib/costing";
import { hwGroups, hwLines, savedSet, standardSet } from "@/lib/hardware";
import { loadProjects, patchProject, totalSqft } from "@/lib/projects";
import { inr as rupees, quotedForJob } from "@/lib/quote";
import { markStep } from "@/lib/track";
import { Sheet, Toggle } from "@/components/studio-ui";
import { hasImage, SectionProfile } from "@/components/section-profiles";
import { shapeOf } from "@/lib/studio/shapes";
import { shopProfile } from "@/lib/studio/runtime";
import { BUILT_IN_PROFILES } from "@/lib/studio/templates";
import type { JobItem, MaterialList } from "@/lib/engine/types";

const inr = (n: number) => rupees(n).replace("₹ ", "₹");
const show = (n: number) => n.toLocaleString("en-IN", { maximumFractionDigits: 1 });
const per = (unit: string) => (unit === "pcs" ? "pc" : unit === "pipes" ? "pipe" : unit);
const rateText = (n: number) => `₹${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
/** "2 × 16 ft + 13 ft piece": what is bought of a section, the cut piece named */
const buys = (s: SectionCost) => s.stock.flatMap((g) => [...(g.full ? [`${g.full} × ${g.ft} ft`] : []), ...g.pieces.map((p) => `${show(p)} ft piece`)]).join(" + ");
/** "13 pipes + 2 pieces" */
const pipeCount = (all: SectionCost[]) => {
  const g = all.flatMap((s) => s.stock), full = g.reduce((a, x) => a + x.full, 0), cut = g.reduce((a, x) => a + x.pieces.length, 0);
  return [full ? `${full} pipe${full === 1 ? "" : "s"}` : "", cut ? `${cut} piece${cut === 1 ? "" : "s"}` : ""].filter(Boolean).join(" + ");
};
const round = (n: number, d = 1) => Math.round(n * 10 ** d) / 10 ** d;
const names = (n: string[]) => (n.length <= 3 ? n.join(", ") : `${n.slice(0, 3).join(", ")} + ${n.length - 3} more`);

/** The four things money goes on, in the colours the bar shows them. */
const PARTS = [["aluTotal", "Aluminium", "#7fb2ff"], ["panelTotal", "Glass", "#d6e6ff"], ["hwTotal", "Hardware", "#ff8a4c"], ["extraTotal", "", "#8b95a5"]] as const;
/** Costs a shop adds by name, and how each is usually counted. */
const LABOUR = "Labour charge";
const ADD: [string, ExtraBy][] = [[LABOUR, "sqft"], ["Fitting", "sqft"], ["Powder coating", "kg"], ["Transport", "job"]];
const BY: [ExtraBy, string][] = [["sqft", "Per sq ft"], ["kg", "Per kg"], ["job", "Whole job"]];

/** The job's cost, kept with the job; what is typed is also the start of the next one. */
function useCost(list: MaterialList, items: JobItem[], jobId: () => string | null) {
  const [sheet, setSheet] = useState<CostSheet>(() => { const id = jobId(); return loadProjects().find((p) => p.id === id)?.cost ?? loadUsual(); });
  const [usual, setUsual] = useState<CostSheet>(loadUsual);
  const area = totalSqft(items), pcs = items.reduce((a, it) => a + it.qty, 0);
  const hw = useMemo(() => hwLines(hwGroups(items), (g) => savedSet(g.key) ?? standardSet(g)), [items]);
  const cost = useMemo(() => jobCost(list, hw, { pcs, sqft: area }, sheet), [list, hw, pcs, area, sheet]);
  const keep = (next: CostSheet) => { setSheet(next); const id = jobId(); if (id) patchProject(id, { cost: next }); };
  const change = (patch: Partial<CostSheet>) => {
    keep({ ...sheet, ...patch });
    // only what was changed becomes the usual rate: opening an old job must not bring old prices back
    const nextUsual = usualOf({ ...usual, ...patch });
    setUsual(nextUsual); saveUsual(nextUsual);
  };
  return { sheet, cost, area, pcs, change, keep };
}

/** On the material list: the cost at a glance, and the way to the page. */
export function EstimateLink({ list, items, jobId, onOpen }: { list: MaterialList; items: JobItem[]; jobId: () => string | null; onOpen: () => void }) {
  const { cost, area } = useCost(list, items, jobId);
  return (
    <button type="button" onClick={onOpen} className="no-print flex w-full items-center gap-3 rounded-[var(--radius-lg)] px-4 py-3.5 text-left text-white" style={{ background: INK }}>
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-bold">Estimate</span>
        <span className="block text-xs" style={{ color: DIM }}>{cost.total > 0 ? `${inr(cost.total / area)} per sq ft` : "What this job costs you, and your profit"}</span>
      </span>
      {cost.total > 0 && <span className="text-xl font-extrabold tabnum">{inr(cost.total)}</span>}
      <Chevron color={DIM} />
    </button>
  );
}

export function EstimatePage({ list, items, jobName, jobId, onQuote }: { list: MaterialList; items: JobItem[]; jobName: string; jobId: () => string | null; onQuote: () => void }) {
  const { sheet, cost: c, area, pcs, change, keep } = useCost(list, items, jobId);
  /** the line open for changing; "rates" = all the main rates at once, the first time */
  const [open, setOpen] = useState<string | null>(null);
  const priced = c.total > 0;
  const quoted = useMemo(() => quotedForJob(items, jobName, jobId()), [items, jobName, jobId]);
  useEffect(() => {
    if (!priced) return;
    markStep("estimate");
    // from now this job keeps its own prices
    const id = jobId();
    if (id && !loadProjects().find((p) => p.id === id)?.cost) patchProject(id, { cost: sheet });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [priced]);

  const rows = [c.alu, ...c.panels, ...c.hardware, ...c.extras];
  const hwRow: CostRow | null = c.hardware.length > 1 || (c.hardware.length === 1 && sheet.hwBy === "item")
    ? { key: "hw", name: "Hardware", qty: c.hardware.length, appQty: 0, unit: "items", rate: null, amount: c.hwTotal || (c.hardware.every((h) => h.off) ? 0 : null), off: c.hardware.every((h) => h.off) }
    : c.hardware[0] ?? null;
  const lines = [c.alu, ...c.panels, ...(hwRow ? [hwRow] : []), ...c.extras];
  const firstMissing = !c.alu.off && (c.alu.amount === null || c.unknown.length) ? "alu" : lines.find((r) => r.amount === null)?.key ?? (c.hardware.some((h) => h.amount === null) ? "hw" : "alu");
  const cur = open ? lines.find((r) => r.key === open) ?? rows.find((r) => r.key === open) : undefined;

  return (
    <div className="no-print flex flex-col gap-4">
      {/* my cost */}
      <section className="rounded-[20px] p-5 text-white" style={{ background: INK }}>
        <div className="flex items-baseline justify-between text-[13px]" style={{ color: DIM }}>
          <span className="font-semibold">{priced && c.missing.length ? "Your cost so far" : "Your cost"}</span>
          <span className="tabnum">{pcs} {pcs === 1 ? "pc" : "pcs"} · {show(area)} sq ft</span>
        </div>
        {priced ? (
          <>
            <div className="mt-1.5 text-[44px] font-bold leading-none tracking-[-0.035em] tabnum">{inr(c.total)}</div>
            <div className="mt-2 text-[17px] font-semibold tabnum">{inr(c.total / area)} <span className="font-medium" style={{ color: DIM }}>per sq ft</span></div>
            <Split cost={c} />
            {c.missing.length > 0 && (
              <button type="button" onClick={() => setOpen(firstMissing)} className="-mx-2 -mb-2 mt-3 flex w-[calc(100%+16px)] items-center gap-2 rounded-xl px-2 py-2 text-left text-[13px] font-semibold" style={{ color: "#ffb27d" }}>
                <span className="min-w-0 flex-1">Not added yet: {names(c.missing)}</span><Chevron color="#ffb27d" />
              </button>
            )}
          </>
        ) : (
          <>
            <div className="mt-3 grid grid-cols-2 gap-4">
              {[[c.alu.qty ? `${show(c.alu.qty)} kg` : `${show(list.totals.totalPipeFt)} ft`, "Aluminium"], ...(list.glassSqft > 0 ? [[`${show(list.glassSqft)} sq ft`, "Glass"]] : [])].map(([n, l]) => (
                <div key={l}><div className="text-[27px] font-bold leading-none tracking-[-0.03em] tabnum">{n}</div><div className="mt-1.5 text-[13px]" style={{ color: DIM }}>{l}</div></div>
              ))}
            </div>
            <button type="button" onClick={() => setOpen("rates")} className="btn-primary mt-5 h-[52px] w-full text-base" style={{ borderRadius: 14 }}>Add your rates</button>
          </>
        )}
      </section>

      {/* how low can I go */}
      {priced && <Profit cost={c.total} area={area} sell={sheet.sell} quoted={quoted} partial={c.missing.length > 0} onSell={(v) => keep({ ...sheet, sell: v })} onQuote={onQuote} />}

      {/* what it is made of */}
      <section className="card overflow-hidden" style={{ borderRadius: 20 }}>
        {lines.map((r, i) => <Line key={r.key} row={r} first={!i} by={sheet.aluBy} need={r.key === "alu" && !r.off ? c.unknown.length : r.key === "hw" && !r.off && sheet.hwBy === "item" ? c.hardware.filter((h) => h.amount === null).length : 0} 
          count={r.key === "alu" ? pipeCount(c.sections) : undefined}
          side={r.off ? undefined : r.key === "alu" ? { label: sheet.aluBy === "pipe" ? "Change section price" : "Change section weight", go: () => setOpen("pipes") } : undefined}
          onOpen={() => setOpen(r.key)} />)}
        <div className="flex items-center gap-3 px-5 py-4" style={{ borderTop: "1px solid var(--line)" }}>
          <span className="min-w-0 flex-1 text-[16px] font-medium">GST 18% <span className="text-[13px] font-normal" style={{ color: "var(--ink-3)" }}>on material</span></span>
          {sheet.gst && <span className="text-[15px] font-bold tabnum">{inr(c.gst)}</span>}
          <Toggle on={!!sheet.gst} label="Add 18% GST on material" onChange={(gst) => change({ gst })} />
        </div>
        <button type="button" onClick={() => setOpen("add")} className="flex w-full items-center gap-2 px-5 py-4 text-left text-[15px] font-semibold" style={{ borderTop: "1px solid var(--line)", color: "var(--accent)" }}>
          <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
          {sheet.extras?.length ? "Add another cost" : "Add labour or other cost"}
        </button>
      </section>

      <p className="px-1 text-center text-xs" style={{ color: "var(--ink-3)" }}>Not printed on any order or quotation</p>

      {open === "rates" && <Rates cost={c} sheet={sheet} onSave={(p) => { change(p); setOpen(null); window.scrollTo({ top: 0, behavior: "smooth" }); }} onClose={() => setOpen(null)} />}
      {open === "add" && <AddCost sheet={sheet} onAdd={(e) => { change({ extras: [...(sheet.extras ?? []), e] }); setOpen(null); }} onClose={() => setOpen(null)} />}
      {open === "pipes" && <Pipes cost={c} sheet={sheet} change={change} onRate={() => setOpen("alu")} onClose={() => setOpen(null)} />}
      {cur && <EditLine row={cur} cost={c} sheet={sheet} change={change} keep={keep} onPipes={() => setOpen("pipes")} onClose={() => setOpen(null)} />}
    </div>
  );
}

const INK = "#12161d", DIM = "#98a2b3";

function Chevron({ color = "var(--ink-3)" }: { color?: string }) {
  return <svg aria-hidden width="17" height="17" viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M9 6l6 6-6 6" /></svg>;
}

/** Where the money goes: one bar, and each part's amount. */
function Split({ cost }: { cost: JobCost }) {
  // named for what the shop really added: labour alone, or labour with transport and the like
  const own = cost.extras.filter((e) => e.amount);
  const ownName = own.length === 1 ? own[0].name : own.some((e) => e.name === LABOUR) ? "Labour + other" : "Other costs";
  const parts = PARTS.map(([k, name, color]) => ({ name: name || ownName, color, v: cost[k] })).filter((p) => p.v > 0);
  if (parts.length < 2) return null;
  const all = parts.reduce((a, p) => a + p.v, 0);
  return (
    <div className="mt-5">
      <div aria-hidden className="flex h-2.5 gap-[3px] overflow-hidden rounded-full">{parts.map((p) => <span key={p.name} style={{ flex: `${p.v} 0 0`, minWidth: 4, background: p.color }} />)}</div>
      <div className="mt-4 grid grid-cols-[auto_auto] justify-between gap-x-3 gap-y-2.5 text-[14px] min-[375px]:text-[15px]">
        {parts.map((p) => (
          <div key={p.name} className="flex items-center gap-2">
            <span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: p.color }} />
            <span className="font-medium">{p.name}</span>
            <span className="font-normal tabnum" style={{ color: DIM }}>{Math.round((p.v / all) * 100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** The rate said to the customer, moved up and down while he bargains, and what is left at it. */
function Profit({ cost, area, sell, quoted, partial, onSell, onQuote }: { cost: number; area: number; sell?: number; quoted: number | null; partial: boolean; onSell: (v: number | undefined) => void; onQuote: () => void }) {
  const fromQuote = quoted !== null ? quoted / area : undefined;
  const rate = sell ?? (fromQuote !== undefined ? round(fromQuote, 0) : undefined);
  const amount = sell === undefined && quoted !== null ? quoted : rate !== undefined ? rate * area : 0;
  const p = profit(cost, amount);
  const step = (d: number) => onSell(Math.max(0, Math.round(((rate ?? Math.ceil(cost / area)) + d) / 5) * 5) || undefined);
  const btn = (d: number, label: string, path: string) => (
    <button type="button" onClick={() => step(d)} aria-label={label} className="grid h-[52px] w-[52px] shrink-0 place-items-center rounded-[14px]" style={{ background: "var(--surface-3)" }}>
      <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d={path} /></svg>
    </button>
  );
  return (
    <section className="card p-5" style={{ borderRadius: 20 }}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-[16px] font-semibold">Customer&apos;s rate</h2>
        {sell === undefined && quoted !== null
          ? <span className="text-xs" style={{ color: "var(--ink-3)" }}>from your quotation</span>
          : quoted !== null && <button type="button" onClick={() => onSell(undefined)} className="text-xs font-bold" style={{ color: "var(--accent)" }}>Use quotation rate</button>}
      </div>
      <div className="mt-3 flex items-center gap-2.5">
        {btn(-5, "Lower the rate by 5 rupees", "M5 12h14")}
        <NumberBox big value={rate} label="Customer's rate, rupees per sq ft" before="₹" after="/ sq ft" onChange={onSell} />
        {btn(5, "Raise the rate by 5 rupees", "M12 5v14M5 12h14")}
      </div>
      {rate !== undefined && (
        <div className="mt-4 flex items-end justify-between gap-3">
          <div>
            <div className="text-[13px] font-semibold" style={{ color: "var(--ink-3)" }}>{p.left >= 0 ? "You keep" : "You lose"}{partial ? ", so far" : ""}</div>
            <div className="mt-0.5 text-[28px] font-semibold leading-none tracking-[-0.025em] tabnum" style={{ color: p.left >= 0 ? "var(--good)" : "var(--bad)" }}>{inr(Math.abs(p.left))}</div>
          </div>
          <div className="text-right text-[13px] leading-snug tabnum" style={{ color: "var(--ink-3)" }}>
            <b className="text-[16px] font-semibold" style={{ color: "var(--ink)" }}>{Math.abs(p.pct)}%</b> of {inr(amount)}
          </div>
        </div>
      )}
      <p className="mt-3 border-t pt-3 text-[13px]" style={{ borderColor: "var(--line)", color: "var(--ink-2)" }}>
        {partial ? "Add the missing rates to see the lowest you can go." : <>Your cost is <b className="font-semibold tabnum">{inr(cost / area)}</b> per sq ft. Below this you lose money.</>}
      </p>
      <button type="button" onClick={onQuote} className="btn-ghost mt-3 w-full py-3 text-sm">{quoted !== null ? "Open quotation" : "Make quotation"}</button>
    </section>
  );
}

function Small({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="py-2 pl-1 pr-1">
      <span className="block rounded-full px-3 py-1 text-[12.5px] font-medium" style={{ border: "1px solid var(--line)", color: "var(--ink-2)" }}>{label}</span>
    </button>
  );
}

/** One material: what it comes to, and the sum behind it in figures big enough to check at a glance. */
function Line({ row, first, by, count, need, side, onOpen }: { row: CostRow; first: boolean; by?: "kg" | "pipe"; /** the pipes and cut pieces, said in words */ count?: string; /** parts of this line still to be filled */ need: number; side?: { label: string; go: () => void }; onOpen: () => void }) {
  const items = row.unit === "items", pipe = row.key === "alu" && by === "pipe";
  const dim = { color: "var(--ink-3)" };
  const small = "text-[14px] font-normal";
  return (
    <div style={first ? undefined : { borderTop: "1px solid var(--line)" }}>
      <button type="button" onClick={onOpen} className="flex w-full items-center justify-between gap-3 px-5 pt-5 text-left">
        <span className="min-w-0 truncate text-[18px] font-semibold leading-tight tracking-[-0.01em]">{row.name}</span>
        {row.off ? <span className="shrink-0 text-sm font-semibold" style={dim}>Left out</span>
          : row.amount === null ? <span className="shrink-0 rounded-full px-3.5 py-1.5 text-sm font-bold" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>Add rate</span>
            : <span className="shrink-0 text-[19px] font-semibold leading-none tracking-[-0.01em] tabnum">{inr(row.amount)}</span>}
      </button>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-2 px-5 pb-5 pt-2.5">
        <button type="button" onClick={onOpen} className="flex items-baseline gap-x-1.5 whitespace-nowrap text-left text-[16px] font-medium leading-tight tabnum" style={row.off ? { opacity: 0.45 } : undefined}>
          {row.unit === "" ? <span className={small} style={dim}>Whole job</span> : (
            <>
              {pipe && count ? <span>{count}</span> : <span>{show(row.qty)} <span className={small} style={dim}>{items ? "items" : row.qty === 1 ? per(row.unit) : row.unit}</span></span>}
              {row.rate !== null && !items && !pipe && <><span className="text-base font-medium" style={dim}>×</span><span>{rateText(row.rate)}<span className={small} style={dim}>/{per(row.unit)}</span></span></>}
              {!items && !pipe && !row.off && round(row.qty) !== round(row.appQty) && <span className="text-[12px] font-bold" style={{ color: "var(--accent)" }}>changed</span>}
            </>
          )}
        </button>
        {/* quiet, all in one place at the right: small to look at, still a full finger to tap */}
        <span className="-my-2 -mr-1 ml-auto flex shrink-0">
          {(row.amount !== null || row.off) && <Small label="Edit" onClick={onOpen} />}
        </span>
        {side && <span className="-mb-2 -ml-1 w-full"><Small label={side.label} onClick={side.go} /></span>}
        {need > 0 && <span className="w-full text-[13px] font-semibold leading-tight" style={{ color: "var(--warn)" }}>{row.key !== "alu" || pipe ? "Rate" : "Weight"} needed for {need} more</span>}
      </div>
    </div>
  );
}

/* ————————————————— changing it ————————————————— */

/** A number typed freely ("12." on the way to 12.5), handed on as a number. While it is being
 *  typed in, the box shows what was typed; otherwise it follows its value. */
function NumberBox({ value, label, before, after, placeholder, big, auto, onChange }: { value?: number; label: string; before?: string; after?: string; placeholder?: string; big?: boolean; auto?: boolean; onChange: (v: number | undefined) => void }) {
  const now = value === undefined ? "" : String(value);
  /** null = not being typed in */
  const [text, setText] = useState<string | null>(null);
  return (
    <label className={`dim-input flex min-w-0 flex-1 items-center gap-1 ${big ? "h-[52px] px-3.5" : "h-12 px-3"}`} style={{ borderRadius: big ? 14 : 12 }}>
      {before && <span className={big ? "text-xl font-semibold" : "text-base"} style={{ color: "var(--ink-3)" }}>{before}</span>}
      <input value={text ?? now} inputMode="decimal" aria-label={label} placeholder={placeholder} autoFocus={auto} onFocus={(e) => { setText(now); const el = e.target; window.setTimeout(() => el.select(), 0); }} onBlur={() => setText(null)}
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d.]/g, "").replace(/(\..*)\./g, "$1").slice(0, 8), n = parseFloat(t);
          setText(t); onChange(Number.isFinite(n) && n > 0 ? n : undefined);
        }}
        className={`min-w-0 flex-1 bg-transparent font-semibold tabnum outline-none ${big ? "text-[22px]" : "text-[17px]"}`} />
      {after && <span className="shrink-0 text-[13px]" style={{ color: "var(--ink-3)" }}>{after}</span>}
    </label>
  );
}

function Field({ label, hint, children }: { label: string; hint?: ReactNode; children: ReactNode }) {
  return (
    <div>
      <div className="mb-1.5 flex items-baseline justify-between gap-2"><span className="text-[13px] font-semibold" style={{ color: "var(--ink-2)" }}>{label}</span>{hint}</div>
      <div className="flex">{children}</div>
    </div>
  );
}

function Pick<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div role="radiogroup" className="flex gap-1 rounded-xl p-1" style={{ background: "var(--surface-3)" }}>
      {options.map(([v, l]) => (
        <button key={v} type="button" role="radio" aria-checked={value === v} onClick={() => onChange(v)} className="flex-1 rounded-[9px] py-2.5 text-[13px] font-bold"
          style={value === v ? { background: "var(--surface)", boxShadow: "0 1px 2px rgba(17,24,39,.1)" } : { color: "var(--ink-3)" }}>{l}</button>
      ))}
    </div>
  );
}

const Done = ({ onClick, label = "Done" }: { onClick: () => void; label?: string }) => <button type="button" onClick={onClick} className="btn-primary mt-5 h-[52px] w-full text-base" style={{ borderRadius: 14 }}>{label}</button>;

/** The first time: the few rates that price a whole job, on one sheet. */
function Rates({ cost: c, sheet, onSave, onClose }: { cost: JobCost; sheet: CostSheet; onSave: (p: Partial<CostSheet>) => void; onClose: () => void }) {
  const [d, setD] = useState<Partial<CostSheet>>({ alu: sheet.alu, glass: sheet.glass, mesh: sheet.mesh, sheet: sheet.sheet, hwEach: sheet.hwEach });
  const labour = sheet.extras?.find((e) => e.name === LABOUR);
  const [lab, setLab] = useState<number | undefined>(labour?.rate);
  const save = () => {
    const extras = lab ? [...(sheet.extras ?? []).filter((e) => e.name !== LABOUR), { id: labour?.id ?? "labour", name: LABOUR, by: labour?.by ?? "sqft" as const, rate: lab }] : undefined;
    onSave({ ...d, ...(extras ? { extras } : {}) });
  };
  return (
    <Sheet title="Your rates" sub="Saved for every job. Leave empty what you do not need." onClose={onClose}>
      <div className="flex flex-col gap-4">
        <Field label="Aluminium"><NumberBox auto value={d.alu} label="Aluminium, rupees per kg" before="₹" after="per kg" onChange={(v) => setD({ ...d, alu: v })} /></Field>
        {c.panels.map((r) => <Field key={r.key} label={r.name}><NumberBox value={d[r.key as "glass"]} label={`${r.name}, rupees per sq ft`} before="₹" after="per sq ft" onChange={(v) => setD({ ...d, [r.key]: v })} /></Field>)}
        {c.hardware.length > 0 && <Field label="Hardware"><NumberBox value={d.hwEach} label="Hardware, rupees for one piece" before="₹" after="per window or door" onChange={(v) => setD({ ...d, hwEach: v })} /></Field>}
        <Field label={LABOUR}><NumberBox value={lab} label="Labour, rupees per sq ft" before="₹" after="per sq ft" onChange={setLab} /></Field>
      </div>
      <Done onClick={save} label="Show my cost" />
    </Sheet>
  );
}

function AddCost({ sheet, onAdd, onClose }: { sheet: CostSheet; onAdd: (e: { id: string; name: string; by: ExtraBy; rate?: number }) => void; onClose: () => void }) {
  const left = ADD.filter(([n]) => !sheet.extras?.some((e) => e.name === n));
  const [name, setName] = useState(left[0]?.[0] ?? "");
  const [by, setBy] = useState<ExtraBy>(left[0]?.[1] ?? "job");
  const [rate, setRate] = useState<number>();
  return (
    <Sheet title="Add a cost" onClose={onClose}>
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap gap-2">
          {[...left, ["", "job"] as [string, ExtraBy]].map(([n, b]) => {
            const on = n ? name === n : !left.some(([x]) => x === name);
            return <button key={n || "other"} type="button" aria-pressed={on} onClick={() => { setName(n); setBy(b); }} className="rounded-full px-4 py-2.5 text-sm font-bold" style={on ? { background: "var(--ink)", color: "#fff" } : { background: "var(--surface-3)", color: "var(--ink-2)" }}>{n || "Other"}</button>;
          })}
        </div>
        {!left.some(([x]) => x === name) && <Field label="Name"><input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} aria-label="Name of the cost" className="dim-input h-12 w-full px-3 text-base font-semibold" style={{ borderRadius: 12 }} /></Field>}
        <Pick value={by} options={BY} onChange={setBy} />
        <Field label="Amount"><NumberBox key={by} value={rate} label="Amount in rupees" before="₹" after={by === "job" ? "for the job" : by === "kg" ? "per kg" : "per sq ft"} onChange={setRate} /></Field>
      </div>
      <button type="button" disabled={!name.trim() || !rate} onClick={() => onAdd({ id: Math.random().toString(36).slice(2, 8), name: name.trim(), by, rate })} className="btn-primary mt-5 h-[52px] w-full text-base" style={{ borderRadius: 14 }}>Add</button>
    </Sheet>
  );
}

/** One line opened: its rate, its quantity for this job, or out of the job altogether. */
function EditLine({ row, cost: c, sheet, change, keep, onPipes, onClose }: { onPipes: () => void;  row: CostRow; cost: JobCost; sheet: CostSheet; change: (p: Partial<CostSheet>) => void; keep: (s: CostSheet) => void; onClose: () => void }) {
  const extra = row.key.startsWith("x:") ? sheet.extras?.find((e) => `x:${e.id}` === row.key) : undefined;
  const isAlu = row.key === "alu", isHw = row.key === "hw" || row.key.startsWith("hw:");
  const pipe = isAlu && sheet.aluBy === "pipe", items = isHw && sheet.hwBy === "item";
  const setQty = (v: number | undefined) => { const q = { ...sheet.qty }; if (v && round(v) !== round(row.appQty)) q[row.key] = v; else delete q[row.key]; keep({ ...sheet, qty: q }); };
  const setOff = (off: boolean) => keep({ ...sheet, off: off ? [...(sheet.off ?? []), row.key] : (sheet.off ?? []).filter((k) => k !== row.key) });
  const setRate = (v: number | undefined) => {
    if (extra) change({ extras: sheet.extras!.map((e) => (e.id === extra.id ? { ...e, rate: v } : e)) });
    else change({ [isHw ? "hwEach" : row.key]: v });
  };
  const setItem = (key: string, v: number | undefined) => { const hw = { ...sheet.hw }; if (v) hw[key] = v; else delete hw[key]; change({ hw }); };
  const two = "minmax(0,1fr) 132px";

  return (
    <Sheet title={row.name} onClose={onClose}>
      <div className="flex flex-col gap-4">
        {isAlu && <Pick value={sheet.aluBy ?? "kg"} options={[["kg", "I buy by weight"], ["pipe", "I buy by pipe"]]} onChange={(v) => change({ aluBy: v })} />}
        {isHw && <Pick value={sheet.hwBy ?? "each"} options={[["each", "Per window or door"], ["item", "Item by item"]]} onChange={(v) => change({ hwBy: v })} />}
        {extra && <Pick value={extra.by} options={BY} onChange={(by) => change({ extras: sheet.extras!.map((e) => (e.id === extra.id ? { ...e, by } : e)) })} />}

        {pipe ? (
          <button type="button" onClick={onPipes} className="btn-ghost flex h-12 w-full items-center justify-between px-4 text-[15px]" style={{ borderRadius: 12 }}>Change section price<Chevron /></button>
        ) : items ? (
          <div>{c.hardware.map((h) => (
            <div key={h.key} className="grid items-center gap-3 py-2" style={{ gridTemplateColumns: two }}>
              <span className="min-w-0"><span className="block truncate text-[15px] font-semibold">{h.name}</span><span className="block text-xs tabnum" style={{ color: "var(--ink-3)" }}>{show(h.qty)} {h.unit}{h.amount ? ` · ${inr(h.amount)}` : ""}</span></span>
              <NumberBox value={h.rate ?? undefined} label={`${h.name}, rupees per ${per(h.unit)}`} before="₹" after={per(h.unit)} onChange={(v) => setItem(h.key.slice(3), v)} />
            </div>
          ))}</div>
        ) : (
          <>
            <Field label="Your rate"><NumberBox key={extra?.by ?? "r"} auto big value={row.rate ?? undefined} label={`${row.name}, your rate in rupees`} before="₹" after={row.unit ? `per ${per(row.unit)}` : "for the job"} onChange={setRate} /></Field>
            {row.unit && (
              <Field label="Quantity in this job" hint={row.qty !== row.appQty && <button type="button" onClick={() => setQty(undefined)} className="text-xs font-bold tabnum" style={{ color: "var(--accent)" }}>Back to {show(row.appQty)}</button>}>
                <NumberBox value={round(row.qty)} label={`${row.name}, quantity in this job`} after={row.unit} onChange={setQty} />
              </Field>
            )}
          </>
        )}

        {isAlu && !pipe && <button type="button" onClick={onPipes} className="btn-ghost flex h-12 w-full items-center justify-between px-4 text-[15px]" style={{ borderRadius: 12 }}>Change section weight<Chevron /></button>}
        {row.key === "glass" && (
          <Field label="Glass shop counts the size">
            <div className="flex-1"><Pick value={String(sheet.glassUp ?? 0)} options={[["0", "Exact"], ["1", "Next 1″"], ["3", "Next 3″"], ["6", "Next 6″"]]} onChange={(v) => change({ glassUp: Number(v) || undefined })} /></div>
          </Field>
        )}

        {extra
          ? <button type="button" onClick={() => { change({ extras: sheet.extras!.filter((e) => e.id !== extra.id) }); onClose(); }} className="self-start py-1 text-sm font-bold" style={{ color: "var(--bad)" }}>Remove {row.name}</button>
          : (
            <div className="flex items-center gap-3 py-1">
              <span className="min-w-0 flex-1 text-sm font-semibold">Leave out of this job</span>
              <Toggle on={row.off} label="Leave out of this job" onChange={setOff} />
            </div>
          )}
      </div>
      <Done onClick={onClose} />
    </Sheet>
  );
}

/** The section alone — no sizes, no arrows (founder 2026-12-24) — traced from its catalogue drawing. */
function SectionShape({ id }: { id: string }) {
  const sh = shapeOf(shopProfile(id) ?? BUILT_IN_PROFILES.find((p) => p.id === id));
  // never traced: the plain drawn shape; a catalogue picture has its sizes printed on it, so none
  if (!sh) return <span className="grid h-[46px] w-[56px] shrink-0 place-items-center">{!hasImage(id) && <SectionProfile sectionId={id} w={54} h={42} />}</span>;
  const big = Math.max(sh.w, sh.h), pad = big * 0.04;
  // traced as wall outlines, broken where an arrow crossed them: a stroke of about the wall's own
  // thickness makes the walls solid and closes those breaks (a one-piece shape is solid already)
  const wall = sh.paths.length > 1 ? big * 0.021 : big * 0.012;
  return (
    <svg aria-hidden viewBox={`${-pad} ${-pad} ${sh.w + 2 * pad} ${sh.h + 2 * pad}`} width="56" height="46" className="shrink-0">
      <path d={sh.paths.join(" ")} fill="#1f2937" fillRule="evenodd" stroke="#1f2937" strokeWidth={wall} strokeLinejoin="round" />
    </svg>
  );
}

/**
 * Every pipe of the job: how many, what one weighs (or costs), what they come to. The weight is
 * already filled in from the catalogue; a shop whose pipe is lighter or heavier types over it (an
 * emptied box goes back to the catalogue), or
 * gives the kilos on the dealer's bill once and all its pipes follow.
 */
function Pipes({ cost: c, sheet, change, onRate, onClose }: { cost: JobCost; sheet: CostSheet; change: (p: Partial<CostSheet>) => void; onRate: () => void; onClose: () => void }) {
  const pipe = sheet.aluBy === "pipe";
  /** the ones waiting for a figure when this opened: on top, and they stay there while typed */
  const [first] = useState(() => new Set(c.unknown.map((s) => s.id)));
  const [bill, setBill] = useState<number>();
  const [learned, setLearned] = useState(false);
  const total = c.sections.reduce((a, s) => a + (s.kg ?? 0), 0);
  const fromBill = bill ? weightsFromBill(c.sections, bill) : null;
  const diff = bill && total ? Math.round((bill / total - 1) * 100) : 0;
  const setKg = (id: string, perFt: number, v: number | undefined) => { const kg = { ...sheet.kg }; if (v) kg[id] = { value: v, perFt }; else delete kg[id]; setLearned(false); change({ kg }); };
  const setPrice = (id: string, v: number | undefined) => { const p = { ...sheet.pipe }; if (v) p[id] = v; else delete p[id]; change({ pipe: p }); };
  return (
    <Sheet title={pipe ? "Section price" : "Section weight"} onClose={onClose}>
      <div className="-mt-1 mb-2 flex items-end justify-between gap-3 rounded-2xl px-4 py-3.5 text-white" style={{ background: INK }}>
        <span className="text-[26px] font-bold leading-none tracking-[-0.03em] tabnum">{pipe ? inr(c.aluTotal) : <>{show(total)} <span className="text-base font-semibold" style={{ color: DIM }}>kg</span></>}</span>
        {!pipe && (sheet.alu
          ? <button type="button" onClick={onRate} className="text-right text-[15px] font-semibold tabnum">{inr(total * sheet.alu)} <span className="block text-[12px] font-medium" style={{ color: DIM }}>at {rateText(sheet.alu)} per kg</span></button>
          : <button type="button" onClick={onRate} className="text-sm font-bold" style={{ color: "#ff8a4c" }}>Add rate</button>)}
      </div>
      <div className="flex items-center justify-between gap-3 pb-1.5 pt-2 text-[13px] font-medium" style={{ color: "var(--ink-3)", borderBottom: "1px solid var(--line)" }}>
        <span>Section</span><span>{pipe ? "Price per section" : "Weight per section"}</span>
      </div>
      {[...c.sections].sort((a, b) => Number(first.has(b.id)) - Number(first.has(a.id))).map((s, i) => {
        const n = s.boughtFt / s.pipeFt, one = s.kgPerFt ? s.kgPerFt * s.pipeFt : undefined, price = sheet.pipe?.[s.id];
        return (
          <div key={s.id} className="flex items-center gap-3 py-3" style={i ? { borderTop: "1px solid var(--line)" } : undefined}>
            <SectionShape id={s.id} />
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold leading-tight">{s.name}</span>
              <span className="mt-0.5 block text-[13px] tabnum" style={{ color: "var(--ink-3)" }}>{buys(s)}</span>
              {(pipe ? !!price : s.kg !== null) && <span className="mt-0.5 block text-[13px] font-medium tabnum">{pipe ? inr(price! * n) : `${show(s.kg!)} kg${sheet.alu ? ` · ${inr(s.kg! * sheet.alu)}` : ""}`}</span>}
            </span>
            <span className="flex w-[112px] shrink-0">
              {pipe
                ? <NumberBox value={price} label={`${s.name}, rupees for one pipe`} before="₹" onChange={(v) => setPrice(s.id, v)} />
                : <NumberBox value={one ? round(one, 2) : undefined} label={`${s.name}, kg in one ${s.pipeFt} ft pipe`} after="kg" onChange={(v) => setKg(s.id, s.pipeFt, v)} />}
            </span>
          </div>
        );
      })}
      {!pipe && c.unknown.length === 0 && (
        <div className="mt-2 rounded-2xl p-4" style={{ background: "var(--surface-2)", border: "1px solid var(--line)" }}>
          <div className="text-[15px] font-semibold">Weight on the dealer&apos;s bill</div>
          <p className="mt-0.5 text-[13px]" style={{ color: "var(--ink-3)" }}>For these same pipes. All weights above will match it, in every job.</p>
          <div className="mt-3 flex gap-2">
            <NumberBox value={bill} label="Kilos on the dealer's bill for these pipes" after="kg" onChange={(v) => { setBill(v); setLearned(false); }} />
            <button type="button" disabled={!fromBill || learned} onClick={() => { const qty = { ...sheet.qty }; delete qty.alu; change({ kg: { ...sheet.kg, ...fromBill! }, qty }); setLearned(true); }} className="btn-dark h-12 shrink-0 px-5 text-sm disabled:opacity-40" style={{ borderRadius: 12 }}>{learned ? "Matched" : "Match"}</button>
          </div>
          {bill && !learned && (fromBill
            ? diff !== 0 && <p className="mt-2 text-[13px] font-semibold tabnum" style={{ color: "var(--ink-2)" }}>Your pipes are {Math.abs(diff)}% {diff > 0 ? "heavier" : "lighter"} than shown here.</p>
            : <p className="mt-2 text-[13px] font-semibold" style={{ color: "var(--warn)" }}>Too far from {show(total)} kg. Check that the bill is for these pipes only.</p>)}
        </div>
      )}
      <Done onClick={onClose} />
    </Sheet>
  );
}
