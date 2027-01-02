"use client";
/**
 * One shop on the admin page: its jobs (what was made, every size) and its
 * quotations (customer, items, total) — read from the cloud copy of that shop.
 */
import { useEffect, useState } from "react";
import { adminShopRecords, type AdminRecord, type AdminShop } from "@/lib/cloud/run";
import { formatFtIn } from "@/lib/engine/units";
import { sourceName } from "@/lib/track";
import { gstOf, inr, quickKind, quickPricing, quoteTotals, unitShort, type QuickItem, type QuoteDefaults, type SavedQuote } from "@/lib/quote";

interface Job {
  id: string; title?: string; customer?: string; updated?: number; sqft?: number;
  items?: { id: string; type: string; system?: string; width: number; height: number; qty: number }[];
}

const day = (t: number | string | undefined) => (t ? new Date(t).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit" }) : "—");
const TYPE: Record<string, string> = { window: "Window", door: "Door", partition: "Partition" };
const sysName = (s?: string) => (!s ? "" : s === "domal" ? "Domal" : s.startsWith("normal") ? "Normal" : s === "z_section" ? "Z Section" : s === "studio" ? "" : s);

export function AdminShopView({ shop, onBack }: { shop: AdminShop; onBack: () => void }) {
  const [rows, setRows] = useState<AdminRecord[] | null>(null);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<"jobs" | "quotes">("jobs");

  useEffect(() => {
    adminShopRecords(shop.shop_id).then(setRows).catch((e: Error) => setErr(e.message || "Could not load."));
  }, [shop.shop_id]);

  const jobs = (rows ?? []).filter((r) => r.kind === "project").map((r) => r.data as Job);
  const quotes = (rows ?? []).filter((r) => r.kind === "quote" && !r.id.startsWith("job.")).map((r) => r.data as SavedQuote);
  const defRow = (rows ?? []).find((r) => r.kind === "pref");
  let defaults: Partial<QuoteDefaults> = {};
  try { defaults = defRow ? JSON.parse(String(defRow.data)) : {}; } catch { /* old or empty */ }

  return (
    <div className="mt-2 flex flex-col gap-3">
      <button type="button" onClick={onBack} className="btn-ghost self-start px-3 py-2 text-sm">← All</button>
      <div className="card p-4">
        <div className="text-lg font-extrabold">{shop.person || shop.name || "Details not filled"}</div>
        <div className="text-sm" style={{ color: "var(--ink-3)" }}>{[shop.person ? shop.name : "", shop.city || shop.address].filter(Boolean).join(" · ") || "Only the number"}</div>
        {shop.mobile && (
          <div className="mt-2 flex gap-2">
            <a href={`tel:+91${shop.mobile}`} className="btn-ghost px-3 py-2 text-sm font-bold tabnum" style={{ color: "var(--accent)" }}>Call {shop.mobile}</a>
            <a href={`https://wa.me/91${shop.mobile}`} target="_blank" rel="noopener noreferrer" className="btn-ghost px-3 py-2 text-sm font-bold" style={{ color: "var(--wa)" }}>WhatsApp</a>
          </div>
        )}
        <div className="mt-2 text-xs tabnum" style={{ color: "var(--ink-3)" }}>Joined {day(shop.created_at)} · last used {day(shop.last_active ?? undefined)}</div>
        {shop.came && (
          <dl className="mt-3 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 border-t pt-3 text-sm" style={{ borderColor: "var(--line)" }}>
            {([["Came from", sourceName(shop.came.from)], ["Link", shop.came.link], ["First page", shop.came.page === "/" ? "Home" : shop.came.page], ["First visit", new Date(Number(shop.came.at)).toLocaleString("en-GB", { day: "2-digit", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" })], ["Phone", shop.came.phone], ["Browser", shop.came.browser]] as const)
              .filter(([, x]) => x).map(([l, x]) => (
                <div key={l} className="contents"><dt style={{ color: "var(--ink-3)" }}>{l}</dt><dd className="min-w-0 break-words font-semibold">{x}</dd></div>
              ))}
          </dl>
        )}
      </div>

      <div role="tablist" className="grid grid-cols-2 gap-1 rounded-[var(--radius)] p-1" style={{ background: "var(--surface-3)" }}>
        {([["jobs", `Jobs (${jobs.length})`], ["quotes", `Quotations (${quotes.length})`]] as const).map(([k, l]) => (
          <button key={k} role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className="rounded-[8px] py-2 text-sm font-bold"
            style={tab === k ? { background: "var(--surface)" } : { color: "var(--ink-3)" }}>{l}</button>
        ))}
      </div>

      {err && <p className="card p-4 text-sm" style={{ color: "var(--bad)" }}>{err}</p>}
      {!rows && !err && <p className="text-center text-sm" style={{ color: "var(--ink-3)" }}>Loading…</p>}

      {rows && tab === "jobs" && (jobs.length ? jobs.map((j) => (
        <div key={j.id} className="card p-4">
          <div className="flex items-baseline justify-between gap-2">
            <span className="min-w-0 truncate text-[15px] font-bold">{j.customer || j.title || "Job"}</span>
            <span className="shrink-0 text-xs tabnum" style={{ color: "var(--ink-3)" }}>{day(j.updated)}</span>
          </div>
          <div className="text-xs tabnum" style={{ color: "var(--ink-3)" }}>
            {(j.items ?? []).reduce((a, it) => a + (it.qty || 1), 0)} pcs{j.sqft ? ` · ${Math.round(j.sqft)} sq ft` : ""}
          </div>
          <ul className="mt-2 flex flex-col gap-1 text-sm">
            {(j.items ?? []).map((it) => (
              <li key={it.id} className="flex justify-between gap-2 tabnum">
                <span>{[sysName(it.system), TYPE[it.type] ?? it.type].filter(Boolean).join(" ")}</span>
                <span>{formatFtIn(it.width)} × {formatFtIn(it.height)}{it.qty > 1 ? ` × ${it.qty}` : ""}</span>
              </li>
            ))}
          </ul>
        </div>
      )) : <p className="card p-4 text-sm" style={{ color: "var(--ink-3)" }}>No jobs saved online yet.</p>)}

      {rows && tab === "quotes" && (quotes.length ? quotes.map((q) => {
        const items: QuickItem[] = q.items ?? [];
        const t = quoteTotals({
          ...quickPricing(items, defaults.rates ?? {}), extras: q.job?.extras ?? [], discount: q.job?.discount ?? { kind: "₹", value: 0 }, gst: gstOf(q.job, defaults),
        });
        return (
          <div key={q.id} className="card p-4">
            <div className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 truncate text-[15px] font-bold">{q.job?.customer || "No name"}</span>
              <span className="shrink-0 text-base font-extrabold tabnum">{t.missing.length ? "—" : inr(t.grand)}</span>
            </div>
            <div className="text-xs tabnum" style={{ color: "var(--ink-3)" }}>
              {q.job?.no} · {day(q.updated)}{q.job?.phone ? ` · ${q.job.phone}` : ""}{q.job?.site ? ` · ${q.job.site}` : ""}
            </div>
            <ul className="mt-2 flex flex-col gap-1 text-sm">
              {items.map((it, i) => (
                <li key={it.id} className="flex justify-between gap-2 tabnum">
                  <span>{quickKind(it)}{it.tracks ? ` · ${it.tracks} track` : ""}</span>
                  <span>{it.unit === "rft" ? `${formatFtIn(it.w)} long` : it.w && it.h ? `${formatFtIn(it.w)} × ${formatFtIn(it.h)}` : ""}{it.qty > 1 ? ` × ${it.qty}` : ""}{t.lines[i]?.rate ? ` · ₹${t.lines[i].rate}/${unitShort(it.unit)}` : ""}</span>
                </li>
              ))}
            </ul>
          </div>
        );
      }) : <p className="card p-4 text-sm" style={{ color: "var(--ink-3)" }}>No quotations saved online yet.</p>)}
    </div>
  );
}
