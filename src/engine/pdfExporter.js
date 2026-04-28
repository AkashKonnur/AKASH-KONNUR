/**
 * PDF Exporter — compiles session vector data + Q&A into PDF
 * Uses jsPDF loaded from CDN to avoid npm install requirement
 */

let jsPDFCached = null;

async function getJsPDF() {
  if (jsPDFCached) return jsPDFCached;
  await new Promise((res, rej) => {
    if (window.jspdf) { jsPDFCached = window.jspdf.jsPDF; res(); return; }
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/jspdf@2.5.1/dist/jspdf.umd.min.js";
    script.onload = () => { jsPDFCached = window.jspdf.jsPDF; res(); };
    script.onerror = rej;
    document.head.appendChild(script);
  });
  return jsPDFCached;
}

function hexToRgb(hex = "#ffffff") {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16) || 255;
  const g = parseInt(clean.slice(2, 4), 16) || 255;
  const b = parseInt(clean.slice(4, 6), 16) || 255;
  return { r, g, b };
}

function drawStrokeOnPDF(doc, stroke, scaleX, scaleY, offsetX, offsetY) {
  if (!stroke.points || stroke.points.length < 1) return;
  const { r, g, b } = hexToRgb(stroke.color);
  doc.setDrawColor(r, g, b);
  doc.setLineWidth((stroke.width || 2) * 0.4);

  if (stroke.points.length === 1) {
    const p = stroke.points[0];
    doc.setFillColor(r, g, b);
    doc.circle(offsetX + p.x * scaleX, offsetY + p.y * scaleY, 1, "F");
    return;
  }

  for (let i = 1; i < stroke.points.length; i++) {
    const p0 = stroke.points[i - 1];
    const p1 = stroke.points[i];
    doc.line(
      offsetX + p0.x * scaleX,
      offsetY + p0.y * scaleY,
      offsetX + p1.x * scaleX,
      offsetY + p1.y * scaleY
    );
  }
}

export async function exportSessionPDF(strokes = [], questions = [], title = "ClassSync Session") {
  const jsPDF = await getJsPDF();

  const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
  const W = doc.internal.pageSize.getWidth();   // 841.89
  const H = doc.internal.pageSize.getHeight();  // 595.28

  // ── Page 1: Board ────────────────────────────────────────
  doc.setFillColor(13, 13, 20);
  doc.rect(0, 0, W, H, "F");

  // Title bar
  doc.setFillColor(20, 20, 35);
  doc.rect(0, 0, W, 50, "F");

  doc.setTextColor(255, 255, 255);
  doc.setFontSize(16);
  doc.setFont("helvetica", "bold");
  doc.text(title, 30, 30);

  doc.setFontSize(10);
  doc.setFont("helvetica", "normal");
  doc.setTextColor(120, 120, 160);
  doc.text(`Exported: ${new Date().toLocaleString()}  ·  ${strokes.length} strokes`, 30, 44);

  // Board area
  const boardX = 30, boardY = 60;
  const boardW = W - 60, boardH = H - 80;

  doc.setFillColor(10, 10, 18);
  doc.rect(boardX, boardY, boardW, boardH, "F");
  doc.setDrawColor(40, 40, 60);
  doc.setLineWidth(0.5);
  doc.rect(boardX, boardY, boardW, boardH, "S");

  // Assume canvas is 1200×800 logical px
  const scaleX = boardW / 1200;
  const scaleY = boardH / 800;

  strokes.forEach((stroke) =>
    drawStrokeOnPDF(doc, stroke, scaleX, scaleY, boardX, boardY)
  );

  // ── Page 2: Q&A (if any) ────────────────────────────────
  if (questions.length > 0) {
    doc.addPage();
    doc.setFillColor(13, 13, 20);
    doc.rect(0, 0, W, H, "F");

    doc.setFillColor(20, 20, 35);
    doc.rect(0, 0, W, 50, "F");

    doc.setTextColor(251, 191, 36);
    doc.setFontSize(16);
    doc.setFont("helvetica", "bold");
    doc.text("Anonymous Questions", 30, 30);

    doc.setTextColor(120, 120, 160);
    doc.setFontSize(10);
    doc.setFont("helvetica", "normal");
    doc.text("All sender metadata has been stripped.", 30, 44);

    let y = 70;
    questions.forEach((q, i) => {
      if (y > H - 40) { doc.addPage(); y = 30; }
      doc.setFillColor(30, 25, 10);
      doc.roundedRect(30, y - 4, W - 60, 28, 4, 4, "F");
      doc.setTextColor(251, 191, 36);
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text(`Q${i + 1}`, 40, y + 12);
      doc.setTextColor(230, 230, 240);
      doc.setFont("helvetica", "normal");
      doc.text(q.text || "", 65, y + 12, { maxWidth: W - 100 });
      y += 36;
    });
  }

  const fileName = `classsync-session-${Date.now()}.pdf`;
  doc.save(fileName);
  return fileName;
}
