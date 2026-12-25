/**
 * Clean section pictures — the section alone, no sizes, arrows or letters
 * (founder 2026-12-25) — for the material list, the estimate and the orders.
 *
 *   npx tsx scripts/clean-sections.ts [preview.png]
 *
 * Writes lib/studio/shapes/clean.json, read ONLY for drawing (lib/studio/clean.ts).
 * The traced shapes the engine measures from are never changed here.
 *  - every traced shape: a dimension line it still carries is wiped, a wall broken where
 *    an arrow crossed it is closed, and all walls get one even, thin line;
 *  - a section with only a catalogue picture (doors, partition…): traced from that
 *    picture after its dimension lines are wiped;
 *  - two sections that had no drawing at all: traced from the catalogue page.
 * Wiped areas are [x0,y0,x1,y1] in the frame given by `at` = [origin x, origin y, scale].
 */
import { execFile, execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import sharp, { type Sharp } from "sharp";
import { hasImage } from "../components/section-profiles";
import { BUILT_IN_PROFILES } from "../lib/studio/templates";
import { shapeOf, type Shape } from "../lib/studio/shapes";
import { contours, simplifyLoop } from "../lib/studio/tracer";

type R = [number, number, number, number];
const N = 1200; // px along the long side
/** every wall is drawn this thick, as a share of the picture box the section fits in (BOX wide to 1 high),
 *  so a tall section and a wide one get the same line on screen (founder 2026-12-25: thin, all equal) */
const BOX = 1.45;
const LINE = 0.019;
const PDF = "../research/catalogue/new-series/BANUHASHIM READY.pdf";

/** lines to wipe on a traced shape, by section id */
const SHAPE_WIPES: Record<string, { at: [number, number]; wipe: R[] }> = {
  bh27_t3: { at: [30, 30], wipe: [[0, 0, 96, 330], [96, 183, 440, 240], [400, 119, 410, 240], [199, 80, 222, 106], [199, 112, 210, 137]] },
  bh27_shutter: { at: [470, 30], wipe: [[640, 28, 780, 60], [774, 28, 850, 185], [757, 58, 850, 65], [757, 170, 850, 182], [680, 174.5, 700, 182]] },
  md20_track_2t: { at: [910, 30], wipe: [[905, 26, 929, 36], [1100, 100, 1136, 152], [1100, 166, 1114, 206]] },
  md20_track_3t: { at: [30, 360], wipe: [[26, 447, 60, 500], [60, 491, 84, 500], [152, 403, 180, 441], [152, 451, 163, 480]] },
  md20_shutter: { at: [470, 360], wipe: [[718, 374, 733, 408], [834, 498, 842, 510], [466, 504, 475, 512]] },
  md20_slim: { at: [910, 360], wipe: [[900, 355, 995, 368], [1070, 408, 1110, 459], [1070, 477, 1084, 526], [920, 604, 940, 622], [1186, 604, 1200, 622]] },
  md20_patti: { at: [30, 690], wipe: [[24, 684, 82, 698], [122, 709, 137, 760], [26, 947, 40, 960]] },
  a37_frame_b: { at: [470, 690], wipe: [[460, 684, 517, 955], [510, 684, 785, 714], [510, 684, 521, 726], [510, 937, 520, 950]] },
  bh31_track_3t_leg: { at: [910, 690], wipe: [[1033, 750, 1057, 780], [1033, 787.5, 1044, 818]] },
  bh35_v3: { at: [30, 1020], wipe: [[215, 1034, 236, 1058.5], [215, 1065, 226, 1089], [26, 1099, 35, 1112], [385, 1099, 394, 1112]] },
  a37_track_3t: { at: [910, 1020], wipe: [[900, 1152, 931, 1158]] },
  e35_slim: { at: [470, 360], wipe: [[747, 355, 810, 364], [747, 526, 793, 532.5]] },
  d35_t2_48: { at: [910, 30], wipe: [[905, 122, 913.5, 134], [919, 122, 926, 133]] },
  d35_t3_48: { at: [30, 360], wipe: [[198, 466, 214, 470.8]] },
  // its snap barbs read as arrows: one-sided, as on the other clips
  domal_interlock: { at: [910, 1020], wipe: [[1215, 1030, 1236, 1041], [1215, 1165, 1236, 1175.5]] },
};
/** catalogue pictures (public/sections), wiped in the frame of a 400×300 box at `at` */
const PICTURES: Record<string, { at: [number, number]; wipe: R[] }> = {
  handle_2x1: { at: [10, 10], wipe: [[10, 10, 78.5, 310], [70, 10, 410, 91.5], [70, 232, 410, 310], [180, 180, 225, 225]] },
  door_palla_50: { at: [10, 330], wipe: [[10, 330, 78.5, 630], [70, 330, 410, 411.5], [70, 552, 410, 630], [180, 500, 225, 545]] },
  door_palla_75: { at: [430, 10], wipe: [[430, 206, 830, 310], [430, 180, 460, 245], [783.5, 10, 830, 310], [620, 10, 660, 99.5], [625, 105, 660, 128]] },
  door_palla_60: { at: [850, 10], wipe: [[850, 208, 1250, 310], [850, 184, 880, 245], [1202.5, 10, 1250, 310], [1040, 10, 1080, 95.5], [1040, 101.5, 1080, 125]] },
  door_center_75: { at: [430, 330], wipe: [[430, 530, 830, 630], [430, 498, 460, 630], [784.5, 330, 830, 630], [738, 395, 800, 409], [738, 524.5, 800, 630], [777, 498, 800, 630], [605, 330, 650, 406], [605, 412, 650, 433]] },
  door_frame_pattam: { at: [850, 330], wipe: [[850, 330, 920.5, 630], [880, 330, 967, 367], [850, 558, 1250, 630], [1125, 385, 1180, 419], [1125, 426, 1180, 476]] },
  partition_frame: { at: [10, 650], wipe: [[10, 650, 99.5, 950], [90, 650, 410, 759.5], [331, 650, 410, 950], [285, 825, 323, 845], [10, 886, 410, 950]] },
  partition_divider: { at: [430, 650], wipe: [[430, 650, 519.5, 950], [500, 650, 830, 759.5], [750.5, 650, 830, 950], [430, 886, 830, 950]] },
  glazing_clip: { at: [850, 650], wipe: [[850, 650, 926, 950], [880, 660, 1155, 677], [926, 715, 1005, 778], [1000, 770, 1012, 789.5], [1023, 796, 1075, 838], [850, 888.5, 1250, 950], [850, 880, 952, 950]] },
  z_pipe_55: { at: [0, 0], wipe: [] },
};
const Z55: R[] = [[661, 0, 900, 440], [820, 440, 900, 700], [0, 489.5, 900, 700], [272, 300, 435, 390], [200, 365, 249, 388]];
/** sections cut out of a catalogue page: page, crop and wipes in 110-dpi pixels */
/** sections drawn from the founder's catalogue picture (public/sections/<file>.png): file and the thickest dimension line, px */
const PHOTOS: Record<string, [string, number]> = {
  "2t_top": ["2t_top", 5], "2t_bottom": ["2t_bottom", 5],
  handle_std: ["handle_std", 5], bearing: ["bearing", 6],
  domal_frame: ["domal_frame", 6], domal_glass_shutter: ["domal_glass_shutter", 5], domal_jali_shutter: ["domal_jali_shutter", 5],
  z_outer_40: ["z_outer_40", 7], z_pipe_40: ["z_pipe_40", 6], z_center_55: ["z_center_55", 8], z_outer_55: ["z_outer_55", 6], z_center_70: ["z_center_70", 6], z_clip: ["z_clip", 6],
  bh_2559: ["bh_2559", 7], bh31_clip: ["bh_2559", 7], bh_6000: ["bh_6000", 5], bh_6001: ["bh_6001", 5],
  bh31_slim: ["bh_6408", 7], bh31_spine: ["bh_6409", 4], bh31_slim_dgu: ["bh_6410", 7], bh31_spine_dgu: ["bh_6411", 4], bh35_v2: ["bh_6500", 6], bh35_b2: ["bh_6501", 5],
};
const PAGES: Record<string, { page: number; crop: R; wipe: R[] }> = {
  bh27_interlock: { page: 45, crop: [540, 1122, 700, 1312], wipe: [[540, 1200, 656, 1220], [540, 1301.5, 700, 1312], [540, 1290, 551.5, 1312], [678.5, 1276, 700, 1312], [684, 1122, 700, 1200]] },
  bh27_clip: { page: 49, crop: [545, 188, 785, 392], wipe: [[640, 188, 676, 247], [643, 256, 660, 290], [540, 226, 559, 240], [540, 226, 573, 233], [761, 231, 785, 392], [540, 382.5, 785, 392], [554, 372, 558.5, 392]] },
};

interface Grid { m: Uint8Array; w: number; h: number }
const clear = (g: Grid, rs: R[]) => { for (const [a, b, c, d] of rs) for (let y = Math.max(0, Math.round(b)); y < Math.min(g.h, d); y++) for (let x = Math.max(0, Math.round(a)); x < Math.min(g.w, c); x++) g.m[y * g.w + x] = 0; };

/** Close a wall broken where an arrow crossed it: a short gap in line between two long runs. */
function bridge(g: Grid, gap: number, run: number): number {
  let n = 0;
  const pass = (len: number, count: number, at: (i: number, j: number) => number) => {
    const fills: number[] = [];
    for (let j = 0; j < count; j++) {
      let start = -1, prevEnd = -1, prevLen = 0;
      for (let i = 0; i <= len; i++) {
        const on = i < len && g.m[at(i, j)] === 1;
        if (on && start < 0) start = i;
        if (!on && start >= 0) {
          const l = i - start;
          if (prevEnd >= 0 && start - prevEnd <= gap && prevLen >= run && l >= run) for (let k = prevEnd; k < start; k++) fills.push(at(k, j));
          prevEnd = i; prevLen = l; start = -1;
        }
      }
    }
    for (const f of fills) { g.m[f] = 1; n++; }
  };
  pass(g.w, g.h, (i, j) => j * g.w + i);
  pass(g.h, g.w, (i, j) => i * g.w + j);
  return n;
}
/** grow by r (round) */
function grow(g: Grid, r: number): Grid {
  if (r < 1) return g;
  const out = new Uint8Array(g.m.length), off: [number, number][] = [];
  for (let y = -r; y <= r; y++) { const x = Math.floor(Math.sqrt(r * r - y * y)); off.push([x, y]); }
  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    if (!g.m[y * g.w + x]) continue;
    const edge = !g.m[y * g.w + x - 1] || !g.m[y * g.w + x + 1] || !g.m[(y - 1) * g.w + x] || !g.m[(y + 1) * g.w + x];
    if (!edge) { out[y * g.w + x] = 1; continue; }
    for (const [dx, dy] of off) { const yy = y + dy; if (yy < 0 || yy >= g.h) continue; for (let k = Math.max(0, x - dx); k <= Math.min(g.w - 1, x + dx); k++) out[yy * g.w + k] = 1; }
  }
  return { ...g, m: out };
}
const invert = (g: Grid): Grid => ({ ...g, m: g.m.map((v) => (v ? 0 : 1)) });
const erode = (g: Grid, r: number) => (r < 1 ? g : invert(grow(invert(g), r)));

/** centre line of the metal (Zhang–Suen thinning) */
function centre(g: Grid): Grid {
  const { w } = g, m = Uint8Array.from(g.m);
  let live: number[] = []; for (let i = 0; i < m.length; i++) if (m[i]) live.push(i);
  for (let again = true; again;) {
    again = false;
    for (const step of [0, 1]) {
      const drop: number[] = [];
      for (const i of live) {
        const a = m[i - w], b = m[i - w + 1], c = m[i + 1], d = m[i + w + 1], e = m[i + w], f = m[i + w - 1], h = m[i - 1], k = m[i - w - 1];
        const n = a + b + c + d + e + f + h + k; if (n < 2 || n > 6) continue;
        const t = +(!a && !!b) + +(!b && !!c) + +(!c && !!d) + +(!d && !!e) + +(!e && !!f) + +(!f && !!h) + +(!h && !!k) + +(!k && !!a);
        if (t !== 1 || (step === 0 ? a * c * e || c * e * h : a * c * h || a * e * h)) continue;
        drop.push(i);
      }
      if (drop.length) { again = true; for (const i of drop) m[i] = 0; live = live.filter((i) => m[i]); }
    }
  }
  return { ...g, m };
}
/** a wall drawn as two lines: fill the narrow space closed in between them */
function fillNarrow(g: Grid, r: number) {
  const deep = erode(invert(g), r), seen = new Uint8Array(g.m.length), st: number[] = [];
  for (let i = 0; i < g.m.length; i++) {
    if (g.m[i] || seen[i]) continue;
    const mem: number[] = []; let wide = false; st.push(i); seen[i] = 1;
    while (st.length) {
      const p = st.pop()!; mem.push(p); if (deep.m[p]) wide = true; const x = p % g.w;
      if (x === 0 || x === g.w - 1 || p < g.w || p >= g.m.length - g.w) wide = true;
      for (const q of [x ? p - 1 : -1, x < g.w - 1 ? p + 1 : -1, p - g.w, p + g.w]) if (q >= 0 && q < g.m.length && !g.m[q] && !seen[q]) { seen[q] = 1; st.push(q); }
    }
    if (!wide) for (const p of mem) g.m[p] = 1;
  }
}
/** thinning leaves short whiskers at corners and rough edges: cut those shorter than `min` */
function prune(c: Grid, min: number) {
  const { m, w } = c, near = [1, w, -1, -w, 1 + w, 1 - w, -1 + w, -1 - w];
  const next = (i: number) => near.filter((d) => m[i + d]).map((d) => i + d);
  for (let round = 0; round < 2; round++) for (let i = 0; i < m.length; i++) {
    if (!m[i] || next(i).length !== 1) continue;
    const path = [i]; let at = i, joins = false;
    while (path.length <= min) {
      const on = next(at).filter((k) => !path.includes(k));
      // two steps that touch each other are one line turning, not a junction
      if (on.length === 0) break;
      if (on.length > 1 && !(on.length === 2 && near.includes(on[0] - on[1]))) { joins = true; break; }
      at = on[0]; path.push(at);
    }
    if (joins && path.length <= min) for (const k of path.slice(0, -1)) m[k] = 0;
  }
}
/** The section's real shape with its walls brought to one thickness: the whole metal shrinks or
 *  grows evenly, so hooks, lips, screw ports and solid heads stay as the maker draws them
 *  (founder 2026-12-25: a bare centre line "looks fake"). */
function even(g: Grid): Grid {
  let x0 = g.w, x1 = 0, y0 = g.h, y1 = 0;
  for (let i = 0; i < g.m.length; i++) if (g.m[i]) { const x = i % g.w, y = (i - x) / g.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const line = LINE * Math.max(x1 - x0, (y1 - y0) * BOX), c = centre(g), runs: number[] = [];
  const run = (i: number, s: number) => { let n = 1; for (let k = i + s; g.m[k]; k += s) n++; for (let k = i - s; g.m[k]; k -= s) n++; return n; };
  for (let i = 0; i < c.m.length; i++) if (c.m[i]) runs.push(Math.min(run(i, 1), run(i, g.w)));
  runs.sort((a, b) => a - b);
  const wall = runs[runs.length >> 1] ?? line, by = Math.round((wall - line) / 2);
  if (by <= 0) return grow(g, -by);
  // a wall thinner than the rest must not break: its centre line is kept
  prune(c, wall * 0.9);
  const out = erode(g, by), thin = grow(c, Math.max(1, Math.round(line * 0.3)));
  for (let i = 0; i < out.m.length; i++) if (thin.m[i] && g.m[i]) out.m[i] = 1;
  return out;
}
/** drop specks: parts smaller than `min` px across */
function despeck(g: Grid, min: number) {
  const seen = new Uint8Array(g.m.length), st: number[] = [];
  for (let i = 0; i < g.m.length; i++) {
    if (!g.m[i] || seen[i]) continue;
    const mem: number[] = []; let x0 = g.w, x1 = 0, y0 = g.h, y1 = 0; st.push(i); seen[i] = 1;
    while (st.length) {
      const p = st.pop()!; mem.push(p); const x = p % g.w, y = (p - x) / g.w;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (const q of [x ? p - 1 : -1, x < g.w - 1 ? p + 1 : -1, p - g.w, p + g.w]) if (q >= 0 && q < g.m.length && g.m[q] && !seen[q]) { seen[q] = 1; st.push(q); }
    }
    if (Math.max(x1 - x0, y1 - y0) < min) for (const p of mem) g.m[p] = 0;
  }
}
interface Clean { w: number; h: number; d: string }
function toShape(g: Grid): Clean {
  let x0 = g.w, x1 = 0, y0 = g.h, y1 = 0;
  for (let i = 0; i < g.m.length; i++) if (g.m[i]) { const x = i % g.w, y = (i - x) / g.w; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
  const k = 1000 / Math.max(x1 - x0, y1 - y0), f = (n: number) => Math.round(n * k);
  const d = contours(g.m, g.w, g.h).filter((l) => l.length > 24).map((l) => {
    let px = 0, py = 0;
    return simplifyLoop(l, 1.2).map(([x, y], i) => { const X = f(x - x0), Y = f(y - y0), t = `${i === 0 ? "M" : i === 1 ? "l" : " "}${X - px} ${Y - py}`; px = X; py = Y; return t; }).join("") + "z";
  }).join("");
  return { w: f(x1 - x0), h: f(y1 - y0), d };
}
async function ink(img: Sharp, dark = 128): Promise<Grid> {
  const { data, info } = await img.flatten({ background: "#fff" }).greyscale().raw().toBuffer({ resolveWithObject: true });
  const m = new Uint8Array(info.width * info.height);
  for (let i = 0; i < m.length; i++) m[i] = data[i * info.channels] < dark ? 1 : 0;
  return { m, w: info.width, h: info.height };
}

/** too rough or broken on the catalogue page to follow: drawn over it by hand, same proportions */
const HAND: Record<string, Clean> = {
  at_clip_u: { w: 870, h: 1000, d: "M0 145H298A137 145 0 0 1 572 145H870V168H713V1000H690V300Q660 215 435 215Q210 215 180 300V1000H157V168H0z" },
  at_clip_v: { w: 797, h: 1000, d: "M0 85L399 0L797 85V120L650 105V1000H627V260Q560 160 399 160Q238 160 170 260V1000H147V105L0 120z" },
};
const PAD = 30;
/** drawn in the catalogue as two lines for one wall: closed up first */
const DOUBLE = new Set(["domal_frame_2t"]);
/** traced as wall outlines or in broken strokes: thickened until the wall is one, then brought back */
const OPEN = new Set(["domal_frame_2t", "handle_60", "interlock_60", "2t_top_25", "2t_bottom_25", "handle_25", "bearing_25", "md20_track_2t_leg", "md20_track_3t_leg", "2t_top", "2t_bottom", "handle_std", "bearing", "z_outer_40", "z_center_55", "z_center_70", "z_outer_55", "domal_frame", "domal_glass_shutter", "domal_jali_shutter"]);
/** a solid piece, drawn as it is */
const SOLID = new Set(["a22_clip"]);
/** a wider break than usual, by section id (share of the long side) */
const GAP: Record<string, number> = { z_center_70: 0.07, bearing_25: 0.05 };
async function fromShape(s: Shape, id: string): Promise<Clean> {
  const big = Math.max(s.w, s.h), k = N / big;
  // some shapes reach past their printed size: leave room
  const w = Math.round(s.w * k + 18 * PAD), h = Math.round(s.h * k + 18 * PAD), o = 9 * PAD;
  const g = await ink(sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><g transform="translate(${o} ${o}) scale(${k})"><path d="${s.paths.join(" ")}" fill="#000" fill-rule="evenodd"/></g></svg>`)));
  const e = SHAPE_WIPES[id];
  if (e) { const q = k / Math.min(380 / s.w, 260 / s.h); clear(g, e.wipe.map(([a, b, c, d]) => [(a - e.at[0]) * q + o, (b - e.at[1]) * q + o, (c - e.at[0]) * q + o, (d - e.at[1]) * q + o] as R)); }
  const g2 = grow(g, Math.round(N * (OPEN.has(id) ? 0.0105 : 0.003)));
  bridge(g2, N * (GAP[id] ?? 0.035), N * 0.06);
  if (DOUBLE.has(id)) fillNarrow(g2, Math.round(N * 0.014));
  if (e) despeck(g2, N * 0.03);
  return toShape(SOLID.has(id) ? g2 : even(g2));
}
/** The largest connected part. */
function biggest(g: Grid): Grid {
  const seen = new Uint8Array(g.m.length), st: number[] = []; let best: number[] = [];
  for (let i = 0; i < g.m.length; i++) {
    if (!g.m[i] || seen[i]) continue;
    const mem: number[] = []; st.push(i); seen[i] = 1;
    while (st.length) { const p = st.pop()!, x = p % g.w; mem.push(p); for (const q of [x ? p - 1 : -1, x < g.w - 1 ? p + 1 : -1, p - g.w, p + g.w]) if (q >= 0 && q < g.m.length && g.m[q] && !seen[q]) { seen[q] = 1; st.push(q); } }
    if (mem.length > best.length) best = mem;
  }
  const m = new Uint8Array(g.m.length); for (const i of best) m[i] = 1; return { ...g, m };
}
/** The founder's own catalogue picture of a section: its dimension lines are thin next to the
 *  walls, so whatever is thinner than `thin` px of the picture goes, and the section stays whole. */
async function fromPhoto(file: string, thin: number): Promise<Clean> {
  const f = 3, m = await sharp(file).metadata();
  const g = await ink(sharp(file).resize(m.width! * f, m.height! * f, { fit: "fill", kernel: "cubic" }).extend({ top: 30, bottom: 30, left: 30, right: 30, background: "#fff" }));
  const k = Math.ceil((thin * f) / 2), core = biggest(grow(erode(g, k), k)), near = grow(core, 3);
  for (let i = 0; i < g.m.length; i++) near.m[i] = near.m[i] && g.m[i] ? 1 : 0;
  return toShape(even(biggest(near)));
}
async function fromHand(c: Clean): Promise<Clean> {
  return toShape(await ink(sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${c.w + 40}" height="${c.h + 40}"><path transform="translate(20 20)" d="${c.d}"/></svg>`))));
}
async function fromPicture(id: string): Promise<Clean> {
  const file = `public/sections/${id}.png`, z = id === "z_pipe_55", m = await sharp(file).metadata();
  const f = 3;
  const k = z ? 1.5 : Math.min(400 / m.width!, 300 / m.height!) * f;
  const W = Math.round(m.width! * k), H = Math.round(m.height! * k);
  const g = await ink(sharp(file).resize(W, H, { fit: "fill" }).extend({ top: 20, bottom: 20, left: 20, right: 20, background: "#fff" }));
  const p = PICTURES[id], ox = z ? 0 : (400 * f - W) / 2, oy = z ? 0 : (300 * f - H) / 2;
  clear(g, z ? Z55.map((r) => r.map((n) => n * 1.5 + 20) as R)
    : p.wipe.map(([a, b, c, d]) => [(a - p.at[0]) * f - ox + 20, (b - p.at[1]) * f - oy + 20, (c - p.at[0]) * f - ox + 20, (d - p.at[1]) * f - oy + 20] as R));
  despeck(g, 45);
  const g2 = grow(g, 3); bridge(g2, 38, 52); fillNarrow(g2, 9);
  return toShape(even(g2));
}
async function fromPage(id: string): Promise<Clean> {
  const { page, crop, wipe } = PAGES[id], f = 6, dpi = 110 * f;
  const dir = mkdtempSync(join(tmpdir(), "clean-"));
  execFileSync("pdftoppm", ["-r", String(dpi), "-f", String(page), "-l", String(page), "-x", String(crop[0] * f), "-y", String(crop[1] * f), "-W", String((crop[2] - crop[0]) * f), "-H", String((crop[3] - crop[1]) * f), "-png", PDF, join(dir, "c")]);
  const g = await ink(sharp(join(dir, readdirSync(dir)[0])).extend({ top: 20, bottom: 20, left: 20, right: 20, background: "#fff" }), 110);
  clear(g, wipe.map(([a, b, c, d]) => [(a - crop[0]) * f + 20, (b - crop[1]) * f + 20, (c - crop[0]) * f + 20, (d - crop[1]) * f + 20] as R));
  despeck(g, 60);
  return toShape(even(grow(g, 3)));
}

(async () => {
  // four processes share the work: CLEAN_PART = "<n> <file>"
  const part = process.env.CLEAN_PART?.split("|");
  const jobs: [string, () => Promise<Clean>][] = [];
  const keys = new Map<string, number>();
  for (const p of BUILT_IN_PROFILES) {
    const s = shapeOf(p); if (!s) continue;
    const key = `${s.maker}|${s.code}`, job: (typeof jobs)[number] = [key, async () => HAND[p.id] ? fromHand(HAND[p.id]) : fromShape(s, p.id)], at = keys.get(key);
    if (at === undefined) { keys.set(key, jobs.length); jobs.push(job); } else if (SHAPE_WIPES[p.id]) jobs[at] = job;
  }
  for (const id of Object.keys(PICTURES)) if (hasImage(id)) jobs.push([id, () => fromPicture(id)]);
  for (const [id, [file, thin]] of Object.entries(PHOTOS)) jobs.push([id, () => fromPhoto(`public/sections/${file}.png`, thin)]);
  if (existsSync(PDF)) for (const id of Object.keys(PAGES)) jobs.push([id, () => fromPage(id)]);
  const book: Record<string, Clean> = {};
  if (part) {
    for (let i = +part[0]; i < jobs.length; i += 4) book[jobs[i][0]] = await jobs[i][1]();
    writeFileSync(part[1], JSON.stringify(book)); return;
  }
  const dir = mkdtempSync(join(tmpdir(), "clean-")), all: Record<string, Clean> = {};
  await Promise.all([0, 1, 2, 3].map((n) => new Promise<void>((ok, no) => {
    const file = join(dir, `${n}.json`);
    execFile(process.execPath, [...process.execArgv, process.argv[1]], { env: { ...process.env, CLEAN_PART: `${n}|${file}` } }, (e) => { if (e) return no(e); Object.assign(all, JSON.parse(readFileSync(file, "utf8"))); ok(); });
  })));
  for (const [k] of jobs) book[k] = all[k];
  writeFileSync("lib/studio/shapes/clean.json", JSON.stringify(book));
  const list = Object.entries(book);
  console.log(`${list.length} clean drawings, ${Math.round(JSON.stringify(book).length / 1024)} KB`);
  const out = process.argv[2]; if (!out) return;
  const c = 7, W = 210, H = 165; let b = "";
  list.forEach(([n, s], i) => { const k = Math.min((W - 30) / s.w, (H - 45) / s.h); b += `<g transform="translate(${(i % c) * W + 15} ${Math.floor(i / c) * H + 10}) scale(${k})"><path d="${s.d}" fill="#111" fill-rule="evenodd"/></g><text x="${(i % c) * W + 15}" y="${Math.floor(i / c) * H + H - 12}" font-size="11">${n}</text>`; });
  await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${c * W}" height="${Math.ceil(list.length / c) * H}"><rect width="100%" height="100%" fill="#fff"/>${b}</svg>`)).png().toFile(out);
})();
