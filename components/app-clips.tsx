"use client";
/**
 * What FabriQ does, in four moments of the app itself (founder 2026-12-23: the real
 * app; few, the important ones; and part of the screen, not a video in a box). They
 * are shown in the login's dark colours, so the app's cards sit straight on the dark
 * page and their edges fade into it. The pictures in public/clips are close-ups of the real
 * app with one sample job — Domal 27, 6 × 4 ft, 4 windows (video/login-clips).
 */
import { useEffect, useState } from "react";

const CLIPS = [
  { name: "Size", src: ["size-0", "size-1", "size-2", "size-3"], ms: 4000 },
  { name: "Material list", src: ["list"], ms: 4400 },
  { name: "Cutting sheet", src: ["cut"], ms: 4800 },
  { name: "Quotation", src: ["quote"], ms: 4200 },
];
// the dark copies (scripts/clips-dark.py): the login's top is dark on every step
const url = (s: string) => `/clips/${s}-d.webp`;

/** Fetch them while the person waits for the SMS, so they start at once. */
export function preloadClips(): void {
  for (const c of CLIPS) for (const s of c.src) new Image().src = url(s);
}

export function AppClips() {
  const [at, setAt] = useState(0);
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    const c = CLIPS[at];
    const steps = c.src.slice(1).map((_, i) => window.setTimeout(() => setFrame(i + 1), 750 * (i + 1)));
    const next = window.setTimeout(() => { setFrame(0); setAt((at + 1) % CLIPS.length); }, c.ms);
    return () => { steps.forEach(window.clearTimeout); window.clearTimeout(next); };
  }, [at]);

  return (
    <div role="img" aria-label="FabriQ: type a size; get the material list, the cutting sheet and the quotation">
      <div key={at} aria-hidden className="clip-name text-[15px] font-bold lg:text-[19px]" style={{ color: "var(--accent)" }}>{CLIPS[at].name}</div>
      <div className="clip-view relative h-[182px] overflow-hidden lg:mt-1 lg:h-[330px]">
        {CLIPS.map((c, i) => (
          <div key={c.name} aria-hidden className={`clip ${i === at ? "clip-on" : ""} ${c.src.length > 1 ? "" : "clip-pan"}`} style={{ "--ms": `${c.ms}ms` } as React.CSSProperties}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url(c.src[i === at ? frame : c.src.length - 1])} alt="" draggable={false} />
          </div>
        ))}
      </div>
    </div>
  );
}
