// Builds the report PDF from Firestore data. Used by BOTH admin and client pages,
// so everyone always gets the identical document.
// Requires jsPDF + jspdf-autotable loaded as <script> tags (window.jspdf).

export function buildReportPdf(r, COMPANY, JsPDF = (globalThis.jspdf && globalThis.jspdf.jsPDF)) {
  const doc = new JsPDF({ unit: "mm", format: "a4" });
  const W = doc.internal.pageSize.getWidth();
  const M = 15;
  const navy = [22, 52, 92], grey = [100, 100, 100];

  // ---- Header band
  doc.setFillColor(...navy);
  doc.rect(0, 0, W, 30, "F");
  let textX = M;
  if (COMPANY.logoDataUrl) {
    try { doc.addImage(COMPANY.logoDataUrl, M, 5, 20, 20); textX = M + 24; } catch (e) { /* bad logo: skip */ }
  }
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold"); doc.setFontSize(15);
  doc.text(COMPANY.name || "", textX, 12);
  doc.setFont("helvetica", "normal"); doc.setFontSize(9);
  doc.text(COMPANY.tagline || "", textX, 18);
  doc.text([COMPANY.address, COMPANY.phone, COMPANY.email].filter(Boolean).join("  |  "), textX, 24);

  // ---- Title
  doc.setTextColor(...navy);
  doc.setFont("helvetica", "bold"); doc.setFontSize(16);
  doc.text((r.title || "Service Report").toUpperCase(), M, 42);
  doc.setFontSize(10); doc.setTextColor(...grey);
  doc.text(`Report No: ${r.reportNo || "-"}`, W - M, 42, { align: "right" });

  // ---- Info grid
  doc.autoTable({
    startY: 47,
    theme: "grid",
    styles: { fontSize: 9.5, cellPadding: 2.2, textColor: 30 },
    columnStyles: { 0: { fontStyle: "bold", fillColor: [238, 242, 248], cellWidth: 32 }, 2: { fontStyle: "bold", fillColor: [238, 242, 248], cellWidth: 32 } },
    body: [
      ["Client", r.clientName || "-", "Date", r.date || "-"],
      ["Email", r.clientEmail || "-", "Technician", r.technician || "-"],
      ["Location", { content: r.location || "-", colSpan: 3 }]
    ],
    margin: { left: M, right: M }
  });

  // ---- Work items
  const items = Array.isArray(r.items) ? r.items : [];
  doc.autoTable({
    startY: doc.lastAutoTable.finalY + 6,
    head: [["#", "Description of Work / Item", "Qty", "Unit", "Status"]],
    body: items.length
      ? items.map((it, i) => [i + 1, it.desc || "", it.qty ?? "", it.unit || "", it.status || ""])
      : [["", "No items recorded", "", "", ""]],
    theme: "striped",
    headStyles: { fillColor: navy, fontSize: 9.5 },
    styles: { fontSize: 9.5, cellPadding: 2.2 },
    columnStyles: { 0: { cellWidth: 9, halign: "center" }, 2: { cellWidth: 16, halign: "center" }, 3: { cellWidth: 18 }, 4: { cellWidth: 28 } },
    margin: { left: M, right: M }
  });

  // ---- Text sections
  let y = doc.lastAutoTable.finalY + 8;
  const section = (label, text) => {
    if (!text) return;
    const lines = doc.splitTextToSize(String(text), W - 2 * M);
    if (y + 10 + lines.length * 5 > 270) { doc.addPage(); y = 20; }
    doc.setFont("helvetica", "bold"); doc.setFontSize(11); doc.setTextColor(...navy);
    doc.text(label, M, y); y += 5.5;
    doc.setFont("helvetica", "normal"); doc.setFontSize(9.5); doc.setTextColor(30);
    doc.text(lines, M, y); y += lines.length * 4.6 + 5;
  };
  section("Findings / Observations", r.findings);
  section("Recommendations", r.recommendations);

  // ---- Signatures
  if (y > 250) { doc.addPage(); y = 30; } else { y = Math.max(y + 10, 245); }
  doc.setDrawColor(150); doc.setTextColor(...grey); doc.setFontSize(9);
  doc.line(M, y, M + 65, y); doc.line(W - M - 65, y, W - M, y);
  doc.text(`Prepared by: ${r.technician || ""}`, M, y + 5);
  doc.text(`Received by: ${r.clientName || ""}`, W - M - 65, y + 5);

  // ---- Footer on every page
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFontSize(8); doc.setTextColor(...grey);
    doc.text(`${COMPANY.name || ""} — ${r.reportNo || ""}`, M, 290);
    doc.text(`Page ${i} of ${pages}`, W - M, 290, { align: "right" });
  }
  return doc;
}

export function pdfFileName(r) {
  return `${(r.reportNo || "report").replace(/[^\w-]+/g, "_")}.pdf`;
}

// Helpers for the buttons
export function viewPdf(doc) { window.open(doc.output("bloburl"), "_blank"); }
export function printPdf(doc) { doc.autoPrint(); window.open(doc.output("bloburl"), "_blank"); }
export function downloadPdf(doc, name) { doc.save(name); }
