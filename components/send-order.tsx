"use client";
/**
 * The green WhatsApp button that turns an on-screen document into a PDF and
 * hands it to WhatsApp — shared by the orders, the cutting sheet and the quotation.
 */
import { useRef, useState } from "react";
import { sharePdfToWhatsApp, whatsAppLink, type ShareResult } from "@/lib/pdf";
import { OpenInChromeSheet, useInApp } from "@/components/open-in-browser";
import { markStep } from "@/lib/track";

export function WhatsAppMark({ size = 20 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className="shrink-0">
      <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.2-.4.2-.4.7-1.3.1-.2 0-.3 0-.5l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.8 11.9 11.9 0 0 0 4.6 4c1.7.7 2.4.8 3.2.7.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3z" />
    </svg>
  );
}

/**
 * Builds the PDF and hands that same file to WhatsApp. Every outcome is told
 * truthfully: sent, cancelled (nothing said), "tap again" when the phone
 * wants a fresh tap, saved-with-a-chat-link on desktop, or failed.
 */
export function SendOrder({ label, sub, filename, text, build, compact, onSent, stamp }: {
  label: string; sub: string; filename: string; text: string; build: (tell: (percent: number) => void) => Blob | Promise<Blob>;
  /** a small green button beside a list's title */
  compact?: boolean;
  /** told once the PDF has left the phone (shared, or saved to attach) */
  onSent?: () => void;
  /** what the paper shows, when the message alone does not tell */
  stamp?: unknown;
}) {
  const [state, setState] = useState<ShareResult | "idle" | "working" | "error">("idle");
  /** Instagram's browser cannot hand a PDF on: that tap goes to Chrome first. */
  const inApp = useInApp();
  const [toChrome, setToChrome] = useState(false);
  /** how much of a long PDF is made; a short one is ready before this shows */
  const [part, setPart] = useState(0);
  /** Kept after a "needs-tap" so the second tap shares at once, inside the tap. */
  const built = useRef<{ blob: Blob; text: string; stamp: unknown } | null>(null);
  // the order changed after its PDF was made: that PDF is old, the next tap makes a new one
  const [made, setMade] = useState({ text, stamp });
  if (made.text !== text || made.stamp !== stamp) {
    setMade({ text, stamp });
    if (state !== "working") setState("idle");
  }

  /** an order that left the phone (shared, or saved to attach) is counted once per tap */
  const counted = (r: ShareResult) => {
    if (r !== "shared" && r !== "downloaded") return;
    onSent?.();
    const kind = /cutting-sheet/.test(filename) ? "sent/cutting-sheet" : /quotation/.test(filename) ? "sent/quotation" : /hardware-order/.test(filename) ? "sent/hardware-order" : /glass-order/.test(filename) ? "sent/glass-order" : "sent/aluminium-order";
    markStep(kind);
  };
  const go = async () => {
    if (inApp) { setToChrome(true); return; }
    if (state === "needs-tap" && built.current?.text === text && built.current.stamp === stamp) {
      const r = await sharePdfToWhatsApp(built.current.blob, filename, text);
      counted(r);
      setState(r === "cancelled" ? "idle" : r);
      return;
    }
    setState("working"); setPart(0);
    try {
      built.current = { blob: await build((n) => setPart(n < 100 ? n : 0)), text, stamp };
      const r = await sharePdfToWhatsApp(built.current.blob, filename, text);
      counted(r);
      setState(r === "cancelled" ? "idle" : r);
    } catch {
      setState("error");
    }
  };

  const said = (
    <>
      {state === "downloaded" && (
        <p className="mt-1.5 text-center text-xs" style={{ color: "var(--ink-3)" }}>
          PDF saved.{" "}
          <a href={whatsAppLink(text)} target="_blank" rel="noopener noreferrer" className="font-semibold underline"
            style={{ color: "var(--wa)" }}>Open WhatsApp</a>{" "}
          and attach the file.
        </p>
      )}
      {state === "shared" && (
        <p className="mt-1.5 text-center text-xs" style={{ color: "var(--good)" }}>✓ PDF shared</p>
      )}
      {state === "error" && (
        <p className="mt-1.5 text-center text-xs" style={{ color: "var(--bad)" }}>Could not create the PDF. Please try again.</p>
      )}
    </>
  );

  if (compact) return (
    <>
      <button onClick={go} disabled={state === "working"} aria-label={`Send ${label} on WhatsApp · ${sub} · PDF`}
        className="no-print flex h-9 shrink-0 items-center gap-1.5 rounded-full pl-2.5 pr-3.5 text-sm font-bold text-white disabled:opacity-60"
        style={{ background: "var(--wa)" }}>
        <WhatsAppMark size={16} />
        {state === "working" ? "Preparing…" : state === "needs-tap" ? "Tap to send" : "Send"}
      </button>
      {toChrome && inApp && <OpenInChromeSheet app={inApp} what="Sending a PDF" onClose={() => setToChrome(false)} />}
      {(state === "downloaded" || state === "shared" || state === "error") && (
        <div className="no-print basis-full [&>p]:mt-0 [&>p]:text-right">{said}</div>
      )}
    </>
  );

  return (
    <div className="no-print">
      <button onClick={go} disabled={state === "working"}
        className="flex w-full items-center gap-3 rounded-[var(--radius)] px-4 py-2.5 text-left text-white disabled:opacity-60"
        style={{ background: "var(--wa)" }}>
        <WhatsAppMark />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold leading-tight">
            {state === "working" ? (part ? `Preparing PDF… ${part}%` : "Preparing PDF…") : state === "needs-tap" ? "PDF ready — tap to send" : label}
          </span>
          <span className="block text-xs opacity-90">{sub} · PDF</span>
        </span>
        <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0"><path d="M9 6l6 6-6 6" /></svg>
      </button>
      {toChrome && inApp && <OpenInChromeSheet app={inApp} what="Sending a PDF" onClose={() => setToChrome(false)} />}
      {said}
    </div>
  );
}
