// runs inside the browser: makes real PDFs with lib/pdf.ts and looks at the pictures in them
import { elementToPdfBlob } from "../../lib/pdf";

const DOT = "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";
const paper = (cards: number, width?: number) => {
  document.querySelector("#d")?.remove();
  const d = document.body.appendChild(document.createElement("div"));
  d.id = "d";
  if (width) d.style.width = `${width}px`;
  d.innerHTML = `<h1>Test Aluminium Works</h1><img src="${DOT}" width="60" height="40" style="display:block">` + Array.from({ length: cards }, (_, k) =>
    `<div class="card" style="border:1px solid #ccc;margin:10px 0;padding:10px"><b>Section ${k + 1}</b><table style="width:100%"><tbody>${
      Array.from({ length: 6 }, (_, r) => `<tr><td style="padding:8px">Interlock ${r + 1}</td><td style="text-align:right;font-weight:800">${r + 2} pcs</td></tr>`).join("")
    }</tbody></table></div>`).join("");
  return d;
};

/** every page's picture: its width, and is it white paper with some black ink on it */
async function pictures(blob: Blob) {
  const u = new Uint8Array(await blob.arrayBuffer());
  const out: { w: number; paper: boolean; ink: number }[] = [];
  for (let i = 0; i < u.length - 3; i++) {
    if (u[i] !== 0xff || u[i + 1] !== 0xd8 || u[i + 2] !== 0xff) continue;
    let e = i + 2;
    while (e < u.length - 1 && !(u[e] === 0xff && u[e + 1] === 0xd9)) e++;
    const bmp = await createImageBitmap(new Blob([u.slice(i, e + 2)], { type: "image/jpeg" }));
    const c = document.createElement("canvas");
    c.width = bmp.width; c.height = bmp.height;
    const x = c.getContext("2d", { willReadFrequently: true })!;
    x.drawImage(bmp, 0, 0);
    const px = x.getImageData(0, 0, c.width, c.height).data;
    let dark = 0, white = 0;
    for (let p = 0; p < px.length; p += 4) { if (px[p] < 90) dark++; else if (px[p] > 235) white++; }
    const n = px.length / 4;
    out.push({ w: bmp.width, paper: white / n > 0.6, ink: dark / n });
    i = e;
  }
  return out;
}

async function main() {
  const res: Record<string, unknown> = {};
  /** the tallest picture asked of the phone */
  let tallest = 0;
  const h = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "height")!;
  Object.defineProperty(HTMLCanvasElement.prototype, "height", { ...h, set(v: number) { tallest = Math.max(tallest, v); h.set!.call(this, v); } });

  res.order = await pictures(await elementToPdfBlob(paper(3, 620)));
  res.orderTall = tallest;
  res.sheet = await pictures(await elementToPdfBlob(paper(10), { width: 760 }));
  const parts: number[] = [];
  res.big = await pictures(await elementToPdfBlob(paper(60), { width: 760, onPart: (n) => parts.push(n) }));
  res.parts = parts;

  // a phone that drops the picture: once, then always
  const real = CanvasRenderingContext2D.prototype.getImageData;
  let drop = 1;
  CanvasRenderingContext2D.prototype.getImageData = function (...a: Parameters<typeof real>) {
    if (drop > 0) { drop--; return new ImageData(a[2], a[3]); }
    return real.apply(this, a);
  };
  res.dropped = await pictures(await elementToPdfBlob(paper(3, 620)));
  drop = Infinity;
  res.always = await elementToPdfBlob(paper(3, 620)).then(() => "a PDF came out", () => "said");
  return res;
}
main().then((r) => JSON.stringify(r), (e) => JSON.stringify({ error: String(e) })).then((body) => fetch("/done", { method: "POST", body }));
