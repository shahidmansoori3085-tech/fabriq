/**
 * PDFs the app hands to WhatsApp — always a screenshot of a real on-screen
 * document (the workshop sheet, a supplier order), never a re-typed summary
 * of one. The layout and drawings the fabricator already checked on screen
 * are the same pixels the workshop or the dealer receives.
 */
import { jsPDF } from "jspdf";
import html2canvas, { type Options as Html2CanvasOptions } from "html2canvas";
import { SITE_URL } from "./site";

/** Phones refuse canvases past roughly 16.7 M pixels or 16 384 px a side —
 *  past that html2canvas returns a blank or throws. Stay well under both. */
const MAX_CANVAS_AREA = 14_000_000;
const MAX_CANVAS_SIDE = 15_000;

/**
 * Turn an on-screen document into a PDF, sliced across A4 pages.
 *
 * Anything carrying the `no-print` class (buttons, the WhatsApp control
 * itself) is left out of the capture.
 */
export async function elementToPdfBlob(el: HTMLElement, opts: {
  /** lay the document out this wide (px) for the PDF — the on-screen phone
   *  column is too narrow for A4: blown up, its text is huge and runs to
   *  many pages */
  width?: number;
  /** when what is left is a little longer than a page, draw it slightly smaller on one
   *  page rather than leaving the signature alone on the next; several pages are numbered */
  keepEnd?: boolean;
  /** told how much is drawn, 0 to 100 */
  onPart?: (percent: number) => void;
} = {}): Promise<Blob> {
  // A phone short of memory hands back an empty picture without an error, and an empty picture
  // prints as a black page. Seen, it is made again smaller; still empty, the shop is told.
  for (const smaller of [1, 0.6, 0.4]) {
    try { return await draw(el, opts, smaller); }
    catch (e) { if (!(e instanceof EmptyPicture)) throw e; }
    await new Promise((res) => setTimeout(res, 400));
  }
  throw new EmptyPicture();
}

class EmptyPicture extends Error {}

/** Did the phone really draw this? The paper is white, so every drawn pixel is solid; a picture it dropped is see-through. */
function drawn(ctx: CanvasRenderingContext2D | null, w: number, h: number): boolean {
  if (!ctx) return false;
  // not the last row or column: at an odd scale those are half drawn
  for (const fy of [0.01, 0.25, 0.5, 0.75, 0.98]) for (const fx of [0.02, 0.5, 0.98]) {
    if (ctx.getImageData(Math.round(fx * (w - 1)), Math.round(fy * (h - 1)), 1, 1).data[3] !== 255) return false;
  }
  return true;
}

async function draw(el: HTMLElement, opts: { width?: number; keepEnd?: boolean; onPart?: (percent: number) => void }, smaller: number): Promise<Blob> {
  // Every page carries a small "Made with FabriQ" in its bottom corner — a
  // real link, drawn by the PDF itself (the page body is a picture), so a
  // dealer or karigar who opens the PDF can tap straight into the app.
  const appUrl = SITE_URL; // never the address it happened to be opened on (the old one is still in use)
  // Wait for fonts and catalogue images to paint, each capped so a
  // backgrounded tab (rAF suspended) can never hang the share forever.
  const withTimeout = <T,>(p: Promise<T>, ms: number) =>
    Promise.race([p, new Promise<void>((res) => setTimeout(res, ms))]);
  await withTimeout(document.fonts.ready.catch(() => undefined), 2000);
  const images = Array.from(el.querySelectorAll("img"));
  await withTimeout(Promise.all(images.map((img) => img.complete ? Promise.resolve() : new Promise((res) => {
    img.addEventListener("load", res, { once: true });
    img.addEventListener("error", res, { once: true });
  }))), 3000);
  await new Promise((res) => setTimeout(res, 30));

  const doc = new jsPDF({ unit: "mm", format: "a4" });
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const margin = 6;
  const imgW = pageW - 2 * margin;

  // The document is drawn a few pages at a time: one picture of a whole big job (30 sizes make a
  // cutting sheet 50 pages long) is past what a phone can hold, and came out blank or blurred.
  const cssW = opts.width ?? (el.offsetWidth || 1);
  /** one PDF page, in the document's own px */
  const pageCss = ((pageH - 2 * margin) * cssW) / imgW;
  const long = (el.scrollHeight || el.offsetHeight || 1) > pageCss * 8;
  const scale = (long ? 1.5 : 2) * smaller;
  const chunkCss = 2 * Math.floor(Math.min(MAX_CANVAS_AREA / (cssW * scale * scale), MAX_CANVAS_SIDE / scale, pageCss * 7) / 2);

  /** Where a page may break, in CSS px from the top of the document: the top
   *  of a card (best — nothing is split), else of a table row or figure. */
  let cardTops: number[] = [];
  let rowTops: number[] = [];
  /** the document's height once laid out for paper */
  let total = Infinity;
  /** the document's own cards and where each lies on paper, known after the first picture */
  let cards: { el: Element; top: number; bottom: number }[] = [];
  /** drawn so far, in the document's px */
  let done = 0;
  let firstPage = true;

  while (done < total - 1) {
    const from = done;
    // cards that are not on these pages are not copied at all: every picture used to copy the
    // whole job, and 40 pages took over half a minute
    const away = new Set(cards.filter((c) => c.bottom < from - 40 || c.top > from + chunkCss + 40).map((c) => c.el));
    // put text exactly where the page has it: html2canvas measures a font beside a picture, and the app's
    // own `img { display: block }` made it come out a few px low, so a page break cut through a line
    const fix = document.head.appendChild(document.createElement("style"));
    fix.textContent = "body>div>img{display:inline!important}";
    // kept in the phone's own memory, not the graphics chip's: that is where a picture was lost, and it is read back row by row
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    const options: Partial<Html2CanvasOptions> = {
      canvas,
      scale,
      y: from,
      width: cssW,
      useCORS: true,
      imageTimeout: 8000,
      backgroundColor: "#ffffff",
      ignoreElements: (node) => away.has(node) || (node instanceof HTMLElement && node.classList.contains("no-print")),
      ...(opts.width ? { windowWidth: opts.width + 200 } : {}),
      onclone: (cloned, clone) => {
        // html2canvas mis-spaces tabular figures ("16 '") and clips one-line
        // truncated text at the top; neither matters on paper, so drop both.
        const st = cloned.createElement("style");
        st.textContent = "*{font-variant-numeric:normal!important;font-feature-settings:normal!important}" +
          ".truncate{overflow:visible!important;text-overflow:clip!important;white-space:normal!important}";
        cloned.head.appendChild(st);
        if (opts.width) {
          clone.style.width = `${opts.width}px`;
          clone.style.maxWidth = "none";
        }
        const box = clone.getBoundingClientRect();
        const topsOf = (sel: string) => Array.from(clone.querySelectorAll(sel), (n) => n.getBoundingClientRect().top - box.top);
        if (total === Infinity) {
          total = box.height;
          cardTops = topsOf(".card, [data-pdf-break]");
          // never between a table's heading and its first row
          rowTops = topsOf("tbody tr:not(:first-child), figure");
          const own = Array.from(el.children).filter((n) => !n.classList.contains("no-print"));
          if (own.length > 1 && own.length === clone.children.length) {
            cards = own.map((n, i) => { const r = clone.children[i].getBoundingClientRect(); return { el: n, top: r.top - box.top, bottom: r.bottom - box.top }; });
          }
        } else {
          // what is left stands higher up without the others: look that much higher
          const first = cards.find((c) => !away.has(c.el));
          if (first && clone.firstElementChild) options.y = from - (first.top - (clone.firstElementChild.getBoundingClientRect().top - box.top));
        }
        // only as tall as what is left: a one-page order must not ask the phone for seven pages
        const tall = Math.max(1, Math.min(chunkCss, Math.ceil(total - from)));
        options.height = tall;
        canvas.width = Math.floor(cssW * scale);
        canvas.height = Math.floor(tall * scale);
      },
    };
    await html2canvas(el, options).finally(() => fix.remove());

    if (!drawn(ctx, canvas.width, canvas.height)) throw new EmptyPicture();
    // How many source pixels make one full PDF page at this image width.
    const pagePx = Math.floor(pageCss * scale);
    /** what of this picture is document */
    const end = Math.min(canvas.height, Math.ceil((total - from) * scale));
    const last = from + end / scale >= total - 1;

    /** Is this canvas row blank (near-white)? A page break there cuts no text.
     *  The outer 6% each side is skipped: card and document borders run down
     *  the edges of every row and would otherwise make no row ever "blank". */
    const edge = Math.floor(canvas.width * 0.06);
    const blankRow = (y: number): boolean => {
      if (!ctx) return true;
      const row = ctx.getImageData(edge, y, canvas.width - 2 * edge, 1).data;
      for (let i = 0; i < row.length; i += 16) {
        if (row[i] < 245 || row[i + 1] < 245 || row[i + 2] < 245) return false;
      }
      return true;
    };

    let sliced = 0;
    while (sliced < end) {
      const rest = end - sliced;
      // too little left in this picture to fill a page, and more document after it: the next picture starts here
      if (!last && sliced > 0 && rest < pagePx * 1.2) break;
      const squeeze = opts.keepEnd && last && rest > pagePx && rest <= pagePx * 1.18 ? pagePx / rest : 1;
      let sliceH = squeeze < 1 ? rest : Math.min(pagePx, rest);
      // Break in the white gap between rows / cards rather than through one:
      // look back up to a third of a page for a blank line.
      if (sliced + sliceH < end || !last) {
        // Break above a card if one starts in the lower half of the page, else
        // above a table row / figure, else in the nearest blank line.
        const px = (css: number) => Math.round((css - from) * scale) - 4;
        const lastIn = (tops: number[], after: number) =>
          tops.map(px).filter((y) => y > sliced + after && y <= sliced + sliceH).sort((p, q) => q - p)[0];
        const at = lastIn(cardTops, pagePx * 0.45) ?? lastIn(rowTops, pagePx * 0.3);
        if (at !== undefined) sliceH = at - sliced;
        else {
          for (let back = 1; back < pagePx / 3; back++) {
            if (blankRow(sliced + sliceH - back)) { sliceH -= back; break; }
          }
        }
      }
      // A last sliver of white (the document's bottom padding) is not a page.
      if (!firstPage) {
        let blank = true;
        for (let y = sliced; y < sliced + sliceH; y += 4) if (!blankRow(y)) { blank = false; break; }
        if (blank) { sliced += sliceH; continue; }
      }
      const page = document.createElement("canvas");
      page.width = canvas.width;
      page.height = sliceH;
      const pctx = page.getContext("2d", { willReadFrequently: true });
      if (!pctx) throw new EmptyPicture();
      pctx.drawImage(canvas, 0, sliced, canvas.width, sliceH, 0, 0, canvas.width, sliceH);
      if (!drawn(pctx, page.width, page.height)) throw new EmptyPicture();

      if (!firstPage) doc.addPage();
      doc.addImage(page.toDataURL("image/jpeg", 0.92), "JPEG", margin + (imgW * (1 - squeeze)) / 2, margin, imgW * squeeze, (sliceH * imgW * squeeze) / canvas.width);
      page.width = page.height = 0; // hand its memory back before the next page
      if (appUrl) {
        const label = "Made with FabriQ";
        doc.setFont("helvetica", "bold");
        doc.setFontSize(8);
        doc.setTextColor(232, 89, 12);
        const tw = doc.getTextWidth(label);
        const x = pageW - margin - tw, y = pageH - 3;
        doc.text(label, x, y);
        doc.link(x - 1, y - 3.5, tw + 2, 5, { url: appUrl });
      }
      sliced += sliceH;
      firstPage = false;
    }
    done = last ? total : from + sliced / scale;
    opts.onPart?.(Math.min(100, Math.round((done / total) * 100)));
    canvas.width = canvas.height = 0;
  }

  const pages = doc.getNumberOfPages();
  if (opts.keepEnd && pages > 1) for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(107, 114, 128);
    doc.text(`Page ${i} of ${pages}`, margin + 1, pageH - 3);
  }
  return doc.output("blob");
}

export type ShareResult =
  /** the share sheet took it */
  | "shared"
  /** the fabricator closed the share sheet — nothing was sent */
  | "cancelled"
  /** the browser wants a fresh tap before it opens the share sheet */
  | "needs-tap"
  /** no share sheet here (desktop): the PDF was saved; offer the chat link */
  | "downloaded";

/**
 * Hand the PDF to WhatsApp. Returns what actually happened so the UI can tell
 * the truth instead of claiming it was sent.
 *
 * The share sheet only opens inside a fresh tap. Building the PDF takes a few
 * seconds, which can use that tap up (iPhone especially) — then this returns
 * "needs-tap" and the caller asks for one more tap with the PDF already built.
 */
export async function sharePdfToWhatsApp(blob: Blob, filename: string, text: string): Promise<ShareResult> {
  const file = new File([blob], filename, { type: "application/pdf" });

  const nav = navigator as Navigator & {
    canShare?: (d: ShareData) => boolean;
    share?: (d: ShareData) => Promise<void>;
  };
  if (nav.canShare?.({ files: [file] }) && nav.share) {
    try {
      await nav.share({ files: [file], text });
      return "shared";
    } catch (e) {
      if (e instanceof DOMException && e.name === "AbortError") return "cancelled";
      if (e instanceof DOMException && e.name === "NotAllowedError") return "needs-tap";
      // anything else: fall through and save it instead
    }
  }

  // Desktop: a wa.me link cannot carry a file, so save it. Opening the chat
  // here would be a popup outside any tap — the caller shows a link instead.
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return "downloaded";
}

export function whatsAppLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}
