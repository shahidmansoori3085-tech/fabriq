import type { SizeUnit } from "@/lib/engine/units";
import { sizeNote } from "@/lib/engine/size-words";

/** The small line under a size box. `quiet`: an empty box stays empty (the example is said once). */
export function SizeNote({ raw, unit, feetBelow, example, quiet }: {
  raw: string; unit: SizeUnit; feetBelow?: number; example?: 0 | 1; quiet?: boolean;
}) {
  const n = sizeNote(raw, unit, feetBelow, example);
  return (
    <span aria-live="polite" className="mt-1 block min-h-4 px-1 text-xs leading-4 tabnum"
      style={{ color: n.tone === "bad" ? "var(--bad)" : n.tone === "ok" ? "var(--ink-2)" : "var(--ink-3)", fontWeight: n.tone === "hint" ? 400 : 600 }}>
      {quiet && n.tone === "hint" ? "" : n.text}
    </span>
  );
}
