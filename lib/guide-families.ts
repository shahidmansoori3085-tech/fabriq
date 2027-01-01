/**
 * The families of public pages (founder 2027-01-01: India first). A page exists only where it has its own
 * numbers and someone searches for it: "aluminium window 4x4", "aluminium door 3x7". City names with the
 * same page behind them are what Google calls doorway pages, so an area is served in its own language instead.
 */
import type { Guide } from "@/lib/guides";

export interface Size { w: number; h: number; slug: string; name: string }
const num = (n: number) => String(n).replace(".", "-");
const size = (w: number, h: number): Size => ({ w, h, slug: `${num(w)}x${num(h)}-feet`, name: `${w} × ${h} ft` });

export const WINDOW_SIZES: Size[] = ([[2, 2], [2, 3], [2, 4], [3, 2], [3, 3], [3, 4], [3, 5], [4, 2], [4, 3], [4, 4], [4, 5], [4, 6], [5, 3], [5, 4], [5, 5], [5, 6], [6, 3], [6, 4], [6, 5], [6, 6], [7, 4], [7, 5], [8, 4], [8, 5], [8, 6], [9, 5], [10, 4], [10, 5], [10, 6], [12, 5]] as const).map(([w, h]) => size(w, h));
export const DOOR_SIZES: Size[] = ([[2, 6], [2.5, 6], [2.5, 6.5], [2.5, 7], [3, 6.5], [3, 7], [3.5, 7], [3, 8]] as const).map(([w, h]) => size(w, h));
export const PARTITION_SIZES: Size[] = ([[6, 8], [8, 8], [10, 8], [10, 9], [10, 10], [12, 8], [12, 10], [14, 8], [15, 10], [20, 8], [20, 10]] as const).map(([w, h]) => size(w, h));

export const windowSizePage = (s: Size): Guide => ({ slug: `aluminium-window-size/${s.slug}`, label: `${s.name} aluminium window`, sub: "",
  title: `${s.w}x${s.h} Aluminium Window: material, weight, glass size, sq ft | FabriQ`,
  description: `${s.w}x${s.h} feet aluminium sliding window (${s.w * s.h} sq ft): pipes to buy, weight in kg, glass size and cutting size in Normal, Domal, Euro and Gulf series. Price at your own rate.` });
export const doorSizePage = (s: Size): Guide => ({ slug: `aluminium-door-size/${s.slug}`, label: `${s.name} aluminium door`, sub: "",
  title: `${s.w}x${s.h} Aluminium Door: section, cutting size, sheet and glass | FabriQ`,
  description: `${s.w}x${s.h} feet aluminium door: section to buy in 2, 2½ and 3 inch, frame and shutter cutting size, sheet and glass size, weight in kg and price at your own rate.` });
export const partitionSizePage = (s: Size): Guide => ({ slug: `aluminium-partition-size/${s.slug}`, label: `${s.name} aluminium partition`, sub: "",
  title: `${s.w}x${s.h} Aluminium Partition: material list, glass, weight | FabriQ`,
  description: `${s.w}x${s.h} feet aluminium partition (${s.w * s.h} sq ft) with a door and without: 2½ × 1½ sections to buy, clip, glass sizes and cutting list. Price at your own rate.` });
export const seriesPage = (s: { slug: string; name: string; casement?: boolean }): Guide => ({ slug: `aluminium-window-series/${s.slug}`, label: s.name, sub: "",
  title: `${s.name} ${s.casement ? "Window" : "Sliding Window"}: section size, weight, cutting formula | FabriQ`,
  description: `${s.name} aluminium window: every section with its size and weight, the cutting formula, glass size, and material for the usual window sizes, worked out with an example.` });

export const HUBS = {
  windows: { slug: "aluminium-window-size", label: "Aluminium window by size", sub: "From 2 × 2 to 12 × 5 ft, in 16 series", title: "Aluminium Window Size Chart in Feet: material and weight for every size | FabriQ",
    description: "Aluminium window sizes in feet, from 2x2 to 12x5: sq ft, mm, weight in kg, pipe and glass size for each, in Normal 18 mm, Domal, Euro and Gulf series." },
  doors: { slug: "aluminium-door-size", label: "Aluminium door by size", sub: "Bathroom and room doors, 2, 2½ and 3 inch section", title: "Aluminium Door Size in Feet: bathroom and room doors, section and cutting | FabriQ",
    description: "Aluminium door sizes in feet for bathroom, kitchen and room: section to buy, cutting size, sheet and glass size, and weight, from 2x6 to 3.5x7." },
  partitions: { slug: "aluminium-partition-size", label: "Aluminium partition by size", sub: "From 6 × 8 to 20 × 10 ft, with a door or without", title: "Aluminium Partition by Size: material and glass for 8x8 to 20x10 ft | FabriQ",
    description: "Aluminium partition material by size in feet, with a door and without: 2½ × 1½ section, divider, clip and glass for office, shop and room partitions." },
  series: { slug: "aluminium-window-series", label: "Aluminium window series", sub: "Normal, Domal, Euro, Gulf and Z section compared", title: "Aluminium Window Series: Normal, Domal, Euro, Gulf, Z section compared | FabriQ",
    description: "Aluminium window series used in India side by side: Normal 18 mm, Domal 20 to 35 mm, Euro 25 to 35 mm, Gulf and Z section. Weight, pipe and glass for the same window." },
} satisfies Record<string, Guide>;

/* ——— tools ——— */
export const WEIGHT_HUB: Guide = { slug: "aluminium-weight-calculator", label: "Aluminium weight calculator", sub: "Square and round pipe, angle, channel, flat, rod, sheet", title: "Aluminium Weight Calculator in kg: pipe, angle, channel, sheet, flat, rod | FabriQ",
  description: "Aluminium weight calculator in kg for square pipe, rectangular pipe, round pipe, angle, channel, flat bar, rod and sheet. Per metre, per foot and for the full length, with price." };
export const weightPage = (s: { id: string; name: string; also: string }): Guide => ({ slug: `aluminium-weight-calculator/${s.id}`, label: s.name, sub: "",
  title: `${s.name.replace(/\b[a-z]/g, (c) => c.toUpperCase())} Weight Chart and Calculator in kg | FabriQ`,
  description: `${s.name} (${s.also}) weight calculator and chart in kg: per metre, per foot and for a 12 ft length, by size and thickness in mm, with the formula.` });
export const TOOLS: Guide[] = [
  WEIGHT_HUB,
  { slug: "aluminium-pipe-cutting-calculator", label: "Pipe cutting calculator", sub: "Which piece from which pipe, with the least scrap", title: "Aluminium Pipe Cutting Calculator: bar cutting optimizer for 12, 15, 16 ft | FabriQ",
    description: "Free aluminium pipe cutting calculator: type the cut lengths and pieces, choose 12, 15, 16, 18 or 20 ft pipe, and see how many pipes to buy and how to cut them with the least scrap." },
  { slug: "inch-sut-mm-converter", label: "Inch, sut and mm converter", sub: "1 sut in mm, with a chart", title: "1 Sut Kitna Hota Hai? Inch, Sut, mm Converter and Chart | FabriQ",
    description: "1 sut = 1/8 inch = 3.175 mm. Convert sut, inch, feet, mm, cm and metre, with a chart of 1 to 8 sut and 1 to 12 inch in mm." },
  { slug: "window-sq-ft-calculator", label: "Window sq ft calculator", sub: "Area and price from feet and inches", title: "Window Sq Ft Calculator: width × height in feet and inches, with price | FabriQ",
    description: "Window square feet calculator: type width and height in feet and inches, number of windows and rate per sq ft. See total sq ft, sq metre, price and GST." },
];

/** every public page of the families, for the sitemap and the tests: [path, words for Google] */
export async function familyPages(): Promise<Guide[]> {
  const { SERIES } = await import("@/lib/guide-math");
  const { SHAPES } = await import("@/lib/shapes-weight");
  const { LANG_PAGES } = await import("@/lib/guide-langs");
  return [...Object.values(HUBS), ...TOOLS, ...WINDOW_SIZES.map(windowSizePage), ...DOOR_SIZES.map(doorSizePage), ...PARTITION_SIZES.map(partitionSizePage), ...SERIES.map(seriesPage), ...SHAPES.map(weightPage),
    ...LANG_PAGES.map((p) => ({ slug: p.slug, title: p.title, description: p.description, label: p.h1, sub: p.native }))];
}
