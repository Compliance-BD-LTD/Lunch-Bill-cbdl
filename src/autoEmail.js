const { Employee, MonthSheet } = require('./models');
const { sendMonthEmails } = require('./mailer');
const { audit } = require('./audit');
const { refreshEmployeeVisibility } = require('./sheetEmployees');

const CHECK_EVERY_MS = 5 * 60 * 1000; // 5 minutes

// Month-end automation, checked every 5 minutes (also right after server start,
// so anything missed while the server was off is caught up):
//  1. AUTO_EMAIL:  last day of the sheet's month at AUTO_EMAIL_TIME (23:50) —
//     every worker gets their bill by email. Once per sheet.
//  2. AUTO_CLOSE:  from the 1st of the next month — the old sheet is closed
//     (emails are sent first if they weren't yet) and a fresh sheet for the
//     current month is created with all active employees.
function startMonthlyAutomation() {
  const emailOn = process.env.AUTO_EMAIL !== '0';
  const closeOn = process.env.AUTO_CLOSE !== '0';
  const timeStr = process.env.AUTO_EMAIL_TIME || '23:50';
  const [hh, mm] = timeStr.split(':').map((n) => Number(n) || 0);

  console.log(`Auto email: ${emailOn ? `ON — last day of the month at ${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}` : 'disabled (AUTO_EMAIL=0)'}`);
  console.log(`Auto close + new month: ${closeOn ? 'ON — from the 1st of the next month' : 'disabled (AUTO_CLOSE=0)'}`);
  if (!emailOn && !closeOn) return;

  async function emailSheet(sheet, reason) {
    console.log(`Auto email (${reason}): sending bills for ${sheet.month}/${sheet.year}...`);
    const results = await sendMonthEmails(sheet);
    sheet.autoEmailedAt = new Date();
    sheet.emailsSentAt = new Date();
    await sheet.save();
    await audit(null, 'send-emails', 'month', { id: sheet._id, label: `${sheet.month}/${sheet.year}` }, null,
      { reason, sent: results.filter((r) => r.status === 'sent').length, failed: results.filter((r) => r.status === 'failed').length });
    const count = (s) => results.filter((r) => r.status === s).length;
    console.log(`Auto email done: ${count('sent')} sent, ${count('failed')} failed, ${count('skipped')} skipped (no email)`);
    results.filter((r) => r.status === 'failed')
      .forEach((r) => console.log(`  failed: ${r.name} <${r.email}> — ${r.detail}`));
  }

  async function check() {
    try {
      const now = new Date();
      const open = await MonthSheet.findOne({ status: 'open' });
      await refreshEmployeeVisibility(open);

      // 1. month-end emails
      if (emailOn && open && !open.autoEmailedAt) {
        const lastDay = new Date(open.year, open.month, 0).getDate();
        const trigger = new Date(open.year, open.month - 1, lastDay, hh, mm);
        if (now >= trigger) await emailSheet(open, 'month end');
      }

      if (!closeOn) return;

      // 2. close the old sheet once its month is over
      if (open) {
        const nextMonthStart = new Date(open.year, open.month, 1);
        if (now < nextMonthStart) return; // month still running
        if (emailOn && !open.autoEmailedAt && !open.emailsSentAt) {
          await emailSheet(open, 'before auto close');
        }
        open.status = 'closed';
        open.closedAt = new Date();
        await open.save();
        await audit(null, 'close', 'month', { id: open._id, label: `${open.month}/${open.year}` }, { status: 'open' }, { status: 'closed' });
        console.log(`Auto close: ${open.month}/${open.year} closed`);
      }

      // 3. start the current month if it doesn't exist yet
      const y = now.getFullYear();
      const m = now.getMonth() + 1;
      const exists = await MonthSheet.findOne({ year: y, month: m });
      if (exists) return; // already there (open or closed manually) — leave it alone
      const stillOpen = await MonthSheet.findOne({ status: 'open' });
      if (stillOpen) return; // some other sheet is open — don't create a second one
      const employees = await Employee.find({ active: true }).sort({ order: 1, createdAt: 1 });
      if (!employees.length) return;
      const prev = await MonthSheet.findOne().sort({ year: -1, month: -1 });
      const created = await MonthSheet.create({
        year: y,
        month: m,
        status: 'open',
        rows: employees.map((e) => ({ employee: e._id, name: e.name, email: e.email, rate: e.rate })),
        guest: { rate: prev ? prev.guest.rate : 30, meals: {} },
      });
      await audit(null, 'create', 'month', { id: created._id, label: `${m}/${y}` }, null, created);
      console.log(`Auto start: new sheet ${m}/${y} created with ${employees.length} employees`);
    } catch (err) {
      console.error('Monthly automation error:', err.message);
    }
  }

  check();
  setInterval(check, CHECK_EVERY_MS);
}

module.exports = { startAutoEmail: startMonthlyAutomation, startMonthlyAutomation };
