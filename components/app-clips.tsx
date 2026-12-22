"use client";
/**
 * What FabriQ does, in four short clips of the app itself (founder 2026-12-23: few,
 * the important ones, so the app is understood): a size goes in, and the material
 * list, the cutting sheet and the quotation come out. The pictures in public/clips
 * are close-ups filmed from the real app with one sample job (video/login-clips).
 */
import { useEffect, useState } from "react";

const CLIPS = [
  { name: "Size", src: ["size-0", "size-1", "size-2"], ms: 3400 },
  { name: "Material list", src: ["list"], ms: 4200 },
  { name: "Cutting sheet", src: ["cut"], ms: 4600 },
  { name: "Quotation", src: ["quote"], ms: 4600 },
];
const url = (s: string) => `/clips/${s}.webp`;

/** Fetch them while the person waits for the SMS, so the clips start at once. */
export function preloadClips(): void {
  for (const c of CLIPS) for (const s of c.src) new Image().src = url(s);
}

export function AppClips() {
  const [at, setAt] = useState(0);
  const [frame, setFrame] = useState(0);
  useEffect(() => {
    const c = CLIPS[at];
    const steps = c.src.slice(1).map((_, i) => window.setTimeout(() => setFrame(i + 1), 800 * (i + 1)));
    const next = window.setTimeout(() => { setFrame(0); setAt((at + 1) % CLIPS.length); }, c.ms);
    return () => { steps.forEach(window.clearTimeout); window.clearTimeout(next); };
  }, [at]);

  return (
    <div role="img" aria-label="FabriQ: size in; material list, cutting sheet and quotation out">
      <div className="clip-view relative overflow-hidden rounded-[18px]" style={{ background: "#f3f4f6" }}>
        {CLIPS.map((c, i) => (
          <div key={c.name} aria-hidden className={`clip ${i === at ? "clip-on" : ""} ${c.src.length > 1 ? "clip-still" : ""}`} style={{ "--ms": `${c.ms}ms` } as React.CSSProperties}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url(c.src[i === at ? frame : 0])} alt="" draggable={false} />
          </div>
        ))}
      </div>
      <div aria-hidden className="mt-3.5 grid grid-cols-4 gap-2 lg:mt-5">
        {CLIPS.map((c, i) => (
          <div key={c.name}>
            <div className="h-[3px] overflow-hidden rounded-full" style={{ background: "rgba(255,255,255,.18)" }}>
              {i <= at && <div key={`${at}`} className={i === at ? "clip-bar h-full" : "h-full"} style={{ background: "#ff7a33", "--ms": `${c.ms}ms` } as React.CSSProperties} />}
            </div>
            <div className="mt-1.5 whitespace-nowrap text-[11.5px] font-medium transition-colors duration-300 lg:text-[14px]" style={{ color: i === at ? "#fff" : "#7d8795" }}>{c.name}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
