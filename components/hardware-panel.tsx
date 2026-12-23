"use client";
/**
 * The job's Hardware tab (founder 2026-12-01; the list first since 2026-12-23). A system the shop
 * has not set up yet shows FabriQ's usual list for this job, to say yes to or change; one with
 * nothing usual opens on its setup. Once saved, one order for the hardware shop. Set once per
 * system, here or in Window settings; every later job uses it.
 */
import { useMemo, useRef, useState } from "react";
import type { JobItem } from "@/lib/engine/types";
import type { ShopProfile } from "@/lib/shop";
import {
  QUICK_ADD_FOR, RULES_FOR, RULE_TEXT, UNITS, hwGroups, lineTotal, newItem, ruleLine, saveSet, savedSet, standardSet,
  type HwGroup, type HwItem,
} from "@/lib/hardware";
import { SupplierOrderDoc } from "@/components/supplier-doc";
import { SendOrder } from "@/components/send-order";
import { elementToPdfBlob } from "@/lib/pdf";

const fmt = (n: number, unit: string) => `${n.toLocaleString("en-IN", { maximumFractionDigits: 1 })} ${unit === "pcs" && n === 1 ? "pc" : unit}`;
const kinds = (g: HwGroup) => `${g.m.each} ${g.kind}${g.m.each === 1 ? "" : "s"}`;
/** what the job holds, said for what it is: shutters and jali, panels, or doors in it */
function holds(g: HwGroup): string {
  const bits = g.kind === "window" ? [g.m.shutter && `${g.m.shutter} shutters`, g.m.jaliShutter && `${g.m.jaliShutter} jali`]
    : g.kind === "door" ? [g.m.panel && `${g.m.panel} panels`]
      : [g.m.partDoor && `${g.m.partDoor} door${g.m.partDoor === 1 ? "" : "s"} in it`, g.m.glassPanel && `${g.m.glassPanel} glass panels`];
  return [kinds(g), ...bits.filter(Boolean)].join(" · ");
}

export function HardwarePanel({ items, shop, jobName }: { items: JobItem[]; shop: ShopProfile; jobName: string }) {
  const groups = useMemo(() => hwGroups(items), [items]);
  /** each system's saved set; null = not set yet */
  const [sets, setSets] = useState<Record<string, HwItem[] | null>>(() =>
    Object.fromEntries(groups.map((g) => [g.key, savedSet(g.key)])));
  /** FabriQ's usual list where it is complete: shown at once, instead of a form to fill */
  const usual = useMemo(() => Object.fromEntries(groups.map((g) => {
    const l = standardSet(g);
    return [g.key, l.length && l.every((x) => x.rule === "auto" || x.qty > 0) ? l : null];
  })) as Record<string, HwItem[] | null>, [groups]);
  // a system with no usual list opens on its setup
  const [editing, setEditing] = useState<string | null>(() => groups.find((g) => !savedSet(g.key) && !usual[g.key])?.key ?? null);
  const keep = (key: string, list: HwItem[]) => { saveSet(key, list); setSets((x) => ({ ...x, [key]: list })); };
  const docRef = useRef<HTMLDivElement>(null);

  const ready = groups.filter((g) => sets[g.key]);
  /** the order: same item and unit across systems added together */
  const order = useMemo(() => {
    const m = new Map<string, { name: string; unit: string; total: number; rules: string[] }>();
    for (const g of ready) for (const it of sets[g.key]!) {
      const t = lineTotal(it, g);
      if (!(t > 0)) continue;
      const k = `${it.name.trim().toLowerCase()}|${it.unit}`;
      const e = m.get(k) ?? { name: it.name.trim(), unit: it.unit, total: 0, rules: [] };
      e.total += t;
      e.rules.push(groups.length > 1 ? `${ruleLine(it, g.kind)} · ${g.name}` : ruleLine(it, g.kind));
      m.set(k, e);
    }
    return [...m.values()];
  }, [ready, sets, groups.length]);
  const openings = items.reduce((a, it) => a + it.qty, 0);
  const today = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

  if (!groups.length) return null;
  const cur = groups.find((g) => g.key === editing);
  if (cur) return (
    <HardwareSetup key={cur.key} g={cur} start={sets[cur.key] ?? usual[cur.key] ?? standardSet(cur)}
      onCancel={sets[cur.key] || usual[cur.key] ? () => setEditing(null) : undefined}
      onSave={(list) => {
        keep(cur.key, list);
        // the next system still to be set, else the list
        setEditing(groups.find((g) => g.key !== cur.key && !sets[g.key] && !usual[g.key])?.key ?? null);
        window.scrollTo({ top: 0 });
      }} />
  );

  const waText = [
    `*Hardware order${shop.name ? ` — ${shop.name}` : ""}*`,
    ...(jobName ? [`Job: ${jobName}`] : []),
    `For ${openings} window${openings === 1 ? "" : "s"} / door${openings === 1 ? "" : "s"}`, "",
    ...order.map((o) => `• ${o.name} — ${fmt(o.total, o.unit)}`),
  ].join("\n");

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
        <>
          <SendOrder label="Send hardware order" sub={`${order.length} item${order.length === 1 ? "" : "s"} · for ${openings} window${openings === 1 ? "" : "s"}`}
            filename={pdfFile(jobName)} text={waText}
            build={() => elementToPdfBlob(docRef.current!)} />
          <div aria-hidden style={{ position: "fixed", left: -9999, top: 0, width: 620 }}>
            <div ref={docRef}>
              <SupplierOrderDoc shop={shop} title="Hardware Order" date={today} job={jobName || undefined}
                columns={["Item", "Qty"]}
                lines={order.map((o) => ({ label: o.name, sub: o.rules.join("; "), qty: fmt(o.total, o.unit) }))}
                totalLabel="For" totalValue={`${openings} window${openings === 1 ? "" : "s"} / door${openings === 1 ? "" : "s"}`}
                note="Counted from the job's windows and doors by the shop's own hardware rules." />
            </div>
          </div>
        </>
      )}
    </div>
  );
}

function pdfFile(jobName: string): string {
  const slug = jobName.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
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
                  className="dim-input min-w-0 flex-1 px-2.5 py-2 text-[15px] font-semibold" />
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
                  className="dim-input min-w-0 flex-1 px-2 py-2 text-sm">
                  {ruleChoices(it).map((r) => <option key={r} value={r}>{RULE_TEXT(r, g.kind)}</option>)}
                </select>
                <select value={it.unit} aria-label={`${it.name} unit`} onChange={(e) => set(it.id, { unit: e.target.value })}
                  className="dim-input w-[76px] px-2 py-2 text-sm">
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
          {QUICK_ADD_FOR[g.kind].filter((q) => !have.has(q.name.toLowerCase())).map((q) => (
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
