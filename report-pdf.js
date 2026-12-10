// Areen Najd report forms — the original company forms are used as page backgrounds and the
// entered data is printed on top at measured positions. Admin and client pages both use this file,
// so everyone gets the identical PDF.
//   IR-F01, R1  Report of Installation and Operation / Machine Receipt   (IR-F01-template.pdf)
//   MR-F01, R1  Maintenance Report                                         (MR-F01-template.pdf)
// Requires pdf-lib.min.js (global PDFLib) and the "ANForm" @font-face in portal.css.

const PAGE_W = 595.32, PAGE_H = 841.92;   // A4 in PDF points
const S = 3;                               // overlay resolution: 3 px per point (216 dpi)
const FONT = '"ANForm", Arial, sans-serif';
const INK = "#0b2a6b";                     // dark blue "pen" colour for entered data
const BLOCK_SIZE = 10;                     // font size for the ruled free-text areas

export const REPORT_TYPES = {
  IR: { code: "IR-F01", title: "Installation & Operation", titleAr: "تقرير تركيب وتشغيل", template: "IR-F01-template.pdf?v=3",
        pageNames: ["Installation & Operation", "Machine Receipt"] },
  MR: { code: "MR-F01", title: "Maintenance Report", titleAr: "تقرير صيانة", template: "MR-F01-template.pdf?v=3",
        pageNames: ["Maintenance details & spare parts", "Service result, notes & signatures"] }
};
export const typeOf = r => (r && r.reportType === "MR" ? "MR" : "IR");

// ---- Free-text areas: ruled lines on the forms (points, origin top-left; y = line under the text)
const BLOCKS = {
  IR: {
    reason:           { x0: 68, x1: 540, ys: [464, 482, 500, 518, 536, 554] },
    machineCondition: { x0: 99, x1: 533, ys: [296, 312, 327, 343, 359, 375, 391, 407, 423, 439, 454, 470, 486, 502, 518, 534] }
  },
  MR: {
    faults:        { x0: 66, x1: 543, ys: [418, 439, 457] },
    customerNotes: { x0: 66, x1: 554, ys: [215, 240] },
    noReason:      { x0: 66, x1: 554, ys: [297, 319, 342, 364, 387] },
    notes:         { x0: 66, x1: 554, ys: [448, 471, 493, 516, 538, 561] }
  }
};
export const LIMITS = Object.fromEntries(Object.entries(BLOCKS).map(([t, b]) =>
  [t, Object.fromEntries(Object.entries(b).map(([k, g]) => [k, g.ys.length]))]));

// Direction follows the first letter of the text (like Word): Arabic first -> right-to-left.
const isArabic = s => { const m = String(s || "").match(/[A-Za-zÀ-ɏ؀-ۿݐ-ݿ]/); return !!m && /[؀-ۿݐ-ݿ]/.test(m[0]); };

export async function fontsReady() {
  try {
    await Promise.all([
      document.fonts.load(`400 12px ${FONT}`, "Abc"), document.fonts.load(`400 12px ${FONT}`, "عربي"),
      document.fonts.load(`700 12px ${FONT}`, "Abc"), document.fonts.load(`700 12px ${FONT}`, "عربي")
    ]);
  } catch (e) { /* fall back to system fonts */ }
}

// ---------- drawing primitives
function setFont(c, size, weight = 400) { c.font = `${weight} ${size}px ${FONT}`; }

// Write one value on a line (or in a cell). align: "auto" (Latin left / Arabic right) or "center".
function writeOnLine(c, text, x0, x1, lineY, size = 11, align = "auto") {
  text = String(text ?? "").trim();
  if (!text) return;
  let s = size; setFont(c, s);
  while (c.measureText(text).width > x1 - x0 - 6 && s > 6.5) { s -= 0.5; setFont(c, s); }
  const ar = isArabic(text);
  c.direction = ar ? "rtl" : "ltr";
  if (align === "center") { c.textAlign = "center"; c.fillText(text, (x0 + x1) / 2, lineY - 3.5); }
  else { c.textAlign = ar ? "right" : "left"; c.fillText(text, ar ? x1 - 4 : x0 + 4, lineY - 3.5); }
  c.direction = "ltr"; c.textAlign = "left";
}

export function wrapText(text, width, size = BLOCK_SIZE, canvas = document.createElement("canvas")) {
  const c = canvas.getContext("2d"); setFont(c, size);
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
export function linesNeeded(type, field, text) {
  const g = BLOCKS[type][field];
  return wrapText(text, g.x1 - g.x0 - 8).length;
}

function writeBlock(c, text, g) {
  let lines = wrapText(text, g.x1 - g.x0 - 8, BLOCK_SIZE, c.canvas);
  if (lines.length > g.ys.length) { lines = lines.slice(0, g.ys.length); lines[lines.length - 1].t += " …"; }
  setFont(c, BLOCK_SIZE);
  lines.forEach(({ t, rtl }, i) => {
    c.direction = rtl ? "rtl" : "ltr"; c.textAlign = rtl ? "right" : "left";
    c.fillText(t, rtl ? g.x1 - 4 : g.x0 + 4, g.ys[i] - 4);
  });
  c.direction = "ltr"; c.textAlign = "left";
}

// Tick mark inside a box given as [x, y, width, height]
function drawTick(c, [bx, by, w = 18, h = 18]) {
  const k = Math.min(w, h) / 18, cx = bx + w / 2, cy = by + h / 2;
  c.save(); c.lineWidth = 2.2; c.lineCap = "round"; c.lineJoin = "round";
  c.beginPath(); c.moveTo(cx - 5.5 * k, cy + 0.5 * k); c.lineTo(cx - 1.5 * k, cy + 5 * k); c.lineTo(cx + 6 * k, cy - 5 * k); c.stroke();
  c.restore();
}

function loadImg(src) {
  return new Promise(res => { if (!src) return res(null); const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });
}
function drawSig(c, img, x0, x1, lineY, maxH = 30) {
  if (!img) return;
  const k = Math.min((x1 - x0 - 10) / img.width, maxH / img.height);
  const w = img.width * k, h = img.height * k;
  c.drawImage(img, x0 + 6, lineY - h - 1, w, h);
}

export function fmtDate(d) {
  if (!d) return "";
  const m = String(d).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(d);
}
export function fmtMoney(v) {
  if (v === "" || v == null) return "";
  const n = Number(String(v).replace(/,/g, ""));
  return isFinite(n) ? n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : String(v);
}
export function partsTotal(parts) {
  return (parts || []).reduce((sum, p) => {
    const q = Number(p?.qty), pr = Number(String(p?.price ?? "").replace(/,/g, ""));
    return sum + (isFinite(q) && isFinite(pr) && p?.price !== "" ? (p.qty === "" ? 1 : q) * pr : 0);
  }, 0);
}

// ---------- page painters
const PAINT = {
  IR: [
    (c, r, s) => {   // page 1 — Report of Installation and Operation
      writeOnLine(c, fmtDate(r.date), 110, 483, 202); writeOnLine(c, r.customerName, 172, 483, 225);
      writeOnLine(c, r.machineType, 180, 469, 247);   writeOnLine(c, r.serialNo, 136, 469, 270);
      writeOnLine(c, r.location, 136, 496, 292);
      if (r.installStatus === "done") { drawTick(c, [101, 328]); drawTick(c, [497, 328]); }
      if (r.installStatus === "not_done") { drawTick(c, [101, 363]); drawTick(c, [497, 363]); }
      writeBlock(c, r.reason, BLOCKS.IR.reason);
      writeOnLine(c, r.personInCharge, 301, 469, 629); drawSig(c, s.person, 301, 483, 651);
      writeOnLine(c, r.engineer, 301, 469, 701);       drawSig(c, s.engineer, 301, 483, 728);
    },
    (c, r, s) => {   // page 2 — Machine Receipt
      writeOnLine(c, fmtDate(r.date), 110, 483, 136); writeOnLine(c, r.customerName, 172, 483, 158);
      writeOnLine(c, r.machineType, 180, 469, 181);   writeOnLine(c, r.serialNo, 136, 469, 203);
      writeOnLine(c, r.location, 136, 496, 226);
      writeBlock(c, r.machineCondition, BLOCKS.IR.machineCondition);
      writeOnLine(c, r.personInCharge, 301, 469, 625); drawSig(c, s.person, 301, 483, 647);
      writeOnLine(c, r.engineer, 301, 469, 696);       drawSig(c, s.engineer, 301, 483, 724);
    }
  ],
  MR: [
    (c, r) => {      // page 1 — Maintenance Report
      writeOnLine(c, fmtDate(r.date), 106, 501, 162);
      writeOnLine(c, fmtDate(r.requestDate), 232, 447, 185);
      writeOnLine(c, r.customerName, 169, 483, 207);
      writeOnLine(c, r.machineType, 169, 478, 229);
      writeOnLine(c, r.serialNo, 160, 438, 251);
      // What kind of maintenance: row = periodic / emergency, column = in / out of warranty
      const rowY = { periodic: [291, 331], emergency: [331, 367] }[r.maintType];
      if (rowY) {
        const col = r.warranty === "out" ? [326, 421] : r.warranty === "in" ? [231, 326] : null;
        const cells = col ? [col] : [[231, 421]];
        for (const [x0, x1] of cells) {
          const cx = (x0 + x1) / 2, cap = { in: ["In warranty", "داخل الضمان"], out: ["Out of warranty", "خارج الضمان"] }[r.warranty];
          if (!cap) { drawTick(c, [cx - 9, (rowY[0] + rowY[1]) / 2 - 9, 18, 18]); continue; }
          drawTick(c, [cx - 7, rowY[0] + 2, 14, 14]);
          c.textAlign = "center";
          setFont(c, 7); c.fillText(cap[0], cx, rowY[0] + 24);
          c.direction = "rtl"; c.fillText(cap[1], cx, rowY[0] + 32.5); c.direction = "ltr";
          c.textAlign = "left";
        }
      }
      writeBlock(c, r.faults, BLOCKS.MR.faults);
      // Spare parts table: 4 rows
      const rows = [[533, 556], [556, 578], [578, 601], [601, 623]];
      (r.parts || []).slice(0, 4).forEach((p, i) => {
        if (!p) return;
        const lineY = (rows[i][0] + rows[i][1]) / 2 + 3.5 + 3.5;   // baseline at the row's middle
        writeOnLine(c, p.name, 92, 376, lineY, 10);
        writeOnLine(c, p.qty, 376, 443, lineY, 10, "center");
        writeOnLine(c, p.price === "" || p.price == null ? "" : fmtMoney(p.price), 443, 544, lineY, 10, "center");
      });
      // The Initial Cost / SR
      if (r.initialCost !== "" && r.initialCost != null) {
        setFont(c, 12, 700);
        writeOnLine(c, `SR ${fmtMoney(r.initialCost)}`, 205, 544, 699, 12);
      }
    },
    (c, r, s) => {   // page 2 — result, notes, signatures
      const tick = (v, y) => { if (v === "no") drawTick(c, [226, y, 26, 25]); if (v === "yes") drawTick(c, [380, y, 24, 25]); };
      tick(r.serviceDone, 97); tick(r.satisfaction, 122);
      writeBlock(c, r.customerNotes, BLOCKS.MR.customerNotes);
      writeBlock(c, r.noReason, BLOCKS.MR.noReason);
      writeBlock(c, r.notes, BLOCKS.MR.notes);
      // Eng. Name & Sign (left line 65–289) · Customer Name & Sign (right line 317–555)
      writeOnLine(c, r.engineer, 65, 180, 655, 10);       drawSig(c, s.engineer, 175, 289, 655, 36);
      writeOnLine(c, r.personInCharge, 317, 435, 655, 10); drawSig(c, s.person, 430, 555, 655, 36);
    }
  ]
};

async function overlayPng(r, type, pageIdx, sigs) {
  const cv = document.createElement("canvas");
  cv.width = Math.round(PAGE_W * S); cv.height = Math.round(PAGE_H * S);
  const c = cv.getContext("2d");
  c.setTransform(S, 0, 0, S, 0, 0);
  c.fillStyle = INK; c.strokeStyle = INK; c.textBaseline = "alphabetic"; setFont(c, 11);
  PAINT[type][pageIdx](c, r, sigs);
  const blob = await new Promise(res => cv.toBlob(res, "image/png"));
  return new Uint8Array(await blob.arrayBuffer());
}

const templates = {};
async function template(type) {
  if (!templates[type]) {
    const res = await fetch(REPORT_TYPES[type].template);
    if (!res.ok) throw new Error(`Could not load the ${REPORT_TYPES[type].code} form template.`);
    templates[type] = await res.arrayBuffer();
  }
  return templates[type];
}

// Build the filled PDF for a report of either type. Returns Uint8Array.
export async function buildReportPdf(r) {
  const { PDFDocument } = window.PDFLib;
  const type = typeOf(r);
  await fontsReady();
  const [tpl, person, engineer] = await Promise.all([template(type), loadImg(r.sigPerson), loadImg(r.sigEngineer)]);
  const src = await PDFDocument.load(tpl);
  const out = await PDFDocument.create();
  let want = [0, 1].filter(i => r.pages?.["p" + (i + 1)] !== false);
  if (!want.length) want = [0, 1];
  const copied = await out.copyPages(src, want);
  for (let i = 0; i < want.length; i++) {
    const page = out.addPage(copied[i]);
    const png = await out.embedPng(await overlayPng(r, type, want[i], { person, engineer }));
    page.drawImage(png, { x: 0, y: 0, width: PAGE_W, height: PAGE_H });
  }
  out.setTitle(`${REPORT_TYPES[type].code} ${r.reportNo || ""} ${r.customerName || ""}`.trim());
  out.setAuthor("Areen Najd Trading Establishment");
  return out.save();
}

export function pdfFileName(r) {
  const base = [r.reportNo, r.customerName].filter(Boolean).join("_") || `${REPORT_TYPES[typeOf(r)].code}-report`;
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
