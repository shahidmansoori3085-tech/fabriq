"use client";
/**
 * The job's Hardware tab (founder 2026-12-01; the list first since 2026-12-23). A system the shop
 * has not set up yet shows FabriQ's usual list for this job, to say yes to or change; one with
 * nothing usual opens on its setup. Once saved, one order for the hardware shop. Set once per
 * system, here or in Window settings; every later job uses it.
 */
import { useMemo, useState } from "react";
import type { JobItem } from "@/lib/engine/types";
import type { ShopProfile } from "@/lib/shop";
import {
  quickAddFor, RULES_FOR, RULE_TEXT, UNITS, hwGroups, hwLines, lineTotal, newItem, ruleLine, saveSet, setFor, standardSet,
  type HwGroup, type HwItem,
} from "@/lib/hardware";
import { OrderSend } from "@/components/order-edit";
import { fileSlug } from "@/lib/slug";

const fmt = (n: number, unit: string) => `${n.toLocaleString("en-IN", { maximumFractionDigits: 1 })} ${unit === "pcs" && n === 1 ? "pc" : unit}`;
const kinds = (g: HwGroup) => `${g.m.each} ${g.kind}${g.m.each === 1 ? "" : "s"}`;
/** what the job holds, said for what it is: shutters and jali, panels, or doors in it */
function holds(g: HwGroup): string {
  const bits = g.kind === "window" ? [g.m.shutter && `${g.m.shutter} shutter${g.m.shutter === 1 ? "" : "s"}`, g.m.jaliShutter && `${g.m.jaliShutter} wire mesh`]
    : g.kind === "door" ? [g.m.panel && `${g.m.panel} panel${g.m.panel === 1 ? "" : "s"}`]
      : [g.m.partDoor && `${g.m.partDoor} door${g.m.partDoor === 1 ? "" : "s"} in it`, g.m.glassPanel && `${g.m.glassPanel} glass panel${g.m.glassPanel === 1 ? "" : "s"}`];
  return [kinds(g), ...bits.filter(Boolean)].join(" · ");
}

export function HardwarePanel({ items, shop, jobName, jobId, brand }: { items: JobItem[]; shop: ShopProfile; jobName: string; jobId: () => string | null; brand: (lines: string[]) => string[] }) {
  const groups = useMemo(() => hwGroups(items), [items]);
  /** each system's saved set; null = not set yet */
  const [sets, setSets] = useState<Record<string, HwItem[] | null>>(() =>
    Object.fromEntries(groups.map((g) => [g.key, setFor(g)])));
  /** FabriQ's usual list where it is complete: shown at once, instead of a form to fill */
  const usual = useMemo(() => Object.fromEntries(groups.map((g) => {
    const l = standardSet(g);
    return [g.key, l.length && l.every((x) => x.rule === "auto" || x.qty > 0) ? l : null];
  })) as Record<string, HwItem[] | null>, [groups]);
  /** nothing to go by yet, or a line still without how many: it opens on its setup */
  const unset = (g: HwGroup) => { const l = sets[g.key]; return l ? l.some((x) => x.rule !== "auto" && !(x.qty > 0)) : !usual[g.key]; };
  const [editing, setEditing] = useState<string | null>(() => groups.find(unset)?.key ?? null);
  const keep = (key: string, list: HwItem[]) => { saveSet(key, list, groups.find((g) => g.key === key)?.m); setSets((x) => ({ ...x, [key]: list })); };

  /** the order: same item and unit across systems added together */
  const order = useMemo(() => hwLines(groups, (g) => sets[g.key]), [groups, sets]);

  if (!groups.length) return null;
  const cur = groups.find((g) => g.key === editing);
  if (cur) return (
    <HardwareSetup key={cur.key} g={cur} start={sets[cur.key] ?? usual[cur.key] ?? standardSet(cur)}
      onCancel={sets[cur.key] || usual[cur.key] ? () => setEditing(null) : undefined}
      onSave={(list) => {
        keep(cur.key, list);
        // the next system still to be set, else the list
        setEditing(groups.find((g) => g.key !== cur.key && unset(g))?.key ?? null);
        window.scrollTo({ top: 0 });
      }} />
  );

  // said for what the job holds: "3 windows, 1 door"
  const forWhat = (["window", "door", "partition"] as const).map((t) => [t, items.filter((it) => it.type === t).reduce((a, it) => a + it.qty, 0)] as const)
    .filter(([, n]) => n).map(([t, n]) => `${n} ${t}${n === 1 ? "" : "s"}`).join(", ");

  return (
    <div className="flex flex-col gap-3">
      {groups.map((g) => {
        const list = sets[g.key] ?? usual[g.key];
        const asking = !sets[g.key] && !!list;
        return (
          <div key={g.key} className="card overflow-hidden">
            <div className="flex items-center gap-2 py-2.5 pl-4 pr-2" style={{ background: "var(--surface-2)" }}>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-bold">{g.name}</span>
                <span className="block text-xs tabnum" style={{ color: "var(--ink-3)" }}>
                  {holds(g)}
                </span>
              </span>
              {!asking && <button type="button" onClick={() => setEditing(g.key)} className="btn-ghost px-3 py-1.5 text-sm font-semibold" style={{ color: "var(--accent)" }}>
                {list ? "Change" : "Set hardware"}
              </button>}
            </div>
            {list && !list.length && (
              <p className="px-4 py-3 text-sm" style={{ color: "var(--ink-3)", borderTop: "1px solid var(--line)" }}>No hardware for this.</p>
            )}
            {list ? list.map((it) => (
              <div key={it.id} className="flex items-center justify-between gap-3 px-4 py-2.5" style={{ borderTop: "1px solid var(--line)" }}>
                <span className="min-w-0">
                  <span className="block text-[15px] font-semibold">{it.name}</span>
                  <span className="block text-xs" style={{ color: "var(--ink-3)" }}>{ruleLine(it, g.kind)}</span>
                </span>
                <span className="shrink-0 text-base font-bold tabnum">{fmt(lineTotal(it, g), it.unit)}</span>
              </div>
            )) : (
              <p className="px-4 py-3 text-sm" style={{ color: "var(--ink-3)", borderTop: "1px solid var(--line)" }}>
                Set the hardware for {g.name} once — every job with it uses it.
              </p>
            )}
            {asking && (
              <div className="px-4 pb-4 pt-3" style={{ borderTop: "1px solid var(--line)" }}>
                <p className="text-sm font-semibold">Aap bhi itna hi hardware lagate hain?</p>
                <div className="mt-2.5 grid grid-cols-2 gap-2">
                  <button type="button" className="btn-ghost py-3 text-sm font-bold" onClick={() => setEditing(g.key)}>Change</button>
                  <button type="button" className="btn-primary py-3 text-sm font-bold" onClick={() => keep(g.key, list!)}>Yes, save</button>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {order.length > 0 && (
        <OrderSend kind="hardware" title="Hardware Order" sub={`${order.length} item${order.length === 1 ? "" : "s"} · for ${forWhat}`}
          base={order.map((o) => ({ id: `${o.name}|${o.unit}`, name: o.name, parts: [{ n: Math.round(o.total * 10) / 10, unit: o.unit }] }))}
          total={() => ({ label: "For", value: forWhat })} columns={["Item", "Qty"]}
          shop={shop} jobName={jobName} jobId={jobId} filename={pdfFile(jobName)} intro="Hardware order" brand={brand} />
      )}
    </div>
  );
}

function pdfFile(jobName: string): string {
  const slug = fileSlug(jobName);
  const date = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short" }).replace(/\s+/g, "").toLowerCase();
  return `${slug ? `${slug}-` : ""}hardware-order-${date}.pdf`;
}

/** Setting one system's hardware: rules on the left, this job's totals live on the right.
 *  `example`: opened from Window settings, the totals are for this sample window. */
export function HardwareSetup({ g, start, example, onSave, onCancel }: {
  example?: string;
  g: HwGroup; start: HwItem[];
  onSave: (items: HwItem[]) => void; onCancel?: () => void;
}) {
  const [list, setList] = useState<HwItem[]>(start);
  const set = (id: string, patch: Partial<HwItem>) => setList((l) => l.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const missing = list.filter((x) => x.rule !== "auto" && !(x.qty > 0) && x.name.trim());
  const have = new Set(list.map((x) => x.name.trim().toLowerCase()));
  const rules = RULES_FOR[g.kind];
  // a line set under a rule this kind does not offer keeps it in the list, so nothing is lost
  const ruleChoices = (it: HwItem) => (rules.includes(it.rule) ? rules : [it.rule, ...rules]);

  return (
    <div className={example ? "" : "card p-4"}>
      {!example && <div className="text-lg font-extrabold leading-tight">Hardware for {g.name}</div>}
      <p className="mt-1 text-sm leading-snug" style={{ color: "var(--ink-3)" }}>Ek baar set karein, har {g.name} job me yahi lagega.</p>
      <div className="mt-3 rounded-lg px-3 py-2 text-xs tabnum" style={{ background: "var(--surface-2)", color: "var(--ink-2)" }}>
        {example ?? "This job"}: <b>{holds(g)}</b>
      </div>

      <div className="mt-3 flex flex-col">
        {list.map((it) => {
          const total = lineTotal(it, g);
          const bad = missing.includes(it);
          return (
            <div key={it.id} className="py-3" style={{ borderTop: "1px solid var(--line)" }}>
              <div className="flex items-center gap-2">
                <input value={it.name} onChange={(e) => set(it.id, { name: e.target.value })} placeholder="Item name" aria-label="Item name"
                  className="dim-input min-w-0 flex-1 px-2.5 py-2 text-base font-semibold" />
                <button type="button" aria-label={`Remove ${it.name || "item"}`} onClick={() => setList((l) => l.filter((x) => x.id !== it.id))}
                  className="grid h-9 w-8 shrink-0 place-items-center text-xl" style={{ color: "var(--ink-3)" }}>×</button>
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                {it.rule !== "auto" && (
                  <input inputMode="decimal" aria-label={`How many ${it.name}`} value={it.qty ? String(it.qty) : ""} placeholder="How many"
                    onChange={(e) => set(it.id, { qty: parseFloat(e.target.value.replace(/[^\d.]/g, "")) || 0 })}
                    className="dim-input w-[84px] px-2.5 py-2 text-right text-base font-semibold tabnum"
                    style={bad ? { borderColor: "var(--bad)" } : undefined} />
                )}
                <select value={it.rule} aria-label={`${it.name} counted by`}
                  onChange={(e) => { const rule = e.target.value as HwItem["rule"]; set(it.id, { rule, unit: rule === "auto" ? it.unit : rule === "shutterEdge" || rule === "jaliEdge" ? "ft" : rule === "jaliArea" ? "sq ft" : it.unit === "ft" || it.unit === "sq ft" ? "pcs" : it.unit }); }}
                  className="dim-input min-w-0 flex-1 px-2 py-2 text-base">
                  {ruleChoices(it).map((r) => <option key={r} value={r}>{RULE_TEXT(r, g.kind)}</option>)}
                </select>
                <select value={it.unit} aria-label={`${it.name} unit`} onChange={(e) => set(it.id, { unit: e.target.value })}
                  className="dim-input w-[80px] px-1.5 py-2 text-base">
                  {[...new Set([it.unit, ...UNITS])].map((u) => <option key={u} value={u}>{u}</option>)}
                </select>
              </div>
              <div className="mt-1.5 flex justify-between text-xs">
                <span style={{ color: "var(--bad)" }}>{bad ? "Type how many" : ""}</span>
                <span className="font-bold tabnum" style={{ color: "var(--ink)" }}>{total > 0 ? `${example ? "Is window me" : "This job"}: ${fmt(total, it.unit)}` : ""}</span>
              </div>
            </div>
          );
        })}
      </div>

      {/* common hardware, one tap each; the amount is always the shop's */}
      <div className="mt-2 pt-3" style={{ borderTop: "1px solid var(--line)" }}>
        <div className="mb-2 text-xs font-semibold" style={{ color: "var(--ink-3)" }}>Add</div>
        <div className="flex flex-wrap gap-1.5">
          {quickAddFor(g).filter((q) => !have.has(q.name.toLowerCase())).map((q) => (
            <button key={q.name} type="button" onClick={() => setList((l) => [...l, newItem(q.name, q.rule)])}
              className="chip px-3 py-1.5 text-sm font-semibold">+ {q.name}</button>
          ))}
          <button type="button" onClick={() => setList((l) => [...l, newItem("", g.kind === "partition" && g.m.partDoor ? "partDoor" : "each")])} className="chip px-3 py-1.5 text-sm font-semibold"
            style={{ color: "var(--accent)" }}>+ Other</button>
        </div>
      </div>

      {!list.length && (
        <p className="mt-3 text-sm" style={{ color: "var(--ink-3)" }}>Nothing is counted for this yet. Add what your shop uses — or save it empty if it needs no hardware.</p>
      )}
      <button type="button" disabled={missing.length > 0} onClick={() => onSave(list)}
        className="btn-primary mt-5 w-full py-3.5 text-base font-bold disabled:opacity-50">
        Save
      </button>
      <div className="mt-2 flex items-center justify-between">
        <button type="button" onClick={() => setList(standardSet(g))} className="py-2 text-xs font-semibold" style={{ color: "var(--ink-3)" }}>Start from the usual set</button>
        {onCancel && <button type="button" onClick={onCancel} className="py-2 text-sm font-semibold" style={{ color: "var(--ink-3)" }}>Cancel</button>}
      </div>
    </div>
  );
}
