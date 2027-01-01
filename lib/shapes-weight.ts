/** Weight of plain aluminium shapes from their size: area in mm² × 2.7 g/cm³. Sizes in mm. */
export type ShapeId = "square-pipe" | "rectangular-pipe" | "round-pipe" | "angle" | "channel" | "flat-bar" | "round-bar" | "sheet";
export interface Shape {
  id: ShapeId; name: string; /** how people write it */ also: string; fields: { k: "a" | "b" | "t"; label: string }[];
  start: { a: number; b: number; t: number }; /** mm² */ area: (v: { a: number; b: number; t: number }) => number; formula: string;
  /** usual sizes [a, b] and walls for the chart */ sizes: [number, number][]; walls: number[];
}
export const SHAPES: Shape[] = [
  { id: "square-pipe", name: "Aluminium square pipe", also: "square tube, box section", fields: [{ k: "a", label: "Side, mm" }, { k: "t", label: "Wall, mm" }], start: { a: 25, b: 25, t: 1.2 },
    area: ({ a, t }) => 4 * t * (a - t), formula: "4 × wall × (side − wall) × 0.0027", sizes: [[12, 12], [16, 16], [19, 19], [20, 20], [25, 25], [31, 31], [38, 38], [40, 40], [50, 50], [63, 63], [75, 75], [100, 100]], walls: [1, 1.2, 1.5, 2, 3] },
  { id: "rectangular-pipe", name: "Aluminium rectangular pipe", also: "rectangular tube, box section", fields: [{ k: "a", label: "Width, mm" }, { k: "b", label: "Height, mm" }, { k: "t", label: "Wall, mm" }], start: { a: 50, b: 25, t: 1.2 },
    area: ({ a, b, t }) => 2 * t * (a + b - 2 * t), formula: "2 × wall × (width + height − 2 × wall) × 0.0027", sizes: [[25, 12], [38, 25], [40, 20], [50, 25], [50, 38], [63, 25], [63, 38], [75, 25], [75, 38], [75, 50], [100, 25], [100, 45], [100, 50], [150, 50]], walls: [1, 1.2, 1.5, 2, 3] },
  { id: "round-pipe", name: "Aluminium round pipe", also: "round tube", fields: [{ k: "a", label: "Outside diameter, mm" }, { k: "t", label: "Wall, mm" }], start: { a: 25, b: 0, t: 1.2 },
    area: ({ a, t }) => Math.PI * t * (a - t), formula: "3.1416 × wall × (diameter − wall) × 0.0027", sizes: [[12, 0], [16, 0], [19, 0], [22, 0], [25, 0], [32, 0], [38, 0], [50, 0], [63, 0], [75, 0], [100, 0]], walls: [1, 1.2, 1.5, 2, 3] },
  { id: "angle", name: "Aluminium angle", also: "L angle", fields: [{ k: "a", label: "Leg 1, mm" }, { k: "b", label: "Leg 2, mm" }, { k: "t", label: "Thickness, mm" }], start: { a: 25, b: 25, t: 2 },
    area: ({ a, b, t }) => t * (a + b - t), formula: "thickness × (leg 1 + leg 2 − thickness) × 0.0027", sizes: [[12, 12], [19, 19], [25, 12], [25, 25], [38, 25], [38, 38], [40, 40], [50, 25], [50, 50], [75, 75], [100, 100]], walls: [1.5, 2, 3, 5, 6] },
  { id: "channel", name: "Aluminium channel", also: "C channel, U channel", fields: [{ k: "a", label: "Web, mm" }, { k: "b", label: "Leg, mm" }, { k: "t", label: "Thickness, mm" }], start: { a: 25, b: 12, t: 1.5 },
    area: ({ a, b, t }) => t * (a + 2 * b - 2 * t), formula: "thickness × (web + 2 × leg − 2 × thickness) × 0.0027", sizes: [[10, 10], [12, 12], [16, 12], [19, 12], [19, 19], [25, 12], [25, 25], [38, 25], [50, 25], [75, 38], [100, 50]], walls: [1.2, 1.5, 2, 3, 5] },
  { id: "flat-bar", name: "Aluminium flat bar", also: "patti, strip", fields: [{ k: "a", label: "Width, mm" }, { k: "t", label: "Thickness, mm" }], start: { a: 25, b: 0, t: 3 },
    area: ({ a, t }) => a * t, formula: "width × thickness × 0.0027", sizes: [[12, 0], [19, 0], [25, 0], [32, 0], [38, 0], [50, 0], [75, 0], [100, 0]], walls: [2, 3, 5, 6, 10] },
  { id: "round-bar", name: "Aluminium round bar", also: "rod", fields: [{ k: "a", label: "Diameter, mm" }], start: { a: 12, b: 0, t: 0 },
    area: ({ a }) => (Math.PI * a * a) / 4, formula: "0.7854 × diameter × diameter × 0.0027", sizes: [[6, 0], [8, 0], [10, 0], [12, 0], [16, 0], [20, 0], [25, 0], [32, 0], [40, 0], [50, 0]], walls: [] },
  { id: "sheet", name: "Aluminium sheet", also: "plate", fields: [{ k: "a", label: "Width, mm" }, { k: "t", label: "Thickness, mm" }], start: { a: 1220, b: 0, t: 1 },
    area: ({ a, t }) => a * t, formula: "width × thickness × 0.0027", sizes: [[915, 0], [1000, 0], [1220, 0], [1250, 0], [1500, 0]], walls: [0.5, 0.7, 1, 1.5, 2, 3] },
];
export const kgPerM = (s: Shape, v: { a: number; b: number; t: number }) => s.area(v) * 0.0027;
/** can this be made: the wall must leave a hole */
export const possible = (s: Shape, v: { a: number; b: number; t: number }) => s.area(v) > 0 && (!/pipe/.test(s.id) || v.t * 2 < Math.min(v.a, v.b || v.a)) && (!["angle", "channel"].includes(s.id) || v.t < Math.min(v.a, v.b));
