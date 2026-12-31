"use client";

/**
 * "Download" — puts FabriQ on the phone's home screen (founder 2026-12-31: "Download",
 * the word shops use; one or two taps; something they trust).
 *
 *  - Android Chrome: Download → the phone's own Install dialog. Two taps, no page of ours between.
 *    Chrome gets its dialog ready a moment after the page opens: a quick tap waits for it.
 *  - Instagram and an Android phone's own browser cannot install: Download goes straight to
 *    Chrome, which opens on one Download button.
 *  - iPhone has no such dialog: the only way is Share → Add to Home Screen, shown in pictures.
 *  - Then it says it is done and where to find it. In the installed app the button is gone.
 */
import { useEffect, useRef, useState } from "react";
import { OpenInChromeSheet, openJob, useInApp } from "@/components/open-in-browser";
import { chromeLink, isAndroid, isOtherAndroidBrowser, takeInstallAsk } from "@/lib/inapp";
import { useBackClose } from "@/components/studio-ui";

interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

// The browser can fire its install event before React has drawn the page, so
// it is caught as soon as this file loads, not when the button mounts.
let saved: InstallPromptEvent | null = null;
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    saved = e as InstallPromptEvent;
    window.dispatchEvent(new Event("fabriq-installable"));
  });
}

/** Chrome's dialog, now or within a few seconds (a tap stays good for about five). */
const installable = (ms: number) => new Promise<InstallPromptEvent | null>((done) => {
  if (saved) { done(saved); return; }
  const ok = () => { window.clearTimeout(t); window.removeEventListener("fabriq-installable", ok); done(saved); };
  const t = window.setTimeout(ok, ms);
  window.addEventListener("fabriq-installable", ok);
});

const isStandalone = () =>
  window.matchMedia("(display-mode: standalone)").matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true;

const isIOS = () =>
  /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

export function InstallButton() {
  /** null until mounted — the server can't know, so nothing renders there. */
  const [show, setShow] = useState<boolean | null>(null);
  const [help, setHelp] = useState<"ios" | "samsung" | "other" | "inapp" | "ready" | "done" | null>(null);
  const [busy, setBusy] = useState(false);
  /** sent here to download: if this still is not Chrome, there is none on the phone */
  const sentOn = useRef(false);
  const inApp = useInApp();

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShow(!isStandalone());
    // Sent here by another browser's Install button: offer it straight away
    // (the install dialog itself needs a tap, the browser insists on it)
    if (takeInstallAsk() && !isStandalone()) { sentOn.current = true; setHelp("ready"); }
    const onInstalled = () => { saved = null; setHelp("done"); };
    window.addEventListener("appinstalled", onInstalled);
    return () => window.removeEventListener("appinstalled", onInstalled);
  }, []);

  if (!show) return null;

  const install = async () => {
    if (busy) return;
    const other = isOtherAndroidBrowser();
    if (!saved && isAndroid() && (inApp || other) && !sentOn.current) {
      window.location.href = chromeLink(openJob(), { install: true });
      return;
    }
    if (!saved && isAndroid() && !inApp && !other) { setBusy(true); await installable(3500); setBusy(false); }
    if (saved) {
      const ev = saved;
      saved = null; // a prompt can only be shown once
      try {
        await ev.prompt();
        if ((await ev.userChoice).outcome === "accepted") setHelp("done"); else setHelp(null);
        return;
      } catch { /* the browser wants a fresh tap: show the way by its menu */ }
    }
    setHelp(inApp ? "inapp" : isIOS() ? "ios" : /SamsungBrowser/.test(navigator.userAgent) ? "samsung" : "other");
  };

  const close = () => { if (help === "done") setShow(false); setHelp(null); };
  return (
    <>
      {/* one entry for whichever sheet is open: "Download" turning into "It is on your phone" keeps it */}
      {help && help !== "inapp" && <BackCloses onClose={close} />}
      <button onClick={() => void install()} aria-label="Download the app" aria-busy={busy}
        className="flex h-9 items-center gap-1.5 rounded-[var(--radius)] px-3 text-sm font-bold"
        style={{ background: "var(--accent-soft)", color: "var(--accent)", border: "1.5px solid var(--accent)" }}>
        <PhoneDownIcon />
        {busy ? "Opening…" : "Download"}
      </button>
      {help === "inapp" && inApp
        ? <OpenInChromeSheet app={inApp} what="Downloading the app" onClose={() => setHelp(null)} />
        : help === "ready" ? <ReadySheet busy={busy} onInstall={() => void install()} onClose={close} />
        : help === "done" ? <DoneSheet onClose={close} />
        : help && help !== "inapp" && <InstallHelp kind={help} onClose={close} />}
    </>
  );
}

/** The phone's Back closes the sheet, not the page under it. */
function BackCloses({ onClose }: { onClose: () => void }) { useBackClose(onClose); return null; }

/** The sheet's frame: icon, title, one line under it. */
function Sheet({ title, sub, onClose, children }: { title: string; sub: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-t-2xl p-5 sm:rounded-2xl"
        style={{ background: "var(--surface)", paddingBottom: "calc(20px + env(safe-area-inset-bottom))" }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- a 48px icon in a sheet */}
          <img src="/icons/icon-192.png" alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl" />
          <div className="min-w-0">
            <h2 className="text-lg font-bold">{title}</h2>
            <p className="text-sm" style={{ color: "var(--ink-2)" }}>{sub}</p>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Arrived in Chrome to download: the one tap the browser needs before its dialog. */
function ReadySheet({ busy, onInstall, onClose }: { busy: boolean; onInstall: () => void; onClose: () => void }) {
  return (
    <Sheet title="Download FabriQ" sub="fabriqapp.in" onClose={onClose}>
      <ul className="mt-4 flex flex-col gap-2 text-[15px]">
        {["Opens from your home screen", "Works without internet", "Remove it any time, like any app"].map((t) => (
          <li key={t} className="flex items-center gap-2.5"><span aria-hidden className="font-bold" style={{ color: "var(--good)" }}>✓</span>{t}</li>
        ))}
      </ul>
      <button onClick={onInstall} disabled={busy} className="btn-primary mt-5 flex w-full items-center justify-center gap-2 py-3.5 text-base">
        <PhoneDownIcon />
        {busy ? "Opening…" : "Download"}
      </button>
      <p className="mt-2 text-center text-xs" style={{ color: "var(--ink-3)" }}>Then tap <b>Install</b> in the phone&apos;s own box</p>
      <button onClick={onClose} className="mt-1 w-full py-2.5 text-sm font-semibold" style={{ color: "var(--ink-3)" }}>Not now</button>
    </Sheet>
  );
}

/** It worked: said plainly, with the icon to look for. */
function DoneSheet({ onClose }: { onClose: () => void }) {
  return (
    <Sheet title="FabriQ is on your phone" sub="Look for this icon on your home screen. It can take a few seconds." onClose={onClose}>
      <button onClick={onClose} className="btn-primary mt-5 w-full py-3.5">OK</button>
    </Sheet>
  );
}

/** Step-by-step, with the same icons the browser shows. */
function InstallHelp({ kind, onClose }: { kind: "ios" | "samsung" | "other"; onClose: () => void }) {
  const steps: [React.ReactNode, React.ReactNode][] = kind === "ios"
    ? [
        [<ShareIcon key="s" />, /CriOS/.test(navigator.userAgent)
          ? <>Tap the <b>Share</b> button at the top right, next to the address.</>
          : <>Tap the <b>Share</b> button in Safari&apos;s bottom bar.</>],
        [<PlusSquareIcon key="p" />, <>Scroll down and tap <b>Add to Home Screen</b>.</>],
        [<span key="a" className="text-sm font-bold" style={{ color: "var(--glass)" }}>Add</span>, <>Tap <b>Add</b> at the top right.</>],
      ]
    : kind === "samsung"
    ? [
        [<span key="m" className="text-xl font-bold leading-none">≡</span>, <>Tap the <b>menu</b> (≡) at the bottom right.</>],
        [<PlusSquareIcon key="p" />, <>Tap <b>Add page to</b>, then <b>Home screen</b>.</>],
        [<span key="c" className="text-sm font-bold" style={{ color: "var(--glass)" }}>Add</span>, <>Confirm with <b>Add</b>.</>],
      ]
    : [
        [<span key="m" className="text-xl font-bold leading-none">⋮</span>, <>Tap the <b>menu</b> (⋮) at the top right. Opened from WhatsApp? Tap <b>Open in Chrome</b> first.</>],
        [<PhoneDownIcon key="i" dark />, <>Tap <b>Install app</b> or <b>Add to Home screen</b>.</>],
        [<span key="c" className="text-sm font-bold" style={{ color: "var(--glass)" }}>Install</span>, <>Confirm with <b>Install</b>.</>],
      ];
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-t-2xl p-5 sm:rounded-2xl"
        style={{ background: "var(--surface)", paddingBottom: "calc(20px + env(safe-area-inset-bottom))" }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element -- a 48px icon in a sheet */}
          <img src="/icons/icon-192.png" alt="" width={48} height={48} className="h-12 w-12 shrink-0 rounded-xl" />
          <div className="min-w-0">
            <h2 className="text-lg font-bold">Put FabriQ on your phone</h2>
            <p className="text-sm" style={{ color: "var(--ink-2)" }}>
              Opens from your home screen like an app, and works without internet.
            </p>
          </div>
        </div>
        <ol className="mt-4 flex flex-col gap-2">
          {steps.map(([icon, text], i) => (
            <li key={i} className="flex items-center gap-3 rounded-xl px-3 py-2.5" style={{ background: "var(--surface-2)" }}>
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-bold text-white"
                style={{ background: "var(--ink)" }}>{i + 1}</span>
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg"
                style={{ background: "var(--surface)", border: "1px solid var(--line)" }}>{icon}</span>
              <span className="text-sm">{text}</span>
            </li>
          ))}
        </ol>
        <button onClick={onClose} className="btn-primary mt-5 w-full py-3.5">Got it</button>
      </div>
    </div>
  );
}

function PhoneDownIcon({ dark }: { dark?: boolean }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={dark ? "var(--ink)" : "currentColor"}
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="6" y="2" width="12" height="20" rx="2.5" />
      <path d="M12 7v7M9 11.5l3 3 3-3M10 18.5h4" />
    </svg>
  );
}

function ShareIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--glass)" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3v12M8 7l4-4 4 4" />
      <path d="M6 11H5a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-8a1 1 0 0 0-1-1h-1" />
    </svg>
  );
}

function PlusSquareIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--ink)" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <rect x="3" y="3" width="18" height="18" rx="3" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}
