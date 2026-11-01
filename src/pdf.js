const path = require('path');
const fs = require('fs');
const PDFDocument = require('pdfkit');
const { rowTotals, sheetTotals, visibleRows } = require('./models');

const LOGO_PATH = path.join(__dirname, '..', 'public', 'img', 'logo.png');
// logo.png is ~5.1:1 (width:height)
const LOGO_W = 185;
const LOGO_H = 36;

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const ROWS_PER_PAGE = 25;

// Draws the month sheet as a landscape A4 grid, mirroring the Excel template.
// Max 25 worker rows per page; the per-row Signature column exists only in the
// PDF (not in the web UI); the approval signature block goes on the last page only.
function buildMonthPdf(sheet, stream) {
  const doc = new PDFDocument({ size: 'A4', layout: 'landscape', margin: 20 });
  doc.pipe(stream);

  const daysInMonth = new Date(sheet.year, sheet.month, 0).getDate();
  const pageW = doc.page.width;
  const pageH = doc.page.height;
  const left = 20;
  const usableW = pageW - 40;

  const slW = 24;
  const nameW = 125;
  const mealsW = 38;
  const amountW = 52;
  const signW = 72;
  const dayW = (usableW - slW - nameW - mealsW - amountW - signW) / daysInMonth;

  const headH = 22;
  const rowH = 19;
  const totalRowH = 20;
  const rowFont = 8.5;
  const dayFont = 8;

  const allRows = visibleRows(sheet).map((r) => ({
    name: `${r.name} (${r.rate})`,
    rate: r.rate,
    meals: r.meals,
    totals: rowTotals(r),
  }));
  let guestMeals = 0;
  for (const v of sheet.guest.meals.values()) guestMeals += v || 0;
  allRows.push({
    name: `Guest (${sheet.guest.rate})`,
    rate: sheet.guest.rate,
    meals: sheet.guest.meals,
    totals: { meals: guestMeals, amount: guestMeals * sheet.guest.rate },
    isGuest: true,
  });

  const widths = [slW, nameW, ...Array(daysInMonth).fill(dayW), mealsW, amountW, signW];
  const tableW = widths.reduce((a, b) => a + b, 0);
  const colX = (i) => {
    // i: 0 sl, 1 name, 2..2+days-1 day cols, then meals, amount, signature
    let x = left;
    for (let k = 0; k < i; k++) x += widths[k];
    return x;
  };

  function isFriday(day) {
    return new Date(sheet.year, sheet.month - 1, day).getDay() === 5;
  }

  function drawTitle() {
    if (fs.existsSync(LOGO_PATH)) {
      doc.image(LOGO_PATH, left + (usableW - LOGO_W) / 2, 16, { width: LOGO_W });
    } else {
      doc.font('Helvetica-Bold').fontSize(15).fillColor('#000')
        .text(process.env.COMPANY_NAME || 'Compliance BD Ltd.', left, 24, { width: usableW, align: 'center' });
    }
    doc.font('Helvetica-Bold').fontSize(11).fillColor('#000')
      .text(`Lunch Bill - Month of ${MONTH_NAMES[sheet.month - 1]} ${sheet.year}`, left, 16 + LOGO_H + 4, {
        width: usableW,
        align: 'center',
      });
  }

  function drawVLines(y, h) {
    doc.lineWidth(0.4);
    let x = left;
    for (const w of widths) {
      doc.moveTo(x, y).lineTo(x, y + h).stroke('#555');
      x += w;
    }
    doc.moveTo(x, y).lineTo(x, y + h).stroke('#555');
  }

  function drawHeader(y) {
    doc.lineWidth(0.5);
    doc.rect(left, y, tableW, headH).fillAndStroke('#e8eef7', '#555');
    doc.fillColor('#000').font('Helvetica-Bold').fontSize(8.5);
    const ty = y + 7;
    doc.text('Sl', colX(0), ty, { width: slW, align: 'center' });
    doc.text('Employee Name', colX(1) + 3, ty, { width: nameW - 6 });
    doc.fontSize(dayFont);
    for (let d = 1; d <= daysInMonth; d++) {
      doc.text(String(d), colX(1 + d), ty, { width: dayW, align: 'center' });
    }
    doc.fontSize(8.5);
    doc.text('Meal', colX(2 + daysInMonth), ty, { width: mealsW, align: 'center' });
    doc.text('Amount', colX(3 + daysInMonth), ty, { width: amountW, align: 'center' });
    doc.text('Signature', colX(4 + daysInMonth), ty, { width: signW, align: 'center' });
    drawVLines(y, headH);
    return y + headH;
  }

  function drawRow(row, index, y) {
    if (row.isGuest) {
      doc.rect(left, y, tableW, rowH).fill('#fdf3d7');
    } else if (index % 2 === 1) {
      doc.rect(left, y, tableW, rowH).fill('#f5f7fa');
    }
    for (let d = 1; d <= daysInMonth; d++) {
      if (isFriday(d)) doc.rect(colX(1 + d), y, dayW, rowH).fill('#eee4ee');
    }
    doc.fillColor('#000').font('Helvetica-Bold').fontSize(rowFont);
    const textY = y + (rowH - rowFont) / 2;
    doc.text(row.isGuest ? '' : String(index + 1), colX(0), textY, { width: slW, align: 'center' });
    doc.text(row.name, colX(1) + 3, textY, { width: nameW - 6, height: rowH, ellipsis: true, lineBreak: false });
    doc.fontSize(dayFont);
    for (let d = 1; d <= daysInMonth; d++) {
      const v = row.meals.get(String(d));
      if (v) doc.text(String(v), colX(1 + d), textY, { width: dayW, align: 'center' });
    }
    doc.fontSize(rowFont);
    doc.text(String(row.totals.meals || ''), colX(2 + daysInMonth), textY, { width: mealsW, align: 'center' });
    doc.text(row.totals.amount ? String(row.totals.amount) : '', colX(3 + daysInMonth), textY, {
      width: amountW,
      align: 'center',
    });
    // signature cell stays empty for a handwritten sign
    drawVLines(y, rowH);
    doc.lineWidth(0.4);
    doc.moveTo(left, y + rowH).lineTo(left + tableW, y + rowH).stroke('#999');
    return y + rowH;
  }

  function drawTotalRow(y) {
    const t = sheetTotals(sheet);
    doc.rect(left, y, tableW, totalRowH).fillAndStroke('#dbe7d9', '#555');
    doc.fillColor('#000').font('Helvetica-Bold').fontSize(9);
    const textY = y + (totalRowH - 9) / 2;
    doc.text('Total =', colX(0) + 3, textY, { width: slW + nameW - 6 });
    doc.fontSize(dayFont);
    for (let d = 1; d <= daysInMonth; d++) {
      let sum = 0;
      for (const row of allRows) sum += row.meals.get(String(d)) || 0;
      if (sum) doc.text(String(sum), colX(1 + d), textY, { width: dayW, align: 'center' });
    }
    doc.fontSize(9);
    doc.text(String(t.grandMeals), colX(2 + daysInMonth), textY, { width: mealsW, align: 'center' });
    doc.text(String(t.grandAmount), colX(3 + daysInMonth), textY, { width: amountW, align: 'center' });
    drawVLines(y, totalRowH);
    return y + totalRowH;
  }

  function drawSignatures() {
    const labels = ['Prepared By', 'Asst. Manager (HR & Admin)', 'Accounts'];
    const y = pageH - 50;
    const w = usableW / labels.length;
    doc.font('Helvetica-Bold').fontSize(9).fillColor('#000');
    labels.forEach((label, i) => {
      const x = left + i * w;
      doc.moveTo(x + 40, y).lineTo(x + w - 40, y).lineWidth(0.8).stroke('#000');
      doc.text(label, x, y + 5, { width: w, align: 'center' });
    });
  }

  // paginate: max ROWS_PER_PAGE rows per page
  const pages = [];
  for (let i = 0; i < allRows.length; i += ROWS_PER_PAGE) {
    pages.push(allRows.slice(i, i + ROWS_PER_PAGE));
  }

  pages.forEach((pageRows, p) => {
    if (p > 0) doc.addPage({ size: 'A4', layout: 'landscape', margin: 20 });
    drawTitle();
    let y = drawHeader(76);
    pageRows.forEach((row, i) => {
      y = drawRow(row, p * ROWS_PER_PAGE + i, y);
    });
    const isLast = p === pages.length - 1;
    if (isLast) {
      // total row + approval signatures live on the last page only
      if (y + totalRowH > pageH - 60) {
        doc.addPage({ size: 'A4', layout: 'landscape', margin: 20 });
        drawTitle();
        y = 76;
      }
      drawTotalRow(y);
      drawSignatures();
    }
  });

  doc.end();
  return doc;
}

module.exports = { buildMonthPdf };
