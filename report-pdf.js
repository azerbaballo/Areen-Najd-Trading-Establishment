// IR-F01 R1 — Report of Installation and Operation / Machine Receipt Report
// The original company form (IR-F01-template.pdf) is used as the page background, and the entered
// data is printed on top at the exact line positions. Admin and client pages both use this file,
// so everyone gets the identical PDF.
// Requires pdf-lib.min.js (global PDFLib) and the "ANForm" @font-face in portal.css.

const PAGE_W = 595.32, PAGE_H = 841.92;   // A4 in PDF points
const S = 3;                               // overlay resolution: 3 px per point (216 dpi)
const FONT = '"ANForm", Arial, sans-serif';
const INK = "#0b2a6b";                     // dark blue "pen" colour for entered data

// ---- Measured positions on the template (points, origin top-left; y = the line under the text)
const HEADER = {
  p1: { date: [110, 483, 202], customerName: [172, 483, 225], machineType: [180, 469, 247], serialNo: [136, 469, 270], location: [136, 496, 292] },
  p2: { date: [110, 483, 136], customerName: [172, 483, 158], machineType: [180, 469, 181], serialNo: [136, 469, 203], location: [136, 496, 226] }
};
const CHECK = { done: [[101, 328], [497, 328]], not_done: [[101, 363], [497, 363]] };  // 18x18 boxes (EN + AR)
const REASON = { x0: 68, x1: 540, ys: [464, 482, 500, 518, 536, 554] };
const CONDITION = { x0: 99, x1: 533, ys: [296, 312, 327, 343, 359, 375, 391, 407, 423, 439, 454, 470, 486, 502, 518, 534] };
const SIGN = {
  p1: { person: [301, 469, 629], personSig: [301, 483, 651], engineer: [301, 469, 701], engineerSig: [301, 483, 728] },
  p2: { person: [301, 469, 625], personSig: [301, 483, 647], engineer: [301, 469, 696], engineerSig: [301, 483, 724] }
};
const BLOCK_SIZE = 10;                     // font size for the ruled free-text areas
export const LIMITS = { reason: REASON.ys.length, machineCondition: CONDITION.ys.length };

// Direction follows the first letter of the text (like Word): Arabic first -> right-to-left.
const isArabic = s => { const m = String(s || "").match(/[A-Za-z\u00C0-\u024F\u0600-\u06FF\u0750-\u077F]/); return !!m && /[\u0600-\u06FF\u0750-\u077F]/.test(m[0]); };

export async function fontsReady() {
  try {
    await Promise.all([
      document.fonts.load(`400 12px ${FONT}`, "Abc"), document.fonts.load(`400 12px ${FONT}`, "عربي"),
      document.fonts.load(`700 12px ${FONT}`, "Abc"), document.fonts.load(`700 12px ${FONT}`, "عربي")
    ]);
  } catch (e) { /* fall back to system fonts */ }
}

function ctxFor(canvas, size = 11, weight = 400) {
  const c = canvas.getContext("2d");
  c.setTransform(S, 0, 0, S, 0, 0);
  c.font = `${weight} ${size}px ${FONT}`;
  c.fillStyle = INK; c.strokeStyle = INK;
  c.textBaseline = "alphabetic";
  return c;
}

// Write one value on a line: Latin text from the left, Arabic text from the right.
function writeOnLine(c, text, x0, x1, lineY, size = 11) {
  text = String(text || "").trim();
  if (!text) return;
  let s = size;
  c.font = `400 ${s}px ${FONT}`;
  while (c.measureText(text).width > x1 - x0 - 6 && s > 7) { s -= 0.5; c.font = `400 ${s}px ${FONT}`; }
  const ar = isArabic(text);
  c.direction = ar ? "rtl" : "ltr";
  c.textAlign = ar ? "right" : "left";
  c.fillText(text, ar ? x1 - 4 : x0 + 4, lineY - 3.5);
  c.direction = "ltr"; c.textAlign = "left";
}

// Wrap free text onto the fixed ruled lines of the form.
export function wrapText(text, width, size = 11, canvas = document.createElement("canvas")) {
  const c = canvas.getContext("2d");
  c.font = `400 ${size}px ${FONT}`;
  const out = [];
  for (const para of String(text || "").split(/\r?\n/)) {
    const rtl = isArabic(para);
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) { out.push({ t: "", rtl }); continue; }
    let line = "";
    for (const w of words) {
      const t = line ? line + " " + w : w;
      if (c.measureText(t).width <= width || !line) line = t;
      else { out.push({ t: line, rtl }); line = w; }
    }
    out.push({ t: line, rtl });
  }
  while (out.length && out[out.length - 1].t === "") out.pop();
  return out;
}
export function linesNeeded(field, text) {
  const g = field === "reason" ? REASON : CONDITION;
  return wrapText(text, g.x1 - g.x0 - 8, BLOCK_SIZE).length;
}

function writeBlock(c, text, g) {
  let lines = wrapText(text, g.x1 - g.x0 - 8, BLOCK_SIZE, c.canvas);
  if (lines.length > g.ys.length) { lines = lines.slice(0, g.ys.length); lines[lines.length - 1].t += " …"; }
  c.font = `400 ${BLOCK_SIZE}px ${FONT}`;
  lines.forEach(({ t, rtl }, i) => {
    c.direction = rtl ? "rtl" : "ltr"; c.textAlign = rtl ? "right" : "left";
    c.fillText(t, rtl ? g.x1 - 4 : g.x0 + 4, g.ys[i] - 4);
  });
  c.direction = "ltr"; c.textAlign = "left";
}

function drawTick(c, [bx, by]) {
  c.save(); c.lineWidth = 2.2; c.lineCap = "round"; c.lineJoin = "round";
  c.beginPath(); c.moveTo(bx + 3.5, by + 9.5); c.lineTo(bx + 7.5, by + 14); c.lineTo(bx + 15, by + 4); c.stroke();
  c.restore();
}

function loadImg(src) {
  return new Promise(res => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}
function drawSig(c, img, [x0, x1, lineY]) {
  if (!img) return;
  const maxW = x1 - x0 - 10, maxH = 30;
  const k = Math.min(maxW / img.width, maxH / img.height);
  const w = img.width * k, h = img.height * k;
  c.drawImage(img, x0 + 6, lineY - h - 1, w, h);
}

async function overlayPng(r, pageNo, sigs) {
  const cv = document.createElement("canvas");
  cv.width = Math.round(PAGE_W * S); cv.height = Math.round(PAGE_H * S);
  const c = ctxFor(cv);
  const H = pageNo === 1 ? HEADER.p1 : HEADER.p2;
  for (const k of Object.keys(H)) writeOnLine(c, k === "date" ? fmtDate(r.date) : r[k], ...H[k]);
  if (pageNo === 1) {
    if (r.installStatus === "done") CHECK.done.forEach(b => drawTick(c, b));
    if (r.installStatus === "not_done") CHECK.not_done.forEach(b => drawTick(c, b));
    writeBlock(c, r.reason, REASON);
  } else {
    writeBlock(c, r.machineCondition, CONDITION);
  }
  const G = pageNo === 1 ? SIGN.p1 : SIGN.p2;
  writeOnLine(c, r.personInCharge, ...G.person);
  writeOnLine(c, r.engineer, ...G.engineer);
  drawSig(c, sigs.person, G.personSig);
  drawSig(c, sigs.engineer, G.engineerSig);
  const blob = await new Promise(res => cv.toBlob(res, "image/png"));
  return new Uint8Array(await blob.arrayBuffer());
}

export function fmtDate(d) {
  if (!d) return "";
  const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(d);
}

let templateBytes = null;
async function template() {
  if (!templateBytes) {
    const res = await fetch("IR-F01-template.pdf");
    if (!res.ok) throw new Error("Could not load the IR-F01 form template.");
    templateBytes = await res.arrayBuffer();
  }
  return templateBytes;
}

// Build the filled IR-F01 PDF. Returns Uint8Array.
export async function buildReportPdf(r) {
  const { PDFDocument } = window.PDFLib;
  await fontsReady();
  const [tpl, person, engineer] = await Promise.all([template(), loadImg(r.sigPerson), loadImg(r.sigEngineer)]);
  const src = await PDFDocument.load(tpl);
  const out = await PDFDocument.create();
  const want = [];
  if (r.pages?.p1 !== false) want.push(1);
  if (r.pages?.p2 !== false) want.push(2);
  if (!want.length) want.push(1, 2);
  const copied = await out.copyPages(src, want.map(n => n - 1));
  for (let i = 0; i < want.length; i++) {
    const page = out.addPage(copied[i]);
    const png = await out.embedPng(await overlayPng(r, want[i], { person, engineer }));
    page.drawImage(png, { x: 0, y: 0, width: PAGE_W, height: PAGE_H });
  }
  out.setTitle(`IR-F01 ${r.reportNo || ""} ${r.customerName || ""}`.trim());
  out.setAuthor("Areen Najd Trading Establishment");
  return out.save();
}

export function pdfFileName(r) {
  const base = [r.reportNo, r.customerName].filter(Boolean).join("_") || "IR-F01-report";
  return base.replace(/[^\w؀-ۿ-]+/g, "_") + ".pdf";
}

// ---- Button helpers. Open the tab first (before awaiting) so pop-up blockers allow it.
function blobUrl(bytes) { return URL.createObjectURL(new Blob([bytes], { type: "application/pdf" })); }

export async function viewPdf(makeBytes) {
  const w = window.open("", "_blank");
  if (w) w.document.write('<p style="font-family:sans-serif;padding:20px">Preparing PDF…</p>');
  try { const url = blobUrl(await makeBytes()); if (w) w.location.href = url; else location.href = url; }
  catch (e) { if (w) w.close(); throw e; }
}
export async function printPdf(makeBytes) {
  const url = blobUrl(await makeBytes());
  const f = document.createElement("iframe");
  f.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
  f.src = url;
  f.onload = () => { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { window.open(url, "_blank"); } };
  document.body.appendChild(f);
  setTimeout(() => f.remove(), 120000);
}
export async function downloadPdf(makeBytes, name) {
  const url = blobUrl(await makeBytes());
  const a = document.createElement("a"); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
