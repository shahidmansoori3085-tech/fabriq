"use client";
/**
 * Mobile number → 6-digit SMS code → in. The code box is ready for the phone to
 * fill it from the SMS (Android and iPhone offer it above the keyboard), and the
 * login goes through by itself at the sixth digit. Used by the login screen
 * (components/login-gate.tsx) and /admin; the lg-* styles are in app/globals.css.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { sendCode, confirmCode, LoginError } from "@/lib/cloud/firebase";
import { cleanMobile } from "@/lib/cloud/mobile";
import { markNews } from "@/lib/track";

/**
 * A code on its way. The person leaves for the SMS app to read it, and many phones load this page
 * again on the way back (little memory): it must open on the code boxes, not ask for the number
 * and send another code (founder 2026-12-27: three people gave up there in one afternoon).
 */
const WAITING = "fabriq.login.code";
const VALID_MS = 10 * 60 * 1000;
interface Waiting { mobile: string; sent: string; at: number }
function waiting(): Waiting | null {
  try {
    const w = JSON.parse(localStorage.getItem(WAITING) ?? "null") as Waiting | null;
    return w?.sent && Date.now() - w.at < VALID_MS ? w : null;
  } catch { return null; }
}
function keepWaiting(w: Omit<Waiting, "at"> | null) {
  try { if (w) localStorage.setItem(WAITING, JSON.stringify({ ...w, at: Date.now() })); else localStorage.removeItem(WAITING); } catch { /* storage blocked: as before */ }
}
/** seconds until "Send code again" */
function againIn(w: Waiting | null): number {
  return w ? Math.max(0, 30 - Math.round((Date.now() - w.at) / 1000)) : 0;
}
export const codeOnItsWay = () => !!waiting();

const spaced = (d: string) => (d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d);

export function PhoneLogin({ onIn, onPass, onSent, foot }: {
  onSent?: () => void;
  onIn: (mobile: string) => void;
  /** offered only when SMS login itself is failing (not for a wrong code) */
  onPass?: () => void;
  foot?: ReactNode;
}) {
  const [was] = useState(waiting);
  const [num, setNum] = useState(was?.mobile ?? "");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState<string | null>(was?.sent ?? null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<{ text: string; service: boolean } | null>(null);
  const [wait, setWait] = useState(() => againIn(was));
  /** where Firebase's invisible bot check sits: always on the page, whatever the step */
  const bot = useRef<HTMLDivElement>(null);
  const mobile = cleanMobile(num);

  // the "send again" countdown
  useEffect(() => {
    if (!wait) return;
    const t = window.setTimeout(() => setWait((w) => w - 1), 1000);
    return () => window.clearTimeout(t);
  }, [wait]);

  const fail = (e: unknown) => {
    const service = e instanceof LoginError && e.service;
    if (service) markNews("login", "failed");
    setErr({ text: (e as Error).message, service });
  };
  const send = async () => {
    if (!mobile || busy) return;
    setBusy(true); setErr(null);
    try { const id = await sendCode(mobile, bot.current!); keepWaiting({ mobile, sent: id }); setSent(id); setCode(""); setWait(30); markNews("login", "sent"); onSent?.(); }
    catch (e) { fail(e); }
    finally { setBusy(false); }
  };
  const check = async (c: string) => {
    if (!sent || c.length !== 6 || busy) return;
    setBusy(true); setErr(null);
    try { await confirmCode(sent, c); keepWaiting(null); markNews("login", "in"); onIn(mobile ?? ""); }
    catch (e) { fail(e); setCode(""); }
    finally { setBusy(false); }
  };

  return (
    <div>
      <div ref={bot} />
      {!sent ? (
        <form key="n" className="lg-in" onSubmit={(e) => { e.preventDefault(); void send(); }}>
          <h1 className="text-[27px] font-extrabold leading-tight tracking-tight max-[359px]:text-[24px]">Enter mobile number</h1>
          <p className="mt-1.5 text-[15px]" style={{ color: "var(--ink-3)" }}>You will get a 6-digit code by SMS.</p>
          <label className="lg-num-box mt-6 flex h-[64px] items-center rounded-2xl bg-white px-4">
            <span className="border-r pr-3 text-[20px] font-bold" style={{ color: "var(--ink-2)", borderColor: "var(--line)" }}>+91</span>
            <input value={spaced(num)} onChange={(e) => {
              // a pasted or autofilled number may carry +91 or a 0 in front
              const raw = e.target.value.replace(/\D/g, "");
              setNum((cleanMobile(raw) ?? raw).slice(0, 10)); setErr(null);
            }}
              type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="98765 43210" aria-label="Mobile number"
              className="min-w-0 flex-1 bg-transparent pl-3 text-[22px] font-bold tracking-wide tabnum outline-none placeholder:font-medium placeholder:text-[#b6bcc6]" />
          </label>
          {num.length === 10 && !mobile && <p className="mt-2 text-sm font-semibold" style={{ color: "var(--bad)" }}>Check the number: it starts with 6, 7, 8 or 9.</p>}
          <button type="submit" disabled={!mobile || busy} className="lg-btn mt-4">
            {busy ? <><span aria-hidden className="lg-spin inline-block h-[18px] w-[18px] rounded-full border-2 border-white/35 border-t-white" /> Sending code</> : "Get code"}
          </button>
        </form>
      ) : (
        <div key="c" className="lg-in">
          <h1 className="text-[27px] font-extrabold leading-tight tracking-tight max-[359px]:text-[24px]">Enter 6-digit code</h1>
          <p className="mt-1.5 text-[15px]" style={{ color: "var(--ink-3)" }}>
            Sent to <b className="tabnum" style={{ color: "var(--ink)" }}>+91 {spaced(mobile ?? "")}</b>
            <button type="button" className="-my-2 ml-1 px-2 py-2 font-bold" style={{ color: "var(--accent)" }} onClick={() => { keepWaiting(null); setSent(null); setErr(null); }}>Change</button>
          </p>
          {/* one real field over six boxes, so the phone can fill the whole code from the SMS */}
          <div className={`relative mt-6 ${err ? "lg-no" : ""}`}>
            <div aria-hidden className="grid grid-cols-6 gap-2">
              {Array.from({ length: 6 }, (_, i) => (
                <span key={i} className="grid h-[60px] place-items-center rounded-2xl border-[1.5px] text-[26px] font-extrabold tabnum"
                  style={{ borderColor: err ? "var(--bad)" : i === code.length && !busy ? "var(--ink)" : code[i] ? "#aeb5c0" : "#dfe3e9" }}>{code[i] ?? ""}</span>
              ))}
            </div>
            <input value={code} autoFocus onChange={(e) => { const c = e.target.value.replace(/\D/g, "").slice(0, 6); setCode(c); setErr(null); void check(c); }}
              inputMode="numeric" autoComplete="one-time-code" aria-label="SMS code"
              className="absolute inset-0 h-full w-full cursor-text bg-transparent text-[16px] text-transparent caret-transparent opacity-0 outline-none" />
          </div>
          {err && <p role="alert" className="mt-3 text-center text-sm font-semibold" style={{ color: "var(--bad)" }}>{err.text}</p>}
          <div className="mt-4 flex h-11 items-center justify-center text-[15px]" style={{ color: "var(--ink-3)" }}>
            {busy ? "Checking…"
              : wait > 0 ? <span className="tabnum">Send again in {wait}s</span>
              : <button type="button" onClick={() => void send()} className="h-11 px-4 font-bold" style={{ color: "var(--accent)" }}>Send code again</button>}
          </div>
        </div>
      )}
      {err && !sent && <p role="alert" className="mt-3 text-center text-sm font-semibold" style={{ color: "var(--bad)" }}>{err.text}</p>}
      {err?.service && onPass && (
        <button type="button" onClick={onPass} className="mt-1 h-11 w-full text-[15px] font-bold" style={{ color: "var(--ink-2)" }}>Continue for now →</button>
      )}
      {!sent && foot}
      {/* Google asks for this line where its badge is hidden (app/globals.css) */}
      {!sent && (
        <p className="mt-3 text-center text-[11px]" style={{ color: "var(--ink-3)" }}>
          Protected by reCAPTCHA · Google <a href="https://policies.google.com/privacy" target="_blank" rel="noopener noreferrer" className="underline">Privacy</a> and <a href="https://policies.google.com/terms" target="_blank" rel="noopener noreferrer" className="underline">Terms</a>
        </p>
      )}
    </div>
  );
}
