/**
 * Front-view geometry of a sliding window, in mm, to scale — built from the
 * same system data the cut list uses: the section each piece is made of gives
 * its visible face, the system's sizes give shutter and glass sizes. One
 * source, so the drawing can never show a different window from the cut list.
 */
import type { PartDef, Place, ProfileDef, StudioSystem } from "./model";
import { hooksBothSides, jobVars, matches, computeSizes, type StudioJob } from "./evaluate";
import { shapeOf, type Shape } from "./shapes";
import { faceStops, type Stop } from "./relief";

export type Pt = [number, number];

export interface Member {
  partId: string;
  place: Place;
  /** shutter index for sash pieces */
  shutter?: number;
  poly: Pt[];
  /** the section is known (false = drawn at a typical size) */
  known: boolean;
  vertical: boolean;
  /** the real section seen from the front: colour stops from outer edge to inner edge */
  stops?: Stop[];
  /** outer-edge point → inner-edge point, for laying the stops across the member */
  axis?: [number, number, number, number];
  /** for the 3D view: the real section, its joint and its face / depth in mm */
  shape?: Shape;
  flip?: boolean;
  angle?: 90 | 45;
  face?: number;
  depth?: number;
}

export interface ShutterGeo {
  index: number;
  kind: "G" | "J" | "S";
  x: number; y: number; w: number; h: number;
  /** glass / mesh opening */
  pane: { x: number; y: number; w: number; h: number };
  lockSide: "left" | "right";
  /** casement: the side it is hinged on */
  hinge?: "left" | "right";
  track: number;
}

export interface WindowGeo {
  W: number; H: number;
  frame: Member[];
  shutters: ShutterGeo[];
  sash: Member[];
  patti: Member[];
  faces: { top: number; bottom: number; left: number; right: number };
  mitre: boolean;
  shutterW: number; shutterH: number;
  /** shutter sizes came from the system's rules (false = estimated for the picture) */
  sizesKnown: boolean;
  /** openable (casement): sashes lap over the frame and open on hinges */
  casement: boolean;
  /** the real sections the 3D cutaway is built from (each shutter its own, e.g. its slim interlock) */
  section: {
    track?: Shape; side?: Shape; clip?: Shape; meeting?: Shape;
    frameAngle: 90 | 45; sashAngle: 90 | 45;
    /** Bombay (Normal): the roller sits in the bearing, not on a clip — another stack-up */
    bombay: boolean;
    shutters: { bottom?: Shape; lock?: Shape; meet?: Shape; kind: "G" | "J" | "S"; track: number }[];
  };
}

const TYPICAL: Record<string, number> = { frame: 45, sash: 55, patti: 9 };

/** Width of a section seen from the front, mm. */
export function faceOf(p: ProfileDef | undefined, role: "frame" | "sash" | "patti"): { mm: number; known: boolean } {
  if (p?.faceMm) return { mm: p.faceMm, known: true };
  const nums = (p?.size ?? "").split(/[×x*]/).map((s) => parseFloat(s)).filter((n) => n > 0);
  if (nums.length === 2) {
    if (role === "frame") return { mm: Math.min(...nums), known: true };
    if (role === "patti") return { mm: Math.min(...nums), known: true };
    return { mm: Math.max(...nums), known: true };
  }
  return { mm: TYPICAL[role], known: false };
}

const placeRole = (pl: Place | undefined): "frame" | "sash" | "patti" =>
  pl?.startsWith("frame") || pl === "mullion" ? "frame" : pl === "meeting" ? "patti" : "sash";

export function profileOf(sys: StudioSystem, part: PartDef, vars: Record<string, string>, extra?: Record<string, string>): string {
  const v = extra ? { ...vars, ...extra } : vars;
  return (part.profile.find((c) => matches(c.when, v)) ?? part.profile[part.profile.length - 1])?.id ?? "";
}

export function windowGeometry(
  sys: StudioSystem, job: StudioJob, find: (id: string) => ProfileDef | undefined,
): WindowGeo {
  const W = job.W / 1000, H = job.H / 1000; // job sizes are µm; the drawing works in mm
  const vars = jobVars(sys, job);
  const { values } = computeSizes(sys, job);
  const parts = sys.parts.filter((p) => p.enabled !== false && matches(p.when, vars));
  const at = (pl: Place) => parts.find((p) => p.place === pl);
  const face = (pl: Place, shutter?: number) => {
    const p = at(pl);
    if (!p) return { mm: 0, known: true, part: undefined as PartDef | undefined, stops: undefined as Stop[] | undefined, shape: undefined as Shape | undefined, depth: 0 };
    const own = (q: PartDef) => profileOf(sys, q, vars, shutter !== undefined ? job.perShutter?.[shutter] : undefined);
    // a mesh shutter is its mesh section all round and never carries a slim interlock (founder
    // 2026-11-16); where the series has no mesh section its meeting side is its other upright
    const mesh = shutter !== undefined && job.mix[shutter] === "J" && pl.startsWith("sash");
    const lockP = at("sash-lock");
    const slimHere = find(own(p))?.kind === "slim-interlock";
    const meetP = pl === "sash-lock" && shutter !== undefined && hooksBothSides(vars, job.mix, shutter) ? at("sash-meet") : undefined;
    const second = meetP && /interlock$/.test(find(own(meetP))?.kind ?? "") ? meetP : undefined;
    const id = second ? own(second) : !mesh ? own(p) : p.meshProfile ? p.meshProfile : slimHere && lockP ? lockP.meshProfile ?? own(lockP) : own(p);
    const prof = find(id);
    const shape = shapeOf(prof);
    const role = placeRole(pl);
    const stops = shape && role !== "patti" ? faceStops(shape, role, !!p.flipSection) : undefined;
    const fo = faceOf(prof, role);
    const nums = (prof?.size ?? "").split(/[×x*]/).map(parseFloat).filter((n) => n > 0);
    const depth = shape ? (role === "frame" ? shape.w : shape.h) : nums.length === 2 ? (role === "frame" ? Math.max(...nums) : Math.min(...nums)) : role === "frame" ? 60 : 28;
    return { ...fo, part: p, stops, shape, depth };
  };

  const fT = face("frame-top"), fB = face("frame-bottom"), fL = face("frame-left"), fR = face("frame-right");
  const t = fT.mm, b = fB.mm || t, l = fL.mm || t, r = fR.mm || t;
  // a Normal frame cut 45° on the cutting sheet (founder 2026-11-17) is drawn mitred too
  const mitre = vars.joint === "45" || (vars.joint !== "90" && (fT.part?.angle ?? 45) === 45);

  const frame: Member[] = [];
  const add = (f: { part?: PartDef; known: boolean; stops?: Stop[]; shape?: Shape; mm: number; depth: number }, poly: Pt[], vertical: boolean, axis: [number, number, number, number]) =>
    f.part && frame.push({ partId: f.part.id, place: f.part.place!, poly, known: f.known, vertical, stops: f.stops, axis, shape: f.shape, flip: f.part.flipSection, angle: f.part.angle, face: f.mm, depth: f.depth });
  if (mitre) {
    add(fT, [[0, 0], [W, 0], [W - r, t], [l, t]], false, [0, 0, 0, t]);
    add(fB, [[l, H - b], [W - r, H - b], [W, H], [0, H]], false, [0, H, 0, H - b]);
    add(fL, [[0, 0], [l, t], [l, H - b], [0, H]], true, [0, 0, l, 0]);
    add(fR, [[W, 0], [W, H], [W - r, H - b], [W - r, t]], true, [W, 0, W - r, 0]);
  } else {
    // 90°: sides run full height, top and bottom fit between them
    add(fL, [[0, 0], [l, 0], [l, H], [0, H]], true, [0, 0, l, 0]);
    add(fR, [[W - r, 0], [W, 0], [W, H], [W - r, H]], true, [W, 0, W - r, 0]);
    add(fT, [[l, 0], [W - r, 0], [W - r, t], [l, t]], false, [0, 0, 0, t]);
    add(fB, [[l, H - b], [W - r, H - b], [W - r, H], [l, H]], false, [0, H, 0, H - b]);
  }

  const mix = [...job.mix] as ("G" | "J" | "S")[];
  const n = Math.max(1, mix.length);
  const innerW = W - l - r, innerH = H - t - b;
  const casement = sys.family === "casement";
  const svW = (casement ? values.sashW : values.shutterW) ?? null, svH = (casement ? values.sashH : values.shutterH) ?? null;
  const sizesKnown = svW != null && svH != null;
  // A shutter runs a little into the frame on every side; when its size is
  // not taught yet the picture uses a typical overlap.
  const shutterW = (svW ?? 0) / 1000 || (innerW + 30 * (n - 1)) / n + 20;
  const shutterH = (svH ?? 0) / 1000 || innerH + 24;
  const hide = Math.max(0, (shutterW * n - innerW) / 2) > 0 ? 10 : 0;
  const x0 = l - hide, x1 = W - r + hide;

  const shutters: ShutterGeo[] = [];
  const sash: Member[] = [];
  // casement: the opening is split into cells by mullions; each sash laps over its cell
  const fM = face("mullion");
  const mF = fM.part ? fM.mm || 40 : 0;
  const cellW = (innerW - (n - 1) * mF) / n;
  if (casement && fM.part) {
    for (let i = 0; i < n - 1; i++) {
      const mx = l + (i + 1) * cellW + i * mF;
      frame.push({ partId: fM.part.id, place: "mullion", poly: [[mx, t], [mx + mF, t], [mx + mF, H - b], [mx, H - b]], known: fM.known, vertical: true,
        stops: fM.stops, axis: [mx, 0, mx + mF, 0], shape: fM.shape, flip: fM.part.flipSection, angle: 90, face: mF, depth: fM.depth });
    }
  }
  // Where each sliding shutter stands when closed. When the glass shutters alone close the
  // window (2 glass + 1 mesh: each glass half the width), they take the two ends and a mesh
  // shutter stands over a glass one on its own track — spreading all three evenly drew one
  // shutter whole and the others half hidden (founder 2026-11-23: "ek shutter itna bada kyu").
  const glassAt = mix.flatMap((k, i) => (k === "J" ? [] : [i]));
  const meshAt = mix.flatMap((k, i) => (k === "J" ? [i] : []));
  const glassCloses = !casement && meshAt.length > 0 && glassAt.length >= 2 && shutterW * glassAt.length >= (x1 - x0) * 0.95;
  const slotX = (k: number, of: number) => (of <= 1 ? x0 : x0 + (k * (x1 - x0 - shutterW)) / (of - 1));
  const closedX = (i: number) => {
    const g = glassAt.indexOf(i);
    if (g >= 0) return slotX(g, glassAt.length);
    // a mesh shutter: over the glass shutters, from the last one back
    const m = meshAt.indexOf(i);
    return slotX(glassAt.length - 1 - (m % glassAt.length), glassAt.length);
  };
  for (let i = 0; i < n; i++) {
    const x = casement ? l + i * (cellW + mF) - (shutterW - cellW) / 2 : n === 1 ? (W - shutterW) / 2
      : glassCloses ? closedX(i) : x0 + (i * (x1 - x0 - shutterW)) / (n - 1);
    const y = (H - shutterH) / 2;
    const w = shutterW, h = shutterH;
    const hinge: "left" | "right" = n === 1 || i < n / 2 ? "left" : "right";
    const lockSide: "left" | "right" = casement ? (hinge === "left" ? "right" : "left") : x + w / 2 < W / 2 ? "left" : "right";
    const sT = face("sash-top", i), sB = face("sash-bottom", i), sL0 = face("sash-lock", i), sM0 = face("sash-meet", i);
    const left = lockSide === "left" ? sL0 : sM0, right = lockSide === "left" ? sM0 : sL0;
    const st = sT.mm || 50, sb = sB.mm || st, sl = left.mm || st, sr = right.mm || st;
    const sashMitre = vars.sash === "45" || (vars.sash !== "90" && (sT.part?.angle ?? 45) === 45);
    const push = (f: typeof sT, poly: Pt[], vertical: boolean, axis: [number, number, number, number]) =>
      f.part && sash.push({ partId: f.part.id, place: f.part.place!, shutter: i, poly, known: f.known, vertical, stops: f.stops, axis, shape: f.shape, flip: f.part.flipSection, angle: f.part.angle, face: f.mm, depth: f.depth });
    if (sashMitre) {
      push(sT, [[x, y], [x + w, y], [x + w - sr, y + st], [x + sl, y + st]], false, [0, y, 0, y + st]);
      push(sB, [[x + sl, y + h - sb], [x + w - sr, y + h - sb], [x + w, y + h], [x, y + h]], false, [0, y + h, 0, y + h - sb]);
      push(left, [[x, y], [x + sl, y + st], [x + sl, y + h - sb], [x, y + h]], true, [x, 0, x + sl, 0]);
      push(right, [[x + w, y], [x + w, y + h], [x + w - sr, y + h - sb], [x + w - sr, y + st]], true, [x + w, 0, x + w - sr, 0]);
    } else {
      push(left, [[x, y], [x + sl, y], [x + sl, y + h], [x, y + h]], true, [x, 0, x + sl, 0]);
      push(right, [[x + w - sr, y], [x + w, y], [x + w, y + h], [x + w - sr, y + h]], true, [x + w, 0, x + w - sr, 0]);
      push(sT, [[x + sl, y], [x + w - sr, y], [x + w - sr, y + st], [x + sl, y + st]], false, [0, y, 0, y + st]);
      push(sB, [[x + sl, y + h - sb], [x + w - sr, y + h - sb], [x + w - sr, y + h], [x + sl, y + h]], false, [0, y + h, 0, y + h - sb]);
    }
    shutters.push({
      index: i, kind: mix[i] ?? "G", x, y, w, h, lockSide, hinge: casement ? hinge : undefined, track: casement ? 0 : i % Math.max(1, job.tracks),
      pane: { x: x + sl, y: y + st, w: Math.max(1, w - sl - sr), h: Math.max(1, h - st - sb) },
    });
  }

  // Interlock patti: one strip on each glass shutter where two glass shutters meet.
  const patti: Member[] = [];
  const pp = at("meeting");
  if (pp) {
    const f = face("meeting");
    const pw = Math.max(6, f.mm);
    for (let i = 0; i < n - 1; i++) {
      const a = shutters[i], c = shutters[i + 1];
      if (!pp.onMesh && (a.kind === "J" || c.kind === "J")) continue;
      const ax = a.x + a.w, cx = c.x;
      patti.push({ partId: pp.id, place: "meeting", shutter: i, known: f.known, vertical: true, poly: [[ax - pw, a.y + 8], [ax, a.y + 8], [ax, a.y + a.h - 8], [ax - pw, a.y + a.h - 8]] });
      patti.push({ partId: pp.id, place: "meeting", shutter: i + 1, known: f.known, vertical: true, poly: [[cx, c.y + 8], [cx + pw, c.y + 8], [cx + pw, c.y + c.h - 8], [cx, c.y + c.h - 8]] });
    }
  }

  const shapeFor = (p: PartDef | undefined) => (p ? shapeOf(find(profileOf(sys, p, vars))) : undefined);
  const section: WindowGeo["section"] = {
    track: fB.shape, side: fL.shape,
    clip: shapeFor(parts.find((p) => p.id === "trackClip")),
    meeting: shapeFor(at("meeting")),
    frameAngle: fB.part?.angle ?? 90,
    bombay: sys.series?.type === "bombay" || sys.family === "sliding",
    sashAngle: at("sash-bottom")?.angle ?? 45,
    shutters: shutters.map((s, i) => ({
      bottom: face("sash-bottom", i).shape, lock: face("sash-lock", i).shape, meet: face("sash-meet", i).shape, kind: s.kind, track: s.track,
    })),
  };
  return { W, H, frame, shutters, sash, patti, faces: { top: t, bottom: b, left: l, right: r }, mitre, shutterW, shutterH, sizesKnown, casement, section };
}
