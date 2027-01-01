"use client";

/**
 * FabriQ — launch build.
 *
 * One job, done well: the fabricator types his sizes, and gets
 *   1. the Material List — how many pipes of each section to buy, plus glass/mesh sizes
 *   2. the Cutting Sheet — what to cut from which pipe, with drawings
 * and can send each one on WhatsApp. Nothing else on screen.
 *
 * Photo reading, quotation, 3D, the AI copilot and the offcut bank were
 * taken out for launch: each was one more thing to understand before the
 * first material list.
 */

import { useEffect, useMemo, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { BUILD_ID } from "@/lib/build-id";
import {
  formatFtInSut, formatFtIn, toFeet, feet, sqft, openingWarning, parseSizeIn, formatSizeIn, type SizeUnit, type Um,
} from "@/lib/engine/units";
import { PieceTooLongError, stockGroups } from "@/lib/engine/cutting";
import { estimate, ImpossibleLayoutError, partitionLayout, KEEP_OFFCUT } from "@/lib/engine/estimator";
import { buildJobItem, idPrefix } from "@/lib/engine/quick-item";
import { systemOfItem, studioSystems, studioSystem, studioReady, systemForWindow, draftOf, takesFixTop, WINDOW_SYSTEMS } from "@/lib/studio/runtime";
import { withJoint } from "@/lib/studio/templates";
import type { StudioSystem } from "@/lib/studio/model";
import { loadLibrary } from "@/lib/studio/store";
import { layoutLabel, mixText as studioMixText } from "@/lib/studio/format";
import StudioThumb, { MiniSection } from "@/components/studio-thumb";
import { CloudCard } from "@/components/cloud";
import { EstimateLink, EstimatePage } from "@/components/estimate-page";
import { CheckWindow, checkNeeded } from "@/components/check-window";
import { SizeNote } from "@/components/size-note";
import { SIZE_EXAMPLE, sizeWords } from "@/lib/engine/size-words";
import OpeningPic from "@/components/opening-pic";
import { sameZSections, zCuts } from "@/lib/studio/z-cuts";
import { NORMAL, canShare, glassOf, meetChoices, meetFor, otherSwitches, parseSw, rememberWay, usualWay } from "@/lib/studio/ways";
import { shapeOf } from "@/lib/studio/shapes";
import { BUILT_IN_PROFILES, TEMPLATES } from "@/lib/studio/templates";
import { evaluate } from "@/lib/studio/evaluate";
import { markInstalls, markMade, markSource, markStep, markVisitor } from "@/lib/track";
import { takeCarriedJob } from "@/lib/inapp";
import { InAppNotice } from "@/components/open-in-browser";
import { SendOrder } from "@/components/send-order";
import { OrderSend, panelKinds, type OrderRow } from "@/components/order-edit";
import { getSection, setJobBarLengths, jobBarLengths, jobMeta, usualBarFt } from "@/lib/engine/sections";
import { PIPE_MAX_FT, pipeMark, pipeText } from "@/lib/engine/pipe";
import { PipeLength } from "@/components/pipe-length";
import { Sheet, dropClosedSheets } from "@/components/studio-ui";
import { reviewEstimate } from "@/lib/engine/review";
import type {
  JobItem, MaterialList, OpeningType, PackedBar, CutPiece, ReviewFinding,
} from "@/lib/engine/types";
import { MiniElevation, PartitionGapPicture, DoorScopePicture } from "@/components/diagrams";
import { SectionProfile, OrderPicture } from "@/components/section-profiles";
import { DotsMenu, SystemSheet, SectionSheet } from "@/components/details";
import { loadLibrary as loadStudioLibrary, findProfile as findStudioProfile } from "@/lib/studio/store";
import { EngineeringSheet } from "@/components/eng-sheet";
import { elementToPdfBlob } from "@/lib/pdf";
import {
  loadProjects, saveProject, patchProject, removeProject, newProjectId, autoTitle, totalSqft,
  type ProjectRec,
  jobsKept,
} from "@/lib/projects";
import { loadShop, saveShop, type ShopProfile } from "@/lib/shop";
import { InstallButton } from "@/components/install";
import { FeedbackCard } from "@/components/feedback";
import { QuoteForm } from "@/components/quote-form";
import { asSent, gstOf, readCarry, clearCarry, takeOpenJob, patchQuote, loadQuotes, quickPricing, quoteTotals, inr, stageOf, STAGE_NAME, type QuoteCarry, type CarryGroup } from "@/lib/quote";
import { WhatsNewQuote } from "@/components/whats-new";
import { Job3DCard, has3D } from "@/components/job-3d";
import { HardwarePanel } from "@/components/hardware-panel";
import { fileSlug } from "@/lib/slug";
import { gstinProblem } from "@/lib/gst";
import { SITE_URL } from "@/lib/site";
import { kindsOf, loadDefaults, loadJobQuote, rateKind, saveDefaults, saveJobQuote, sqftOf, type QuoteDefaults, type QuoteJob } from "@/lib/quote";
import { SeriesCheck, leaveList, seriesConfirmed } from "@/components/series-check";

/* ————————————————— item options ————————————————— */

type WinSys = "normal" | "domal" | "z_section" | `studio:${string}`;

/** Everything the add-item form can ask. Kept between adds on purpose: a job
 *  is usually ten windows of the same kind, so only the size changes. */
interface Opts {
  /** Window kind picked first: bombay (Normal), domal, euro, gulf, casement, or mine. */
  kind: string;
  sys: WinSys;
  /** a Studio system's own choices (meeting side, track…) as JSON, and each shutter's own pick */
  studioSw: string;
  studioPer: string;
  /** Normal Sliding shutter set: "40" = 1½″ × ¾″, "60" = 2½″ × ¾″ */
  normalSection: string;
  /** 3+ glass shutters: "50" (each half the window) or "66" (they share the width). Asked once, then kept. */
  opening: string;
  tracks: string;
  mix: string;
  domalFix: string;
  domalFixFt: string;
  zType: string;
  zComboDir: string;
  zFixedFt: string;
  zSash: string;
  zSize: string;
  palla: string;
  chokhat: string;
  /** The frame's pipe: "63" (63 × 40) or "50" (50 × 25). The shutter is cut to it. */
  chokhatSize: string;
  doorMix: string;
  /** Center rails across the door shutter — panels = centers + 1. */
  doorCenters: string;
  /** Center rails across a Z-section door leaf (0 = one full pane). */
  zDoorCenters: string;
  /** Door: the normal palla door, or a Z-section (hinged glass) door. */
  doorSys: string;
  /** Partition: SP/DP pipe, or a Z-section fixed-glass grid. */
  partSys: string;
  partDoor: string;
  partDoorW: string;
  /** Door height in feet; a partition taller than it gets fixed glass over the door. */
  partDoorH: string;
  /** Center rails across the door in a partition: SP/DP, and Z-section. */
  partDoorCenters: string;
  zPartDoorCenters: string;
  /** The pipe of an SP/DP partition's door. */
  partDoorPalla: string;
  partBayFt: string;
  partRowFt: string;
  partSheetFt: string;
  /** this window's own version of its series (JSON), when an answer was for it alone */
  own: string;
}

const DEFAULT_OPTS: Opts = {
  kind: "bombay", sys: "normal", studioSw: "{}", studioPer: "[]", normalSection: "40", opening: "", tracks: "2", mix: "GG", domalFix: "no", domalFixFt: "2",
  zType: "openable", zComboDir: "top", zFixedFt: "2", zSash: "2", zSize: "light",
  palla: "60", chokhat: "needed", chokhatSize: "63", doorMix: "SSS", doorCenters: "2", zDoorCenters: "0",
  doorSys: "normal", partSys: "spdp",
  partDoor: "no", partDoorW: "3", partDoorH: "7", partDoorCenters: "1", zPartDoorCenters: "0", partDoorPalla: "60", partBayFt: "2.5", partRowFt: "3.5", partSheetFt: "0", own: "",
};

type Opt = [value: string, label: string];

const TYPES: Opt[] = [["window", "Window"], ["door", "Door"], ["partition", "Partition"]];
// No 4 Track: the catalogue has no 4-track frame, and building one on a
// 2-track frame orders a frame its four shutters cannot fit in.
const TRACKS: Opt[] = [["2", "2 Track"], ["3", "3 Track"]];
/** Only the shutter mixes shops actually make; the first one is the default.
 *  "4" stays so a 4-track job saved by an older version still reads. */
const MIXES: Record<string, Opt[]> = {
  "2": [["GG", "2 Glass"], ["GJ", "1 Glass + 1 Mesh"]],
  "3": [["GGJ", "2 Glass + 1 Mesh"], ["GGG", "3 Glass"]],
  "4": [["GGGJ", "3 Glass + 1 Mesh"], ["GGJJ", "2 Glass + 2 Mesh"], ["GGGG", "4 Glass"]],
};
// A Z-section door is asked under Door, not here — a fabricator looks for a door under Door.
const Z_TYPES: Opt[] = [["openable", "Full Openable"], ["combo", "Fixed + Openable"], ["fixed", "Fully Fixed"]];
const Z_DIRS: Opt[] = [["top", "Top"], ["side", "One side"], ["both", "Both sides"], ["center", "Middle"]];
const Z_SASH: Opt[] = [["1", "1"], ["2", "2"], ["3", "3"]];
const Z_SIZE: Opt[] = [["light", "Small 40×40"], ["heavy", "Big 40×55"]];
const Z_DIR_NAME: Record<string, string> = {
  top: "Fixed on Top", side: "Fixed on One Side", both: "Fixed on Both Sides", center: "Fixed in Middle",
};
const PALLA: Opt[] = [["60", "63 × 25"], ["75", "75 × 25"], ["50", "50 × 25"]];
/** The door's frame: the thick pipe, the thin one, or a frame that is there already. */
const CHOKHAT: [chokhat: string, size: string, title: string, sub: string][] = [
  ["needed", "63", "Frame 63 × 40 + Shutter", "Thick frame (chaukhat)"],
  ["needed", "50", "Frame 50 × 25 + Shutter", "Thin frame (chaukhat)"],
  ["existing", "", "Shutter only", "Frame is already fixed"],
];
/** Center rails across a door shutter; panels = rails + 1. */
const DOOR_CENTERS: Opt[] = [["0", "Bina center"], ["1", "1 center"], ["2", "2 center"], ["3", "3 center"], ["4", "4 center"]];

/** The door's panels, top to bottom. What fills them does not change the
 *  aluminium, so it is not asked: every panel is sheet (founder, 2026-10-30 —
 *  no glass in the door). A job saved with its own mix keeps it. */
function doorMixOf(o: Opts): string {
  const c = parseInt(o.doorCenters, 10);
  const n = Number.isNaN(c) ? 2 : Math.max(0, Math.min(4, c));
  return o.doorMix.length === n + 1 ? o.doorMix : "S".repeat(n + 1);
}
/** A partition door's size as said on site: 3' × 7'. */
const doorSizeText = (m: { partDoorW?: string; partDoorH?: string }) =>
  `${formatFtIn(feet(parseFloat(m.partDoorW ?? "3") || 3))} × ${formatFtIn(feet(parseFloat(m.partDoorH ?? "7") || 7))}`;
/** Gap between the partition's dividers. Any other gap can be typed in. */
const BAY_FT: Opt[] = [["2", "2 ft"], ["2.5", "2.5 ft"], ["3", "3 ft"], ["3.5", "3.5 ft"], ["4", "4 ft"]];
const ROW_FT: Opt[] = [["2.5", "2.5 ft"], ["3", "3 ft"], ["3.5", "3.5 ft"], ["4", "4 ft"]];

const labelOf = (opts: Opt[], v: string | undefined) => opts.find(([k]) => k === v)?.[1] ?? v ?? "";

/** The form's choices → the meta map the engine reads. */
function metaFor(type: OpeningType, o: Opts): Record<string, string> {
  if (type === "door") {
    if (o.doorSys === "z") return { system: "z_section", zDoorCenters: o.zDoorCenters };
    const mix = doorMixOf(o);
    return { palla: o.palla, chokhat: o.chokhat, ...(o.chokhat === "needed" ? { chokhatSize: o.chokhatSize } : {}), rails: String(mix.length - 1), zonemix: mix };
  }
  if (type === "partition" && o.partSys === "z") {
    const m: Record<string, string> = { system: "z_section", zSize: o.zSize, partBayFt: o.partBayFt, partRowFt: o.partRowFt, partDoor: o.partDoor };
    if (o.partDoor === "yes") { m.partDoorW = o.partDoorW; m.partDoorH = o.partDoorH; m.partDoorCenters = o.zPartDoorCenters; }
    return m;
  }
  if (type === "partition") {
    const m: Record<string, string> = {
      partDoor: o.partDoor, partBayFt: o.partBayFt, partRowFt: o.partRowFt, partSheetFt: o.partSheetFt,
    };
    if (o.partDoor === "yes") { m.partDoorW = o.partDoorW; m.partDoorH = o.partDoorH; m.partDoorCenters = o.partDoorCenters; m.partDoorPalla = o.partDoorPalla; }
    return m;
  }
  if (o.sys === "z_section") {
    const m: Record<string, string> = { system: "z_section", zType: o.zType, zSize: o.zSize };
    const mine = systemForWindow("z-40"), std = TEMPLATES.find((t) => t.id === "z-40");
    const cuts = mine && std && mine !== std ? zCuts(mine, std) : null;
    if (cuts) m.zCut = JSON.stringify(cuts);
    if (o.zType === "openable" || o.zType === "combo") m.zSashCount = o.zSash;
    if (o.zType === "combo") { m.zComboDir = o.zComboDir; m.zFixedFt = o.zFixedFt; }
    return m;
  }
  if (o.sys.startsWith("studio:")) {
    const m: Record<string, string> = { system: o.sys, tracks: o.tracks, mix: o.mix };
    if (o.own) { m.studio = o.own; m.ownWays = "1"; }
    if (o.studioSw !== "{}") m.studioSwitches = o.studioSw;
    if (o.studioPer !== "[]") m.studioPerShutter = o.studioPer;
    if (o.opening && glassOf(o.mix) >= 3) m.shutterSplit = o.opening === "66" ? "equal" : "half";
    if (o.domalFix === "yes" && takesFixTop(studioSystem(o.sys.slice(7)))) { m.domalFix = "yes"; m.domalFixFt = o.domalFixFt; }
    return m;
  }
  const m: Record<string, string> = { system: o.sys, tracks: o.tracks, mix: o.mix };
  if (o.sys === "normal" && o.normalSection === "60") m.shutterSection = "60";
  if (o.opening && glassOf(o.mix) >= 3) m.shutterSplit = o.opening === "66" ? "equal" : "half";
  m.domalFix = o.domalFix;
  if (o.domalFix === "yes") m.domalFixFt = o.domalFixFt;
  return m;
}

/* —— window kinds: Normal, Domal, Euro, Gulf, Casement — then the size ——
 * Every built-in system sits here without a company name (founder,
 * 2026-11-13). A system the shop changed in Settings is used in place of
 * the built-in one; Normal 18, Domal 27 and Z run on the checked engine
 * until then. */
const PINS_KEY = "fabriq.pinnedSystems";
const KINDS: [string, string][] = [["bombay", "Normal"], ["domal", "Domal"], ["euro", "Euro"], ["gulf", "Gulf"], ["casement", "Casement (Z)"], ["mine", "My own"]];
interface WinChoice { base?: string; sys: WinSys; title: string; sub: string; pic: StudioSystem | undefined }
/** Normal 18 comes in two shutter sections (founder): the choice is named by its section. */
const SHUTTER_SECTION: Record<string, [string, string]> = {
  "normal-18": ["1½″ × ¾″", "Handle, interlock and bearing 40 × 18 mm"],
  "normal-18-60": ["2½″ × ¾″", "Handle, interlock and bearing 60 × 19 mm"],
};
function windowChoices(kind: string): WinChoice[] {
  const own = studioSystems();
  const out: WinChoice[] = [];
  if (kind !== "mine") for (const w of WINDOW_SYSTEMS.filter((x) => x.kind === kind)) {
    const sys = systemForWindow(w.id);
    const changed = !!sys && sys.id !== w.id;
    const sec = SHUTTER_SECTION[w.id];
    // a newer change still unfinished: the list says so; the finished one is what gets cut
    const draft = draftOf(w.id);
    const sub = draft ? (changed ? "Your new change is a draft · using your last finished cuts" : "Your change is a draft · using FabriQ's cuts")
      : changed ? "Customised by you" : sec?.[1] ?? "";
    // Casement Z with only its cuts changed stays with the engine: fixed glass and all its questions
    const std = TEMPLATES.find((t) => t.id === w.id);
    const engine = changed && !(w.engine === "z_section" && std && sameZSections(sys!, std)) ? undefined : w.engine;
    out.push({ base: w.id, sys: changed && !engine ? `studio:${sys!.id}` : engine ?? `studio:${w.id}`, title: sec?.[0] ?? sys?.name ?? w.id, sub, pic: sys });
  }
  // the shop's own systems that are not one of the above: under their kind, or under "My own"
  const offered = new Set(WINDOW_SYSTEMS.map((w) => w.id));
  for (const s of own) {
    if (s.basedOn && offered.has(s.basedOn.id)) continue;
    const k = s.series && s.series.type !== "other" && KINDS.some(([v]) => v === s.series!.type) ? s.series.type : "mine";
    if (k === kind) out.push({ sys: `studio:${s.id}`, title: s.name, sub: "Your system", pic: s });
  }
  return out;
}
/** The cuts a Studio system still has empty, by name (what keeps it from cutting). */
function missingCuts(s: StudioSystem): string[] {
  const l = s.layouts[0];
  try {
    const m = evaluate(s, { id: "R", W: 1524000, H: 1219200, qty: 1, tracks: l?.tracks ?? 2, mix: l?.mixes[0] ?? "GG" }, { allowUnknown: true }).missing as unknown[];
    return [...new Set(m.map((x) => (typeof x === "string" ? x : (x as { label?: string; name?: string }).label ?? (x as { name?: string }).name ?? "")).filter(Boolean))];
  } catch { return []; }
}
function kindOfSys(sys: WinSys): string {
  if (sys === "normal") return "bombay";
  if (sys === "domal") return "domal";
  if (sys === "z_section") return "casement";
  const s = studioSystem(sys.slice(7));
  const t = s?.basedOn ? WINDOW_SYSTEMS.find((w) => w.id === s.basedOn!.id) : WINDOW_SYSTEMS.find((w) => w.id === s?.id);
  return t?.kind ?? (s?.series && s.series.type !== "other" ? s.series.type : "mine");
}
/** Normal 18's shutter pipe as this shop usually makes it. */
function usualNormal(): WinChoice | undefined {
  const base = usualWay(NORMAL, "section");
  return base ? windowChoices("bombay").find((c) => c.base === base) : undefined;
}
/** The track counts a system is offered in: only those it has a frame section for. */
function tracksOf(sys: WinSys): string[] {
  if (sys === "z_section") return [];
  if (!sys.startsWith("studio:")) return TRACKS.map(([v]) => v);
  const s = studioSystem(sys.slice(7));
  return s ? s.layouts.filter((l) => cutMixes(s, l.tracks, {}).length).map((l) => String(l.tracks)) : [];
}
/** The choices a picked system sets: its first layout for a Studio system. */
function sysPatch(sys: WinSys): Partial<Opts> {
  if (sys.startsWith("studio:")) {
    const made = answered.tracks ? tracksOf(sys) : [];
    const ls = studioSystem(sys.slice(7))?.layouts.filter((l) => !made.length || made.includes(String(l.tracks)));
    // a window from a quotation keeps its track count where this system is made in it
    const l = (answered.tracks && ls?.find((x) => String(x.tracks) === answered.tracks)) || ls?.[0];
    return { sys, tracks: String(l?.tracks ?? 2), mix: l?.mixes[0] ?? "GG", studioSw: "{}", studioPer: "[]", own: "" };
  }
  if (sys === "z_section") return { sys, own: "" };
  const t = answered.tracks && tracksOf(sys).includes(answered.tracks) ? answered.tracks : "2";
  return { sys, tracks: t, mix: MIXES[t][0][0], own: "" };
}

/** The shutter mixes of a track count this system can cut with these choices (a 4-track with no frame section is not offered). */
function cutMixes(s: StudioSystem, tracks: number, sw: Record<string, string>): string[] {
  const lay = s.layouts.find((l) => l.tracks === tracks);
  return (lay?.mixes ?? []).filter((mx) =>
    evaluate(s, { id: "Q", W: 1524000, H: 1219200, qty: 1, tracks, mix: mx, switches: sw }, { allowUnknown: true }).missing.length === 0
    || meetChoices(s, String(tracks), mx, sw).length > 0);
}

/** A built item back into the form's choices — used to edit it. */
function optsFromItem(it: JobItem): Opts {
  const m = it.meta;
  const o: Opts = { ...DEFAULT_OPTS };
  const pick = (k: keyof Opts, v: string | undefined) => { if (v) o[k] = v as never; };
  if (it.type === "door") {
    if (it.system === "z_section") { o.doorSys = "z"; pick("zDoorCenters", m.zDoorCenters); }
    pick("palla", m.palla); pick("chokhat", m.chokhat); pick("chokhatSize", m.chokhatSize); pick("doorMix", m.zonemix);
    if (m.zonemix) o.doorCenters = String(Math.min(4, Math.max(0, m.zonemix.length - 1)));
  } else if (it.type === "partition") {
    if (it.system === "z_section") { o.partSys = "z"; pick("zSize", m.zSize); }
    pick("partDoor", m.partDoor); pick("partDoorW", m.partDoorW); pick("partDoorH", m.partDoorH); pick("partBayFt", m.partBayFt);
    pick(it.system === "z_section" ? "zPartDoorCenters" : "partDoorCenters", m.partDoorCenters); pick("partDoorPalla", m.partDoorPalla);
    pick("partRowFt", m.partRowFt); pick("partSheetFt", m.partSheetFt);
  } else if (it.system === "studio") {
    o.sys = `studio:${m.studioId}`;
    pick("tracks", m.tracks); pick("mix", m.mix); pick("studioSw", m.studioSwitches); pick("studioPer", m.studioPerShutter);
    if (m.ownWays && m.studio) o.own = m.studio;
    pick("domalFix", m.domalFix); pick("domalFixFt", m.domalFixFt);
  } else if (it.system === "z_section") {
    o.sys = "z_section";
    pick("zType", m.zType); pick("zComboDir", m.zComboDir); pick("zFixedFt", m.zFixedFt); pick("zSash", m.zSashCount);
    pick("zSize", m.zSize);
  } else {
    o.sys = it.system === "domal" ? "domal" : "normal";
    pick("tracks", m.tracks); pick("mix", m.mix); pick("domalFix", m.domalFix); pick("domalFixFt", m.domalFixFt);
    o.normalSection = m.shutterSection === "60" ? "60" : "40";
  }
  // its opening, so an edit does not put it back to the system's default
  if (it.type === "window" && m.shutterSplit) o.opening = m.shutterSplit === "equal" ? "66" : "50";
  o.kind = kindOfSys(o.sys);
  return o;
}

/** One line a fabricator reads at a glance: "Domal 3 Track · 2 Glass + 1 Mesh". */
function itemLabel(it: JobItem): string {
  const m = it.meta;
  if (it.type === "door" && it.system === "z_section") {
    const c = parseInt(m.zDoorCenters ?? "0", 10) || 0;
    return `Z-Section door · 40×55 · ${c ? `${c} center${c > 1 ? "s" : ""}` : "no center"}`;
  }
  if (it.type === "partition" && it.system === "z_section") {
    const L = partitionLayout(it);
    const door = m.partDoor === "yes" ? ` + ${doorSizeText(m)} door${L.doorRails ? ` with ${L.doorRails} center` : ""}` : "";
    return `Z-Section partition ${m.zSize === "heavy" ? "40×55" : "40×40"}${door} · ${L.bays} × ${L.glassRows} glass panels`;
  }
  if (it.type === "door") {
    const scope = m.chokhat === "existing" ? " · shutter only" : ` + ${m.chokhatSize === "50" ? "50 × 25" : "63 × 40"} frame`;
    const centers = Math.max(0, (m.zonemix?.length ?? 3) - 1);
    return `Door · ${labelOf(PALLA, m.palla)} shutter${scope} · ${centers ? `${centers} center rail${centers === 1 ? "" : "s"}` : "no center rail"}`;
  }
  if (it.type === "partition") {
    // What gets built — panels across × panels high — not the gap rule behind it.
    const L = partitionLayout(it);
    const door = m.partDoor === "yes" ? ` + ${doorSizeText(m)} door, ${labelOf(PALLA, m.partDoorPalla ?? "60")}, ${L.doorRails ? `${L.doorRails} center` : "no center"}` : "";
    const sheet = parseFloat(m.partSheetFt ?? "0") > 0 ? ` · ${m.partSheetFt} ft bottom sheet` : "";
    return `Partition${door}${sheet} · ${L.bays} × ${L.glassRows} glass panels`;
  }
  if (it.system === "z_section") {
    const sashes = m.zType === "openable" || m.zType === "combo" ? ` · ${m.zSashCount ?? it.shutters.length} sash` : "";
    const base = `Z-Section ${m.zSize === "heavy" ? "40×55" : "40×40"} · ${labelOf(Z_TYPES, m.zType)}`;
    return m.zType === "combo"
      ? `${base} (${formatFtIn(feet(parseFloat(m.zFixedFt ?? "2") || 2))} fixed, ${labelOf(Z_DIRS, m.zComboDir).toLowerCase()})${sashes}`
      : `${base}${sashes}`;
  }
  if (it.system === "studio") {
    const s = systemOfItem(it);
    const n = parseInt(m.tracks ?? "", 10) || it.shutters.length;
    const share = m.shutterSplit === "equal" && [...(m.mix ?? "")].filter((k) => k !== "J").length >= 3 ? " · 66% opening" : "";
    const top = m.domalFix === "yes" && takesFixTop(s) ? ` · ${formatFtIn(feet(parseFloat(m.domalFixFt ?? "2") || 2))} fixed top` : "";
    return `${s?.name ?? "My system"} · ${s ? layoutLabel(s, n) : `${n}`} · ${studioMixText(m.mix ?? "")}${share}${top}`;
  }
  const name = it.system === "domal" ? "Domal" : m.shutterSection === "60" ? 'Normal Sliding 2½"' : "Normal Sliding";
  const mix = labelOf(MIXES[m.tracks ?? "2"] ?? [], m.mix);
  const fix = m.domalFix === "yes" ? ` · ${formatFtIn(feet(parseFloat(m.domalFixFt ?? "2") || 2))} fixed top` : "";
  // Shown only where it changes the cut: 3 or more glass shutters.
  const glass = it.shutters.filter((s) => s.kind !== "jali").length;
  const split = m.shutterSplit === "equal" && glass >= 3 ? " · 66% opening" : "";
  return `${name} ${m.tracks} Track · ${mix}${fix}${split}`;
}

/** The kind of window without its fixed-glass height — for "add more of this
 *  type" and the add header, where that height is typed again per window. */
function typeLabel(it: JobItem): string {
  return itemLabel(it).replace(/ · [^·]* fixed top$/, " · fixed top").replace(/\([^,()]* fixed, ([^)]*)\)/, "(fixed $1)");
}

/** Panel / glass size the way the workshop writes it — inches + sut. */
function sizeText(it: { width: Um; height: Um }): string {
  return `${formatFtInSut(it.width)} × ${formatFtInSut(it.height)}`;
}

function openingText(it: { width: Um; height: Um }): string {
  return `${formatFtIn(it.width)} × ${formatFtIn(it.height)}`;
}

/* ————————————————— page ————————————————— */

export default function FabriQ() {
  const [view, setView] = useState<"job" | "result">("job");
  const [items, setItems] = useState<JobItem[]>([]);
  const [jobName, setJobName] = useState("");
  const [shop, setShop] = useState<ShopProfile>({ name: "" });
  const [recent, setRecent] = useState<ProjectRec[]>([]);
  const [showSettings, setShowSettings] = useState(false);
  const [exitHint, setExitHint] = useState(false);
  /** when Back last reached the bottom of the app's own history */
  const [backAt, setBackAt] = useState(0);
  /** whether a job is open — read by the Back handler, which outlives renders */
  const hasItems = useRef(false);
  useEffect(() => { hasItems.current = items.length > 0; }, [items]);
  // the shop's own Studio systems and sections, for the system choice and the cut list
  useEffect(() => { loadLibrary(); }, []);
  /** the screen showing, for the Back handler */
  const viewNow = useRef<"job" | "result">("job");
  useEffect(() => { viewNow.current = view; }, [view]);
  /** set by "< Sizes": that Back goes to the job's sizes, not home */
  const toSizes = useRef(false);
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  /** a quotation being turned into a material list (founder 2026-11-30) */
  const [carry, setCarry] = useState<QuoteCarry | null>(null);
  const carryRef = useRef<QuoteCarry | null>(null);
  useEffect(() => { carryRef.current = carry; }, [carry]);
  /** The 45-second demo: shown once to a first-time user, and on request after. */
  const [demo, setDemo] = useState(false);
  /** came in by "Job Costing" on the first screen: what is made next opens on its cost (founder 2026-12-26) */
  const [costing, setCosting] = useState(false);
  const costingNow = useRef(false);
  useEffect(() => { costingNow.current = costing; }, [costing]);
  /** the phone had no room for the last change */
  const [unsaved, setUnsaved] = useState(false);
  /** The saved job this screen is editing. A ref: it must be readable the
   *  moment an item is added, before any re-render. */
  const projectId = useRef<string | null>(null);
  /** What was last written for this job — reopening a job must not count as
   *  changing it (that marked every opened job "Just now"). */
  const lastSaved = useRef("");

  // The page is server-rendered, where there is no storage — read it once mounted.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setShop(loadShop());
    // A job carried over from Instagram's browser to Chrome opens here.
    const carried = takeCarriedJob();
    const same = carried && loadProjects().find((p) => JSON.stringify(p.items) === JSON.stringify(carried.items));
    if (same) writeOpenJob(same.id);
    else if (carried) {
      const id = newProjectId();
      saveProject({
        id, title: autoTitle(carried.items), created: Date.now(), updated: Date.now(),
        items: carried.items, sqft: totalSqft(carried.items), scrapPct: 0, amount: 0, customer: carried.customer,
      });
      writeOpenJob(id);
    }
    const saved = loadProjects();
    setRecent(saved);
    // from a quotation: its material list opens, or a new one starts from its sizes
    const fromQuote = takeOpenJob();
    const quoteJob = fromQuote ? saved.find((p) => p.id === fromQuote) : undefined;
    const carried0 = !quoteJob ? readCarry() : null;
    clearCarry(); // taken once: a later visit to home does not start it again
    if (quoteJob) {
      writeOpenJob(quoteJob.id);
      projectId.current = quoteJob.id;
      lastSaved.current = JSON.stringify([quoteJob.items, quoteJob.customer ?? ""]);
      setItems(quoteJob.items);
      setJobName(quoteJob.customer ?? "");
      setView("result");
      window.history.pushState({ fabriq: "result" }, "");
    } else if (carried0) {
      writeOpenJob(null);
      setJobName(carried0.customer);
      setCarry(carried0);
    }
    const fromQuotation = !!quoteJob || !!carried0;
    // Count where this visit came from (WhatsApp link, Diwali box QR…).
    markSource();
    // the same phone, day after day (a short random code, nothing personal)
    markVisitor();
    // Arrived from a link (QR, Instagram, WhatsApp, the jump to Chrome):
    // start on the first screen, not on whatever job this browser had open
    // last time (that job stays under Recent jobs). The link's tags are then
    // taken out of the address, so a reload later is a reload, not a new
    // arrival.
    const url = new URL(window.location.href);
    const fromLink = [...url.searchParams.keys()].some((k) => k.startsWith("utm_"));
    if (fromLink) {
      if (!carried) writeOpenJob(null);
      [...url.searchParams.keys()].filter((k) => k.startsWith("utm_")).forEach((k) => url.searchParams.delete(k));
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
    // …and installs / openings from the phone's home screen.
    markInstalls();
    // Works offline once it has loaded one time — a workshop's signal is poor.
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => { /* still works online */ });
    }
    // The job that was open comes back open: a phone often reloads the page
    // after the fabricator shares a PDF to WhatsApp and returns.
    // Only within the same visit — the reload a phone does after a PDF is
    // shared. Opening the app afresh (closed and opened again, or from the
    // home screen) always starts on the first screen, the job waiting under
    // Recent jobs.
    let sameSession = false;
    try { sameSession = sessionStorage.getItem("fabriq.live") === "1"; sessionStorage.setItem("fabriq.live", "1"); } catch { /* no session storage: start fresh */ }
    const open = sameSession && !fromQuotation ? saved.find((p) => p.id === readOpenJob()) : undefined;
    if (open) {
      projectId.current = open.id;
      lastSaved.current = JSON.stringify([open.items, open.customer ?? ""]);
      setItems(open.items);
      setJobName(open.customer ?? "");
      // reloaded on the results: stay there, so Back still leads to the sizes
      // (known to the Back handler at once: it may be asked before the next render)
      hasItems.current = open.items.length > 0;
      if (window.history.state?.fabriq === "result") { setView("result"); viewNow.current = "result"; }
    }
    if (window.history.state?.fabriq === "cost") setCosting(true);
    // The demo never opens by itself: the fabricator came to work (often from
    // a WhatsApp link with the video already watched) — it is one tap away
    // under "How FabriQ works".
    // The first screen's entry is left as the browser made it (Next.js keeps
    // its own state there — rewriting it reloaded the page on Back). A spare
    // "guard" entry goes over it on the next tap (Chrome on Android skips
    // entries pushed without a tap), so Back there asks "press again to
    // exit" instead of closing the app mid-job.
    const guard = () => {
      if (!window.history.state?.fabriq) window.history.pushState({ fabriq: "guard" }, "");
    };
    document.addEventListener("click", guard, true);
    return () => document.removeEventListener("click", guard, true);
  }, []);

  // The phone's back button returns from the results to the sizes instead of
  // leaving the app: showing results pushes a history entry, back pops it.
  // Settings gets its own entry too, so back closes it instead of the app.
  useEffect(() => {
    const onPop = () => {
      const st = window.history.state;
      if (!st?.fabriq) {
        // Back at the bottom of the app's history: handled below, where it
        // can see whether a job is open.
        setBackAt(Date.now());
        return;
      }
      // An entry left over from before a reload (the phone reloads the page
      // after a PDF is shared): Settings or the demo are not open any more,
      // and Results with no job shows nothing. Back on it changed nothing on
      // screen, so the fabricator thought Back was broken — step past it.
      if (st.fabriq === "settings" || st.fabriq === "demo" || (st.fabriq === "result" && !hasItems.current)) {
        window.history.back();
        return;
      }
      // Back from the Material List goes straight to the first screen (the
      // job stays saved under Recent jobs) — only "< Sizes" goes to the sizes.
      if (viewNow.current === "result" && st.fabriq !== "result") {
        if (toSizes.current) toSizes.current = false;
        else { setBackAt(Date.now()); return; }
      }
      // Back from a job started by "Job Costing": the job is saved, the first screen shows
      if (costingNow.current && viewNow.current === "job" && st.fabriq !== "cost" && st.fabriq !== "add" && hasItems.current) { setBackAt(Date.now()); return; }
      if (st.fabriq !== "add") setCosting(st.fabriq === "cost");
      setShowSettings(false);
      setDemo(false);
      setView(window.history.state?.fabriq === "result" ? "result" : "job");
    };
    window.addEventListener("popstate", onPop);
    dropClosedSheets();
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const openSettings = () => {
    window.history.pushState({ fabriq: "settings" }, "");
    setShowSettings(true);
  };
  const openCosting = () => {
    window.history.pushState({ fabriq: "cost" }, "");
    setCosting(true);
    window.scrollTo({ top: 0 });
  };
  const openDemo = () => {
    window.history.pushState({ fabriq: "demo" }, "");
    setDemo(true);
  };
  const closeDemo = () => {
    markDemoSeen();
    if (window.history.state?.fabriq === "demo") window.history.back();
    else setDemo(false);
  };
  const closeSettings = () => {
    if (window.history.state?.fabriq === "settings") window.history.back();
    else setShowSettings(false);
  };
  const showResult = (job: JobItem[] = items, tab?: "quote" | "estimate") => {
    // Costing counts itself when it opens
    if (tab !== "estimate") markStep(tab === "quote" ? "quotation" : "material-list");
    markMade(job.map((it) => ({
      type: it.type, system: it.system, label: typeLabel(it),
      wFt: it.width / 304800, hFt: it.height / 304800, qty: it.qty,
    })), readUnit());
    window.history.pushState({ fabriq: "result" }, "");
    // straight to the Quotation or the Costing: one page past the Material List, as if its tab was tapped
    if (tab) window.history.pushState({ fabriq: "result", tab }, "");
    setView("result");
    window.scrollTo({ top: 0 });
  };
  const backToJob = () => {
    toSizes.current = true;
    // from the Cutting Sheet, Costing… that is two pages back: past the Material List too
    if (window.history.state?.tab) window.history.go(-2);
    else if (window.history.state?.fabriq === "result") window.history.back();
    else setView("job");
    window.scrollTo({ top: 0 });
  };

  /* Autosave — a job survives a refresh or a dead battery. localStorage only. */
  useEffect(() => {
    if (items.length === 0) return;
    const key = JSON.stringify([items, jobName]);
    if (key === lastSaved.current) return;
    lastSaved.current = key;
    const id = (projectId.current ??= newProjectId());
    // the quotation this job was made from opens it again from its own page
    if (carryRef.current) patchQuote(carryRef.current.quoteId, { jobId: id });
    const prev = loadProjects().find((p) => p.id === id);
    saveProject({
      id,
      title: autoTitle(items),
      created: prev?.created ?? Date.now(),
      updated: Date.now(),
      items,
      sqft: totalSqft(items),
      scrapPct: prev?.scrapPct ?? 0,
      amount: 0,
      customer: jobName.trim() || undefined,
    });
    writeOpenJob(id);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- known only once it was tried
    setUnsaved(!jobsKept());
  }, [items, jobName]);

  /** The system's shutter width (set in the system: half each or share the width) goes on
   *  each new or edited item, so a later change never alters a saved item silently. */
  const withShopChoices = (meta: Record<string, string>) => {
    if (meta.shutterSplit) return meta; // the window opening was chosen for this window
    const sys = meta.system?.startsWith("studio:") ? studioSystem(meta.system.slice(7))
      : meta.system === "normal" ? systemForWindow("normal-18") : meta.system === "domal" ? systemForWindow("domal-27") : undefined;
    const mode = sys?.switches.find((x) => x.id === "mode");
    return mode ? { ...meta, shutterSplit: mode.default === "half" ? "half" : "equal" } : meta;
  };

  const addItem = (type: OpeningType, w: Um, h: Um, qty: number, meta: Record<string, string>) => {
    setItems((prev) => {
      // Next free number, not length+1 — deleting W2 must not make two W3s.
      const n = prev.reduce((a, it) => Math.max(a, parseInt(it.id.slice(1), 10) || 0), 0) + 1;
      const it = buildJobItem(n, type, w, h, qty, withShopChoices(meta));
      return [...prev, { ...it, meta: { ...it.meta, ...jobMeta(prev) } }];
    });
  };

  /** Edited in place: same id, same position in the list. */
  const replaceItem = (id: string, type: OpeningType, w: Um, h: Um, qty: number, meta: Record<string, string>) => {
    const n = parseInt(id.slice(1), 10) || 1;
    setItems((prev) => {
      const next = buildJobItem(n, type, w, h, qty, withShopChoices(meta));
      const old = prev.find((it) => it.id === id)?.meta ?? {};
      // the job's pipes, and this window's own 90° / 45° cutting, stay as they were
      const own = Object.fromEntries((["joint", "sash", "doorSash"] as const).flatMap((k) => (old[k] ? [[k, old[k]]] : [])));
      const kept = { ...next, meta: { ...next.meta, ...jobMeta(prev), ...own } };
      return prev.map((it) => (it.id === id ? kept : it));
    });
  };

  const forgetJob = () => {
    writeOpenJob(null);
    projectId.current = null;
    lastSaved.current = "";
    setRecent(loadProjects());
  };

  const removeItem = (id: string): boolean => {
    // the × sits beside the pencil: one slip took a window, or the whole job with its last one, away
    const it = items.find((x) => x.id === id);
    if (it && !window.confirm(`Remove ${id} (${openingText(it)}${it.qty > 1 ? ` × ${it.qty}` : ""})?${items.length === 1 ? " It is the last one, so this job is deleted too." : ""}`)) return false;
    const next = items.filter((x) => x.id !== id);
    setItems(next);
    // An emptied job is not kept as a saved job holding the last item removed.
    if (next.length === 0 && projectId.current) {
      removeProject(projectId.current);
      setJobName("");
      forgetJob();
    }
    return true;
  };

  /** Close the open job — it stays saved under Recent jobs — and show the first screen. */
  const goHome = () => {
    setCosting(false);
    if (window.history.state?.fabriq === "cost") window.history.replaceState({ fabriq: "guard" }, "");
    setCarry(null);
    setItems([]);
    setJobName("");
    forgetJob();
    setView("job");
    window.scrollTo({ top: 0 });
  };
  // Back on a job goes to the first screen (the job stays saved under Recent
  // jobs), not out of the app. Back on the first screen warns; the next Back
  // leaves, unless a tap first puts the guard back in place.
  useEffect(() => {
    if (!backAt) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (items.length > 0) { goHome(); return; }
    setExitHint(true);
    if (exitTimer.current) clearTimeout(exitTimer.current);
    exitTimer.current = setTimeout(() => setExitHint(false), 2500);
  }, [backAt]); // eslint-disable-line react-hooks/exhaustive-deps

  const newJob = () => {
    setItems([]);
    setJobName("");
    forgetJob();
    backToJob();
  };

  const openProject = (p: ProjectRec, tab?: "estimate") => {
    writeOpenJob(p.id);
    projectId.current = p.id;
    lastSaved.current = JSON.stringify([p.items, p.customer ?? ""]);
    setItems(p.items);
    setJobName(p.customer ?? "");
    showResult(p.items, tab);
  };

  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-32 pt-3">
      {view === "job" ? (
        <JobScreen
          items={items}
          shopName={shop.name}
          jobName={jobName}
          onJobName={setJobName}
          onAdd={addItem}
          onReplace={replaceItem}
          onRemove={removeItem}
          onDone={(tab) => showResult(items, tab)}
          onSettings={openSettings}
          onDemo={openDemo}
          recent={recent}
          onOpenRecent={(p) => openProject(p, costing ? "estimate" : undefined)}
          costing={costing}
          onCosting={openCosting}
          onHome={goHome}
          unsaved={unsaved}
          carry={carry}
          onCarryDone={(key) => setCarry((c) => (c ? { ...c, done: [...c.done, key] } : c))}
          onCarryClose={() => setCarry(null)}
          onRemoveRecent={(p) => {
            if (window.confirm(`Delete "${p.customer || p.title}"? This cannot be undone.`)) setRecent(removeProject(p.id));
          }}
        />
      ) : (
        <Result
          items={items}
          shop={shop}
          jobName={jobName.trim()}
          onBack={backToJob}
          onNew={newJob}
          onScrap={(pct) => { if (projectId.current) patchProject(projectId.current, { scrapPct: pct }); }}
          onItems={setItems}
          jobId={() => projectId.current}
        />
      )}
      {demo && <DemoModal onClose={closeDemo} />}
      {/* the quotation, announced once to fabricators who already use the app */}
      <WhatsNewQuote allowed={view === "job" && items.length === 0 && !demo && !showSettings} />
      {showSettings && (
        <SettingsModal
          shop={shop}
          onSave={(s) => { setShop(s); saveShop(s); closeSettings(); }}
          onKeep={(s) => { setShop(s); saveShop(s); }}
          onClose={closeSettings}
        />
      )}
      {exitHint && (
        <div role="status" className="no-print fixed inset-x-0 z-50 flex justify-center px-4"
          style={{ bottom: "calc(24px + env(safe-area-inset-bottom))" }}>
          <div className="rounded-full px-4 py-2 text-sm font-semibold text-white" style={{ background: "var(--ink)" }}>
            Press back again to exit
          </div>
        </div>
      )}
    </main>
  );
}

/* ————————————————— job screen ————————————————— */

/** The form's last choices, kept for the session: opening the Material List
 *  unmounts this screen, and "add same again" must remember Domal / 3 Track /
 *  fixed top without asking again. */
const lastForm: { type: OpeningType; opts: Opts } = { type: "window", opts: DEFAULT_OPTS };

/** One plain sentence for a layout that doesn't fit, naming the part. */
function layoutError(e: unknown): string {
  if (e instanceof ImpossibleLayoutError) {
    return `This layout does not fit this size — the ${e.part.toLowerCase()} would be ${formatFtInSut(e.size)}. ` +
      `Check the size, or choose a smaller fixed part or door.`;
  }
  if (e instanceof PieceTooLongError) {
    return `One piece would be ${toFeet(e.piece.length).toFixed(1)} ft, but the pipe is only ${toFeet(e.barLength).toFixed(0)} ft — enter this opening as two parts.`;
  }
  return "This size cannot be built with this system — please check the size.";
}

/**
 * Adding an item is a short series of screens, ONE question each, every
 * answer a picture of what it builds — a fabricator recognises a drawing of
 * a 3-track window faster than he reads "3 Track · 2 Glass + 1 Mesh". The
 * old single form put 28–36 buttons and 5–7 questions on the first screen
 * and pushed its own "Add" button off-screen as choices opened up.
 *
 * A partition asks its sizes BEFORE its dividers: the divider screens draw
 * the partition actually being made, so the gap each choice leaves is real.
 */
type StepId =
  | "type" | "kind" | "system" | "normalSection" | "studioOpts" | "meet" | "tracks" | "mix" | "opening" | "domalFix"
  | "zType" | "zDir" | "zSash" | "zProfile" | "check"
  | "doorSys" | "doorCenters" | "zDoorCenters" | "doorFrame" | "doorSection"
  | "partSys" | "partDoor" | "partDoorSize" | "partDoorCenters" | "partDoorPipe" | "size" | "partBays" | "partRows";

/** One question per screen — only the ones this choice actually needs. */
/**
 * What a quotation already said about the item being added from it (founder 2026-11-30:
 * "what was given to make the quotation is not asked again"): those screens are left out.
 * Empty for every other flow.
 */
const answered: { skip: Set<StepId>; tracks?: string } = { skip: new Set<StepId>() };
function setAnswered(skip: Set<StepId>, tracks?: string) { answered.skip = skip; answered.tracks = tracks; }
function stepsFor(type: OpeningType, o: Opts): StepId[] {
  const all = allSteps(type, o);
  if (!answered.skip.size) return all;
  return all.filter((st) => {
    if (!answered.skip.has(st)) return true;
    // the quotation's track count stands only where this system is made in it
    return st === "tracks" && !tracksOf(o.sys).includes(answered.tracks ?? "");
  });
}
function allSteps(type: OpeningType, o: Opts): StepId[] {
  if (type === "door") {
    return ["type", "doorSys", ...(o.doorSys === "z" ? ["zDoorCenters"] as const : ["doorFrame", "doorCenters", "doorSection"] as const), "size"];
  }
  if (type === "partition") {
    const door: StepId[] = ["partDoor", ...(o.partDoor === "yes" ? ["partDoorSize" as const, "partDoorCenters" as const, ...(o.partSys === "z" ? [] : ["partDoorPipe" as const])] : [])];
    // sheet or glass in a panel is not asked: it does not change the pipes (founder 2026-12-31)
    const kind: StepId[] = o.partSys === "z" ? ["zProfile", ...door] : door;
    return ["type", "partSys", ...kind, "size", "partBays", "partRows"];
  }
  // Window, then one list of every window system (Normal 18 mm first, then Domal 20 mm…)
  const head: StepId[] = ["type", "system", ...(o.kind === "bombay" && windowChoices("bombay").length > 1 ? ["normalSection" as const] : [])];
  if (o.sys.startsWith("studio:")) {
    const st = studioSystem(o.sys.slice(7));
    const opts: StepId[] = st && otherSwitches(st).length ? ["studioOpts"] : [];
    const sides = st ? meetChoices(st, o.tracks, o.mix, parseSw(o.studioSw)) : [];
    const meet: StepId[] = sides.length > 1 ? ["meet"] : [];
    const opening: StepId[] = st && glassOf(o.mix) >= 3 && canShare(st, o.tracks) ? ["opening"] : [];
    return [...head, ...opts, "tracks", "mix", ...opening, ...meet, ...(takesFixTop(st) ? ["domalFix" as const] : []), ...checkStep(o), "size"];
  }
  if (o.sys === "z_section") {
    return [
      ...head, "zType",
      ...(o.zType === "combo" ? ["zDir" as const] : []),
      ...(o.zType === "openable" || o.zType === "combo" ? ["zSash" as const] : []),
      // a Z door is always the big section — nothing to ask
      ...(o.zType !== "door" ? ["zProfile" as const] : []),
      "size",
    ];
  }
  // glass or mesh is asked on every track count (founder 2026-12-31: a 2-track Normal took 2 glass by itself)
  const opening: StepId[] = glassOf(o.mix) >= 3 ? ["opening"] : [];
  return [...head, "tracks", "mix", ...opening, "domalFix", ...checkStep(o), "size"];
}

/**
 * Each question as a fabricator says it at the counter, in Hinglish (founder 2026-11-25: "sawal
 * aisa pucho ki fabricator aasani se pakad le", e.g. "Shutter me interlock wali side kya lagega?").
 * The choices under it answer it; no other line is needed.
 */
const STEP_TITLE: Record<StepId, string> = {
  type: "Kya banana hai?",
  kind: "Window kaunsi hai?",
  studioOpts: "Kaunsa section lagega?",
  meet: "Shutter me interlock wali side kya lagega?",
  system: "Window kis series me banegi?",
  normalSection: "Shutter kis pipe ka banega?",
  opening: "Window kitni khulegi?",
  tracks: "Frame kitne track ka hai?",
  mix: "Kitne glass, kitne wire mesh shutter?",
  domalFix: "Upar fix glass lagega?",
  zType: "Window khulegi ya fix rahegi?",
  zDir: "Fix glass kis taraf lagega?",
  zSash: "Kitne shutter khulenge?",
  zProfile: "Z section kaunsa lagega?",
  doorSys: "Door kaunsa banega?",
  doorCenters: "Door me kitne center lagenge?",
  zDoorCenters: "Door me kitne center lagenge?",
  doorFrame: "Chaukhat kaunsi lagegi?",
  doorSection: "Door ka shutter kis pipe ka banega?",
  partSys: "Partition kaunsa banega?",
  partDoor: "Partition me door lagega?",
  partDoorSize: "Door ka naap kya hai?",
  partDoorCenters: "Partition ke door me kitne center lagenge?",
  partDoorPipe: "Partition ka door kis pipe ka banega?",
  size: "Naap daaliye",
  partBays: "Khadi pipe kitni doori par?",
  partRows: "Leti pipe kitni doori par?",
  check: "Apni window check kijiye",
};

/** The built-in series a sliding window's choice comes from ("normal-18", "domal-27"…), when its
 *  pipes can be checked before the size (founder 2026-11-24). */
function wayBase(o: Opts): string | null {
  if (o.sys === "normal") return o.normalSection === "60" ? "normal-18-60" : "normal-18";
  if (o.sys === "domal") return "domal-27";
  if (o.sys === "z_section") return "z-40";
  if (!o.sys.startsWith("studio:")) return null;
  const st = studioSystem(o.sys.slice(7));
  return st ? st.basedOn?.id ?? st.id : null;
}
const checkBase = (o: Opts) => (o.sys === "z_section" ? null : wayBase(o));
/** The usual answers put on the questions still to come after `step` (all of them, without one):
 *  each comes already marked, and what was answered on this window stays. */
function withUsual(o: Opts, step?: StepId): Opts {
  const b = wayBase(o);
  if (!b) return o;
  const steps = allSteps("window", o), left = new Set(steps.slice(step ? steps.indexOf(step) + 1 : 0));
  const out = { ...o };
  if (left.has("opening")) out.opening = usualWay(b, "opening") ?? o.opening;
  if (left.has("zProfile")) out.zSize = usualWay(b, "zProfile") ?? o.zSize;
  const st = o.sys.startsWith("studio:") ? studioSystem(o.sys.slice(7)) : undefined;
  if (!st) return out;
  let sw = parseSw(o.studioSw);
  if (left.has("studioOpts")) for (const x of otherSwitches(st)) {
    const v = usualWay(b, `opt:${x.id}`);
    if (v && x.options.some((op) => op.value === v)) sw[x.id] = v;
  }
  if (left.has("meet")) {
    const c = meetFor(meetChoices(st, o.tracks, o.mix, sw), usualWay(b, "meet"));
    if (c) { sw = { ...sw, ...c.sw }; out.studioPer = JSON.stringify(c.per); }
  }
  out.studioSw = JSON.stringify(sw);
  return out;
}
/** The check pages come before the size where this series has something to ask. */
const checkStep = (o: Opts): StepId[] => {
  const b = checkBase(o), sys = checkSystem(o);
  const switches = o.sys.startsWith("studio:") ? parseSw(o.studioSw) : undefined;
  return b && sys && checkNeeded(sys, b, { tracks: parseInt(o.tracks, 10) || 2, mix: o.mix, switches }) ? ["check"] : [];
};
/** The series as the shop has it now, for its check pages. */
const checkSystem = (o: Opts) => (o.sys.startsWith("studio:") ? studioSystem(o.sys.slice(7)) : checkBase(o) ? systemForWindow(checkBase(o)!) : undefined);

/** The size screen names what is measured, so a partition's size never
 *  reads like the door size asked just before it. */
function sizeTitle(type: OpeningType, o: Opts): string {
  if (type === "partition") return "Partition ka poora naap daaliye";
  if (type === "door") return o.doorSys === "normal" && o.chokhat !== "needed" ? "Chaukhat me door baithne ki jagah ka naap daaliye" : "Door ka naap daaliye";
  return "Window ka naap daaliye";
}

const SAMPLE_SIZE: Record<OpeningType, [number, number]> = { window: [6, 5], door: [3, 7], partition: [10, 8] };

/** The item these choices build, at a typical size — drawn on the option cards. */
/** Picture choices before the fixed-glass question are drawn without a fixed
 *  part — a remembered "fixed top" from the last window would otherwise show
 *  on every 2 Track / 3 Track tile and read as part of that choice. */
const noFix = (o: Opts): Opts => ({ ...o, domalFix: "no", zType: o.zType === "combo" ? "openable" : o.zType });

function sample(type: OpeningType, o: Opts): JobItem {
  const [w, h] = SAMPLE_SIZE[type];
  return buildJobItem(1, type, feet(w), feet(h), 1, metaFor(type, o));
}


/** One line of the size list: width, height and how many of that size —
 *  and, for a partition, its own divider gaps (each partition is drawn and
 *  asked about on its own; two partitions rarely want the same grid). */
interface SizeRow { w: string; h: string; fix: string; qty: number; bay?: string; row?: string }
const emptyRow = (): SizeRow => ({ w: "", h: "", fix: "", qty: 1 });
const isEmptyRow = (r: SizeRow) => !(r.w + r.h + r.fix).trim();
type BoxKey = "w" | "h" | "fix";

/** The fixed glass of a Domal "fixed top" or a Z-section "fixed + openable"
 *  differs window to window, so it is typed with each size, not picked once. */
function fixedPart(type: OpeningType, o: Opts): string | null {
  if (type !== "window") return null;
  if ((o.sys === "domal" || o.sys === "normal" || (o.sys.startsWith("studio:") && takesFixTop(studioSystem(o.sys.slice(7))))) && o.domalFix === "yes") return "Fixed top";
  if (o.sys === "z_section" && o.zType === "combo") return o.zComboDir === "top" ? "Fixed top" : o.zComboDir === "both" ? "Each fixed side" : o.zComboDir === "center" ? "Fixed middle" : "Fixed side";
  return null;
}

const atKey = (step: string, toPart = 0, page = 0) => `${step}/${toPart}/${page}`;
/** The add flow as it was, kept for a reload the phone does by itself. */
const FLOW_KEY = "fabriq.flow.v1";
interface KeptFlow {
  flow: { step: StepId; editing: string | null; start: StepId };
  type: OpeningType; o: Opts; rows: SizeRow[]; editDims: { w: string; h: string; wu: Um; hu: Um } | null;
  seenPart: number; skip: StepId[]; tracks?: string; carry: string | null;
}

function JobScreen({
  items, shopName, jobName, onJobName, onAdd, onReplace, onRemove, onDone, onSettings, onDemo,
  recent, onOpenRecent, onRemoveRecent, onHome, costing, onCosting, carry, onCarryDone, onCarryClose, unsaved,
}: {
  /** the phone's storage is full: this job is only on the screen */
  unsaved?: boolean;
  /** the screen was opened for a job's cost: the cost comes first on it */
  costing: boolean;
  onCosting: () => void;
  /** a quotation being turned into this job, item by item */
  carry?: QuoteCarry | null;
  onCarryDone?: (key: string) => void;
  onCarryClose?: () => void;
  items: JobItem[];
  shopName: string;
  jobName: string;
  onJobName: (v: string) => void;
  onAdd: (type: OpeningType, w: Um, h: Um, qty: number, meta: Record<string, string>) => void;
  onReplace: (id: string, type: OpeningType, w: Um, h: Um, qty: number, meta: Record<string, string>) => void;
  /** false = the shop thought again and it stays */
  onRemove: (id: string) => boolean;
  onDone: (tab?: "quote" | "estimate") => void;
  onSettings: () => void;
  onDemo: () => void;
  recent: ProjectRec[];
  onOpenRecent: (p: ProjectRec) => void;
  onRemoveRecent: (p: ProjectRec) => void;
  /** close this job (it stays under Recent jobs) and show the first screen */
  onHome: () => void;
}) {
  const [type, setType] = useState<OpeningType>(() => lastForm.type);
  const [o, setO] = useState<Opts>(() => lastForm.opts);
  useEffect(() => { lastForm.type = type; lastForm.opts = o; }, [type, o]);
  /** The add/edit flow, when open: which screen, and which item is being edited. */
  /** `start` is the screen the flow opened on — Back from it leaves the flow,
   *  never steps into a question that was answered before it opened. */
  const [flow, setFlow] = useState<{ step: StepId; editing: string | null; start: StepId } | null>(null);
  /**
   * A new version went live while this app sat open in the background (founder 2026-11-26: "purana
   * version hi chalta rehta hai"). When the app comes back, or every 20 minutes, it asks /version.json;
   * if the build changed it reloads at once — unless a window is being added, then it offers Update.
   */
  const [newVersion, setNewVersion] = useState(false);
  const inFlow = useRef(false);
  useEffect(() => { inFlow.current = !!flow; }, [flow]);
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || BUILD_ID === "dev") return;
    let busy = false;
    const check = async () => {
      if (busy || document.visibilityState !== "visible") return;
      busy = true;
      try {
        const r = await fetch(`/version.json?t=${Date.now()}`, { cache: "no-store" });
        const { build } = (await r.json()) as { build?: string };
        if (build && build !== BUILD_ID) {
          // a login under way (back from reading the SMS) is not interrupted either: the next check does it
          if (document.documentElement.classList.contains("fq-gate")) return;
          if (inFlow.current) setNewVersion(true); else window.location.reload();
        }
      } catch { /* offline: keep working */ } finally { busy = false; }
    };
    const onShow = () => { if (document.visibilityState === "visible") void check(); };
    document.addEventListener("visibilitychange", onShow);
    window.addEventListener("focus", onShow);
    const t = window.setInterval(check, 20 * 60 * 1000);
    return () => { document.removeEventListener("visibilitychange", onShow); window.removeEventListener("focus", onShow); window.clearInterval(t); };
  }, []);
  /** the window-system list's tab: all, or one kind */
  const [sysTab, setSysTab] = useState<string>("all");
  /** systems the shop pinned to the top of the list (this phone) */
  const [pins, setPins] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(PINS_KEY) || "[]"); } catch { return []; } });
  const togglePin = (key: string) => setPins((cur) => {
    const next = cur.includes(key) ? cur.filter((x) => x !== key) : [key, ...cur];
    try { localStorage.setItem(PINS_KEY, JSON.stringify(next)); } catch { /* this visit only */ }
    return next;
  });
  /** a window system opened from its ⋮ menu (View) */
  const [sysView, setSysView] = useState<{ sys: StudioSystem; title: string } | null>(null);
  /** a system picked while its cuts are not all filled (founder 2026-12-04: "window banane wale se system par
   *  ja rahe hai") — said on the spot, with the way forward, instead of leaving the job for Settings */
  const [unready, setUnready] = useState<{ sys: StudioSystem; title: string; missing: string[]; fallback?: { sys: WinSys; kind: string } } | null>(null);
  /** Which partition the divider screens are on (index into readyIdx). */
  const [part, setPart] = useState(0);
  /** The furthest partition shown so far — one not reached yet inherits the gaps before it. */
  const [seenPart, setSeenPart] = useState(0);
  /** The sizes being typed. Every line stays on screen, editable, until the
   *  flow is finished — nothing joins the job a moment after it is typed. */
  const [rows, setRows] = useState<SizeRow[]>([emptyRow()]);
  /** more than one size is being typed: only then does an empty line wait under the last one.
   *  With one size, that line pushed "Add 1 window" under the keyboard, and four new users
   *  stopped right there (2026-12-29). */
  const [manySizes, setManySizes] = useState(false);
  /** feet / inch / mm — what the size boxes read, remembered on this phone */
  const [unit, setUnit] = useState<SizeUnit>(readUnit);
  const [justAdded, setJustAdded] = useState<string[]>([]);
  const [showAll, setShowAll] = useState(false);
  /** The exact size of the item being edited, with the boxes it was shown as —
   *  the boxes are rounded to the sut, so an untouched size keeps its real value. */
  const [editDims, setEditDims] = useState<{ w: string; h: string; wu: Um; hu: Um } | null>(null);
  /** the check page's own question, for the heading */
  const [checkQ, setCheckQ] = useState<string | null>(null);
  /** said once when a typed size switched the unit by itself */
  const [unitNote, setUnitNote] = useState<string | null>(null);

  /* —— the phone's back button ——
   * Every screen of the flow is its own history entry, pushed by the tap
   * that moves forward. Back — the phone's or the ← in the header — is
   * always history.back(), and the entry it lands on names the screen.
   * Nothing is ever pushed from inside a Back: Chrome on Android marks an
   * entry that pushes without a tap as skippable, and the next Back then
   * jumped straight out of the app. */
  const flowOpen = useRef(false);
  /** which of the check pages shows (the frame, the glass shutter, the wire mesh shutter) */
  const [checkPage, setCheckPage] = useState(0);
  /** the page showing, so a Back that only closed a menu over it is told from one that moves */
  const shownAt = useRef("");
  useEffect(() => { shownAt.current = flow ? atKey(flow.step, part, checkPage) : ""; }, [flow, part, checkPage]);
  const closing = useRef(false);
  useEffect(() => { flowOpen.current = !!flow; }, [flow]);
  useEffect(() => {
    const onPop = () => {
      const st = window.history.state;
      if (st?.fabriq === "add") {
        // a step of an add flow that is no longer open (left over from before
        // a reload) — nothing to show, so Back goes on past it
        if (!flowOpen.current) { window.history.back(); return; }
        // a menu or sheet over this same page closed: nothing moves
        if (shownAt.current === atKey(st.step, st.part, st.page)) return;
        setFlow((f) => (f ? { ...f, step: st.step } : f));
        setPart(st.part ?? 0);
        setCheckPage(st.page ?? 0);
        window.scrollTo({ top: 0 });
        return;
      }
      if (closing.current) { closing.current = false; return; }
      // Back from the flow's first screen: out of the flow, one page.
      if (flowOpen.current) { setFlow(null); window.scrollTo({ top: 0 }); }
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const openFlow = (step: StepId, editing: string | null = null) => {
    window.history.pushState({ fabriq: "add", step, part: 0, depth: 1 }, "");
    setCheckPage(0);
    setFlow({ step, editing, start: step });
    window.scrollTo({ top: 0 });
  };
  /** Out of the flow after Add / Save / Cancel: every screen it pushed is
   *  stepped back over at once, so Back on the list does not reopen it. */
  const closeFlow = () => {
    setFlow(null);
    const st = window.history.state;
    if (st?.fabriq === "add") { closing.current = true; window.history.go(-(st.depth ?? 1)); }
    window.scrollTo({ top: 0 });
  };

  // Just-added items are scrolled into view and glow briefly, so the
  // fabricator SEES them land in the list.
  useEffect(() => {
    if (!justAdded.length || flow) return;
    document.getElementById(`item-${justAdded[justAdded.length - 1]}`)?.scrollIntoView({ block: "center", behavior: "smooth" });
    const t = setTimeout(() => setJustAdded([]), 2500);
    return () => clearTimeout(t);
  }, [justAdded, flow]);

  const steps = stepsFor(type, o);
  /** what was answered comes marked on the next window (it is asked again: founder 2026-12-26) */
  const keepWay = (base: string | null, id: string, pick: string) => { if (base && !flow?.editing) rememberWay(base, id, pick); };
  /** Forward to a screen — a new history entry, pushed by the tap that asked for it. */
  const go = (step: StepId, toPart: number = part, page = 0) => {
    const depth = (window.history.state?.fabriq === "add" ? window.history.state.depth ?? 1 : 0) + 1;
    window.history.pushState({ fabriq: "add", step, part: toPart, page, depth }, "");
    setCheckPage(page);
    setFlow((f) => (f ? { ...f, step } : f));
    window.scrollTo({ top: 0 });
  };
  /** Apply a choice; move on unless the screen has more to ask. */
  const choose = (patch: Partial<Opts>, advance = true, nextType: OpeningType = type) => {
    // an item being changed keeps its own choices
    const next = flow?.editing || nextType !== "window" ? { ...o, ...patch } : withUsual({ ...o, ...patch }, flow?.step);
    setO(next);
    if (!advance || !flow) return;
    const st = stepsFor(nextType, next);
    const at = st.indexOf(flow.step);
    go(at >= 0 ? st[Math.min(at + 1, st.length - 1)] : st[st.length - 1]);
  };

  /* —— sizes —— */
  // A partition's bare "20" is 20 ft (they run up to 25 ft); a window's is 20".
  const feetBelow = type === "partition" ? 26 : undefined;
  const fixLabel = fixedPart(type, o);
  /** Line i's meta: the shared choices, with its own fixed glass and divider gaps on top. */
  const metaOf = (row: SizeRow | undefined) => {
    const m = metaFor(type, o);
    if (!row) return m;
    const fx = fixLabel ? parseSizeIn(row.fix, unit) : null;
    if (fx) m[o.sys === "z_section" ? "zFixedFt" : "domalFixFt"] = String(Math.round(toFeet(fx) * 10000) / 10000);
    if (type === "partition") {
      if (row.bay) m.partBayFt = row.bay;
      if (row.row) m.partRowFt = row.row;
    }
    return m;
  };
  /** Why this size cannot be built as chosen — said on its own line, at once. */
  const problemOf = (wu: Um, hu: Um, row: SizeRow): string | null => {
    const warn = openingWarning(wu, hu);
    if (warn) return warn;
    try {
      estimate([buildJobItem(1, type, wu, hu, 1, metaOf(row))]);
      return null;
    } catch (e) {
      return layoutError(e);
    }
  };
  const parsed = useMemo(() => rows.map((row) => {
    const wu = parseSizeIn(row.w, unit, feetBelow), hu = parseSizeIn(row.h, unit, feetBelow);
    const fu = fixLabel ? parseSizeIn(row.fix, unit) : null;
    const empty = isEmptyRow(row);
    const unreadable = (row.w.trim() && wu === null) || (row.h.trim() && hu === null) || (fixLabel && row.fix.trim() && fu === null);
    const needFix = !!fixLabel && fu === null;
    // a size that cannot be read is said under its own box
    const warn = !unreadable && wu !== null && hu !== null && !needFix ? problemOf(wu, hu, row) : null;
    return { wu, hu, fu, empty, warn, ready: wu !== null && hu !== null && !needFix && !warn };
  }), [rows, type, o, unit]); // eslint-disable-line react-hooks/exhaustive-deps
  const filled = parsed.filter((p) => !p.empty);
  /** pieces, not lines: one 5' × 5' line with Qty 10 adds 10 windows */
  const readyPieces = parsed.reduce((a, p, i) => a + (p.ready ? rows[i].qty : 0), 0);
  const allReady = filled.length > 0 && filled.every((p) => p.ready);
  /** What keeps the size page from going on, for its button: the first line that is not finished. */
  const stillNeeds = (): string => {
    const i = parsed.findIndex((p) => !p.empty && !p.ready);
    if (i < 0) return "Enter width and height";
    const p = parsed[i], line = filled.length > 1 ? `Size ${i + 1}: ` : "";
    if (p.warn) return `${line}check this size`.replace(/^c/, "C");
    const need = [p.wu === null ? "width" : "", p.hu === null ? "height" : "", fixLabel && p.fu === null ? fixLabel.toLowerCase() : ""].filter(Boolean);
    return `${line}enter ${need.join(", ").replace(/, ([^,]*)$/, " and $1")}`.replace(/^e/, "E");
  };
  /** The real size of line i — an edited item's untouched size keeps its exact value. */
  const sizeOf = (i: number) => {
    const e = editDims, p = parsed[i];
    return {
      wu: e && i === 0 && rows[0].w === e.w ? e.wu : p.wu!,
      hu: e && i === 0 && rows[0].h === e.h ? e.hu : p.hu!,
    };
  };
  /** The lines that will be added, in order — the divider screens walk them one by one. */
  const readyIdx = parsed.flatMap((p, i) => (p.ready ? [i] : []));
  const pr = readyIdx[Math.min(part, readyIdx.length - 1)] ?? 0;

  /** Everything typed joins the job together, only when the flow is finished. */
  const finish = (rs: SizeRow[] = rows) => {
    if (!flow || !allReady) return;
    if (flow.editing) {
      const { wu, hu } = sizeOf(0);
      onReplace(flow.editing, type, wu, hu, rs[0].qty, metaOf(rs[0]));
      setJustAdded([flow.editing]);
    } else {
      // Same numbering the list uses: the next free numbers, in order.
      let n = items.reduce((a, it) => Math.max(a, parseInt(it.id.slice(1), 10) || 0), 0);
      const ids: string[] = [];
      parsed.forEach((p, i) => {
        if (!p.ready) return;
        const { wu, hu } = sizeOf(i);
        onAdd(type, wu, hu, rs[i].qty, metaOf(rs[i]));
        ids.push(`${idPrefix(type)}${++n}`);
      });
      setJustAdded(ids);
      if (carryKey.current) { onCarryDone?.(carryKey.current); carryKey.current = null; }
    }
    closeFlow();
  };
  const afterSize = steps.slice(steps.indexOf("size") + 1);
  const sizesDone = () => {
    if (!allReady) return;
    if (!afterSize.length) { finish(); return; }
    // Every partition starts from the last gaps used; each is then shown on its own.
    setRows((rs) => rs.map((r) => ({ ...r, bay: r.bay ?? o.partBayFt, row: r.row ?? o.partRowFt })));
    setPart(0); setSeenPart(0);
    go(afterSize[0], 0);
  };
  /** Set this partition's gap — and remember it as the default for the next one. */
  const setGap = (key: "bay" | "row", v: string) => {
    setRows((rs) => rs.map((r, k) => (k === pr ? { ...r, [key]: v } : r)));
    setO((x) => ({ ...x, [key === "bay" ? "partBayFt" : "partRowFt"]: v }));
  };
  /** After a partition's horizontal lines: the next partition, starting from these gaps. */
  const nextPartition = () => {
    const nx = readyIdx[part + 1];
    if (nx === undefined) { finish(); return; }
    if (part + 1 > seenPart) {
      const cur = rows[pr];
      setRows((rs) => rs.map((r, k) => (k === nx ? { ...r, bay: cur.bay, row: cur.row } : r)));
      setSeenPart(part + 1);
    }
    setPart(part + 1);
    go("partBays", part + 1);
  };
  /** The rest take this partition's lines, and everything is added at once. */
  const sameForRest = () => {
    const cur = rows[pr];
    const later = new Set(readyIdx.slice(part + 1));
    const rs = rows.map((r, k) => (later.has(k) ? { ...r, bay: cur.bay, row: cur.row } : r));
    setRows(rs);
    finish(rs);
  };

  const typedAnything = !flow?.editing && rows.some((r) => !isEmptyRow(r));
  /** Leaving the flow drops sizes not yet added — never without asking. */
  const leave = () => {
    if (typedAnything && !window.confirm(`Discard the ${plural(filled.length, "size")} you typed?`)) return;
    closeFlow();
  };
  /** The ← in the header: exactly what the phone's Back does. */
  const back = () => {
    if (!flow) return;
    if (window.history.state?.fabriq === "add") window.history.back(); else closeFlow();
  };

  const startAdd = (step: StepId) => {
    setAnswered(new Set());
    setRows([emptyRow()]); setManySizes(false); setEditDims(null); setUnitNote(null);
    openFlow(step);
  };
  /** Straight from the home screen's Window / Door / Partition — the type is
   *  already answered, so the flow opens on the first real question. */
  const startType = (t: OpeningType) => {
    setType(t);
    startAdd(stepsFor(t, o)[1]);
  };
  /** One item of a quotation: its sizes are already typed; the flow asks only what a
   *  material list needs and a quotation does not (the exact system, shutters…). */
  const carryKey = useRef<string | null>(null);
  const startCarry = (g: CarryGroup) => {
    carryKey.current = g.key;
    const series = g.series.trim().toLowerCase();
    const isZ = /^z/.test(series);
    let next: Opts = { ...o };
    const skip = new Set<StepId>();
    // known before a system is picked: it starts on this track count where it is made in it
    const tracks = g.type === "window" && g.tracks ? String(g.tracks) : undefined;
    setAnswered(skip, tracks);
    if (tracks) skip.add("tracks");
    if (g.type === "window") {
      // the series names the family; one system in it is that system, more are shown alone
      const kind = isZ ? "casement" : series.startsWith("domal") ? "domal" : series.startsWith("euro") ? "euro" : series.startsWith("gulf") ? "gulf" : series.startsWith("normal") ? "bombay" : "";
      const choices = kind ? windowChoices(kind) : [];
      if (choices.length === 1) { next = { ...next, kind, ...sysPatch(choices[0].sys) }; skip.add("system"); next = withUsual(next, "system"); }
      else if (kind && choices.length) setSysTab(kind);
    } else if (g.type === "door" && (isZ || series.startsWith("normal"))) {
      next = { ...next, doorSys: isZ ? "z" : "normal" }; skip.add("doorSys");
    } else if (g.type === "partition" && (isZ || series.startsWith("normal"))) {
      next = { ...next, partSys: isZ ? "z" : "spdp" }; skip.add("partSys");
    }
    setO(next);
    setType(g.type);
    setRows([...g.sizes.map((x) => ({ w: formatSizeIn(x.w, unit), h: formatSizeIn(x.h, unit), fix: "", qty: x.qty })), emptyRow()]);
    setEditDims(null); setUnitNote(null);
    // opened without a tap on this screen: the entry under the flow keeps Back (and the
    // flow's own close) on the app, as the home screen's first tap does
    if (!window.history.state?.fabriq) window.history.pushState({ fabriq: "guard" }, "");
    openFlow(stepsFor(g.type, next)[1]);
  };
  /* A phone reloads the page by itself (back from WhatsApp or a call, little memory left). The flow
   * comes back on the same question with everything typed, and Back works on from there. */
  const kept = useRef(false);
  useEffect(() => {
    const st = window.history.state;
    try {
      const v = st?.fabriq === "add" ? JSON.parse(sessionStorage.getItem(FLOW_KEY) ?? "null") as KeptFlow | null : null;
      if (!v) { sessionStorage.removeItem(FLOW_KEY); return; }
      setAnswered(new Set(v.skip), v.tracks);
      carryKey.current = v.carry;
      /* eslint-disable react-hooks/set-state-in-effect -- storage exists only in the browser: read once */
      setType(v.type); setO({ ...DEFAULT_OPTS, ...v.o }); setRows(v.rows); setEditDims(v.editDims);
      setPart(st.part ?? 0); setSeenPart(v.seenPart); setCheckPage(st.page ?? 0);
      setFlow({ ...v.flow, step: st.step });
      /* eslint-enable react-hooks/set-state-in-effect */
    } catch { /* storage blocked: the flow starts again */ }
  }, []);
  useEffect(() => {
    // the first run is the one above, still reading
    if (!kept.current) { kept.current = true; return; }
    try {
      if (!flow) sessionStorage.removeItem(FLOW_KEY);
      else sessionStorage.setItem(FLOW_KEY, JSON.stringify({ flow, type, o, rows, editDims, seenPart, skip: [...answered.skip], tracks: answered.tracks, carry: carryKey.current } satisfies KeptFlow));
    } catch { /* storage blocked */ }
  }, [flow, type, o, rows, editDims, seenPart]);

  const carryNext = carry?.groups.find((g) => !carry.done.includes(g.key));
  // arriving from a quotation, its first item opens straight away
  const carryStarted = useRef(false);
  useEffect(() => {
    if (!carry || carryStarted.current || flow) return;
    carryStarted.current = true;
    const g = carry.groups.find((x) => !carry.done.includes(x.key));
    // eslint-disable-next-line react-hooks/set-state-in-effect -- opens the flow once, on arrival
    if (g) startCarry(g);
  }, [carry]); // eslint-disable-line react-hooks/exhaustive-deps
  /** Switching the unit rewrites what is already typed, so nothing is lost or misread. */
  const changeUnit = (u: SizeUnit) => {
    if (u === unit) return;
    const conv = (v: string, below?: number) => {
      const um = parseSizeIn(v, unit, below);
      return um == null ? v : formatSizeIn(um, u);
    };
    setRows((rs) => rs.map((r) => ({ ...r, w: conv(r.w, feetBelow), h: conv(r.h, feetBelow), fix: conv(r.fix) })));
    setEditDims((d) => d && { ...d, w: conv(d.w, feetBelow), h: conv(d.h, feetBelow) });
    setUnit(u);
    writeUnit(u);
    setUnitNote(null);
  };
  /**
   * A finished size that is plainly in the other unit switches the unit by itself (founder
   * 2026-11-24): on Feet, 48 or 45.4 is inches; on Inch, 4.6 is feet. The box keeps what was
   * typed; the other boxes are rewritten so they still mean the same. Tapping the unit switches back.
   */
  const guessUnit = (r: number, k: BoxKey) => {
    const v = rows[r]?.[k]?.trim() ?? "";
    const m = /^(\d+)(?:\.\d*)*$/.exec(v);
    if (!m) return;
    const n = parseInt(m[1], 10);
    const to: SizeUnit | null = unit === "ft" && n >= (feetBelow ?? 13) ? "in" : unit === "in" && n > 0 && n < 10 ? "ft" : null;
    if (!to) return;
    const conv = (x: string, below?: number) => {
      const um = parseSizeIn(x, unit, below);
      return um == null ? x : formatSizeIn(um, to);
    };
    setRows((rs) => rs.map((x, i) => ({
      ...x,
      w: i === r && k === "w" ? x.w : conv(x.w, feetBelow),
      h: i === r && k === "h" ? x.h : conv(x.h, feetBelow),
      fix: i === r && k === "fix" ? x.fix : conv(x.fix),
    })));
    setUnit(to);
    writeUnit(to);
    setUnitNote(to === "in" ? `Changed to inch — ${v} = ${v.replace(/^(\d+)(?:\.(\d))?.*$/, (_, a, b) => `${a} inch${b && b !== "0" ? ` ${b} sut` : ""}`)}`
      : `Changed to feet — ${v} = ${v.replace(/^(\d+)(?:\.(\d+))?(?:\.(\d))?.*$/, (_, a, b, c) => `${a} ft${b && b !== "0" ? ` ${b} inch` : ""}${c && c !== "0" ? ` ${c} sut` : ""}`)}`);
  };
  const startEdit = (it: JobItem) => {
    setAnswered(new Set());
    setType(it.type);
    setO(optsFromItem(it));
    const w = formatSizeIn(it.width, unit), h = formatSizeIn(it.height, unit);
    const fx = it.meta.domalFix === "yes" ? it.meta.domalFixFt : it.meta.zType === "combo" ? it.meta.zFixedFt : undefined;
    setRows([{ w, h, fix: fx ? formatSizeIn(feet(parseFloat(fx) || 0), unit) : "", qty: it.qty }]);
    setEditDims({ w, h, wu: it.width, hu: it.height });
    setAnswered(new Set());
    openFlow("size", it.id);
  };
  /** The other answers of the window being edited (series, tracks, glass or mesh, opening…): asked
   *  again from the first one, each with this window's own answer marked. Before 2026-12-31 only
   *  the size could be changed, and a wrong answer meant removing the window. */
  const editAnswers = () => {
    const first = stepsFor(type, o)[1];
    go(first, 0);
    setFlow((f) => (f ? { ...f, step: first, start: first } : f));
  };

  /* —— typing sizes ——
   * One box for the width and one for the height, on the phone's own number
   * keyboard — the point separates feet from inches (4.6 = 4'6"), so there is
   * no ' or " to find. Its Next key walks width → height (→ fixed glass) → the
   * next size. An empty size card always waits below the last one, and every
   * size stays on screen, editable, until the flow is finished. */
  const boxes = useRef<Record<string, HTMLInputElement | null>>({});
  const order: BoxKey[] = fixLabel ? ["w", "h", "fix"] : ["w", "h"];
  const setBox = (r: number, k: BoxKey, v: string) => {
    const clean = v.replace(/[^\d.'"\- ]/g, "").slice(0, 10);
    setRows((rs) => {
      const next = rs.map((x, i) => (i === r ? { ...x, [k]: clean } : x));
      if (!flow?.editing && !isEmptyRow(next[next.length - 1])) next.push(emptyRow());
      return next;
    });
  };
  const focusNext = (r: number, k: BoxKey) => {
    const at = order.indexOf(k);
    const el = boxes.current[at < order.length - 1 ? `${r}-${order[at + 1]}` : `${r + 1}-w`];
    if (el) el.focus(); else (document.activeElement as HTMLElement | null)?.blur();
  };
  const removeLine = (i: number) => setRows((rs) => {
    const next = rs.filter((_, k) => k !== i);
    if (!next.length || !isEmptyRow(next[next.length - 1])) next.push(emptyRow());
    return next;
  });
  // Arriving at the sizes, the first empty width box is ready to type into.
  useEffect(() => {
    if (flow?.step !== "size" || flow.editing) return;
    const r = rows.findIndex(isEmptyRow);
    if (r >= 0) boxes.current[`${r}-w`]?.focus();
  }, [flow?.step]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ————— the add / edit flow ————— */
  if (flow) {
    const i = steps.indexOf(flow.step);
    // counted from the first page this flow really asked, not from the tile on the home screen
    const from = Math.max(0, steps.indexOf(flow.start));
    const shownSteps = steps.slice(from);
    const pick = (t: OpeningType) => { setType(t); choose({}, true, t); };
    // What is being added, named in the header. A partition's panels are not
    // chosen yet, so it is named by its door only.
    const liveLabel = type === "partition"
      ? o.partSys === "z"
        ? `Z-Section partition · ${o.zSize === "heavy" ? "40×55" : "40×40"}${o.partDoor === "yes" ? ` · ${doorSizeText(o)} door` : ""}`
        : `Partition · ${o.partDoor === "yes" ? `${doorSizeText(o)} door` : "no door"}`
      // The fixed glass height is typed per window, so the header names the
      // fixed part without the sample's made-up height.
      : typeLabel(sample(type, o));
    /** The partition the divider screens draw: the one being asked about. */
    const shape = readyIdx.length
      ? buildJobItem(1, type, sizeOf(pr).wu, sizeOf(pr).hu, 1, metaOf(rows[pr]))
      : sample(type, o);
    const manyParts = readyIdx.length > 1;
    /** Z fixed in the middle: the shutter count is per side. */
    const zMiddle = o.zType === "combo" && o.zComboDir === "center";
    const lastPart = part >= readyIdx.length - 1;
    const doneLabel = flow.editing ? "Save" : `Add ${plural(readyPieces, type === "partition" ? "partition" : type === "door" ? "door" : "window")}`;
    // the divider screens: which lines, how many panels, and the gap they leave
    const vertical = flow.step === "partBays";
    const grid = type === "partition" ? partitionLayout(shape) : null;
    const n = grid ? (vertical ? grid.bays : grid.glassRows) : 0;
    const gap = grid ? (vertical ? grid.cellW : grid.glassRowH) : 0;
    /** The length the panels share equally — what a panel count divides. */
    const span = grid ? toFeet(vertical ? grid.fieldW : grid.innerH - (grid.sheetH > 0 ? grid.sheetH + grid.face : 0)) : 0;
    /* A gap that does not divide the partition equally (3 ft on 10 ft) is
     * answered with the two equal splits either side of it, so the fabricator
     * picks the real one instead of being surprised by it. A gap set from a
     * panel count is already a split and needs no question. */
    const wantFt = parseFloat((vertical ? rows[pr]?.bay : rows[pr]?.row) ?? (vertical ? o.partBayFt : o.partRowFt)) || 0;
    const cellOf = (k: number) => (feet(span) - (k - 1) * (grid?.face ?? 0)) / k;
    const fromCount = Math.abs(span / Math.max(1, Math.round(span / (wantFt || 1))) - wantFt) < 0.001;
    let below = 1;
    while (grid && cellOf(below + 1) >= feet(wantFt) && below < 40) below++;
    const splits = grid && !fromCount && Math.abs(gap - feet(wantFt)) > 12700 && cellOf(below) >= feet(1)
      ? [below, below + 1].filter((k) => cellOf(k) >= feet(1))
      : [];

    return (
      <div className="flex flex-col gap-4">
        {newVersion && (
          <div className="fixed inset-x-3 bottom-3 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-2xl px-4 py-3 shadow-lg" style={{ background: "#111827", color: "#fff" }} role="status">
            <span className="text-sm font-semibold">Naya version aaya hai</span>
            <button type="button" onClick={() => window.location.reload()} className="rounded-xl px-4 py-2 text-sm font-bold" style={{ background: "var(--accent)", color: "#fff" }}>Update</button>
          </div>
        )}
        {/* header: back · title · progress */}
        <div className="flex items-center gap-3 py-1">
          <button onClick={back} aria-label="Back" className="btn-ghost grid h-10 w-10 shrink-0 place-items-center text-lg">←</button>
          <div className="min-w-0 flex-1">
            <div className="line-clamp-2 text-xs font-semibold leading-snug" style={{ color: "var(--ink-3)" }}>
              {/* what is being made is named once its questions are answered — before that it would name defaults */}
              {i >= steps.indexOf("size") ? liveLabel : flow.editing ? `Editing ${flow.editing}` : `New ${type}`} · Step {Math.max(1, i - from + 1)}
            </div>
            <h1 className="text-lg font-bold leading-snug">{flow.step === "size" ? sizeTitle(type, o) : flow.step === "zSash" && zMiddle ? "Har taraf kitne shutter?" : flow.step === "check" && checkQ ? checkQ : STEP_TITLE[flow.step]}</h1>
          </div>
          <button onClick={leave} className="-mr-2 h-10 shrink-0 px-2 text-sm font-semibold" style={{ color: "var(--ink-3)" }}>Cancel</button>
        </div>
        <div className="flex gap-1">
          {shownSteps.length > 1 && shownSteps.map((s, k) => (
            <span key={s} className="h-1 flex-1 rounded-full" style={{ background: k <= i - from ? "var(--accent)" : "var(--line)" }} />
          ))}
        </div>

        {flow.step === "type" && (
          <div className="grid grid-cols-3 gap-2">
            {TYPES.map(([v, label]) => (
              <Choice key={v} selected={type === v} onClick={() => pick(v as OpeningType)} title={label}
                picture={<MiniElevation item={sample(v as OpeningType, noFix(o))} size={v === "door" ? 40 : 76} />} />
            ))}
          </div>
        )}

        {flow.step === "system" && (() => {
          // tabs: All (default) and one per kind; Normal shows as one row, its shutter size comes next
          const TABS: [string, string][] = [["all", "All"], ["domal", "Domal"], ["euro", "Euro"], ["gulf", "Gulf"], ["casement", "Z Section"], ["bombay", "Normal"], ["mine", "My own"]];
          const tabs = TABS.filter(([k]) => k === "all" || windowChoices(k).length);
          const kinds = sysTab === "all" ? KINDS.map(([k]) => k) : [sysTab];
          const normal = windowChoices("bombay");
          return (
            <div className="flex flex-col gap-3">
              <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1" role="tablist">
                {tabs.map(([k, label]) => (
                  <button key={k} type="button" role="tab" aria-selected={sysTab === k} onClick={() => setSysTab(k)}
                    className={`chip shrink-0 px-4 py-2 text-sm font-semibold ${sysTab === k ? "selected" : ""}`}>{label}</button>
                ))}
              </div>
              <div className="flex flex-col gap-2">
                {(() => {
                  const edit = (sys: StudioSystem) => () => { window.location.href = `/studio?open=${encodeURIComponent(sys.id)}`; };
                  const row = (key: string, title: string, sub: string, selected: boolean, pick: () => void, pic: StudioSystem | undefined, faded = false) => {
                    const pinned = pins.includes(key);
                    return {
                      key, pinned, node: (
                        // the ⋯ sits inside the card, at its right edge; the card stays full width
                        <div key={key} className="relative">
                          <Choice wide menu={!!pic} selected={selected} onClick={pick} title={title} sub={[pinned ? "Pinned" : "", sub].filter(Boolean).join(" · ")}
                            picture={pic ? <span className="block w-24" style={{ opacity: faded ? 0.5 : 1 }}><StudioThumb sys={pic} withTrack /></span> : undefined} />
                          {pic && <div className="absolute inset-y-0 right-1.5 flex items-center">
                            <DotsMenu label={`${title} options`} items={[
                              { label: "View details", onClick: () => setSysView({ sys: pic, title }) },
                              { label: "Settings", onClick: edit(pic) },
                              { label: pinned ? "Unpin" : "Pin to top", onClick: () => togglePin(key) },
                            ]} />
                          </div>}
                        </div>
                      ),
                    };
                  };
                  const rows = kinds.flatMap((k) => {
                    if (k === "bombay") {
                      if (!normal.length) return [];
                      return [row("bombay", "Normal 18 mm", normal.length > 1 ? "Shutter 1½″ or 2½″" : "", o.kind === "bombay",
                        () => choose({ kind: "bombay", ...sysPatch(usualNormal()?.sys ?? (normal.some((c) => c.sys === o.sys) ? o.sys : normal[0].sys)) }), usualNormal()?.pic ?? normal[0].pic)];
                    }
                    return windowChoices(k).map((c) => {
                      // a system with sections or cuts still missing cannot cut yet — send the shop to finish it in Settings
                      const st = c.sys.startsWith("studio:") ? studioSystem(c.sys.slice(7)) : undefined;
                      const ready = !st || studioReady(st);
                      const missing = st && !ready ? missingCuts(st) : [];
                      // a changed copy of a built-in can fall back to the built-in, which is complete
                      const base = st?.basedOn ? WINDOW_SYSTEMS.find((w) => w.id === st.basedOn!.id) : undefined;
                      const fallback = base && studioReady(studioSystem(base.id) ?? st!) ? { sys: (base.engine ?? `studio:${base.id}`) as WinSys, kind: k } : undefined;
                      return row(c.sys, c.title, ready ? c.sub : `Your changes are not finished · ${missing.length || "some"} cut${missing.length === 1 ? "" : "s"} empty`, o.sys === c.sys,
                        () => { if (!ready && st) { setUnready({ sys: st, title: c.title, missing, fallback }); return; } choose({ kind: k, ...sysPatch(c.sys) }); }, c.pic, !ready);
                    });
                  });
                  // pinned systems first, the rest in their usual order
                  return [...rows.filter((r) => r.pinned), ...rows.filter((r) => !r.pinned)].map((r) => r.node);
                })()}
              </div>
              {sysView && <SystemSheet sys={sysView.sys} title={sysView.title} onClose={() => setSysView(null)}
                onEdit={() => { window.location.href = `/studio?open=${encodeURIComponent(sysView.sys.id)}`; }} />}
              {unready && (
                <Sheet title={`${unready.title} — not finished`} sub="Your own copy of this series" onClose={() => setUnready(null)}>
                  <p className="text-[15px] leading-relaxed">
                    You changed this series, and {unready.missing.length ? "these cuts are still empty" : "some cuts are still empty"}. Until they are filled, FabriQ can&apos;t cut this window from it.
                  </p>
                  {unready.missing.length > 0 && (
                    <ul className="mt-3 flex flex-col gap-1.5">
                      {unready.missing.map((m) => (
                        <li key={m} className="flex items-center gap-2 text-sm font-semibold">
                          <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: "var(--bad)" }} />{m}
                        </li>
                      ))}
                    </ul>
                  )}
                  <a href={`/studio?open=${encodeURIComponent(unready.sys.id)}`} className="btn-primary mt-5 block w-full py-3.5 text-center text-base font-bold">
                    Finish it now
                  </a>
                  {unready.fallback && (
                    <button type="button" className="btn-ghost mt-2 w-full py-3 text-[15px] font-bold"
                      onClick={() => { const f = unready.fallback!; setUnready(null); choose({ kind: f.kind, ...sysPatch(f.sys) }); }}>
                      Use FabriQ&apos;s {unready.title} for now
                    </button>
                  )}
                  <p className="mt-3 text-center text-xs" style={{ color: "var(--ink-3)" }}>Your changes stay saved either way.</p>
                </Sheet>
              )}
            </div>
          );
        })()}

        {flow.step === "studioOpts" && (() => {
          const st = studioSystem(o.sys.slice(7));
          const sw = parseSw(o.studioSw);
          return (
            <div className="flex flex-col gap-4">
              {(st ? otherSwitches(st) : []).map((x) => (
                <div key={x.id}>
                  <div className="mb-2 text-sm font-semibold" style={{ color: "var(--ink-2)" }}>{x.label}</div>
                  <div className="flex flex-col gap-2">
                    {x.options.map((op) => {
                      const on = (sw[x.id] ?? x.default) === op.value;
                      return (
                        <button key={op.value} type="button" aria-pressed={on} onClick={() => choose({ studioSw: JSON.stringify({ ...sw, [x.id]: op.value }) }, false)}
                          className={`chip px-3 py-3 text-sm font-semibold ${on ? "selected" : ""}`}>{op.label}</button>
                      );
                    })}
                  </div>
                </div>
              ))}
              <button className="btn-primary w-full py-3.5" onClick={() => {
                for (const x of st ? otherSwitches(st) : []) keepWay(wayBase(o), `opt:${x.id}`, sw[x.id] ?? x.default);
                choose({});
              }}>Next</button>
            </div>
          );
        })()}

        {flow.step === "meet" && (() => {
          const st = studioSystem(o.sys.slice(7));
          const sw = parseSw(o.studioSw);
          const list = st ? meetChoices(st, o.tracks, o.mix, sw) : [];
          const cur = list.find((c) => c.per.length ? o.studioPer === JSON.stringify(c.per) : o.studioPer === "[]" && Object.entries(c.sw).every(([k, v]) => (sw[k] ?? st?.switches.find((x) => x.id === k)?.default) === v));
          return (
            <div className="flex flex-col gap-2">
              {list.map((c) => (
                <Choice key={c.key} wide selected={cur?.key === c.key}
                  onClick={() => { keepWay(wayBase(o), "meet", c.key); choose({ studioSw: JSON.stringify({ ...sw, ...c.sw }), studioPer: JSON.stringify(c.per) }); }}
                  // the section drawings and the name answer it; no line under (founder 2026-11-25)
                  title={c.title}
                  picture={<span className="flex h-14 w-24 items-center justify-center gap-1">{c.pics.map((id) => { const sh = shapeOf(BUILT_IN_PROFILES.find((p) => p.id === id)); return sh ? <span key={id} className="block h-14 w-11"><MiniSection s={sh} /></span> : null; })}</span>} />
              ))}
            </div>
          );
        })()}

        {/* asked again only because this series is not made in the quotation's track count */}
        {flow.step === "tracks" && answered.skip.has("tracks") && answered.tracks && (
          <p className="mb-3 text-sm font-semibold" style={{ color: "var(--ink-2)" }}>
            The quotation says {answered.tracks} track. This series is made in {tracksOf(o.sys).join(" or ")} track.
          </p>
        )}
        {flow.step === "tracks" && o.sys.startsWith("studio:") && (() => {
          const s = studioSystem(o.sys.slice(7));
          return (
            <div className="flex flex-col gap-2">
              {(s?.layouts ?? []).map((l) => ({ l, ok: cutMixes(s!, l.tracks, parseSw(o.studioSw)) })).filter((x) => x.ok.length).map(({ l, ok }) => (
                <Choice wide key={l.tracks} selected={o.tracks === String(l.tracks)} onClick={() => choose({ tracks: String(l.tracks), mix: ok[0] })}
                  title={layoutLabel(s!, l.tracks)} picture={<span className="block w-24"><StudioThumb sys={s!} tracks={l.tracks} mix={ok[0]} /></span>} />
              ))}
            </div>
          );
        })()}

        {flow.step === "mix" && o.sys.startsWith("studio:") && (() => {
          const s = studioSystem(o.sys.slice(7));
          const lay = s?.layouts.find((l) => String(l.tracks) === o.tracks) ?? s?.layouts[0];
          return (
            <div className="flex flex-col gap-2">
              {(s && lay ? cutMixes(s, lay.tracks, parseSw(o.studioSw)) : []).map((mx) => (
                <Choice wide key={mx} selected={o.mix === mx} onClick={() => choose({ mix: mx })} title={studioMixText(mx)}
                  picture={<span className="block w-24"><StudioThumb sys={s!} tracks={lay!.tracks} mix={mx} /></span>} />
              ))}
            </div>
          );
        })()}

        {flow.step === "normalSection" && (
          <div className="flex flex-col gap-2">
            {windowChoices("bombay").map((c) => (
              <Choice wide key={c.sys} selected={o.sys === c.sys} onClick={() => { if (c.base) keepWay(NORMAL, "section", c.base); choose({ kind: "bombay", ...sysPatch(c.sys) }); }}
                title={c.title} sub={c.sub}
                picture={c.pic ? <span className="block w-24"><StudioThumb sys={c.pic} withTrack /></span> : undefined} />
            ))}
          </div>
        )}

        {flow.step === "tracks" && !o.sys.startsWith("studio:") && (
          <div className="flex flex-col gap-2">
            {TRACKS.map(([v, label]) => (
              <Choice wide key={v} selected={o.tracks === v} onClick={() => choose({ tracks: v, mix: MIXES[v][0][0] })} title={label}
                picture={<MiniElevation item={sample("window", { ...noFix(o), tracks: v, mix: MIXES[v][0][0] })} size={88} />} />
            ))}
          </div>
        )}

        {flow.step === "opening" && (
          <div className="flex flex-col gap-2">
            {([["50", "50% opening", "Har shutter = window ka ½"], ["66", "66% opening", "Har shutter = window ka ⅓"]] as const).map(([v, title, sub]) => (
              <Choice key={v} wide selected={o.opening === v} onClick={() => { keepWay(wayBase(o), "opening", v); choose({ opening: v }); }} title={title} sub={sub}
                picture={<OpeningPic share={v === "66"} />} />
            ))}
          </div>
        )}

        {flow.step === "mix" && !o.sys.startsWith("studio:") && (
          <div className="flex flex-col gap-2">
            {(MIXES[o.tracks] ?? MIXES["2"]).map(([v, label]) => (
              <Choice wide key={v} selected={o.mix === v} onClick={() => choose({ mix: v })} title={label}
                picture={<MiniElevation item={sample("window", { ...noFix(o), mix: v })} size={88} />} />
            ))}
          </div>
        )}

        {flow.step === "domalFix" && (
          <div className="flex flex-col gap-2">
            <Choice wide selected={o.domalFix === "no"} onClick={() => choose({ domalFix: "no" })} title="Full sliding"
              picture={<MiniElevation item={sample("window", { ...o, domalFix: "no" })} size={88} />} />
            <Choice wide selected={o.domalFix === "yes"} onClick={() => choose({ domalFix: "yes" })} title="Fixed glass on top"
              picture={<MiniElevation item={sample("window", { ...o, domalFix: "yes" })} size={88} />} />
          </div>
        )}

        {flow.step === "zType" && (
          <div className="flex flex-col gap-2">
            {Z_TYPES.map(([v, label]) => (
              <Choice wide key={v} selected={o.zType === v} label={label} onClick={() => choose({ zType: v })}
                picture={<MiniElevation item={sample("window", { ...o, zType: v })} size={88} />} />
            ))}
          </div>
        )}

        {flow.step === "zDir" && (
          <div className="flex flex-col gap-2">
            {Z_DIRS.map(([v]) => (
              <Choice wide key={v} selected={o.zComboDir === v} label={Z_DIR_NAME[v]}
                // fixed in the middle usually has one shutter each side
                onClick={() => choose(v === "center" ? { zComboDir: v, zSash: "1" } : { zComboDir: v })}
                picture={<MiniElevation item={sample("window", { ...o, zComboDir: v, ...(v === "center" ? { zSash: "1" } : {}) })} size={80} />} />
            ))}
          </div>
        )}

        {flow.step === "zSash" && (
          <div className="flex flex-col gap-2">
            {(zMiddle ? Z_SASH.slice(0, 2) : Z_SASH).map(([v]) => (
              <Choice wide key={v} selected={o.zSash === v} onClick={() => choose({ zSash: v })}
                label={zMiddle ? `${v} Each Side` : `${v} Shutter${v === "1" ? " Opens" : "s Open"}`}
                picture={<MiniElevation item={sample("window", { ...o, zSash: v })} size={80} />} />
            ))}
          </div>
        )}

        {flow.step === "zProfile" && (
          <div className="flex flex-col gap-2">
            {Z_SIZE.map(([v, label]) => (
              <Choice wide key={v} selected={o.zSize === v} onClick={() => { if (type === "window") keepWay("z-40", "zProfile", v); choose({ zSize: v }); }} title={label}
                label={v === "heavy" ? (type === "partition" ? "For Big Partitions" : "For Big Windows") : (type === "partition" ? "For Normal Partitions" : "For Normal Windows")}
                picture={<SectionProfile sectionId={v === "heavy" ? "z_outer_55" : "z_outer_40"} w={72} h={56} />} />
            ))}
          </div>
        )}

        {flow.step === "doorSys" && (
          <div className="flex flex-col gap-2">
            <Choice wide selected={o.doorSys === "normal"} onClick={() => choose({ doorSys: "normal" })} title="Normal door"
              sub="Shutter + panels"
              picture={<MiniElevation item={sample("door", { ...o, doorSys: "normal" })} size={44} />} />
            <Choice wide selected={o.doorSys === "z"} onClick={() => choose({ doorSys: "z" })} title="Z-Section door"
              sub="Hinged, 40×55"
              picture={<MiniElevation item={sample("door", { ...o, doorSys: "z" })} size={44} />} />
          </div>
        )}

        {flow.step === "partSys" && (
          <div className="flex flex-col gap-2">
            <Choice wide selected={o.partSys === "spdp"} onClick={() => choose({ partSys: "spdp" })} title="SP / DP partition"
              sub="Partition pipe"
              picture={<SectionProfile sectionId="partition_frame" w={72} h={56} />} />
            <Choice wide selected={o.partSys === "z"} onClick={() => choose({ partSys: "z" })} title="Z-Section partition"
              sub="Z outer + center"
              picture={<SectionProfile sectionId="z_outer_40" w={72} h={56} />} />
          </div>
        )}

        {flow.step === "doorCenters" && (
          <div className="flex flex-col gap-2">
            {DOOR_CENTERS.map(([v, label]) => (
              <Choice wide key={v} selected={o.doorCenters === v} onClick={() => choose({ doorCenters: v })} title={label}
                picture={<MiniElevation item={sample("door", { ...o, doorCenters: v })} size={40} />} />
            ))}
          </div>
        )}

        {flow.step === "zDoorCenters" && (
          <div className="flex flex-col gap-2">
            {DOOR_CENTERS.map(([v, label]) => (
              <Choice wide key={v} selected={o.zDoorCenters === v} onClick={() => choose({ zDoorCenters: v })} title={label}
                picture={<MiniElevation item={sample("door", { ...o, zDoorCenters: v })} size={40} />} />
            ))}
          </div>
        )}

        {flow.step === "doorFrame" && (
          <div className="flex flex-col gap-2">
            {CHOKHAT.map(([v, size, label, sub]) => (
              <Choice wide key={label} selected={o.chokhat === v && (!size || o.chokhatSize === size)} onClick={() => choose({ chokhat: v, ...(size ? { chokhatSize: size } : {}) })} title={label} sub={sub}
                picture={size ? <SectionProfile sectionId={size === "50" ? "door_frame_50" : "door_frame_pattam"} w={60} h={48} /> : <DoorScopePicture item={sample("door", o)} withFrame={false} size={30} />} />
            ))}
          </div>
        )}

        {flow.step === "doorSection" && (
          <div className="flex flex-col gap-2">
            {PALLA.map(([v, label]) => (
              <Choice wide key={v} selected={o.palla === v} onClick={() => choose({ palla: v })} title={`${label} mm`}
                picture={<SectionProfile sectionId={`door_palla_${v}`} w={60} h={48} />} />
            ))}
          </div>
        )}

        {flow.step === "partDoor" && (
          <div className="flex flex-col gap-2">
            <Choice wide selected={o.partDoor === "no"} onClick={() => choose({ partDoor: "no" })} title="No door"
              picture={<MiniElevation item={sample("partition", { ...o, partDoor: "no" })} size={88} />} />
            <Choice wide selected={o.partDoor === "yes"} onClick={() => choose({ partDoor: "yes" })} title="With a door"
              picture={<MiniElevation item={sample("partition", { ...o, partDoor: "yes" })} size={88} />} />
          </div>
        )}

        {flow.step === "partDoorSize" && (
          <DoorSizeStep o={o} unit={unit} onUnit={changeUnit} onChange={(w, h) => setO((x) => ({ ...x, partDoorW: w, partDoorH: h }))} onNext={() => go(steps[i + 1])} />
        )}

        {flow.step === "partDoorCenters" && (() => {
          const key = o.partSys === "z" ? "zPartDoorCenters" : "partDoorCenters";
          return (
            <div className="flex flex-col gap-2">
              {DOOR_CENTERS.map(([v, label]) => (
                <Choice wide key={v} selected={o[key] === v} onClick={() => choose({ [key]: v })} title={label}
                  picture={<MiniElevation item={sample("partition", { ...o, [key]: v })} size={88} />} />
              ))}
            </div>
          );
        })()}

        {flow.step === "partDoorPipe" && (
          <div className="flex flex-col gap-2">
            {PALLA.map(([v, label]) => (
              <Choice wide key={v} selected={o.partDoorPalla === v} onClick={() => choose({ partDoorPalla: v })} title={`${label} mm`}
                picture={<SectionProfile sectionId={`door_palla_${v}`} w={60} h={48} />} />
            ))}
          </div>
        )}

        {(flow.step === "partBays" || flow.step === "partRows") && (
          <div className="flex flex-col gap-3">
            {/* the drawing stays at the top while the gap is typed or stepped */}
            <div className="sticky top-0 z-10 -mx-4 px-4 pb-1 pt-1" style={{ background: "var(--bg)" }}>
              <div className="card flex flex-col items-center gap-1.5 p-3">
                {manyParts && (
                  <div className="self-stretch text-sm font-bold tabnum">
                    Partition {part + 1} of {readyIdx.length}
                    <span className="font-semibold" style={{ color: "var(--ink-3)" }}>
                      {" "}· {formatFtIn(shape.width)} × {formatFtIn(shape.height)}{rows[pr].qty > 1 ? ` × ${rows[pr].qty}` : ""}
                    </span>
                  </div>
                )}
                <PartitionGapPicture item={shape} axis={vertical ? "v" : "h"} maxH={180} />
                <div className="text-center text-sm font-bold tabnum">
                  {n} khane · har ek {sizeWords(gap, "ft")}
                </div>
              </div>
            </div>
            {splits.length > 0 && (
              <div className="card flex flex-col gap-2 p-3">
                <div className="text-sm font-bold">Barabar khane kitne rakhein?</div>
                <div className="grid grid-cols-2 gap-1.5">
                  {splits.map((k) => (
                    <button key={k} onClick={() => setGap(vertical ? "bay" : "row", String(Math.round((span / k) * 10000) / 10000))}
                      aria-pressed={n === k} className={`chip px-2 py-2.5 text-sm font-bold tabnum ${n === k ? "selected" : ""}`}>
                      {k} khane
                      <span className="mt-0.5 block text-xs font-normal" style={{ color: "var(--ink-3)" }}>{sizeWords(cellOf(k), "ft")}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <GapPicker key={`${flow.step}-${part}`} unit={unit} onUnit={changeUnit}
              options={vertical ? BAY_FT : ROW_FT}
              value={(vertical ? rows[pr]?.bay : rows[pr]?.row) ?? (vertical ? o.partBayFt : o.partRowFt)}
              max={toFeet(vertical ? shape.width : shape.height)}
              count={n} span={span}
              // a gap that does not divide is not what gets built — the
              // split chosen above is, so only that one shows as picked
              exact={splits.length === 0}
              onChange={(v) => setGap(vertical ? "bay" : "row", v)}
            />
            {vertical ? (
              <button onClick={() => go("partRows")} className="btn-primary w-full py-3.5">Next</button>
            ) : lastPart ? (
              <button onClick={() => finish()} className="btn-primary w-full py-3.5">{doneLabel}</button>
            ) : (
              <>
                <button onClick={nextPartition} className="btn-primary w-full py-3.5">
                  Next: partition {part + 2} of {readyIdx.length}
                </button>
                <button onClick={sameForRest} className="btn-ghost w-full py-3 text-sm">
                  Baaki sab me bhi yahi rakhein
                </button>
              </>
            )}
          </div>
        )}

        {flow.step === "check" && (() => {
          const b = checkBase(o);
          const sys = checkSystem(o);
          if (!b || !sys) return null;
          return (
            <CheckWindow key={`${o.sys}-${o.tracks}-${o.mix}`} sys={sys} base={b} tracks={parseInt(o.tracks, 10) || 2} mix={o.mix}
              switches={o.sys.startsWith("studio:") ? parseSw(o.studioSw) : {}} once page={checkPage} onPage={(n) => go("check", part, n)} onQuestion={setCheckQ}
              perShutter={o.sys.startsWith("studio:") ? (() => { try { return JSON.parse(o.studioPer) as Record<string, string>[]; } catch { return []; } })() : []}
              onDone={(sysId, own) => {
                // straight on to the size: the steps may have just dropped "check" (choices saved)
                // answers for this window alone travel with it, as its own version of the series
                const to = sysId ?? (own && !o.sys.startsWith("studio:") ? `studio:${own.id}` : null);
                choose({ ...(to ? { sys: to as WinSys, ...(o.sys.startsWith("studio:") ? {} : { studioSw: "{}", studioPer: "[]" }) } : {}), own: own ? JSON.stringify(own) : "" }, false);
                go("size");
              }} />
          );
        })()}

        {flow.step === "size" && (
          <div className="flex flex-col gap-2.5">
            <UnitPicker unit={unit} onChange={changeUnit} note={unitNote} />
            {rows.map((row, r) => {
              const p = parsed[r];
              const waiting = !flow.editing && p.empty && r === rows.length - 1 && r > 0;
              if (waiting && r === 1 && !manySizes) return null;
              // empty boxes, no sample numbers: a grey "4.6" was read as a size already there
              const keys: [BoxKey, string][] = [["w", "Width"], ["h", "Height"], ...(fixLabel ? [["fix", fixLabel] as [BoxKey, string]] : [])];
              return (
                <div key={r} className="card px-3 pb-2 pt-2.5" style={{ scrollMarginBottom: 110, scrollMarginTop: 80 }}>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="text-sm font-bold" style={waiting ? { color: "var(--ink-3)" } : undefined}>
                      {flow.editing ?? `${type === "partition" ? "Partition" : type === "door" ? "Door" : "Window"} ${r + 1}`}
                      {/* the blank line waiting for the next size is optional — say so */}
                      {waiting && <span className="ml-1.5 text-xs font-semibold">(optional)</span>}
                      {p.ready && <span className="ml-1.5" style={{ color: "var(--good)" }}>✓</span>}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold" style={{ color: "var(--ink-3)" }}>Qty</span>
                      <MiniQty value={row.qty} label={`size ${r + 1}`}
                        onChange={(q) => setRows((rs) => rs.map((x, k) => (k === r ? { ...x, qty: q } : x)))} />
                      {!flow.editing && !waiting && rows.length > 1 && (
                        <button onClick={() => removeLine(r)} aria-label={`Remove size ${r + 1}`}
                          className="grid h-8 w-7 place-items-center text-lg" style={{ color: "var(--ink-3)" }}>×</button>
                      )}
                    </span>
                  </div>
                  <div className="flex gap-2">
                    {keys.map(([k, label]) => (
                      <SizeInput key={k} label={label} unit={unit} value={row[k]} feetBelow={k === "fix" ? undefined : feetBelow}
                        // the way to type it is said once, on the first line
                        example={k === "h" && !fixLabel ? 1 : 0} quiet={r > 0}
                        bad={!!p.warn} last={!!flow.editing && k === keys[keys.length - 1][0]}
                        inputRef={(el) => { boxes.current[`${r}-${k}`] = el; }}
                        onChange={(v) => setBox(r, k, v)} onNext={() => focusNext(r, k)} onBlur={() => guessUnit(r, k)} />
                    ))}
                  </div>
                  {p.warn && <div role="status" className="px-1 pb-1 pt-0.5 text-xs font-semibold" style={{ color: "var(--bad)" }}>{p.warn}</div>}
                </div>
              );
            })}
            {/* the next step sits right under the sizes, where the eye already is */}
            <button onClick={sizesDone} disabled={!allReady} className="btn-primary mt-1 w-full py-3 text-[15px]">
              {!allReady ? stillNeeds() : afterSize.length ? "Next" : `${doneLabel} →`}
            </button>
            {!flow.editing && rows.length === 2 && parsed[1].empty && !manySizes && (
              <button type="button" onClick={() => { flushSync(() => setManySizes(true)); boxes.current["1-w"]?.focus(); }}
                className="w-full py-2.5 text-sm font-bold" style={{ color: "var(--accent)" }}>+ Ek aur size</button>
            )}
            {flow.editing && (
              <button type="button" onClick={editAnswers} className="card flex w-full items-center gap-3 px-4 py-3 text-left">
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-bold">Change {type === "window" ? "series, track or shutter" : type === "door" ? "door type" : "partition type"}</span>
                  <span className="block text-xs leading-snug" style={{ color: "var(--ink-3)" }}>{liveLabel}</span>
                </span>
                <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--ink-3)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
              </button>
            )}
            {flow.editing && (
              <button onClick={() => { if (onRemove(flow.editing!)) closeFlow(); }}
                className="py-2 text-sm font-semibold" style={{ color: "var(--bad)" }}>
                Remove {flow.editing}
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  /* ————— the job: what's been added, and the one next step ————— */
  const openings = items.reduce((a, it) => a + it.qty, 0);
  const last = items[items.length - 1];

  return (
    <div className="flex flex-col gap-4">
      {/* top bar */}
      <div className="flex items-center justify-between gap-2 py-1">
        <div className="min-w-0">
          <div className="text-xl font-extrabold tracking-tight">
            Fabri<span style={{ color: "var(--accent)" }}>Q</span>
          </div>
          <div className="truncate text-xs" style={{ color: "var(--ink-3)" }}>
            {shopName || "Material & cutting"}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <InstallButton />
          <button onClick={onSettings} className="btn-ghost grid h-9 w-9 place-items-center" aria-label="Settings" title="Settings">
            <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" /></svg>
          </button>
        </div>
      </div>

      <InAppNotice />

      {/* a quotation turning into this job: what is done, and the next item one tap away */}
      {carry && (
        <div className="card mb-3 p-4" style={{ borderColor: "var(--accent)" }}>
          <div className="flex items-start gap-2">
            <span className="min-w-0 flex-1">
              <span className="block text-[10.5px] font-bold uppercase tracking-wider" style={{ color: "var(--accent)" }}>From quotation {carry.no}</span>
              <span className="block text-[15px] font-bold leading-tight">{carryNext ? "Material list for your quotation" : "All items are in the list"}</span>
            </span>
            <button type="button" onClick={onCarryClose} aria-label="Close" className="-mr-1 -mt-1 grid h-8 w-8 place-items-center text-lg" style={{ color: "var(--ink-3)" }}>×</button>
          </div>
          <div className="mt-2 flex flex-col gap-1">
            {carry.groups.map((g) => {
              const done = carry.done.includes(g.key);
              const pcs = g.sizes.reduce((a, x) => a + x.qty, 0);
              return (
                <div key={g.key} className="flex items-center gap-2 text-sm">
                  <span aria-hidden className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-[11px] font-bold"
                    style={done ? { background: "var(--good)", color: "#fff" } : { border: "1.5px solid var(--line)" }}>{done ? "✓" : ""}</span>
                  <span className="min-w-0 flex-1 truncate" style={done ? { color: "var(--ink-3)" } : undefined}>{g.title}</span>
                  <span className="shrink-0 text-xs tabnum" style={{ color: "var(--ink-3)" }}>{pcs} pc</span>
                </div>
              );
            })}
            {carry.skipped.length > 0 && (
              <p className="mt-1 text-xs" style={{ color: "var(--ink-3)" }}>Not in the material list: {carry.skipped.join(", ")}</p>
            )}
          </div>
          {carryNext ? (
            <button type="button" onClick={() => startCarry(carryNext)} className="btn-primary mt-3 w-full py-3 text-[15px] font-bold">
              {carry.done.length ? "Next" : "Start"}: {carryNext.title} →
            </button>
          ) : items.length > 0 && (
            <button type="button" onClick={() => { onCarryClose?.(); onDone(); }} className="btn-primary mt-3 w-full py-3 text-[15px] font-bold">See material list →</button>
          )}
        </div>
      )}

      {items.length === 0 && costing ? (
        /* "Job Costing" on the first screen: which job — a new one, or one saved below */
        <>
          <div className="-mb-1 flex items-center">
            <button onClick={() => window.history.back()} className="btn-ghost flex items-center gap-1 px-3 py-1.5 text-sm">
              <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
              Home
            </button>
          </div>
          <div className="card flex flex-col gap-4 p-4">
            <h1 className="text-xl font-bold">Kiska kharcha nikalna hai?</h1>
            <TypeCards onPick={startType} big />
          </div>
        </>
      ) : items.length === 0 ? (
        /* first screen: what are you making — tap one to start */
        <>
          <div className="card flex flex-col gap-4 p-4">
            <h1 className="text-xl font-bold">Kya banana hai?</h1>
            <TypeCards onPick={startType} big />
          </div>
          {/* the job's cost, from the first screen (founder 2026-12-26) */}
          <button type="button" onClick={onCosting} className="card flex items-center gap-3 px-4 py-3 text-left">
            <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
              <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M7 4h10M7 9h10M7 4c7 0 7 9 0 9l7 7" /></svg>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold">Job Costing</span>
              <span className="block text-xs" style={{ color: "var(--ink-3)" }}>Your cost and profit, before you give a rate</span>
            </span>
            <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--ink-3)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
          </button>
          {/* the customer's quotation — its own short flow, apart from the material list (founder 2026-11-29) */}
          <a href="/quote" className="card flex items-center gap-3 px-4 py-3 text-left">
            <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                <path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5" /><path d="M9 12h7M9 16h4" />
              </svg>
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold">Make a quotation</span>
              <span className="block text-xs" style={{ color: "var(--ink-3)" }}>Size and rate · PDF for your customer on WhatsApp</span>
            </span>
            <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--ink-3)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
          </a>
        </>
      ) : (
        <>
          {/* the way out of a job: it is saved, and waits under Recent jobs */}
          <div className="-mb-1 flex items-center justify-between">
            <button onClick={onHome} className="btn-ghost flex items-center gap-1 px-3 py-1.5 text-sm">
              <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
              Home
            </button>
            {!unsaved && <span className="text-xs" style={{ color: "var(--ink-3)" }}>Saved · in Recent jobs</span>}
          </div>
          {unsaved && (
            <p role="alert" className="rounded-xl px-4 py-3 text-sm font-semibold" style={{ background: "var(--bad-soft)", color: "var(--bad)" }}>
              Not saved: this phone&apos;s storage is full. Send this job&apos;s PDF now, then delete old jobs from the first screen.
            </p>
          )}
          {/* the next step, first on the page — never scrolled away by a long list */}
          {/* what the job was started for comes first; its other two pages are one tap away */}
          <button onClick={() => onDone(costing ? "estimate" : undefined)}
            className="btn-primary flex w-full items-center gap-3 px-4 py-2.5 text-left">
            <svg aria-hidden width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
              {costing ? <path d="M7 4h10M7 9h10M7 4c7 0 7 9 0 9l7 7" /> : <><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 8h6M9 12h6M9 16h4" /></>}
            </svg>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-bold leading-tight">{costing ? "See Job Costing" : "Get Material List"}</span>
              <span className="block text-xs font-medium opacity-90">{plural(openings, "pc")} · {costing ? "your cost and profit" : "pipes, cutting sheet, order"}</span>
            </span>
            <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </button>
          <div className="-mt-1 grid grid-cols-2 gap-2">
            {([costing ? ["Material List", undefined] : ["Job Costing", "estimate"], ["Quotation", "quote"]] as [string, "quote" | "estimate" | undefined][]).map(([label, to]) => (
              <button key={label} onClick={() => onDone(to)} className="btn-ghost py-2 text-sm font-semibold" style={{ color: "var(--accent)" }}>{label} →</button>
            ))}
          </div>

          <div className="card overflow-hidden">
            <div className="px-4 pb-3 pt-3" style={{ background: "var(--surface-2)" }}>
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold">This job</span>
                <span className="text-xs" style={{ color: "var(--ink-3)" }}>
                  {plural(openings, "pc")}
                </span>
              </div>
              <input value={jobName} onChange={(e) => onJobName(e.target.value)} maxLength={60}
                aria-label="Job or customer name" placeholder="Job / customer name (optional)"
                className="dim-input mt-2 w-full px-3 py-2 text-base" />
            </div>
            {items.map((it) => {
              const fresh = justAdded.includes(it.id);
              return (
                <div key={it.id} id={`item-${it.id}`} className="flex items-center gap-2 pl-2 pr-2 transition-colors"
                  style={{ borderTop: "1px solid var(--line)", background: fresh ? "var(--good-soft)" : undefined }}>
                  <button onClick={() => startEdit(it)} aria-label={`Edit ${it.id}`}
                    className="flex min-w-0 flex-1 items-center gap-3 px-2 py-3 text-left">
                    <span className="grid w-12 shrink-0 place-items-center">
                      <MiniElevation item={it} size={it.type === "door" ? 22 : 44} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[15px] font-semibold leading-snug tabnum">
                        <span className="mono mr-1.5 text-xs" style={{ color: "var(--ink-3)" }}>{it.id}</span>
                        <span className="whitespace-nowrap">{openingText(it)}{it.qty > 1 && <span style={{ color: "var(--accent)" }}> × {it.qty}</span>}</span>{" "}
                        {fresh && <span className="whitespace-nowrap text-xs font-bold" style={{ color: "var(--good)" }}>✓ Added</span>}
                      </span>
                      <span className="block text-xs leading-snug" style={{ color: "var(--ink-3)" }}>{itemLabel(it)}</span>
                    </span>
                  </button>
                  <button onClick={() => startEdit(it)} aria-label={`Change ${it.id}`}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg" style={{ color: "var(--ink-3)" }}>
                    <svg aria-hidden width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M14 6l4 4" />
                    </svg>
                  </button>
                  <button onClick={() => onRemove(it.id)} aria-label={`Remove ${it.id}`}
                    className="grid h-9 w-9 shrink-0 place-items-center rounded-lg" style={{ color: "var(--ink-3)" }}>
                    <svg aria-hidden width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                      <path d="M6 6l12 12M18 6L6 18" />
                    </svg>
                  </button>
                </div>
              );
            })}
          </div>

          {/* the two ways to add more: the same again (straight to the size)
              — ten identical windows is the common job — or something else */}
          <button onClick={() => { setType(last.type); setO(optsFromItem(last)); startAdd("size"); }}
            className="card flex items-center gap-3 p-3 text-left">
            <span className="grid w-12 shrink-0 place-items-center"><MiniElevation item={last} size={last.type === "door" ? 22 : 44} /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-bold" style={{ color: "var(--accent)" }}>+ Same {last.type}, new size</span>
              <span className="block text-xs leading-snug" style={{ color: "var(--ink-3)" }}>{typeLabel(last)}</span>
            </span>
          </button>
          <div>
            <div className="mb-1.5 px-1 text-xs font-semibold" style={{ color: "var(--ink-3)" }}>Or add something different</div>
            <TypeCards onPick={startType} />
          </div>
        </>
      )}

      {/* earlier jobs — only when nothing is being entered, so it never competes */}
      {items.length === 0 && recent.length > 0 && (
        <div className="flex flex-col gap-2">
          <div className="px-1 text-xs font-semibold" style={{ color: "var(--ink-3)" }}>{costing ? "Or a saved job" : "Recent jobs"}</div>
          <div className="card overflow-hidden">
            {(showAll ? recent : recent.slice(0, 8)).map((p, i) => (
              <div key={p.id} className="flex items-center gap-2 pr-2"
                style={i ? { borderTop: "1px solid var(--line)" } : undefined}>
                <button onClick={() => onOpenRecent(p)} className="min-w-0 flex-1 px-4 py-3 text-left">
                  <div className="truncate text-sm font-semibold">{p.customer || p.title}</div>
                  <div className="truncate text-xs" style={{ color: "var(--ink-3)" }}>
                    {p.customer ? `${p.title} · ` : ""}{timeAgo(p.updated)} · {plural(p.items.length, "size")} · {p.sqft.toFixed(0)} sq ft
                  </div>
                </button>
                <button onClick={() => onRemoveRecent(p)} aria-label={`Delete ${p.customer || p.title}`}
                  className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-lg"
                  style={{ color: "var(--ink-3)" }}>×</button>
              </div>
            ))}
            {recent.length > 8 && (
              <button onClick={() => setShowAll((s) => !s)} className="w-full px-4 py-2.5 text-sm font-semibold"
                style={{ borderTop: "1px solid var(--line)", color: "var(--accent)" }}>
                {showAll ? "Show fewer" : `Show all ${recent.length} jobs`}
              </button>
            )}
          </div>
        </div>
      )}

      {/* the how-to video: its own quiet row on the first screen, after the work */}
      {items.length === 0 && !costing && (
        <button onClick={onDemo} className="card flex items-center gap-3 px-4 py-3 text-left">
          <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">How FabriQ works</span>
            <span className="block text-xs" style={{ color: "var(--ink-3)" }}>Size to WhatsApp order · 50-second video</span>
          </span>
          <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--ink-3)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
        </button>
      )}
      {/* everything FabriQ does, on one page (founder 2026-12-01) */}
      {items.length === 0 && !costing && (
        <div className="-mt-1 flex justify-center gap-5 text-xs font-semibold" style={{ color: "var(--ink-3)" }}>
          <a href="/features" className="py-1">Everything FabriQ does →</a>
          <a href="/guides" className="py-1">Guides →</a>
        </div>
      )}
    </div>
  );
}

/**
 * The gap between partition dividers: the usual ones as one tap, or any
 * other gap — typed (2.9 = 2'9") or stepped an inch at a time — or simply
 * the number of panels. The drawing above stays in view throughout.
 */
function GapPicker({ options, value, max, count, span, exact = true, unit, onUnit, onChange }: {
  options: Opt[]; value: string; max: number; count: number; span: number; onChange: (v: string) => void;
  unit: SizeUnit; onUnit: (u: SizeUnit) => void;
  /** false when the gap does not divide equally: no gap button shows as picked */
  exact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [txt, setTxt] = useState("");
  const ftNow = parseFloat(value) || 3;
  const valid = (f: number) => f >= 1 && f <= max;
  const put = (f: number) => onChange(String(Math.round(f * 10000) / 10000));
  const stepGap = (d: number) => {
    const f = (Math.round(ftNow * 12) + d) / 12;
    if (!valid(f)) return;
    setTxt(formatSizeIn(feet(f), unit));
    put(f);
  };
  const typed = parseSizeIn(txt, unit, 26);
  const err = !txt.trim() ? null : typed === null ? `Aise likhein: ${SIZE_EXAMPLE[unit][0]}` : !valid(toFeet(typed)) ? `Between 1 ft and ${formatFtIn(feet(max))}` : null;
  const switchUnit = (u: SizeUnit) => {
    if (typed !== null) setTxt(formatSizeIn(typed, u));
    onUnit(u);
  };
  /** Many shops think in panels ("4 khane"), not gaps: the gap that gives exactly k. */
  const setCount = (k: number) => {
    const f = span / k;
    if (k < 1 || f < 1) return;
    setOpen(false);
    put(f);
  };
  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-3 gap-1.5">
        {options.map(([v, label]) => (
          <button key={v} onClick={() => { setOpen(false); onChange(v); }} aria-pressed={exact && !open && value === v}
            className={`chip min-h-[48px] px-2 py-2 text-base ${exact && !open && value === v ? "selected" : ""}`}>
            {label}
          </button>
        ))}
        <button onClick={() => { setOpen(true); setTxt(formatSizeIn(feet(Math.round(ftNow * 12) / 12), unit)); }} aria-pressed={open}
          className={`chip min-h-[48px] px-2 py-2 text-base ${open ? "selected" : ""}`}>
          Other gap
        </button>
      </div>
      {open && (
        <div className="flex flex-col gap-1.5">
          <UnitPicker unit={unit} onChange={switchUnit} />
          <div className="flex items-stretch gap-2">
            <button onClick={() => stepGap(-1)} aria-label="One inch less" className="btn-ghost w-14 shrink-0 text-base">−1&quot;</button>
            <label className="dim-input flex min-w-0 flex-1 flex-col px-3 pb-1 pt-1.5 focus-within:border-[color:var(--accent)]"
              style={err ? { borderColor: "var(--bad)" } : undefined}>
              <span className="flex items-baseline justify-between text-[11px] font-semibold" style={{ color: "var(--ink-3)" }}>
                Gap <span className="rounded px-1 text-[10px] font-bold" style={{ background: "var(--surface-3)", color: "var(--ink-2)" }}>{UNIT_TAG[unit]}</span>
              </span>
              <input value={txt} inputMode="decimal" enterKeyHint="done" aria-label="Gap" autoComplete="off"
                onChange={(e) => {
                  const t = e.target.value.replace(/[^\d.'"\- ]/g, "").slice(0, 8);
                  setTxt(t);
                  const um = parseSizeIn(t, unit, 26);
                  if (um !== null && valid(toFeet(um))) put(toFeet(um));
                }}
                onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                className="w-full min-w-0 bg-transparent text-2xl font-semibold tabnum outline-none" />
            </label>
            <button onClick={() => stepGap(1)} aria-label="One inch more" className="btn-ghost w-14 shrink-0 text-base">+1&quot;</button>
          </div>
          <div className="min-h-[16px] text-xs font-semibold" style={{ color: err ? "var(--bad)" : "var(--ink-3)" }}>
            {err ?? (typed !== null ? sizeWords(typed, unit) : SIZE_EXAMPLE[unit][0])}
          </div>
        </div>
      )}
      <div className="card flex items-center justify-between gap-3 px-3 py-2">
        <span className="text-sm font-semibold">Kitne khane</span>
        <MiniQty value={count} label="panels" onChange={setCount} />
      </div>
    </div>
  );
}

/** Window / Door / Partition as pictures — the first thing on the home screen. */
function TypeCards({ onPick, big }: { onPick: (t: OpeningType) => void; big?: boolean }) {
  return (
    <div className="grid grid-cols-3 gap-2">
      {TYPES.map(([v, label]) => (
        <button key={v} onClick={() => onPick(v as OpeningType)} aria-label={`Add ${label}`}
          className={`chip flex flex-col items-center gap-2 px-2 text-center ${big ? "py-4" : "py-2.5"}`}>
          <span className={`${big ? "text-base" : "text-sm"} font-bold`} style={{ color: "var(--ink)" }}>{label}</span>
          <span className={`grid w-full place-items-center ${big ? "min-h-[84px]" : "min-h-[48px]"}`}>
            <MiniElevation item={sample(v as OpeningType, DEFAULT_OPTS)}
              size={v === "door" ? (big ? 42 : 24) : big ? 84 : 52} />
          </span>
        </button>
      ))}
    </div>
  );
}

/**
 * The partition door's width and height, typed like every other size
 * (3 = 3 ft, 6.9 = 6'9"). A partition taller than the door gets fixed glass
 * over it; the picture shows a 10 ft partition so that is visible.
 */
function DoorSizeStep({ o, unit, onUnit, onChange, onNext }: {
  o: Opts; unit: SizeUnit; onUnit: (u: SizeUnit) => void; onChange: (w: string, h: string) => void; onNext: () => void;
}) {
  const [w, setW] = useState(() => formatSizeIn(feet(parseFloat(o.partDoorW) || 3), unit));
  const [h, setH] = useState(() => formatSizeIn(feet(parseFloat(o.partDoorH) || 7), unit));
  const hBox = useRef<HTMLInputElement | null>(null);
  const wu = parseSizeIn(w, unit), hu = parseSizeIn(h, unit);
  /** a new unit rewrites the two boxes too, as on the size page */
  const switchUnit = (u: SizeUnit) => {
    if (wu !== null) setW(formatSizeIn(wu, u));
    if (hu !== null) setH(formatSizeIn(hu, u));
    onUnit(u);
  };
  const okW = wu !== null && wu >= feet(1.5) && wu <= feet(8);
  const okH = hu !== null && hu >= feet(5) && hu <= feet(10);
  const put = (nw: string, nh: string) => {
    const a = parseSizeIn(nw, unit), b = parseSizeIn(nh, unit);
    if (a && b) onChange(String(Math.round(toFeet(a) * 10000) / 10000), String(Math.round(toFeet(b) * 10000) / 10000));
  };
  return (
    <div className="flex flex-col gap-3">
      <div className="card grid place-items-center p-3">
        <MiniElevation item={buildJobItem(1, "partition", feet(10), feet(10), 1, metaFor("partition", o))} size={150} />
      </div>
      <UnitPicker unit={unit} onChange={switchUnit} />
      <div className="card p-3">
        <div className="flex gap-2">
          <SizeInput label="Door width" unit={unit} value={w} bad={!!w.trim() && !okW}
            inputRef={() => {}} onNext={() => hBox.current?.focus()}
            onChange={(v) => { const t = v.replace(/[^\d.]/g, "").slice(0, 8); setW(t); put(t, h); }} />
          <SizeInput label="Door height" unit={unit} value={h} bad={!!h.trim() && !okH} last
            inputRef={(el) => { hBox.current = el; }} onNext={() => { if (okW && okH) onNext(); }}
            onChange={(v) => { const t = v.replace(/[^\d.]/g, "").slice(0, 8); setH(t); put(w, t); }} />
        </div>
        {(!!w.trim() && wu !== null && !okW) || (!!h.trim() && hu !== null && !okH) ? (
          <div role="status" className="px-1 text-xs font-semibold" style={{ color: "var(--bad)" }}>
            {wu !== null && !okW ? "Door width: 1 ft 6 inch se 8 ft" : "Door height: 5 ft se 10 ft"}
          </div>
        ) : null}
      </div>
      <button onClick={onNext} disabled={!(okW && okH)} className="btn-primary w-full py-3.5">Next</button>
    </div>
  );
}

/** One size box on the phone's own number keyboard, its name inside the box and, small under it,
 *  how to type a size and then what was understood (5.5 → 5 ft 5 inch). */
function SizeInput({ label, unit, value, feetBelow, example, quiet, bad, last, inputRef, onChange, onNext, onBlur }: {
  label: string; unit: SizeUnit; value: string; bad?: boolean; last?: boolean;
  feetBelow?: number; example?: 0 | 1; quiet?: boolean;
  inputRef: (el: HTMLInputElement | null) => void; onChange: (v: string) => void; onNext: () => void;
  /** the box is left: its size is typed in full */
  onBlur?: () => void;
}) {
  const wrong = bad || (!!value.trim() && parseSizeIn(value, unit, feetBelow) === null);
  return (
    <div className="min-w-0 flex-1">
      <label className="dim-input flex flex-col px-3 pb-1 pt-1.5 focus-within:border-[color:var(--accent)]"
        style={wrong ? { borderColor: "var(--bad)" } : undefined}>
        <span className="flex items-baseline justify-between gap-1 text-[11px] font-semibold" style={{ color: "var(--ink-3)" }}>
          <span className="truncate">{label}</span>
          <span className={`shrink-0 rounded px-1 text-[11px] font-bold ${label.length > 8 ? "max-[359px]:hidden" : ""}`} style={{ background: "var(--surface-3)", color: "var(--ink-2)" }}>{UNIT_TAG[unit]}</span>
        </span>
        <input ref={inputRef} value={value} aria-label={label}
          type="text" inputMode="decimal" enterKeyHint={last ? "done" : "next"} autoComplete="off"
          onChange={(e) => onChange(e.target.value)} onBlur={onBlur}
          onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); onNext(); } }}
          className="w-full min-w-0 bg-transparent text-2xl font-semibold tabnum outline-none" />
      </label>
      <SizeNote raw={value} unit={unit} feetBelow={feetBelow} example={example} quiet={quiet} />
    </div>
  );
}

const UNIT_TAG: Record<SizeUnit, string> = { ft: "ft", in: "inch", mm: "mm" };
/** Feet · Inch · MM — the unit the sizes are typed in. */
function UnitPicker({ unit, onChange, note }: { unit: SizeUnit; onChange: (u: SizeUnit) => void; note?: string | null }) {
  const opts: [SizeUnit, string][] = [["ft", "Feet"], ["in", "Inch"], ["mm", "MM"]];
  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center gap-2">
        <span className="shrink-0 text-xs font-bold" style={{ color: "var(--ink-3)" }}>Size in</span>
        <div role="radiogroup" aria-label="Size unit" className="grid flex-1 grid-cols-3 gap-1 rounded-[var(--radius)] p-1"
          style={{ background: "var(--surface-3)" }}>
          {opts.map(([u, label]) => (
            <button key={u} role="radio" aria-checked={unit === u} onClick={() => onChange(u)}
              className="rounded-[8px] py-1.5 text-sm font-bold"
              style={unit === u ? { background: "var(--surface)", color: "var(--ink)", boxShadow: "0 1px 2px rgba(0,0,0,.08)" } : { color: "var(--ink-3)" }}>
              {label}
            </button>
          ))}
        </div>
      </div>
      {note && <div className="text-xs font-bold tabnum" style={{ color: "var(--accent)" }} role="status">{note}</div>}
    </div>
  );
}

/** Compact − n + for a size already added; the number is typed too (40 windows were 39 taps). */
function MiniQty({ value, onChange, label }: { value: number; onChange: (n: number) => void; label: string }) {
  const [raw, setRaw] = useState<string | null>(null);
  return (
    <div className="flex items-center rounded-lg" style={{ border: "1px solid var(--line)" }}>
      <button onClick={() => onChange(Math.max(1, value - 1))} aria-label={`Fewer ${label}`} className="h-8 w-8 font-bold">−</button>
      <input value={raw ?? String(value)} inputMode="numeric" aria-label={`Quantity of ${label}`} autoComplete="off"
        onFocus={(e) => { setRaw(String(value)); const el = e.target; window.setTimeout(() => el.select(), 0); }} onBlur={() => setRaw(null)}
        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
        onChange={(e) => { const t = e.target.value.replace(/\D/g, "").slice(0, 3); setRaw(t); if (+t >= 1) onChange(+t); }}
        className="h-8 w-9 bg-transparent text-center text-base font-bold tabnum outline-none" />
      <button onClick={() => onChange(Math.min(999, value + 1))} aria-label={`More ${label}`} className="h-8 w-8 font-bold">+</button>
    </div>
  );
}

/** One answer, as a picture with its name — tap to choose. */
function Choice({ picture, title, sub, label, selected, onClick, wide, menu }: {
  picture: React.ReactNode; title?: string; sub?: string; selected: boolean; onClick: () => void; wide?: boolean;
  /** leave room at the right for a ⋯ menu laid over the card */
  menu?: boolean;
  /** a second name over the picture (then the title goes under it) */
  label?: string;
}) {
  // A tile (not a wide row) is named above its drawing — the name is read
  // first, then the picture. With a label too, the title sits underneath.
  const above = wide ? undefined : label ?? title;
  const below = wide ? label ?? title : label ? title : undefined;
  const second = wide && label ? title : undefined;
  return (
    <button onClick={onClick} aria-pressed={selected}
      className={`chip flex ${wide ? `w-full flex-row items-center gap-4 py-3 pl-4 text-left ${menu ? "pr-14" : "pr-4"}` : "flex-col items-center gap-2 px-2 py-3 text-center"} ${selected ? "selected" : ""}`}>
      {above && <span className="block text-sm font-bold leading-tight" style={{ color: "var(--ink)" }}>{above}</span>}
      <span className={`grid shrink-0 place-items-center ${wide ? "w-24" : "min-h-[72px] w-full"}`}>{picture}</span>
      {(below || sub || second) && (
        <span className="min-w-0">
          {below && <span className="block text-sm font-bold leading-tight" style={{ color: "var(--ink)" }}>{below}</span>}
          {second && <span className="mt-0.5 block text-xs" style={{ color: "var(--ink-2)" }}>{second}</span>}
          {sub && <span className="mt-0.5 block text-xs" style={{ color: "var(--ink-3)" }}>{sub}</span>}
        </span>
      )}
    </button>
  );
}

function timeAgo(ts: number): string {
  const min = Math.round((Date.now() - ts) / 60000);
  if (min < 1) return "Just now";
  if (min < 60) return `${min} min ago`;
  const hr = Math.round(min / 60);
  if (hr < 24) return `${hr} h ago`;
  return new Date(ts).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

/* ————————————————— result ————————————————— */

/** the result's pages: three on top, the quotation and 3D as small ones under them (founder 2026-12-01) */
type Tab = "material" | "cutting" | "hardware" | "estimate" | "quote" | "3d";
const TAB_STEP: Record<Exclude<Tab, "material">, "cutting-sheet" | "quotation" | "hardware" | "3d" | null> = { estimate: null, cutting: "cutting-sheet", quote: "quotation", hardware: "hardware", "3d": "3d" };
/** the open tab, as the phone's history holds it (a reload comes back to it) */
const historyTab = (): Tab => {
  const t = typeof window !== "undefined" ? window.history.state?.tab : undefined;
  return t === "cutting" || t === "estimate" || t === "quote" || t === "hardware" || t === "3d" ? t : "material";
};

/** The cuts that matter in a system (what moves a piece or a pane). */
const cutsKey = (s: StudioSystem) => JSON.stringify([s.sizes, s.parts.map((p) => [p.id, p.profile, p.meshProfile, p.length, p.count, p.enabled, p.angle])]);

function Result({ items, shop, jobName, onBack, onNew, onScrap, onItems, jobId }: {
  items: JobItem[];
  /** this job's saved id (read when needed) — a quotation made first may point at it */
  jobId: () => string | null;
  /** the material list changes the job (a pipe length, another section) */
  onItems: (next: JobItem[]) => void;
  shop: ShopProfile;
  jobName: string;
  onBack: () => void;
  onNew: () => void;
  onScrap: (pct: number) => void;
}) {
  // a reload on the Cutting Sheet comes back to the Cutting Sheet
  const [tab, setTab] = useState<Tab>(historyTab);
  // The Cutting Sheet is one more page: the phone's Back returns to the
  // Material List, not past it to the sizes.
  useEffect(() => {
    const onPop = () => setTab(historyTab());
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const showTab = (t: Tab) => {
    if (t === tab) return;
    // the Cutting Sheet and the Quotation are one page past the Material List
    if (t === "material") { if (historyTab() !== "material") { window.history.back(); return; } }
    else {
      // the Estimate counts itself, once there is a cost to see
      const step = TAB_STEP[t];
      if (step) markStep(step);
      if (historyTab() === "material") window.history.pushState({ fabriq: "result", tab: t }, "");
      else window.history.replaceState({ fabriq: "result", tab: t }, "");
    }
    setTab(t);
    window.scrollTo({ top: 0 });
  };

  const { list, error, longer } = useMemo(() => {
    try {
      // the pipe lengths this job asks for hold while it is open
      setJobBarLengths(jobBarLengths(items));
      return { list: estimate(items), error: null as string | null, longer: null };
    } catch (e) {
      if (e instanceof ImpossibleLayoutError) {
        return { list: null, error: `${e.itemId}: ${layoutError(e)}`, longer: null };
      }
      if (e instanceof PieceTooLongError) {
        // A multi-unit opening carries a per-unit id ("W1.3") — strip it back.
        const baseId = e.piece.itemId.replace(/\.\d+$/, "");
        const sid = e.piece.sectionId;
        const need = Math.max(usualBarFt(sid), Math.ceil(toFeet(e.piece.length)));
        return {
          list: null,
          longer: need <= PIPE_MAX_FT ? { sid, ft: need } : null,
          error:
            `${baseId}: the ${e.piece.role} needs a ${toFeet(e.piece.length).toFixed(1)} ft (${formatFtInSut(e.piece.length)}) piece, ` +
            `but this section comes in ${pipeText(toFeet(e.barLength))} pipes.` +
            // only the job's shorter pipe is in the way: the button below is the whole fix
            (e.piece.length <= feet(usualBarFt(sid)) ? ""
              : `\n\nIf the opening really is this large, it has to be joined — enter it as two separate sizes.\n\n` +
                `If the size was in inches, add " after the number (for example 66").`),
        };
      }
      return { list: null, error: e instanceof Error ? e.message : "Something went wrong", longer: null };
    }
  }, [items]);

  // leaving the job: other screens go back to each section's own pipe length
  useEffect(() => {
    setJobBarLengths(jobBarLengths(items));
    return () => setJobBarLengths({});
  }, [items]);
  const scrap = list?.totals.wastePct;
  useEffect(() => {
    if (scrap !== undefined) onScrap(scrap);
    // onScrap is a fresh closure each render; only a new figure matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scrap]);

  if (error || !list) {
    return (
      <div className="card mt-6 p-5">
        <div className="text-base font-bold" style={{ color: "var(--bad)" }}>This size cannot be built</div>
        <p className="mt-2 whitespace-pre-line text-sm">{error}</p>
        {longer && (
          <button type="button" className="btn-primary mt-4 w-full py-3" onClick={() => onItems(withPipe(items, longer.sid, longer.ft))}>
            Use {pipeText(longer.ft)} pipe
          </button>
        )}
        <button onClick={onBack} className={`${longer ? "btn-ghost mt-2" : "btn-primary mt-4"} w-full py-3`}>← Edit sizes</button>
      </div>
    );
  }

  // the window systems of this job, to fix a wrong cut on their drawing
  const seriesHere = (() => {
    const out: { id: string; href: string; name: string; first: JobItem }[] = [];
    for (const it of items) {
      if (it.type !== "window") continue;
      const sys = it.system === "studio" ? systemOfItem(it) : it.system === "domal" ? systemForWindow("domal-27") : it.system.startsWith("normal") ? systemForWindow(it.meta.shutterSection === "60" ? "normal-18-60" : "normal-18") : undefined;
      const id = sys?.basedOn?.id ?? sys?.id;
      if (id && !out.some((x) => x.id === id)) out.push({ id, href: `/studio?open=${encodeURIComponent(id)}`, name: sys!.name, first: it });
    }
    return out;
  })();
  const fixLink = seriesHere[0];
  // a job with two series: the one whose cuts were not confirmed yet is the one asked about
  const toCheck = seriesHere.find((x) => !seriesConfirmed(x.id)) ?? fixLink;
  // the first window's main cuts, for the "check your first list" popup
  const firstWin = toCheck?.first ?? items.find((it) => it.type === "window");
  const keyCuts = (() => {
    if (!firstWin) return [];
    const mine = list.bars.flatMap((b) => b.pieces).filter((p) => p.itemId === firstWin.id || p.itemId.startsWith(`${firstWin.id}.`));
    const out: { name: string; value: string }[] = [];
    const seen = new Set<string>();
    for (const pc of mine) {
      const name = baseRole(pc.role).replace(/^(Left|Right) Side$/, "Side");
      if (seen.has(name) || out.length >= 4) continue;
      seen.add(name);
      out.push({ name, value: formatFtInSut(pc.length) });
    }
    const g = list.glass.find((x) => x.itemId === firstWin.id);
    if (g) out.push({ name: "Glass", value: `${formatFtInSut(g.width)} × ${formatFtInSut(g.height)}` });
    return out;
  })();
  // windows made before the shop changed its cuts: offer the newer cuts
  const stale = items.flatMap((it) => {
    // a window made its own way keeps it
    if (it.system !== "studio" || !it.meta.studio || it.meta.ownWays) return [];
    const frozen = systemOfItem(it);
    if (!frozen) return [];
    const latest = systemForWindow(frozen.basedOn?.id ?? frozen.id) ?? studioSystem(frozen.id);
    // only the shop's own changed copy (a built-in is never "your new cuts")
    if (!latest || !studioSystems().some((x) => x.id === latest.id)) return [];
    return cutsKey(withJoint(latest)) !== cutsKey(frozen) ? [{ id: it.id, latest: withJoint(latest) }] : [];
  });

  const openings = items.reduce((a, it) => a + it.qty, 0);

  return (
    <div className="result-view flex flex-col gap-3">
      <div className="no-print flex items-center justify-between gap-2 py-1">
        <button onClick={() => leaveList(onBack)} className="btn-ghost flex items-center gap-1 px-3 py-2 text-sm">
          <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 6l-6 6 6 6" /></svg>
          Sizes
        </button>
        <div className="min-w-0 flex-1 text-center">
          <div className="truncate text-base font-bold">{jobName || { material: "Material List", cutting: "Cutting Sheet", hardware: "Hardware", estimate: "Job Costing", quote: "Quotation", "3d": "3D" }[tab]}</div>
          <div className="text-xs" style={{ color: "var(--ink-3)" }}>{plural(openings, "pc")}</div>
        </div>
        {/* balances the back button so the title sits in the middle */}
        <span aria-hidden className="w-[76px] shrink-0" />
      </div>

      <div className="no-print">
        <div role="tablist" className="grid grid-cols-3 gap-1 rounded-[var(--radius)] p-1" style={{ background: "var(--surface-3)" }}>
          {([["material", "Material List"], ["cutting", "Cutting Sheet"], ["hardware", "Hardware"]] as const).map(([v, label]) => (
            <button key={v} role="tab" aria-selected={tab === v} onClick={() => showTab(v)}
              className="rounded-[8px] px-1 py-2 text-[13px] font-bold leading-tight sm:text-sm"
              style={tab === v
                ? { background: "var(--surface)", color: "var(--ink)", boxShadow: "0 1px 2px rgba(17, 24, 39, 0.08)" }
                : { color: "var(--ink-3)" }}>
              {label}
            </button>
          ))}
        </div>
        {/* the quotation and the 3D view: smaller, under the three */}
        <div className="mt-2 flex justify-end gap-2">
          {([["estimate", "Costing", <path key="e" d="M7 4h10M7 9h10M7 4c7 0 7 9 0 9l7 7" />],
            ["quote", "Quotation", <path key="q" d="M6 3h9l4 4v14H6zM14 3v5h5M9 13h6M9 17h4" />],
            ["3d", "3D view", <path key="d" d="M12 3l8 4.5v9L12 21l-8-4.5v-9zM12 12l8-4.5M12 12v9M12 12L4 7.5" />]] as const).filter(([v]) => v !== "3d" || has3D(items)).map(([v, label, icon]) => (
            <button key={v} type="button" aria-pressed={tab === v} onClick={() => showTab(v)}
              className="flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold"
              style={tab === v ? { background: "var(--ink)", color: "#fff" } : { background: "var(--surface)", color: "var(--ink-2)", border: "1px solid var(--line)" }}>
              <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{icon}</svg>
              {label}
            </button>
          ))}
        </div>
      </div>

      {stale.length > 0 && (
        <div className="no-print card flex items-center gap-3 p-3" style={{ borderColor: "var(--accent)" }}>
          <span className="min-w-0 flex-1">
            <span className="block text-sm font-bold">Your new cuts are saved</span>
            <span className="block text-xs leading-snug" style={{ color: "var(--ink-3)" }}>{[...new Set(stale.map((x) => x.latest.name))].join(", ")} changed after this job was made. Use the new cuts here too?</span>
          </span>
          <button type="button" className="btn-primary shrink-0 px-4 py-2.5 text-sm" onClick={() => onItems(items.map((it) => {
            const st = stale.find((x) => x.id === it.id);
            return st ? { ...it, meta: { ...it.meta, studio: JSON.stringify(st.latest), studioId: st.latest.id } } : it;
          }))}>Update</button>
        </div>
      )}

      {tab === "material"
        ? <MaterialPanel list={list} shop={shop} items={items} jobName={jobName} jobId={jobId} onItems={onItems}
            estimate={<EstimateLink list={list} items={items} jobId={jobId} onOpen={() => showTab("estimate")} />} />
        : tab === "cutting"
          ? <CuttingPanel list={list} shop={shop} items={items} jobName={jobName} onItems={onItems} />
          : tab === "hardware"
            ? <HardwarePanel items={items} shop={shop} jobName={jobName} jobId={jobId} brand={withBrand} />
            : tab === "estimate"
              ? <EstimatePage list={list} items={items} jobName={jobName} jobId={jobId} onQuote={() => showTab("quote")} onPipe={(sid, ft) => changePipe(items, sid, ft, onItems)} />
            : tab === "3d"
              ? (has3D(items)
                ? <Job3DCard items={items} />
                : <p className="card p-4 text-sm" style={{ color: "var(--ink-3)" }}>Is job ka 3D abhi nahi hai.</p>)
              : <QuotePanel shop={shop} items={items} jobName={jobName} jobId={jobId} onEditItems={() => leaveList(onBack)} />}

      {/* did it match their own sums? — what a new fabricator is checking (not asked on the quotation) */}
      {(tab === "material" || tab === "cutting") && <FeedbackCard fix={fixLink}
        system={[...new Set(items.map((it) => `${it.type}-${it.system}`))].join("+")}
        jobKey={String([...JSON.stringify(items)].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, 7))} />}

      {/* starting over is the last thing on the page, never one slip away at the top */}
      {/* the first list of a series asks, once looked at, whether its cuts match the shop */}
      {(tab === "material" || tab === "cutting") && <SeriesCheck series={toCheck} size={firstWin ? `${formatFtInSut(firstWin.width)} × ${formatFtInSut(firstWin.height)}` : undefined} cuts={keyCuts} />}
      <button onClick={() => leaveList(onNew)} className="no-print btn-ghost mt-2 w-full py-3 text-sm">Start a new job</button>
    </div>
  );
}

/* —— pipe counting ——
 * Sections come in different stock lengths (16' bars, 12' glazing clip), so
 * pipes are always counted and named per length — adding a 12' clip bar and a
 * 16' bar into one "pipes" figure gave the dealer a number he could not fill.
 */

/** Full pipes of one length, and the pieces cut to the feet needed. */
interface BarGroup { ft: number; full: number; pieces: number[] }

function barGroups(sections: MaterialList["sections"]): BarGroup[] {
  const m = new Map<number, BarGroup>();
  for (const s of sections) for (const x of s.stock) {
    const g = m.get(x.ft) ?? { ft: x.ft, full: 0, pieces: [] };
    g.full += x.full;
    g.pieces.push(...x.pieces);
    m.set(x.ft, g);
  }
  return [...m.values()].sort((a, b) => b.ft - a.ft);
}

/** "4 × 16' + 6' piece" — what the dealer actually hands over. */
function barsText(g: BarGroup): string {
  return [g.full ? `${g.full} × ${pipeMark(g.ft)}` : "", ...g.pieces.map((p) => `${p}' piece`)].filter(Boolean).join(" + ") || "—";
}

function groupsText(groups: BarGroup[]): string {
  return groups.map(barsText).join(" + ");
}

/** The job total in short lines: full pipes per length, then all cut pieces as one line —
 *  each section's own row says which piece is which. */
function totalLines(groups: BarGroup[]): string[] {
  const pieces = groups.flatMap((g) => g.pieces);
  return [
    ...groups.filter((g) => g.full).map((g) => `${g.full} × ${pipeMark(g.ft)}`),
    ...(pieces.length ? [`${plural(pieces.length, "cut piece")} · ${pieces.reduce((a, p) => a + p, 0)} ft`] : []),
  ];
}

/** Pipes as the dealer counts them: full pipes, plus the pieces cut to length —
 *  "4 + 1" with "pipes + piece" under it. */
function pipeCount(full: number, pieces: number): string {
  return full && pieces ? `${full} + ${pieces}` : String(full || pieces);
}
/** What to buy as the shop says it: "1 + 4 ft" = one full pipe and a piece cut to 4 ft (founder). */
function pipeQty(groups: BarGroup[]): string {
  const full = groups.reduce((a, g) => a + g.full, 0);
  const ft = groups.reduce((a, g) => a + g.pieces.reduce((x, y) => x + y, 0), 0);
  return full && ft ? `${full} + ${ft} ft` : full ? String(full) : `${ft} ft`;
}
/** The same on the material list: the pipes big, the cut piece's size small (founder 2026-11-22). */
/** The material list's columns: section, pipe length, what to buy, ⋯ */
const SECTION_COLS = "clamp(60px, 22vw, 96px) minmax(0,1fr) clamp(64px, 21vw, 88px)";

function PipeQty({ groups }: { groups: BarGroup[] }) {
  const full = groups.reduce((a, g) => a + g.full, 0);
  const ft = groups.reduce((a, g) => a + g.pieces.reduce((x, y) => x + y, 0), 0);
  return (
    <div className="leading-none tabnum">
      {full > 0 && <span className="text-xl font-extrabold">{full}</span>}
      {ft > 0 && <span className="text-sm font-semibold" style={{ color: "var(--ink-2)" }}>{full > 0 ? " + " : ""}{ft} ft</span>}
    </div>
  );
}
/** The items with one section bought in another pipe length (its usual length is not stored). */
function withPipe(items: JobItem[], sid: string, ft: number): JobItem[] {
  return items.map((it) => {
    const meta = { ...it.meta };
    if (ft === usualBarFt(sid)) delete meta[`pipe_${sid}`]; else meta[`pipe_${sid}`] = String(ft);
    return { ...it, meta };
  });
}
/** a section on the aluminium order: its full pipes, then each length of cut piece, every one with its own count */
function aluRow(s: MaterialList["sections"][number]): OrderRow {
  const sec = getSection(s.sectionId);
  return {
    id: s.sectionId, section: s.sectionId, name: sec.label, sub: sec.size ? `${sec.size} mm` : undefined,
    parts: s.stock.flatMap((g) => [
      { n: g.full, unit: `× ${pipeText(g.ft)} pipe`, ft: g.ft },
      ...[...new Set(g.pieces)].map((ft) => ({ n: g.pieces.filter((x) => x === ft).length, unit: `× ${ft} ft piece`, ft, piece: true })),
    ]),
  };
}
/** the order's counts back as pipes and pieces, for the same wording everywhere */
const rowPipes = (r: OrderRow): BarGroup[] => {
  const full = r.parts.filter((p) => !p.piece && p.ft), pieces = r.parts.filter((p) => p.piece).flatMap((p) => Array<number>(Math.round(p.n)).fill(p.ft!));
  return full.map((p, i) => ({ ft: p.ft!, full: p.n, pieces: i === 0 ? pieces : [] })).filter((g) => g.full || g.pieces.length);
};
const pipesOf = (rows: OrderRow[]): BarGroup[] => {
  const m = new Map<number, BarGroup>();
  for (const x of rows.filter((r) => !r.mine).flatMap(rowPipes)) { const g = m.get(x.ft) ?? { ft: x.ft, full: 0, pieces: [] }; g.full += x.full; g.pieces.push(...x.pieces); m.set(x.ft, g); }
  return [...m.values()].sort((a, b) => b.ft - a.ft);
};
const pipeWord = (full: number, pieces: number) =>
  [full ? (full > 1 ? "pipes" : "pipe") : "", pieces ? (pieces > 1 ? "pieces" : "piece") : ""].filter(Boolean).join(" + ") || "pipes";
const groupsCount = (groups: BarGroup[]) =>
  pipeCount(groups.reduce((a, g) => a + g.full, 0), groups.reduce((a, g) => a + g.pieces.length, 0));
/** "38 pipes + 18 pieces" */
const groupsSay = (groups: BarGroup[]) => {
  const full = groups.reduce((a, g) => a + g.full, 0), pieces = groups.reduce((a, g) => a + g.pieces.length, 0);
  return [full ? plural(full, "pipe") : "", pieces ? plural(pieces, "piece") : ""].filter(Boolean).join(" + ") || "0 pipes";
};
const groupsWord = (groups: BarGroup[]) =>
  pipeWord(groups.reduce((a, g) => a + g.full, 0), groups.reduce((a, g) => a + g.pieces.length, 0));

/* —— material list —— */

/** Another pipe length for one section of the job; the reason comes back when a piece does not fit in it. */
function changePipe(items: JobItem[], sid: string, ft: number, onItems: (next: JobItem[]) => void): string | null {
  const next = withPipe(items, sid, ft);
  // a piece longer than the pipe cannot be cut: say so and keep the job as it is
  try { setJobBarLengths(jobBarLengths(next)); estimate(next); }
  catch (e) {
    setJobBarLengths(jobBarLengths(items));
    if (e instanceof PieceTooLongError) return `One piece is ${formatFtInSut(e.piece.length)}. It needs a longer pipe.`;
    throw e;
  }
  onItems(next);
  return null;
}

function MaterialPanel({ list, shop, items, jobName, jobId, onItems, estimate: estimateLink }: {
  jobId: () => string | null;
  /** the way to what it all costs, right under the pipes to buy */
  estimate: React.ReactNode;
  list: MaterialList; shop: ShopProfile; items: JobItem[]; jobName: string; onItems: (next: JobItem[]) => void;
}) {
  /** the ⋮ sheet: another section for one section of this job */
  const [secSwap, setSecSwap] = useState<string | null>(null);
  const setPipe = (sid: string, ft: number) => changePipe(items, sid, ft, onItems);
  /** the job with one section changed for another, in every window that offers both */
  const swapped = (sid: string, to: string) => items.map((it) => {
      const sys = it.system === "studio" ? systemOfItem(it) : undefined;
      const sw = sys?.switches.find((x) => x.id.startsWith("pick_") && x.options.some((op) => op.value === sid) && x.options.some((op) => op.value === to));
      if (!sw) return it;
      let cur: Record<string, string> = {};
      try { cur = JSON.parse(it.meta.studioSwitches || "{}"); } catch { /* none */ }
      const meta: Record<string, string> = { ...it.meta, studioSwitches: JSON.stringify({ ...cur, [sw.id]: to }) };
      if (meta.studioPerShutter) meta.studioPerShutter = meta.studioPerShutter.split(`"${sid}"`).join(`"${to}"`);
      return { ...it, meta };
    });
  /** the other sections this piece can be, as the window's own system offers them — only those
   *  the job can really be cut with (a section with no sizes taught yet would stop the whole list) */
  const swapsOf = (sid: string) => {
    const out = new Map<string, string>();
    for (const it of items) {
      const sys = it.system === "studio" ? systemOfItem(it) : undefined;
      for (const sw of sys?.switches ?? []) if (sw.id.startsWith("pick_") && sw.options.some((op) => op.value === sid))
        // a big slim goes with a small one only (founder): it is chosen in the window steps, not here
        for (const op of sw.options) if (op.value !== sid && !/\bbig\b/i.test(op.label)) out.set(op.value, op.label);
    }
    return [...out.entries()].filter(([to]) => { try { estimate(swapped(sid, to), true); return true; } catch { return false; } });
  };
  // worked out once for a job, not on every tap: with 60 sizes this page took seconds to answer
  const swaps = useMemo(() => new Map(list.sections.map((s) => [s.sectionId, swapsOf(s.sectionId)])), [items, list]); // eslint-disable-line react-hooks/exhaustive-deps
  const [library] = useState(loadStudioLibrary);
  const swapTo = (sid: string, to: string) => {
    onItems(swapped(sid, to));
    setSecSwap(null);
  };
  /** a section opened from its ⋮ menu (View) */
  const [secView, setSecView] = useState<string | null>(null);

  const groups = barGroups(list.sections);
  const total = groupsCount(groups);
  const panels = panelRows(list);
  const panelSqft = list.glassSqft + list.mesh.sqft + list.sheet.sqft;
  const panelCount = panels.reduce((a, r) => a + r.panels.reduce((b, p) => b + p.count, 0), 0);
  /** "Glass Order", or "Glass & Sheet Order" when the shop cuts more than glass. */
  const panelTitle = `${panels.map((r) => r.title === "Wire mesh" && panels.length > 1 ? "Mesh" : r.title).join(", ").replace(/, ([^,]*)$/, " & $1")} Order`;
  const t = list.totals;

  return (
    <div className="flex flex-col gap-3">
      {/* the answer first: how many pipes to buy — and what is really lost */}
      <div className="card p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-semibold" style={{ color: "var(--ink-3)" }}>Pipes to buy</div>
            {totalLines(groups).map((t) => (
              <div key={t} className="mt-1 text-base font-semibold tabnum">{t}</div>
            ))}
          </div>
          <div className="shrink-0 text-right">
            <div className="text-4xl font-extrabold leading-none tabnum">{total}</div>
            <div className="mt-1 text-xs" style={{ color: "var(--ink-3)" }}>{groupsWord(groups)}</div>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2 border-t pt-3" style={{ borderColor: "var(--line)" }}>
          <div>
            <div className="text-[11px] font-semibold" style={{ color: "var(--ink-3)" }}>Keep for next job</div>
            <div className="text-sm font-bold tabnum" style={{ color: "var(--good)" }}>
              {t.keepPieces ? `${plural(t.keepPieces, "piece")} · ${t.keepFt} ft` : "Nothing left"}
            </div>
          </div>
          <div className="text-right">
            <div className="text-[11px] font-semibold" style={{ color: "var(--ink-3)" }}>Scrap</div>
            <div className="text-sm font-bold tabnum" style={{ color: t.scrapPct > 8 ? "var(--warn)" : "var(--ink)" }}>
              {t.scrapPct}% · {t.scrapFt} ft
            </div>
          </div>
        </div>
      </div>

      {estimateLink}

      {secView && <SectionSheet sectionId={secView} pieces={cutRows(list.bars.filter((b) => b.sectionId === secView))} onClose={() => setSecView(null)}
        onEdit={findStudioProfile(library, secView) ? () => { window.location.href = `/studio?section=${encodeURIComponent(secView)}`; } : undefined} />}
      {secSwap && (
        <Sheet title="Change section" sub={`Instead of ${getSection(secSwap).name}, in every window of this job`} onClose={() => setSecSwap(null)}>
          <div className="flex flex-col gap-2">
            {(swaps.get(secSwap) ?? []).map(([id, label]) => (
              <button key={id} type="button" onClick={() => swapTo(secSwap, id)} className="chip flex items-center gap-3 px-3 py-2.5 text-left">
                <span className="shrink-0" style={{ width: 84 }}><SectionProfile sectionId={id} w={80} h={52} /></span>
                <span className="text-sm font-semibold">{label}</span>
              </button>
            ))}
          </div>
          <p className="mt-3 text-xs" style={{ color: "var(--ink-3)" }}>Glass and other sizes follow the new section.</p>
        </Sheet>
      )}
      {/* aluminium: one row per section — drawing first, that is what he recognises */}
      <div className="card overflow-hidden">
        {/* the order to the dealer is sent from here, beside the list it sends (founder 2026-11-23) */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 py-2 pl-4 pr-2" style={{ background: "var(--surface-2)" }}>
          <span className="text-sm font-bold">Aluminium</span>
          <span className="min-w-0 flex-1 text-xs tabnum" style={{ color: "var(--ink-3)" }}>{plural(list.sections.length, "section")}</span>
          <OrderSend compact kind="aluminium" title="Aluminium Order" sub={`${total} ${groupsWord(groups)}`} columns={["Section", "Pipes"]}
            base={list.sections.map(aluRow)} picture={(r) => <OrderPicture sectionId={r.section!} />}
            qty={(r) => { const g = rowPipes(r); return { qty: pipeQty(g), sub: groupsText(g) }; }}
            total={(rows) => { const g = pipesOf(rows); return { label: "Total", value: groupsSay(g), sub: totalLines(g).join(" + ") }; }}
            shop={shop} jobName={jobName} jobId={jobId} filename={pdfName(jobName, "aluminium-order")} intro="Aluminium order" brand={withBrand} />
        </div>
        <div className="grid items-center gap-x-1.5 px-3 py-1.5 text-[11px] font-semibold" style={{ gridTemplateColumns: SECTION_COLS, borderTop: "1px solid var(--line)", color: "var(--ink-3)" }}>
          <span>Section</span>
          <span className="text-center">Pipe length</span>
          <span className="text-right">Buy</span>
        </div>
        {list.sections.map((s) => {
          const sec = getSection(s.sectionId);
          return (
            <div key={s.sectionId} className="grid items-center gap-x-1.5 gap-y-1 py-2.5 pl-3 pr-3" style={{ gridTemplateColumns: SECTION_COLS, borderTop: "1px solid var(--line)" }}>
              <div className="min-w-0 [&>span]:!w-full [&>span]:max-w-[80px] [&_img]:!w-full">
                <SectionProfile sectionId={s.sectionId} w={72} h={44} />
                <div className="mt-0.5 break-words text-xs font-semibold leading-tight">{sec.label}</div>
              </div>
              <PipeLength name={sec.label} ft={sec.barLengthFt ?? 16} usual={usualBarFt(s.sectionId)} onSet={(ft) => setPipe(s.sectionId, ft)} />
              <div className="flex flex-col items-end text-right">
                <PipeQty groups={s.stock} />
                <div className="mt-1 text-[11px] leading-tight" style={{ color: "var(--ink-3)" }}>{groupsWord(s.stock)}</div>
                <div className="-mb-2 -mr-2">
              <DotsMenu label={`${sec.label} options`} items={[
                { label: "View details", onClick: () => setSecView(s.sectionId) },
                ...(findStudioProfile(library, s.sectionId) ? [{ label: "Edit section", onClick: () => { window.location.href = `/studio?section=${encodeURIComponent(s.sectionId)}`; } }] : []),
                ...(swaps.get(s.sectionId)?.length ? [{ label: "Change section", onClick: () => setSecSwap(s.sectionId) }] : []),
              ]} />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {panels.map((r, ri) => (
        <div key={r.title} className="card overflow-hidden">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 py-2 pl-4 pr-2" style={{ background: "var(--surface-2)" }}>
            <span className="text-sm font-bold">{r.title}</span>
            <span className="min-w-0 flex-1 text-xs tabnum" style={{ color: "var(--ink-3)" }}>{r.sub}</span>
            {/* one order for glass, mesh and sheet together, on the first of them */}
            {ri === 0 ? (
              <OrderSend compact kind="glass" title={panelTitle} sub={`${plural(panelCount, "piece")} · ${panelSqft.toFixed(1)} sq ft`} columns={["Size (width × height)", "Qty"]}
                base={panels.flatMap((x) => x.panels.map((p) => ({ id: `${x.title}|${p.width}|${p.height}`, name: sizeText(p), sub: `${x.title} · ${sqft(p.width, p.height).toFixed(2)} sq ft each`, each: sqft(p.width, p.height), parts: [{ n: p.count, unit: "pcs" }] })))}
                total={(rows) => { const n = rows.reduce((a, x) => a + (x.each ? x.parts[0].n : 0), 0), ft = rows.reduce((a, x) => a + (x.each ?? 0) * x.parts[0].n, 0), ks = panelKinds(rows); return { label: "Total", value: `${ft.toFixed(1)} sq ft`, sub: [...(ks.length > 1 ? ks.map((k) => `${k} ${rows.filter((x) => x.each && x.id.startsWith(`${k}|`)).reduce((a, x) => a + x.each! * x.parts[0].n, 0).toFixed(1)}`) : []), plural(n, "piece")].join(" · ") }; }}
                rename={false} note="All sizes are finished panel sizes, in inches and sut."
                shop={shop} jobName={jobName} jobId={jobId} filename={pdfName(jobName, "glass-order")} intro={panelTitle.replace(/ Order$/, " order")} brand={withBrand} />
            ) : <span className="h-9" aria-hidden />}
          </div>
          <div className="flex items-center justify-between px-4 py-1.5 text-[11px] font-semibold"
            style={{ borderTop: "1px solid var(--line)", color: "var(--ink-3)" }}>
            <span>Width × Height</span><span>Qty</span>
          </div>
          {r.panels.map((g, i) => (
            <div key={i} className="flex items-center justify-between px-4 py-2.5" style={{ borderTop: "1px solid var(--line)" }}>
              <span className="mono text-[15px] font-semibold">{sizeText(g)}</span>
              <span className="text-base font-bold tabnum">{plural(g.count, "pc")}</span>
            </div>
          ))}
        </div>
      ))}

      <BeforeYouCut items={items} list={list} />
    </div>
  );
}

/** WhatsApp's speech-bubble mark, white on the green button. */
/** Glass, mesh and sheet panels, each kind merged by size — what the glass shop cuts. */
function panelRows(list: MaterialList) {
  const rows: { title: string; sub: string; panels: { width: Um; height: Um; count: number }[] }[] = [];
  if (list.glass.length) rows.push({ title: "Glass", sub: `${list.glassSqft.toFixed(1)} sq ft`, panels: mergeBySize(list.glass) });
  if (list.mesh.panels.length) rows.push({ title: "Wire mesh", sub: `${list.mesh.sqft.toFixed(1)} sq ft · spline ${list.mesh.splineFt} rft`, panels: mergeBySize(list.mesh.panels) });
  if (list.sheet.panels.length) rows.push({ title: "Sheet", sub: `${list.sheet.sqft.toFixed(1)} sq ft`, panels: mergeBySize(list.sheet.panels) });
  return rows;
}

/** Deterministic checks worth reading before anyone cuts. */
const SEVERITY_TINT: Record<ReviewFinding["severity"], string> = { blocker: "var(--bad)", warning: "var(--warn)", suggestion: "var(--ink-2)", ok: "var(--good)" };

function BeforeYouCut({ items, list }: { items: JobItem[]; list: MaterialList }) {
  const review = useMemo(() => reviewEstimate(items, list), [items, list]);
  const order: ReviewFinding["severity"][] = ["blocker", "warning", "suggestion", "ok"];
  // Notes for the founder (catalogue codes not yet verified) are not the
  // fabricator's to act on — only what changes what he cuts or buys.
  const worth = review.findings
    .filter((f) => f.category !== "section-verify")
    .filter((f) => f.severity !== "ok")
    .sort((a, b) => order.indexOf(a.severity) - order.indexOf(b.severity));
  if (worth.length === 0) return null;
  return (
    <div className="card p-4">
      <div className="mb-2 text-sm font-bold">Check before cutting</div>
      <div className="flex flex-col gap-2">
        {worth.map((f, i) => (
          <div key={i} className="flex gap-2 text-[13px] leading-relaxed">
            <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={SEVERITY_TINT[f.severity]} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="mt-0.5 shrink-0"><circle cx="12" cy="12" r="9" /><path d={f.severity === "suggestion" ? "M12 11v5M12 8h.01" : "M12 8v5M12 16h.01"} /></svg>
            <span style={{ color: SEVERITY_TINT[f.severity] }}>{f.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* —— cutting sheet —— */

/** "S1 Bearing Top" / "S3 Handle (Mesh)" → "Bearing Top" / "Handle". */
function baseRole(role: string): string {
  return role.replace(/^S\d+\s+/, "").replace(/\s*\((Jali|Mesh|Glass|Sheet)\)\s*$/i, "").trim();
}

/** Same length → one row ("57\" × 5", not five rows), longest first. */
function cutRows(bars: PackedBar[]) {
  const map = new Map<string, { len: number; angle?: 90 | 45; count: number; roles: Set<string>; items: Set<string> }>();
  for (const p of bars.flatMap((b) => b.pieces)) {
    const key = `${p.length}|${p.angle === 45 ? 45 : ""}`;
    const e = map.get(key) ?? { len: p.length, angle: p.angle === 45 ? 45 : undefined, count: 0, roles: new Set<string>(), items: new Set<string>() };
    // "W1.3" (third unit of W1) → "W1", so a 5-off window reads as one opening.
    e.count += 1; e.roles.add(baseRole(p.role)); e.items.add(p.itemId.replace(/\.\d+$/, ""));
    map.set(key, e);
  }
  return [...map.values()]
    .sort((a, b) => b.len - a.len)
    .map((e) => {
      const roles = [...e.roles];
      const len = e.len;
      return {
        len, angle: e.angle,
        count: e.count,
        forWhat: `${roles.slice(0, 3).join(" · ")}${roles.length > 3 ? ` +${roles.length - 3}` : ""} — ${[...e.items].join(", ")}`,
      };
    });
}

/** One pipe's packing on one line: 57" ×3 + 42" */
function packLine(pieces: CutPiece[]) {
  const map = new Map<number, number>();
  for (const p of pieces) map.set(p.length, (map.get(p.length) ?? 0) + 1);
  return [...map.entries()]
    .sort((a, b) => b[0] - a[0])
    .map(([len, n]) => `${formatFtInSut(len)}${n > 1 ? ` ×${n}` : ""}`)
    .join("  +  ");
}


function CuttingPanel({ list, shop, items, jobName, onItems }: {
  list: MaterialList; shop: ShopProfile; items: JobItem[]; jobName: string; onItems: (next: JobItem[]) => void;
}) {
  const sheetRef = useRef<HTMLDivElement>(null);
  // Normal frames: 90° (tracks between the sides) or 45° (all four full length) — chosen here (founder 2026-11-17)
  const isNormal = (it: JobItem) => it.type === "window" && (it.system === "normal_2t" || it.system === "normal_3t"
    || (it.system === "studio" && /^normal-18/.test(systemOfItem(it)?.basedOn?.id ?? systemOfItem(it)?.id ?? "")));
  const normals = items.filter(isNormal);
  const cornerOf = (it: JobItem, key: "joint" | "sash") =>
    it.meta[key] ?? (it.system === "studio" ? systemOfItem(it)?.switches.find((s) => s.id === key)?.default : undefined) ?? "90";
  const joint = normals.length && normals.every((it) => cornerOf(it, "joint") === "45") ? "45" : "90";
  const setCorner = (key: "joint" | "sash") => (v: "90" | "45") => onItems(items.map((it) => {
    if (!isNormal(it)) return it;
    const meta = { ...it.meta };
    meta[key] = v;
    return { ...it, meta };
  }));
  const setJoint = setCorner("joint");
  // shutter corners (founder 2026-11-17): 45° = handle pipe on all four sides, mitred
  const sash = normals.length && normals.every((it) => cornerOf(it, "sash") === "45") ? "45" : "90";
  const setSash = setCorner("sash");
  // a door's shutter, and the one in an SP/DP partition: the same choice (shop videos make both)
  const isDoor = (it: JobItem) => it.system === "door_single" || (it.system === "partition" && it.meta.partDoor === "yes");
  const doors = items.filter(isDoor), doorSash = doors.length && doors.every((it) => it.meta.doorSash === "45") ? "45" : "90";
  const setDoorSash = (v: "90" | "45") => onItems(items.map((it) => (isDoor(it) ? { ...it, meta: { ...it.meta, doorSash: v } } : it)));
  const sectionGroups = useMemo(() => {
    const map = new Map<string, PackedBar[]>();
    for (const b of list.bars) map.set(b.sectionId, [...(map.get(b.sectionId) ?? []), b]);
    return [...map.entries()];
  }, [list.bars]);

  // Identical openings share ONE drawing — 5 same windows, not 5 same drawings.
  const drawingGroups = useMemo(() => {
    const map = new Map<string, JobItem[]>();
    for (const it of items) {
      const meta = Object.keys(it.meta).sort().map((k) => `${k}=${it.meta[k]}`).join(",");
      const key = `${it.type}|${it.system}|${it.width}|${it.height}|${JSON.stringify(it.shutters)}|${meta}`;
      map.set(key, [...(map.get(key) ?? []), it]);
    }
    return [...map.values()];
  }, [items]);

  const totalPieces = list.bars.reduce((a, b) => a + b.pieces.length, 0);
  const groups = barGroups(list.sections);
  const date = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

  return (
    <div ref={sheetRef} className="print-sheet flex flex-col gap-3">
      {(normals.length > 0 || doors.length > 0) && (
        <div className="no-print card flex flex-col px-4 py-1">
          {([
            ...(normals.length ? [["Track cutting", joint, setJoint, joint === "45" ? "45°: all four sides full length" : "90°: top and bottom fit between the sides"],
            ["Shutter cutting", sash, setSash, sash === "45" ? "45°: handle pipe on all four sides, full length" : "90°: bearings fit between handle and interlock"]] as const : []),
            ...(doors.length ? [["Door shutter cutting", doorSash, setDoorSash, doorSash === "45" ? "45°: all four sides full length" : "90°: top and bottom fit between the sides"]] as const : []),
          ] as [string, "90" | "45", (v: "90" | "45") => void, string][]).map(([title, val, set, sub], i) => (
            <div key={title} className="flex items-center justify-between gap-3 py-2.5" style={i ? { borderTop: "1px solid var(--line)" } : undefined}>
              <span className="min-w-0">
                <span className="block text-sm font-bold">{title}</span>
                <span className="block text-xs" style={{ color: "var(--ink-3)" }}>{sub}</span>
              </span>
              <div className="flex shrink-0 gap-1 rounded-[var(--radius)] p-1" style={{ background: "var(--surface-3)" }} role="radiogroup" aria-label={title}>
                {(["90", "45"] as const).map((v) => (
                  <button key={v} type="button" role="radio" aria-checked={val === v} onClick={() => set(v)}
                    className="rounded-[8px] px-4 py-1.5 text-sm font-bold"
                    style={val === v ? { background: "var(--surface)", color: "var(--ink)", boxShadow: "0 1px 2px rgba(17, 24, 39, 0.08)" } : { color: "var(--ink-3)" }}>{v}°</button>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="card p-4">
        {/* letterhead, like the order PDFs: the shop on the left, what this
            paper is on the right */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="truncate text-base font-bold">{shop.name || "Cutting Sheet"}</div>
            <div className="text-xs" style={{ color: "var(--ink-3)" }}>
              {jobName ? `${jobName} · ` : ""}{date}
            </div>
          </div>
          {shop.name && (
            <div className="shrink-0 pt-0.5 text-[11px] font-extrabold tracking-[0.12em]" style={{ color: "var(--accent)" }}>
              CUTTING SHEET
            </div>
          )}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <MiniStat label="Pipes" value={groupsCount(groups)} />
          <MiniStat label="Pieces" value={String(totalPieces)} />
          <MiniStat label="Scrap" value={`${list.totals.scrapPct}%`} />
        </div>
      </div>

      <SendOrder
        label="Send to workshop"
        sub={`${plural(totalPieces, "piece")} · ${plural(sectionGroups.length, "section")}`}
        filename={pdfName(jobName, "cutting-sheet")}
        text={withBrand([`Cutting sheet${jobName ? ` — ${jobName}` : ""}: ${plural(totalPieces, "piece")} across ${plural(sectionGroups.length, "section")}. PDF attached.`]).join("\n")}
        stamp={list}
        build={(tell) => elementToPdfBlob(sheetRef.current!, { width: 760, onPart: tell })}
      />

      {sectionGroups.map(([sectionId, bars]) => {
        const sec = getSection(sectionId);
        const [st] = stockGroups(sectionId, bars);
        return (
          <div key={sectionId} className="card overflow-hidden">
            {/* one header: the section as he knows it (profile, name, size) and
                the pipes it takes — the dimensioned drawing is in the sheets below */}
            <div className="flex items-center gap-3 px-3 py-2.5" style={{ background: "var(--surface-2)" }}>
              <span className="shrink-0 rounded-md bg-white" style={{ width: 84 }}>
                <SectionProfile sectionId={sectionId} w={84} h={56} />
              </span>
              <div className="min-w-0 flex-1">
                <div className="font-bold leading-tight">{sec.label}</div>
                {sec.size && <div className="mono mt-0.5 text-[11px]" style={{ color: "var(--ink-3)" }}>{sec.size} mm</div>}
              </div>
              <div className="shrink-0 text-right">
                <div className="text-base font-extrabold leading-tight tabnum">{pipeQty([st])}</div>
                <div className="text-[11px] tabnum" style={{ color: "var(--ink-3)" }}>{barsText(st)}</div>
              </div>
            </div>
            <table className="w-full text-sm" style={{ borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "var(--surface-2)", color: "var(--ink-3)" }}>
                  <th className="px-3 py-2 text-left text-xs font-semibold">Length</th>
                  <th className="px-3 py-2 text-center text-xs font-semibold">Qty</th>
                  <th className="px-3 py-2 text-left text-xs font-semibold">Used for</th>
                </tr>
              </thead>
              <tbody>
                {cutRows(bars).map((r) => (
                  <tr key={`${r.len}-${r.angle ?? 90}`} style={{ borderTop: "1px solid var(--line)" }}>
                    <td className="mono px-3 py-2.5 text-base font-bold">{formatFtInSut(r.len)}{r.angle === 45 && <span className="ml-1.5 align-middle text-[11px] font-bold" style={{ color: "var(--glass)" }}>45°</span>}</td>
                    <td className="px-3 py-2.5 text-center text-lg font-extrabold tabnum">{r.count}</td>
                    <td className="px-3 py-2.5 text-xs" style={{ color: "var(--ink-2)" }}>{r.forWhat}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="px-4 py-3" style={{ borderTop: "1px solid var(--line)" }}>
              <div className="mb-1.5 text-xs font-semibold" style={{ color: "var(--ink-3)" }}>Cutting plan per pipe</div>
              <div className="flex flex-col gap-1">
                {bars.map((bar, bi) => (
                  <div key={bi} className="flex flex-wrap items-baseline gap-x-2 text-xs">
                    <span className="font-bold" style={{ color: "var(--ink-2)" }}>
                      {toFeet(bar.barLength) < (sec.barLengthFt ?? 16) - 0.01 ? "Piece" : `Pipe ${bi + 1}`} ({pipeMark(toFeet(bar.barLength))})
                    </span>
                    <span className="mono">{packLine(bar.pieces)}</span>
                    {bar.waste > 0 && shortLen(bar.waste) !== '0"' && (
                      bar.waste >= KEEP_OFFCUT
                        ? <span className="mono font-semibold" style={{ color: "var(--good)" }}>· keep {shortLen(bar.waste)}</span>
                        : <span className="mono" style={{ color: "var(--ink-3)" }}>· {shortLen(bar.waste)} scrap</span>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      })}

      <div className="px-1 pt-2 text-sm font-bold">Drawings</div>
      {drawingGroups.map((g) => (
        <EngineeringSheet key={g[0].id} item={g[0]} others={g.slice(1)} list={list} shop={shop} />
      ))}
    </div>
  );
}

/**
 * The job's Quotation tab (founder 2026-11-29): each window's sq ft × the shop's rate for that kind,
 * extra charges, discount and GST — one tap sends the PDF on WhatsApp. Rates, GST, "rate includes"
 * and terms are kept for the next job; the customer and extras stay with this job.
 */
function QuotePanel({ shop, items, jobName, jobId, onEditItems }: { shop: ShopProfile; items: JobItem[]; jobName: string; jobId: () => string | null; onEditItems: () => void }) {
  // a job made from a quotation: that quotation is this job's quotation (no second one)
  const [linked] = useState(() => { const id = jobId(); return id ? loadQuotes().find((q) => q.jobId === id) : undefined; });
  const [d, setD] = useState<QuoteDefaults>(loadDefaults);
  const [first] = useState<QuoteJob>(() => loadJobQuote(jobId(), items, jobName));
  const [j, setJ] = useState<QuoteJob>(first);
  useEffect(() => { saveDefaults(d); }, [d]);
  // kept once something is filled in or it is sent: a look at this page uses up no number
  useEffect(() => { if (j !== first) saveJobQuote(jobId(), items, jobName, j); }, [j]); // eslint-disable-line react-hooks/exhaustive-deps
  const rows = items.map((it) => {
    const [name, ...rest] = itemLabel(it).split(" · ");
    return {
      // the quotation names no jali (founder 2026-11-29)
      id: it.id, name, detail: rest.filter((x) => !/jali|mesh/i.test(x)).join(" · "), size: openingText(it),
      drawing: <MiniElevation item={it} size={48} />,
      kind: rateKind(it, it.system === "studio" ? systemOfItem(it)?.name : undefined),
      qty: it.qty, sqft: sqftOf(it),
    };
  });
  if (linked) {
    const t = quoteTotals({ ...quickPricing(linked.items, d.rates), extras: linked.job.extras, discount: linked.job.discount, gst: gstOf(linked.job, d) });
    return (
      <a href={`/quote?open=${encodeURIComponent(linked.id)}`} className="card flex items-center gap-3 p-4">
        <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center rounded-xl" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3h9l4 4v14H6z" /><path d="M14 3v5h5" /><path d="M9 12h7M9 16h4" /></svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-[10.5px] font-bold uppercase tracking-wider" style={{ color: "var(--ink-3)" }}>This job&apos;s quotation · {STAGE_NAME[stageOf(linked)]}</span>
          <span className="block truncate text-[15px] font-bold">{linked.job.no}{linked.job.customer ? ` · ${linked.job.customer}` : ""}</span>
          <span className="block text-sm font-extrabold tabnum">{inr(t.grand)}</span>
        </span>
        <span className="shrink-0 text-sm font-bold" style={{ color: "var(--accent)" }}>Open →</span>
      </a>
    );
  }
  return (
    <>
      {/* the items are the job's own windows: changed on the sizes, and the quotation follows
          (founder 2026-11-30: "the quotation cannot be edited from the material list") */}
      <button type="button" onClick={onEditItems} className="card flex w-full items-center gap-3 px-4 py-3 text-left">
        <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 20h4L19 9l-4-4L4 16v4z" /><path d="M14 6l4 4" /></svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-bold">Change items or sizes</span>
          <span className="block text-xs" style={{ color: "var(--ink-3)" }}>Add, remove or change a window · the quotation updates</span>
        </span>
        <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--ink-3)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
      </button>
      <QuoteForm shop={shop} rows={rows} d={d} setD={setD} j={j} setJ={setJ} nameFallback={jobName}
        // the day it goes out is its date from then on
        // and its rates: the next job's do not change what this customer was told
        onSent={() => setJ((p) => ({ ...asSent(p, d), rates: Object.fromEntries(kindsOf(items).map((k) => [k, p.rates?.[k] ?? d.rates[k] ?? 0])) }))} />
    </>
  );
}

function MiniStat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-lg py-2" style={{ background: "var(--surface-2)" }}>
      <div className="text-lg font-extrabold tabnum">{value}</div>
      <div className="text-[11px]" style={{ color: "var(--ink-3)" }}>{label}</div>
    </div>
  );
}

/* ————————————————— demo ————————————————— */

const DEMO_KEY = "fabriq_demo_seen";
/** Which saved job is open now — so a reload reopens it, not the home screen. */
const UNIT_KEY = "fabriq.unit";
function readUnit(): SizeUnit {
  try { const u = localStorage.getItem(UNIT_KEY); return u === "in" || u === "mm" ? u : "ft"; } catch { return "ft"; }
}
function writeUnit(u: SizeUnit) {
  try { localStorage.setItem(UNIT_KEY, u); } catch { /* storage blocked — feet again next time */ }
}

const OPEN_KEY = "fabriq.openJob";
const OPEN_AT_KEY = "fabriq.openJobAt";
/** The open job, if it was touched within `maxAgeMs` (any age when not given). */
function readOpenJob(maxAgeMs?: number): string | null {
  try {
    const id = localStorage.getItem(OPEN_KEY);
    if (!id || maxAgeMs === undefined) return id;
    const at = Number(localStorage.getItem(OPEN_AT_KEY)) || 0;
    return Date.now() - at <= maxAgeMs ? id : null;
  } catch { return null; }
}
function writeOpenJob(id: string | null) {
  try {
    if (id) { localStorage.setItem(OPEN_KEY, id); localStorage.setItem(OPEN_AT_KEY, String(Date.now())); }
    else { localStorage.removeItem(OPEN_KEY); localStorage.removeItem(OPEN_AT_KEY); }
  } catch { /* storage blocked — a reload shows Recent jobs instead */ }
}

function markDemoSeen() {
  try { localStorage.setItem(DEMO_KEY, "1"); } catch { /* shown again next time — harmless */ }
}

/**
 * The app in 50 seconds — a branded 9:16 film of the real app taking a
 * window from its first question to a WhatsApp order and the cutting sheet,
 * a Hinglish heading on every step and a Hindi voice-over. It tries to play
 * with sound; a phone that only lets video play by itself when muted gets it
 * muted, with one big "turn the sound on" button over it. One big button to
 * start, and Skip always in reach: a demo that blocks a fabricator who
 * already knows what to do is worse than none.
 */
function DemoModal({ onClose }: { onClose: () => void }) {
  const [ended, setEnded] = useState(false);
  const [muted, setMuted] = useState(false);
  const video = useRef<HTMLVideoElement | null>(null);
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.muted = false;
    v.play().catch(() => {
      // sound needs a tap first on this phone — play silent, offer the sound
      v.muted = true;
      setMuted(true);
      v.play().catch(() => { /* the poster and controls are still there */ });
    });
  }, []);
  const soundOn = () => {
    const v = video.current;
    if (!v) return;
    v.muted = false;
    setMuted(false);
    if (v.ended || v.currentTime > 2) v.currentTime = 0;
    v.play().catch(() => { /* controls still work */ });
  };
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 bg-black/90 px-4"
      style={{ paddingBottom: "calc(16px + env(safe-area-inset-bottom))", paddingTop: 16 }}>
      <button onClick={onClose} className="absolute right-4 top-4 rounded-full px-3 py-1.5 text-sm font-semibold text-white"
        style={{ background: "rgba(255,255,255,.15)" }}>Skip ✕</button>
      <div className="relative">
        <video ref={video} src="/demo.mp4?v=3" poster="/demo-poster.jpg?v=2" playsInline controls preload="auto"
          onEnded={() => setEnded(true)} onVolumeChange={(e) => setMuted(e.currentTarget.muted)}
          className="w-auto rounded-2xl" style={{ maxHeight: "76vh", maxWidth: "100%", aspectRatio: "9 / 16", background: "#0b0f17" }} />
        {muted && (
          <button onClick={soundOn}
            className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full px-5 py-3 text-base font-bold text-white shadow-lg"
            style={{ background: "var(--accent)" }}>
            🔊 Awaaz chalu karo
          </button>
        )}
      </div>
      <button onClick={onClose} className="btn-primary w-full max-w-sm py-3.5 text-base">
        {ended ? "Start — add your first job →" : "Start using FabriQ →"}
      </button>
    </div>
  );
}

/* ————————————————— settings ————————————————— */

function SettingsModal({ shop, onSave, onKeep, onClose }: {
  shop: ShopProfile;
  onKeep: (s: ShopProfile) => void;
  onSave: (s: ShopProfile) => void;
  onClose: () => void;
}) {
  // the shop as saved now: its bank or GSTIN may have been filled on a quotation since
  const [s, setS] = useState<ShopProfile>(() => ({ ...shop, ...loadShop() }));

  const field = (k: "name" | "phone" | "address" | "gstin", label: string, ph: string, mode?: "tel") => (
    <label className="flex flex-col gap-1 text-xs font-semibold" style={{ color: "var(--ink-2)" }}>
      {label}
      <input value={s[k] ?? ""}
        // kept as it is typed: Window settings, Back or a tap outside used to drop it
        onChange={(e) => { const next = { ...s, [k]: e.target.value }; setS(next); onKeep(next); }}
        placeholder={ph} inputMode={mode} className="dim-input w-full px-3 py-2.5 text-base font-normal" />
    </label>
  );
  const badGstin = !!s.gstin?.trim() && gstinProblem(s.gstin);

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={onClose}>
      <div className="w-full max-w-md rounded-t-2xl p-5 sm:rounded-2xl"
        style={{ background: "var(--surface)", maxHeight: "90vh", overflowY: "auto", paddingBottom: "calc(20px + env(safe-area-inset-bottom))" }}
        onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold">Settings</h2>
          <button onClick={onClose} aria-label="Close" className="-mr-3 -mt-2 grid h-11 w-11 place-items-center text-2xl leading-none" style={{ color: "var(--ink-3)" }}>×</button>
        </div>
        {/* one door to how the shop makes its windows (founder 2026-12-23: no section changing here) */}
        <a href="/studio" className="card mt-4 flex items-center gap-3 p-3">
          <span aria-hidden className="grid h-10 w-10 shrink-0 place-items-center rounded-xl" style={{ background: "var(--accent-soft)", color: "var(--accent)" }}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M3 4h18v16H3z M12 4v16 M3 12h9" /></svg>
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold">Window settings</span>
            <span className="block text-xs" style={{ color: "var(--ink-3)" }}>Har window ka cut formula, dekhein aur badlein</span>
          </span>
          <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--ink-3)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 6l6 6-6 6" /></svg>
        </a>

        <h3 className="mt-5 text-sm font-bold">Your business</h3>
        <p className="mt-0.5 text-xs" style={{ color: "var(--ink-3)" }}>
          Printed on order and quotation PDFs. All fields are optional.
        </p>

        <div className="mt-4 flex flex-col gap-3">
          {field("name", "Business name", "e.g. Al-Noor Aluminium")}
          {field("phone", "Mobile", "98765 43210", "tel")}
          {field("address", "Address", "Optional")}
          {field("gstin", "GST number", "Optional · printed on the quotation")}
          {badGstin && <p className="-mt-1 text-xs font-semibold" style={{ color: "var(--bad)" }}>{badGstin}</p>}
        </div>

        <CloudCard />

        <button onClick={() => onSave({ ...s, name: s.name.trim() })} className="btn-primary mt-6 w-full py-3.5">
          Save
        </button>
      </div>
    </div>
  );
}

/* ————————————————— small parts ————————————————— */

/** Single-choice row of equal buttons — one tap, no dropdowns. */
/** "sharma-ji-2nd-floor-aluminium-order-28oct.pdf" — every job's PDF gets its
 *  own name, so a second order no longer lands on top of the first. */
function pdfName(jobName: string, kind: string): string {
  const slug = fileSlug(jobName);
  const date = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short" }).replace(/\s+/g, "").toLowerCase();
  return `${slug ? `${slug}-` : ""}${kind}-${date}.pdf`;
}

/** "1 size" / "3 sizes" / "2 pcs". */
/** A short leftover: 3s, not 0"3s. */
function shortLen(um: number): string {
  const t = formatFtInSut(um);
  return t.startsWith('0"') && t.length > 2 ? t.slice(2) : t;
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? "" : "s"}`;
}

/* ————————————————— WhatsApp text ————————————————— */

/** The message under every order: where it was made, with a link to the app. */
function withBrand(lines: string[]): string[] {
  return [...lines, "", `_Made with FabriQ — ${SITE_URL}_`];
}

/** The glass shop cuts by size, not by window: same pane, one line. */
function mergeBySize<T extends { width: Um; height: Um; count: number }>(panels: T[]): T[] {
  const m = new Map<string, T>();
  for (const p of panels) {
    const k = `${p.width}x${p.height}`;
    const e = m.get(k);
    m.set(k, e ? { ...e, count: e.count + p.count } : { ...p });
  }
  return [...m.values()];
}
