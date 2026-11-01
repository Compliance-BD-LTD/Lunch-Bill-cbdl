const nodemailer = require('nodemailer');
const { rowTotals, visibleRows } = require('./models');

const LOGO_URL = 'https://res.cloudinary.com/dxfwwgik2/image/upload/v1784432567/CBDL_Logo_dty14b.png';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function getTransport() {
  if (process.env.MAIL_DRY_RUN === '1') {
    return nodemailer.createTransport({ jsonTransport: true });
  }
  if (!process.env.SMTP_HOST || !process.env.SMTP_USER || !process.env.SMTP_PASS) {
    throw new Error('SMTP is not configured. Set SMTP_HOST / SMTP_USER / SMTP_PASS in .env');
  }
  return nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT) || 465,
    secure: (Number(process.env.SMTP_PORT) || 465) === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
}

function billHtml(sheet, row) {
  const label = `${MONTH_NAMES[sheet.month - 1]} ${sheet.year}`;
  const company = process.env.COMPANY_NAME || 'Compliance BD Ltd.';
  const t = rowTotals(row);
  const days = [];
  const daysInMonth = new Date(sheet.year, sheet.month, 0).getDate();
  for (let d = 1; d <= daysInMonth; d++) {
    const v = row.meals.get(String(d));
    if (v) days.push({ day: d, count: v });
  }
  const dayRows = days
    .map(
      (x) =>
        `<tr><td style="padding:4px 10px;border:1px solid #ddd;text-align:center">${String(x.day).padStart(2, '0')}-${String(sheet.month).padStart(2, '0')}-${sheet.year}</td>` +
        `<td style="padding:4px 10px;border:1px solid #ddd;text-align:center">${x.count}</td></tr>`
    )
    .join('');

  return `
  <div style="font-family:Segoe UI,Arial,sans-serif;max-width:480px;margin:auto;color:#222">
    <img src="${LOGO_URL}" alt="${company}" width="280" style="max-width:280px;width:100%;height:auto;display:block;margin-bottom:4px">
    <p style="margin-top:4px;color:#555;font-weight:bold">Lunch Bill &mdash; ${label}</p>
    <p>Dear <b>${row.name}</b>,</p>
    <p>Your lunch bill for <b>${label}</b>:</p>
    <table style="border-collapse:collapse;width:100%;font-size:14px">
      <tr style="background:#f0f4fa">
        <th style="padding:6px 10px;border:1px solid #ddd">Date</th>
        <th style="padding:6px 10px;border:1px solid #ddd">Meals</th>
      </tr>
      ${dayRows || '<tr><td colspan="2" style="padding:6px 10px;border:1px solid #ddd;text-align:center">No meals recorded</td></tr>'}
    </table>
    <table style="border-collapse:collapse;width:100%;font-size:14px;margin-top:12px">
      <tr><td style="padding:6px 10px;border:1px solid #ddd">Total Meals</td><td style="padding:6px 10px;border:1px solid #ddd;text-align:right"><b>${t.meals}</b></td></tr>
      <tr><td style="padding:6px 10px;border:1px solid #ddd">Rate per Meal</td><td style="padding:6px 10px;border:1px solid #ddd;text-align:right">${row.rate} Tk</td></tr>
      <tr style="background:#f0f4fa"><td style="padding:6px 10px;border:1px solid #ddd"><b>Total Amount</b></td><td style="padding:6px 10px;border:1px solid #ddd;text-align:right"><b>${t.amount} Tk</b></td></tr>
    </table>
    <p style="color:#888;font-size:12px;margin-top:16px">This is an automated email from the lunch bill system.</p>
  </div>`;
}

async function sendMonthEmails(sheet) {
  const transport = getTransport();
  const label = `${MONTH_NAMES[sheet.month - 1]} ${sheet.year}`;
  const results = [];
  for (const row of visibleRows(sheet)) {
    if (!row.email) {
      results.push({ name: row.name, email: '', status: 'skipped', detail: 'no email address' });
      continue;
    }
    try {
      await sendRowEmail(transport, sheet, row, label);
      results.push({ name: row.name, email: row.email, status: 'sent' });
    } catch (err) {
      results.push({ name: row.name, email: row.email, status: 'failed', detail: err.message });
    }
  }
  if (typeof transport.close === 'function') transport.close();
  return results;
}

async function sendRowEmail(transport, sheet, row, label = `${MONTH_NAMES[sheet.month - 1]} ${sheet.year}`) {
  return transport.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to: row.email,
    subject: `Lunch Bill - ${label} (${rowTotals(row).amount} Tk)`,
    html: billHtml(sheet, row),
  });
}

module.exports = { getTransport, sendMonthEmails, sendRowEmail };
