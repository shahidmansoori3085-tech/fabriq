"use client";
/**
 * Save online: login with the mobile number (SMS code), the shop's
 * details once (name, mobile, address), then the phone syncs by itself. Shown
 * only when cloud save is set up for this app; otherwise the app stays
 * phone-only as before.
 */
import { useEffect, useState } from "react";
import { cloudOn } from "@/lib/cloud/client";
import { signOut, currentUser, myShop, createShop, syncNow, deleteMyData, type ShopDetails } from "@/lib/cloud/run";
import { sendCode, confirmCode } from "@/lib/cloud/firebase";
import type { ConfirmationResult } from "firebase/auth";
import { loadCloudLocal } from "@/lib/cloud/local";
import { loadShop, saveShop, type ShopProfile } from "@/lib/shop";
import { markNews } from "@/lib/track";
import { Sheet } from "@/components/studio-ui";
import { cleanMobile } from "@/lib/cloud/mobile";

type View =
  | { kind: "loading" }
  | { kind: "out" }
  | { kind: "retry" }
  | { kind: "details"; email: string }
  | { kind: "in"; email: string; shop: string };

/** The home screen's way in: login with the mobile number. Gone once the shop is saved online. */
export function CloudInvite() {
  const [show, setShow] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!cloudOn()) return;
    void (async () => {
      const u = await currentUser();
      setShow(!u || !(await myShop()));
    })().catch(() => { /* offline: nothing to offer now */ });
  }, []);
  if (!show) return null;
  return (
    <>
      <button type="button" onClick={() => { markNews("login", "try"); setOpen(true); }} className="card flex w-full items-center gap-3 px-4 py-3 text-left">
        <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><rect x="7" y="2.5" width="10" height="19" rx="2.2" /><path d="M10 12.2l1.6 1.6 2.9-3.2M11 18.6h2" /></svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-bold">Login with mobile number</span>
          <span className="block text-xs" style={{ color: "var(--ink-3)" }}>Your jobs stay safe, on any phone. Free.</span>
        </span>
        <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--ink-3)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
      </button>
      {open && (
        <Sheet title="Login" onClose={() => setOpen(false)}>
          <CloudCard bare onShop={() => {
            setShow(false); setOpen(false);
            // closing the sheet steps the history back, which cancels a reload asked for at the same moment
            window.setTimeout(() => window.location.reload(), 500);
          }} />
        </Sheet>
      )}
    </>
  );
}

/** `onShop`: the shop just got saved online or came from it — the screen around takes its details. */
export function CloudCard({ bare, onShop }: { bare?: boolean; onShop?: (s: ShopProfile) => void }) {
  const [v, setV] = useState<View>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState("");
  const [d, setD] = useState<ShopDetails>(() => { const s = loadShop(); return { name: s.name ?? "", mobile: s.phone ?? "", address: s.address ?? "" }; });

  const refresh = async () => {
    const u = await currentUser();
    if (!u) return setV({ kind: "out" });
    const s = await myShop();
    // a login that already has a shop (another phone): bring its work here now
    if (s && !loadCloudLocal().shopId) {
      const r = await syncNow();
      if (onShop) onShop(loadShop()); else if (r.applied) window.location.reload();
    }
    setV(s ? { kind: "in", email: u.email, shop: s.name } : { kind: "details", email: u.email });
  };
  // the login lives outside React (browser storage): read it once after mounting
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { if (cloudOn()) void refresh().catch((e) => { setMsg((e as Error).message); setV({ kind: "retry" }); }); }, []);
  if (!cloudOn()) return null;

  const last = loadCloudLocal().lastSync;
  const run = async (f: () => Promise<void>) => { setBusy(true); setMsg(""); try { await f(); } catch (e) { setMsg((e as Error).message || "Could not reach the internet. Try again."); } finally { setBusy(false); } };

  return (
    <div className={bare ? "" : "card mt-5 p-3"}>
      {!bare && <div className="text-sm font-bold">Save online</div>}
      {v.kind === "loading" && <p className="mt-1 text-xs" style={{ color: "var(--ink-3)" }}>Checking…</p>}

      {v.kind === "retry" && (
        <button className="btn-ghost mt-3 w-full py-2.5 text-sm" disabled={busy} onClick={() => run(refresh)}>Try again</button>
      )}

      {v.kind === "out" && (
        <>
          <p className="mt-1 text-xs" style={{ color: "var(--ink-3)" }}>Your jobs, systems and sections on any phone, and safe if this phone is lost. Free.</p>
          <PhoneLogin onIn={(mobile) => { setD((p) => ({ ...p, mobile: p.mobile || mobile })); void run(refresh).then(() => setV((p) => (p.kind === "out" ? { kind: "retry" } : p))); }} />
        </>
      )}

      {v.kind === "details" && (
        <>
          <p className="mt-1 text-xs" style={{ color: "var(--ink-3)" }}>Logged in as {v.email}. Your shop details, once:</p>
          <div className="mt-3 flex flex-col gap-2">
            <input className="dim-input w-full px-3 py-2.5 text-base" placeholder="Shop name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} />
            <input className="dim-input w-full px-3 py-2.5 text-base" placeholder="Address, city" autoComplete="street-address" value={d.address} onChange={(e) => setD({ ...d, address: e.target.value })} />
          </div>
          <button className="btn-primary mt-3 w-full py-3" disabled={busy || !d.name.trim()}
            onClick={() => run(async () => {
              // the number just checked by SMS; the one typed for the PDFs stays as it is
              const mobile = cleanMobile(v.email) ?? cleanMobile(d.mobile) ?? "";
              await createShop({ name: d.name.trim(), mobile, address: d.address.trim() });
              saveShop({ ...loadShop(), name: d.name.trim(), phone: d.mobile.trim() || mobile, address: d.address.trim() });
              await syncNow();
              await refresh();
              onShop?.(loadShop());
            })}>Save and start</button>
        </>
      )}

      {v.kind === "in" && (
        <>
          <p className="mt-1 text-xs" style={{ color: "var(--good)" }}>
            Saved online · {v.shop || v.email}{last ? ` · ${new Date(last).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" })}` : ""}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button className="btn-ghost py-2.5 text-sm" disabled={busy} onClick={() => run(async () => { const r = await syncNow(); setMsg(r.applied ? "Updated from your other phone." : "Everything is saved."); if (r.applied) window.location.reload(); })}>Save now</button>
            <button className="btn-ghost py-2.5 text-sm" disabled={busy} onClick={() => run(async () => { await signOut(); await refresh(); })}>Log out</button>
          </div>
          {/* the shop's right to have its data removed (privacy page, point 7) */}
          <div className="mt-3 flex items-center justify-between gap-2 text-xs">
            <a href="/privacy" className="underline" style={{ color: "var(--ink-3)" }}>Privacy</a>
            <button type="button" className="font-semibold underline" style={{ color: "var(--bad)" }} disabled={busy}
              onClick={() => {
                if (!window.confirm("Delete your shop, jobs and login from online save?\n\nThis cannot be undone. What is on this phone stays.")) return;
                void run(async () => { await deleteMyData(); setMsg("Your online data is deleted."); await refresh(); });
              }}>Delete my data</button>
          </div>
        </>
      )}
      {msg && <p className="mt-2 text-xs" style={{ color: "var(--ink-2)" }}>{msg}</p>}
    </div>
  );
}

/**
 * Mobile number → 6-digit SMS code → in. The code box is ready for the phone to
 * fill it from the SMS (Android shows it above the keyboard, iPhone too), and the
 * login goes through by itself at the sixth digit.
 */
export function PhoneLogin({ onIn }: { onIn: (mobile: string) => void }) {
  const [num, setNum] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<ConfirmationResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [wait, setWait] = useState(0);
  const mobile = cleanMobile(num);

  // the "send again" countdown
  useEffect(() => {
    if (!wait) return;
    const t = window.setTimeout(() => setWait((w) => w - 1), 1000);
    return () => window.clearTimeout(t);
  }, [wait]);

  const send = async () => {
    if (!mobile || busy) return;
    setBusy(true); setErr("");
    try { setSent(await sendCode(mobile, "fabriq-send-code")); setCode(""); setWait(30); markNews("login", "sent"); }
    catch (e) { markNews("login", "failed"); setErr((e as Error).message); }
    finally { setBusy(false); }
  };
  const check = async (c: string) => {
    if (!sent || c.length !== 6 || busy) return;
    setBusy(true); setErr("");
    try { await confirmCode(sent, c); markNews("login", "in"); onIn(mobile ?? ""); }
    catch (e) { setErr((e as Error).message); setCode(""); }
    finally { setBusy(false); }
  };

  return (
    <div className="mt-3">
      {!sent ? (
        <>
          <label className="text-xs font-semibold" style={{ color: "var(--ink-3)" }}>Mobile number</label>
          <div className="mt-1 flex items-center gap-2">
            <span className="dim-input px-3 py-2.5 text-base font-semibold" style={{ color: "var(--ink-2)" }}>+91</span>
            <input value={num} onChange={(e) => setNum(e.target.value.replace(/[^\d ]/g, "").slice(0, 12))}
              onKeyDown={(e) => { if (e.key === "Enter") void send(); }}
              inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210" aria-label="Mobile number"
              className="dim-input min-w-0 flex-1 px-3 py-2.5 text-lg font-semibold tabnum tracking-wide" />
          </div>
          <button id="fabriq-send-code" type="button" disabled={!mobile || busy} onClick={() => void send()} className="btn-primary mt-3 w-full py-3 disabled:opacity-50">
            {busy ? "Sending…" : "Send code"}
          </button>
          <p className="mt-2 text-center text-[11px] leading-snug" style={{ color: "var(--ink-3)" }}>
            Your number is used only for login. We never share it. <a href="/privacy" className="font-semibold underline">Privacy</a>
          </p>
        </>
      ) : (
        <>
          <p className="text-sm">Code sent to <b className="tabnum">+91 {mobile}</b>
            <button type="button" className="ml-2 text-xs font-semibold underline" style={{ color: "var(--accent)" }} onClick={() => { setSent(null); setErr(""); }}>Change</button>
          </p>
          <input value={code} autoFocus onChange={(e) => { const c = e.target.value.replace(/\D/g, "").slice(0, 6); setCode(c); void check(c); }}
            inputMode="numeric" autoComplete="one-time-code" placeholder="6-digit code" aria-label="SMS code"
            className="dim-input mt-2 w-full px-3 py-3 text-center text-2xl font-bold tabnum tracking-[0.4em]" />
          <button type="button" disabled={code.length !== 6 || busy} onClick={() => void check(code)} className="btn-primary mt-3 w-full py-3 disabled:opacity-50">
            {busy ? "Checking…" : "Log in"}
          </button>
          <button id="fabriq-send-code" type="button" disabled={wait > 0 || busy} onClick={() => void send()} className="btn-ghost mt-2 w-full py-2 text-sm disabled:opacity-60">
            {wait > 0 ? `Send again in ${wait}s` : "Send code again"}
          </button>
        </>
      )}
      {err && <p className="mt-2 text-xs font-semibold" style={{ color: "var(--bad)" }}>{err}</p>}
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
