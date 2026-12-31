"use client";
/**
 * The account, in Settings: who is logged in, save now, log out, delete my data —
 * and the background sync. Logging in itself is a screen of its own before the
 * app (components/login-gate.tsx). Shown only when login is set up for this app.
 */
import { useEffect, useState } from "react";
import { cloudOn } from "@/lib/cloud/client";
import { signOut, currentUser, myShop, syncNow, deleteMyData, type ShopRow } from "@/lib/cloud/run";
import { loadCloudLocal, setIn } from "@/lib/cloud/local";

export function CloudCard() {
  const [who, setWho] = useState<{ mobile: string; shop: ShopRow | null } | "out" | null>(null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  useEffect(() => {
    if (!cloudOn()) return;
    void (async () => {
      const u = await currentUser();
      if (!u) return setWho("out");
      setWho({ mobile: u.email, shop: null });
      setWho({ mobile: u.email, shop: await myShop() });
    })().catch(() => { /* no internet: the number alone */ });
  }, []);
  if (!cloudOn() || !who) return null;

  const run = async (f: () => Promise<void>) => { setBusy(true); setMsg(""); try { await f(); } catch (e) { setMsg((e as Error).message || "Could not reach the internet. Try again."); } finally { setBusy(false); } };
  // clearing the mark brings the login screen back
  const toLogin = () => { setIn(false); window.location.assign("/"); };

  if (who === "out") return (
    <div className="card mt-5 p-4">
      <div className="text-sm font-bold">Not logged in</div>
      <p className="mt-1 text-xs" style={{ color: "var(--ink-3)" }}>Log in to keep your jobs safe online and see them on any phone.</p>
      <button className="btn-primary mt-3 w-full py-3" onClick={toLogin}>Log in</button>
    </div>
  );

  const last = loadCloudLocal().lastSync;
  // eslint-disable-next-line react-hooks/purity -- only whether it is a day old
  const old = !!last && Date.now() - last > 86_400_000;
  const s = who.shop;
  return (
    <div className="card mt-5 p-4">
      <div className="flex items-center gap-3">
        <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-lg font-extrabold text-white" style={{ background: "var(--ink)" }}>{(s?.person || s?.name || "F").slice(0, 1).toUpperCase()}</span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-bold">{s?.person || "Logged in"}</span>
          <span className="block truncate text-xs tabnum" style={{ color: "var(--ink-3)" }}>{["+91 " + who.mobile, s?.city].filter(Boolean).join(" · ")}</span>
        </span>
      </div>
      {/* the day too, and in red when it is an old one: "4:30 pm" looked like today's */}
      <p className="mt-3 text-xs" style={{ color: !last || old ? "var(--bad)" : "var(--good)" }}>
        {!last ? "Not saved online yet. Tap Save now." : `${old ? "Last saved online" : "Saved online"} · ${new Date(last).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "numeric", minute: "2-digit" })}${old ? ". Check the internet and tap Save now." : ""}`}
      </p>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <button className="btn-ghost py-2.5 text-sm" disabled={busy} onClick={() => run(async () => { const r = await syncNow(); setMsg(r.applied ? "Updated from your other phone." : "Everything is saved."); if (r.applied) window.location.reload(); })}>Save now</button>
        <button className="btn-ghost py-2.5 text-sm" disabled={busy} onClick={() => {
          if (!window.confirm("Log out?\n\nYour work is saved online. Log in with the same number to get it back.")) return;
          void run(async () => { await signOut(); window.location.assign("/"); });
        }}>Log out</button>
      </div>
      {/* the shop's right to have its data removed (privacy page) */}
      <div className="mt-3 flex items-center justify-between gap-2 text-xs">
        <a href="/privacy" className="underline" style={{ color: "var(--ink-3)" }}>Privacy</a>
        <button type="button" className="font-semibold underline" style={{ color: "var(--bad)" }} disabled={busy}
          onClick={() => {
            if (!window.confirm("Delete your details, jobs and login from FabriQ online?\n\nThis cannot be undone. What is on this phone stays.")) return;
            void run(async () => { await deleteMyData(); window.location.assign("/"); });
          }}>Delete my data</button>
      </div>
      {msg && <p className="mt-2 text-xs" style={{ color: "var(--ink-2)" }}>{msg}</p>}
    </div>
  );
}

/** Keeps the phone in step with the cloud: on open, every minute, and when the app goes to the background. */
export function CloudAutoSync() {
  useEffect(() => {
    if (!cloudOn()) return;
    let stop = false;
    const go = async (reloadOnChange: boolean) => {
      if (stop || !navigator.onLine) return;
      try {
        if (!(await currentUser()) || !(await myShop())) return;
        const r = await syncNow();
        // something came from another phone: show it (the screens read storage when they open)
        if (reloadOnChange && r.applied) window.location.reload();
      } catch { /* offline or not set up — try again later */ }
    };
    void go(true);
    const t = window.setInterval(() => void go(false), 60_000);
    const hide = () => { if (document.visibilityState === "hidden") void go(false); };
    document.addEventListener("visibilitychange", hide);
    window.addEventListener("online", () => void go(false));
    return () => { stop = true; window.clearInterval(t); document.removeEventListener("visibilitychange", hide); };
  }, []);
  return null;
}
