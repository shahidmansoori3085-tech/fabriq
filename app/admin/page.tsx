"use client";
/**
 * Every shop that saved online — name, mobile, city, when it joined, how much it
 * uses the app (founder 2026-11-29: "phone numbers and all details should come to
 * us"). Opens only for numbers in the database's app_admins list; the list itself
 * comes from a database function that checks that again.
 */
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { cloudOn } from "@/lib/cloud/client";
import { adminShops, currentUser, signOut, type AdminShop } from "@/lib/cloud/run";
import { PhoneLogin } from "@/components/phone-login";
import { AdminShopView } from "@/components/admin-shop";
import { sourceName } from "@/lib/track";

type View = { kind: "loading" } | { kind: "off" } | { kind: "out" } | { kind: "denied"; who: string } | { kind: "list"; shops: AdminShop[]; week: number } | { kind: "error"; msg: string };

const day = (s: string | null) => (s ? new Date(s).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "2-digit" }) : "—");

/** The whole list as a sheet Excel opens. Cells that start like a formula are kept as plain text. */
function download(shops: AdminShop[]) {
  const cell = (x: unknown) => { const t = String(x ?? ""); return `"${(/^[=+\-@\t]/.test(t) ? "'" + t : t).replace(/"/g, '""')}"`; };
  const rows = [["Name", "Firm", "City", "Mobile", "Joined", "Last used", "Jobs", "Quotations", "Came from", "Link", "First page", "First visit", "Phone", "Browser"],
    ...shops.map((s) => [s.person, s.name, s.city || s.address, s.mobile, day(s.created_at), day(s.last_active), s.jobs, s.quotes,
      ...(s.came ? [sourceName(s.came.from), s.came.link, s.came.page, day(new Date(Number(s.came.at)).toISOString()), s.came.phone, s.came.browser] : [])])];
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" }));
  a.download = `fabriq-users-${new Date().toISOString().slice(0, 10)}.csv`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export default function AdminPage() {
  const [v, setV] = useState<View>({ kind: "loading" });
  const [q, setQ] = useState("");
  /** the shop opened from the list */
  const [open, setOpen] = useState<AdminShop | null>(null);

  const load = async () => {
    if (!cloudOn()) return setV({ kind: "off" });
    try {
      const u = await currentUser();
      if (!u) return setV({ kind: "out" });
      const shops = await adminShops();
      const now = Date.now();
      setV(shops ? { kind: "list", shops, week: shops.filter((s) => now - new Date(s.created_at).getTime() < 7 * 864e5).length } : { kind: "denied", who: u.email });
    } catch (e) {
      setV({ kind: "error", msg: (e as Error).message || "Could not load." });
    }
  };
  // the login lives outside React (browser storage): read it once after mounting
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, []);

  const shown = useMemo(() => {
    if (v.kind !== "list") return [];
    const t = q.trim().toLowerCase();
    return t ? v.shops.filter((s) => `${s.person} ${s.name} ${s.mobile} ${s.address} ${s.city} ${s.came ? sourceName(s.came.from) : ""}`.toLowerCase().includes(t)) : v.shops;
  }, [v, q]);

  /** new logins by where they came from, most first */
  const sources = useMemo(() => {
    const n = new Map<string, number>();
    if (v.kind === "list") for (const s of v.shops) if (s.came) n.set(s.came.from, (n.get(s.came.from) ?? 0) + 1);
    return [...n].sort((x, y) => y[1] - x[1]);
  }, [v]);

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-16 pt-3">
      <div className="flex items-center justify-between py-1">
        <Link href="/" className="btn-ghost px-3 py-2 text-sm">← Home</Link>
        <span className="text-base font-bold">Users</span>
        {v.kind === "list" || v.kind === "denied"
          ? <button type="button" className="btn-ghost px-3 py-2 text-sm" onClick={() => void signOut().then(load).catch((e: Error) => setV({ kind: "error", msg: e.message }))}>Log out</button>
          : <span className="w-[72px]" />}
      </div>

      {v.kind === "loading" && <p className="mt-6 text-center text-sm" style={{ color: "var(--ink-3)" }}>Loading…</p>}
      {v.kind === "off" && <p className="card mt-4 p-4 text-sm">Online save is not switched on for this version of the app.</p>}
      {v.kind === "error" && <p className="card mt-4 p-4 text-sm" style={{ color: "var(--bad)" }}>{v.msg}</p>}
      {v.kind === "out" && (
        <div className="card mt-4 p-4">
          <div className="text-sm font-bold">Log in to see the list</div>
          <PhoneLogin onIn={() => void load()} />
        </div>
      )}
      {v.kind === "denied" && (
        <p className="card mt-4 p-4 text-sm">This page does not open for {v.who}.</p>
      )}

      {v.kind === "list" && open && <AdminShopView shop={open} onBack={() => setOpen(null)} />}

      {v.kind === "list" && !open && (
        <>
          <div className="mt-3 grid grid-cols-3 gap-2">
            {([
              ["Logged in", v.shops.length],
              ["Joined this week", v.week],
              ["Jobs saved", v.shops.reduce((a, s) => a + Number(s.jobs), 0)],
            ] as const).map(([l, n]) => (
              <div key={l} className="card p-3 text-center">
                <div className="text-2xl font-extrabold tabnum">{n}</div>
                <div className="text-[11px] font-semibold" style={{ color: "var(--ink-3)" }}>{l}</div>
              </div>
            ))}
          </div>
          {sources.length > 0 && (
            <div className="card mt-3 px-4 py-3">
              <div className="text-sm font-bold">Where new logins came from</div>
              <div className="text-xs" style={{ color: "var(--ink-3)" }}>Counted since January 2027</div>
              <ul className="mt-2 flex flex-col">
                {sources.map(([from, n]) => (
                  <li key={from}>
                    <button type="button" onClick={() => setQ(sourceName(from))} className="flex min-h-[40px] w-full items-center justify-between text-left text-sm">
                      <span className="font-semibold">{sourceName(from)}</span><span className="font-bold tabnum">{n}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, number, city, source"
            className="dim-input mt-3 w-full px-3 py-2.5 text-base" aria-label="Search" />
          <button type="button" onClick={() => download(v.shops)} disabled={!v.shops.length} className="btn-ghost mt-2 w-full py-2.5 text-sm">Download list (Excel)</button>
          <div className="card mt-3 overflow-hidden">
            {shown.length === 0 && <p className="p-4 text-sm" style={{ color: "var(--ink-3)" }}>Nobody yet.</p>}
            {shown.map((s, i) => (
              <div key={s.shop_id} className="flex items-center gap-3 px-4 py-3" style={i ? { borderTop: "1px solid var(--line)" } : undefined}>
                <button type="button" onClick={() => { setOpen(s); window.scrollTo({ top: 0 }); }} className="min-w-0 flex-1 text-left">
                  <span className="block truncate text-[15px] font-bold">{s.person || s.name || "Details not filled"} <span className="text-xs font-semibold" style={{ color: "var(--accent)" }}>›</span></span>
                  <span className="block truncate text-xs" style={{ color: "var(--ink-3)" }}>{[s.person ? s.name : "", s.city || s.address].filter(Boolean).join(" · ") || "Only the number"}</span>
                  <span className="block text-xs tabnum" style={{ color: "var(--ink-3)" }}>
                    {s.came ? `${sourceName(s.came.from)} · ` : ""}Joined {day(s.created_at)} · last used {day(s.last_active)} · {s.jobs} jobs · {s.quotes} quotations
                  </span>
                </button>
                {s.mobile && (
                  <span className="flex shrink-0 flex-col items-end gap-1">
                    <a href={`tel:+91${s.mobile}`} className="text-sm font-bold tabnum" style={{ color: "var(--accent)" }}>{s.mobile}</a>
                    <a href={`https://wa.me/91${s.mobile}`} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold" style={{ color: "var(--wa)" }}>WhatsApp</a>
                  </span>
                )}
              </div>
            ))}
          </div>
        </>
      )}
    </main>
  );
}
