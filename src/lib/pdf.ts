import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export interface PdfReportOptions {
  filename: string;
  title: string;
  subtitle?: string;
  companyName?: string;
  gstin?: string;
  address?: string;
  phone?: string;
  headers: string[];
  rows: (string | number)[][];
  rightCols?: number[];
  totals?: (string | number)[];
  kpis?: { label: string; value: string }[];
}

function pdfSafeText(val: string | number): string {
  // Default Helvetica font in jsPDF does not include the ₹ glyph cleanly,
  // so normalize currency symbol to "Rs." for crisp rendering in all PDF viewers.
  return String(val ?? '').replace(/₹/g, 'Rs. ');
}

export function exportReportToPdf(opts: PdfReportOptions) {
  const isWide = opts.headers.length >= 7;
  const doc = new jsPDF({
    orientation: isWide ? 'landscape' : 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 12;

  // Executive Branded Header Band
  doc.setFillColor(11, 30, 54); // #0B1E36 Deep Navy
  doc.rect(0, 0, pageWidth, 24, 'F');
  doc.setFillColor(212, 169, 75); // #D4A94B Gold rule
  doc.rect(0, 24, pageWidth, 1.1, 'F');

  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14);
  doc.text(pdfSafeText(opts.companyName || 'FASHION & FABRIC LOHAWAT'), marginX, 10);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  const subParts = [
    opts.address,
    opts.gstin ? `GSTIN: ${opts.gstin}` : '',
    opts.phone ? `Ph: ${opts.phone}` : '',
  ].filter(Boolean);
  doc.text(pdfSafeText(subParts.join('  |  ') || 'Branded Multi-Brand Showroom, Lohawat, Rajasthan'), marginX, 16);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(pdfSafeText(opts.title), pageWidth - marginX, 10, { align: 'right' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(
    pdfSafeText(`Generated: ${new Date().toLocaleString('en-IN')}`),
    pageWidth - marginX,
    16,
    { align: 'right' }
  );

  let y = 30;
  doc.setTextColor(15, 23, 42);
  if (opts.subtitle) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text(pdfSafeText(opts.subtitle), marginX, y);
    y += 5;
  }

  // Optional KPI Strip
  if (opts.kpis && opts.kpis.length > 0) {
    const gap = 3;
    const boxW = (pageWidth - marginX * 2 - gap * (opts.kpis.length - 1)) / opts.kpis.length;
    opts.kpis.forEach((kpi, idx) => {
      const bx = marginX + idx * (boxW + gap);
      doc.setFillColor(248, 250, 252);
      doc.setDrawColor(226, 232, 240);
      doc.roundedRect(bx, y, boxW, 13, 1.5, 1.5, 'FD');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(6.5);
      doc.setTextColor(100, 116, 139);
      doc.text(pdfSafeText(kpi.label.toUpperCase()), bx + 3, y + 4.5);
      doc.setFontSize(9.5);
      doc.setTextColor(15, 23, 42);
      doc.text(pdfSafeText(kpi.value), bx + 3, y + 10.2);
    });
    y += 17;
  }

  const columnStyles: Record<number, { halign: 'right' | 'left' }> = {};
  (opts.rightCols || []).forEach((colIdx) => {
    columnStyles[colIdx] = { halign: 'right' };
  });

  const bodyRows = opts.rows.map((r) => r.map(pdfSafeText));
  const footRows = opts.totals ? [opts.totals.map(pdfSafeText)] : undefined;

  const colCount = opts.headers.length;
  const pdfFontSize = colCount >= 14 ? 5.6 : colCount >= 11 ? 6.4 : colCount >= 7 ? 7.2 : 8;
  const pdfCellPad = colCount >= 14 ? 1.5 : colCount >= 11 ? 1.8 : 2.2;

  autoTable(doc, {
    startY: y,
    margin: { left: marginX, right: marginX, bottom: 14 },
    head: [opts.headers.map(pdfSafeText)],
    body: bodyRows.length > 0 ? bodyRows : [[pdfSafeText('No records for selected filters')]],
    foot: footRows,
    theme: 'grid',
    styles: {
      fontSize: pdfFontSize,
      cellPadding: pdfCellPad,
      textColor: [30, 41, 59],
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
      overflow: 'linebreak',
    },
    headStyles: {
      fillColor: [15, 23, 42],
      textColor: [255, 255, 255],
      fontStyle: 'bold',
    },
    footStyles: {
      fillColor: [224, 242, 254],
      textColor: [15, 23, 42],
      fontStyle: 'bold',
    },
    alternateRowStyles: {
      fillColor: [248, 250, 252],
    },
    columnStyles,
    didDrawPage: (data) => {
      const pageCount = doc.getNumberOfPages();
      doc.setFontSize(7.5);
      doc.setTextColor(148, 163, 184);
      doc.text(
        pdfSafeText(`${opts.companyName || 'FASHION & FABRIC'}  ·  Page ${data.pageNumber} of ${pageCount}`),
        pageWidth / 2,
        doc.internal.pageSize.getHeight() - 6,
        { align: 'center' }
      );
    },
  });

  const safeName = opts.filename.endsWith('.pdf') ? opts.filename : `${opts.filename}.pdf`;
  doc.save(safeName);
}
