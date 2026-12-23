/**
 * A shop's own Casement Z cuts on every Z window (founder 2026-12-23). The Studio copy only knows
 * openable sashes, so a changed cut used to take the shop's Z out of the engine — and with it the
 * fixed + openable and fully fixed windows. Now the engine makes the window and the shop's change
 * (how many sut longer or shorter each piece is) goes on top.
 */
import type { Um } from "../engine/units";
import type { StudioSystem } from "./model";
import { computeSizes } from "./evaluate";

/** By the engine's piece name ("Shutter Top") and for the glass; only what is different. */
export interface ZCut {
  piece: Record<string, Um>;
  /** the clip round a fixed glass: what the shop changed in the clip itself, not in the shutter */
  fixedClip: Record<string, Um>;
  glassW: Um; glassH: Um; fixedW: Um; fixedH: Um;
}

const ROLE: Record<string, string> = {
  outerTop: "Outer Top", outerBottom: "Outer Bottom", outerLeft: "Outer Left", outerRight: "Outer Right", mullion: "Mullion",
  sashTop: "Shutter Top", sashBottom: "Shutter Bottom", sashLeft: "Shutter Left", sashRight: "Shutter Right",
  clipTop: "Clip Top", clipBottom: "Clip Bottom", clipLeft: "Clip Left", clipRight: "Clip Right",
};

/** Only the cuts were changed: the pieces and their sections are still FabriQ's. */
export function sameZSections(own: StudioSystem, std: StudioSystem): boolean {
  const key = (s: StudioSystem) => JSON.stringify(s.parts.map((p) => [p.id, p.profile, p.meshProfile ?? null, p.enabled !== false, p.angle, p.count]));
  return key(own) === key(std);
}

/** What the shop changed, for 1, 2, 3 and 4 sashes in a panel; null when nothing is. */
export function zCuts(own: StudioSystem, std: StudioSystem): ZCut[] | null {
  let any = false;
  const out = [1, 2, 3, 4].map((n): ZCut => {
    const job = { id: "Z", W: 1524000, H: 1219200, qty: 1, tracks: n, mix: "G".repeat(n) };
    const a = computeSizes(own, job).values, b = computeSizes(std, job).values;
    const move = (x: string, y: string) => (a[x] ?? 0) - (b[y] ?? 0);
    const cut: ZCut = { piece: {}, fixedClip: {}, glassW: move(own.infill.w, std.infill.w), glassH: move(own.infill.h, std.infill.h), fixedW: 0, fixedH: 0 };
    const sashW = move("sashW", "sashW"), sashH = move("sashH", "sashH");
    cut.fixedW = cut.glassW - sashW; cut.fixedH = cut.glassH - sashH;
    for (const p of own.parts) {
      const q = std.parts.find((x) => x.id === p.id), role = ROLE[p.id];
      if (!q || !role) continue;
      const d = move(p.length, q.length);
      if (d) cut.piece[role] = d;
      if (role.startsWith("Clip")) { const f = d - (/Top|Bottom/.test(role) ? sashW : sashH); if (f) cut.fixedClip[role] = f; }
    }
    if (Object.keys(cut.piece).length || Object.keys(cut.fixedClip).length || cut.glassW || cut.glassH) any = true;
    return cut;
  });
  return any ? out : null;
}
