const express = require('express');
const {
  Employee,
  MonthSheet,
  rowTotals,
  sheetTotals,
  bazarEntryTotal,
  bazarTotal,
} = require('./models');
const { buildMonthPdf } = require('./pdf');
const { sendMonthEmails } = require('./mailer');

const router = express.Router();

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function monthLabel(sheet) {
  return `${MONTH_NAMES[sheet.month - 1]} ${sheet.year}`;
}

function requireAuth(req, res, next) {
  if (req.session && req.session.user) return next();
  res.status(401).json({ error: 'Not logged in' });
}

// ---------- Auth ----------
router.post('/login', (req, res) => {
  const { username, password } = req.body || {};
  if (
    username === process.env.ADMIN_USERNAME &&
    password === process.env.ADMIN_PASSWORD &&
    username && password
  ) {
    req.session.user = { username };
    return res.json({ ok: true, user: { username } });
  }
  res.status(401).json({ error: 'Wrong username or password' });
});

router.post('/logout', (req, res) => {
  req.session.destroy(() => res.json({ ok: true }));
});

router.get('/me', (req, res) => {
  if (req.session && req.session.user) return res.json({ user: req.session.user });
  res.status(401).json({ error: 'Not logged in' });
});

router.use(requireAuth);

// ---------- Employees ----------
router.get('/employees', async (req, res) => {
  const list = await Employee.find().sort({ order: 1, createdAt: 1 });
  res.json(list);
});

router.post('/employees', async (req, res) => {
  const { name, email = '', rate = 30 } = req.body || {};
  if (!name || !name.trim()) return res.status(400).json({ error: 'Name is required' });
  const last = await Employee.findOne().sort({ order: -1 });
  const emp = await Employee.create({
    name: name.trim(),
    email: (email || '').trim(),
    rate: Number(rate) || 30,
    order: last ? last.order + 1 : 1,
  });

  // add the new employee to the open sheet right away
  let addedToSheet = false;
  const open = await MonthSheet.findOne({ status: 'open' });
  if (open) {
    open.rows.push({ employee: emp._id, name: emp.name, email: emp.email, rate: emp.rate });
    await open.save();
    addedToSheet = true;
  }
  res.json({ ...emp.toObject(), addedToSheet });
});

router.put('/employees/:id', async (req, res) => {
  const { name, email, rate, active } = req.body || {};
  const emp = await Employee.findById(req.params.id);
  if (!emp) return res.status(404).json({ error: 'Employee not found' });
  if (name !== undefined) emp.name = String(name).trim();
  if (email !== undefined) emp.email = String(email).trim();
  if (rate !== undefined) emp.rate = Number(rate) || 0;
  if (active !== undefined) emp.active = !!active;
  await emp.save();

  // keep the open sheet's snapshot (email/rate/name) in sync so bills use fresh info
  const open = await MonthSheet.findOne({ status: 'open' });
  if (open) {
    const row = open.rows.find((r) => String(r.employee) === String(emp._id));
    if (row) {
      row.name = emp.name;
      row.email = emp.email;
      row.rate = emp.rate;
      await open.save();
    }
  }
  res.json(emp);
});

router.delete('/employees/:id', async (req, res) => {
  const emp = await Employee.findById(req.params.id);
  if (!emp) return res.status(404).json({ error: 'Employee not found' });
  emp.active = false;
  await emp.save();
  res.json({ ok: true });
});

// ---------- Month sheets ----------
router.get('/months', async (req, res) => {
  const sheets = await MonthSheet.find().sort({ year: -1, month: -1 });
  res.json(
    sheets.map((s) => ({
      _id: s._id,
      year: s.year,
      month: s.month,
      label: monthLabel(s),
      status: s.status,
      emailsSentAt: s.emailsSentAt,
      closedAt: s.closedAt,
      totals: sheetTotals(s),
      bazarTotal: bazarTotal(s),
      workers: s.rows.length,
    }))
  );
});

router.get('/months/current', async (req, res) => {
  const sheet = await MonthSheet.findOne({ status: 'open' }).sort({ year: -1, month: -1 });
  res.json(sheet || null);
});

router.post('/months', async (req, res) => {
  const { year, month } = req.body || {};
  const y = Number(year);
  const m = Number(month);
  if (!y || !m || m < 1 || m > 12) return res.status(400).json({ error: 'Invalid year/month' });

  const open = await MonthSheet.findOne({ status: 'open' });
  if (open) {
    return res.status(400).json({
      error: `${monthLabel(open)} is still open. Close it before starting a new month.`,
    });
  }
  const dup = await MonthSheet.findOne({ year: y, month: m });
  if (dup) return res.status(400).json({ error: `A sheet for ${monthLabel(dup)} already exists.` });

  const employees = await Employee.find({ active: true }).sort({ order: 1, createdAt: 1 });
  if (!employees.length) {
    return res.status(400).json({ error: 'No active employees. Add employees first (or run the seed).' });
  }

  const prev = await MonthSheet.findOne().sort({ year: -1, month: -1 });
  const sheet = await MonthSheet.create({
    year: y,
    month: m,
    status: 'open',
    rows: employees.map((e) => ({ employee: e._id, name: e.name, email: e.email, rate: e.rate })),
    guest: { rate: prev ? prev.guest.rate : 30, meals: {} },
  });
  res.json(sheet);
});

router.get('/months/:id', async (req, res) => {
  const sheet = await MonthSheet.findById(req.params.id);
  if (!sheet) return res.status(404).json({ error: 'Sheet not found' });
  res.json(sheet);
});

function assertOpen(sheet, res) {
  if (!sheet) {
    res.status(404).json({ error: 'Sheet not found' });
    return false;
  }
  if (sheet.status !== 'open') {
    res.status(400).json({ error: 'This month is closed. Reopen it to edit.' });
    return false;
  }
  return true;
}

function validDay(sheet, day) {
  const d = Number(day);
  const daysInMonth = new Date(sheet.year, sheet.month, 0).getDate();
  return d >= 1 && d <= daysInMonth ? d : null;
}

router.put('/months/:id/meal', async (req, res) => {
  const sheet = await MonthSheet.findById(req.params.id);
  if (!assertOpen(sheet, res)) return;
  const { rowId, day, count } = req.body || {};
  const row = sheet.rows.id(rowId);
  if (!row) return res.status(404).json({ error: 'Row not found' });
  const d = validDay(sheet, day);
  if (!d) return res.status(400).json({ error: 'Invalid day' });
  const c = Math.max(0, Math.floor(Number(count) || 0));
  if (c === 0) row.meals.delete(String(d));
  else row.meals.set(String(d), c);
  await sheet.save();
  res.json({ ok: true, totals: rowTotals(row), sheetTotals: sheetTotals(sheet) });
});

router.put('/months/:id/guest', async (req, res) => {
  const sheet = await MonthSheet.findById(req.params.id);
  if (!assertOpen(sheet, res)) return;
  const { day, count, rate } = req.body || {};
  if (rate !== undefined) sheet.guest.rate = Math.max(0, Number(rate) || 0);
  if (day !== undefined) {
    const d = validDay(sheet, day);
    if (!d) return res.status(400).json({ error: 'Invalid day' });
    const c = Math.max(0, Math.floor(Number(count) || 0));
    if (c === 0) sheet.guest.meals.delete(String(d));
    else sheet.guest.meals.set(String(d), c);
  }
  await sheet.save();
  res.json({ ok: true, sheetTotals: sheetTotals(sheet) });
});

// ---------- Daily bazar ----------
function validBazarDate(sheet, value) {
  const date = String(value || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const [year, month, day] = date.split('-').map(Number);
  const parsed = new Date(year, month - 1, day);
  if (
    year !== sheet.year ||
    month !== sheet.month ||
    parsed.getFullYear() !== year ||
    parsed.getMonth() + 1 !== month ||
    parsed.getDate() !== day
  ) return null;
  return date;
}

function cleanBazarItems(items) {
  if (!Array.isArray(items) || !items.length || items.length > 100) return null;
  const cleaned = [];
  for (const item of items) {
    const name = String(item && item.name || '').trim();
    const rawCost = item && item.cost;
    if (rawCost === '' || rawCost === null || rawCost === undefined) return null;
    const cost = Number(rawCost);
    if (!name || name.length > 120 || !Number.isFinite(cost) || cost < 0) return null;
    cleaned.push({ name, cost: Math.round(cost * 100) / 100 });
  }
  return cleaned;
}

router.post('/months/:id/bazar', async (req, res) => {
  const sheet = await MonthSheet.findById(req.params.id);
  if (!assertOpen(sheet, res)) return;
  const { entryId, date, items } = req.body || {};
  const validDate = validBazarDate(sheet, date);
  if (!validDate) return res.status(400).json({ error: 'Choose a valid date in this month.' });
  const cleanedItems = cleanBazarItems(items);
  if (!cleanedItems) {
    return res.status(400).json({ error: 'Add at least one item with a valid name and cost.' });
  }

  let entry = entryId ? sheet.bazarEntries.id(entryId) : null;
  if (entryId && !entry) return res.status(404).json({ error: 'Bazar entry not found.' });
  const duplicate = sheet.bazarEntries.find(
    (candidate) => candidate.date === validDate && String(candidate._id) !== String(entryId || '')
  );
  if (duplicate) {
    return res.status(400).json({ error: 'Bazar for this date already exists. Edit that entry instead.' });
  }

  if (entry) {
    entry.date = validDate;
    entry.items = cleanedItems;
  } else {
    sheet.bazarEntries.push({ date: validDate, items: cleanedItems });
    entry = sheet.bazarEntries[sheet.bazarEntries.length - 1];
  }
  await sheet.save();
  res.json({
    ok: true,
    entry: { ...entry.toObject(), total: bazarEntryTotal(entry) },
    bazarEntries: sheet.bazarEntries,
    total: bazarTotal(sheet),
  });
});

router.delete('/months/:id/bazar/:entryId', async (req, res) => {
  const sheet = await MonthSheet.findById(req.params.id);
  if (!assertOpen(sheet, res)) return;
  const entry = sheet.bazarEntries.id(req.params.entryId);
  if (!entry) return res.status(404).json({ error: 'Bazar entry not found.' });
  entry.deleteOne();
  await sheet.save();
  res.json({ ok: true, bazarEntries: sheet.bazarEntries, total: bazarTotal(sheet) });
});

// add active employees that are missing from the open sheet (joined mid-month)
router.post('/months/:id/sync-rows', async (req, res) => {
  const sheet = await MonthSheet.findById(req.params.id);
  if (!assertOpen(sheet, res)) return;
  const employees = await Employee.find({ active: true }).sort({ order: 1, createdAt: 1 });
  const have = new Set(sheet.rows.map((r) => String(r.employee)));
  let added = 0;
  for (const e of employees) {
    if (!have.has(String(e._id))) {
      sheet.rows.push({ employee: e._id, name: e.name, email: e.email, rate: e.rate });
      added++;
    }
  }
  await sheet.save();
  res.json({ ok: true, added, sheet });
});

// remove a row that has no meals (added by mistake)
router.delete('/months/:id/rows/:rowId', async (req, res) => {
  const sheet = await MonthSheet.findById(req.params.id);
  if (!assertOpen(sheet, res)) return;
  const row = sheet.rows.id(req.params.rowId);
  if (!row) return res.status(404).json({ error: 'Row not found' });
  if (rowTotals(row).meals > 0) {
    return res.status(400).json({ error: 'Row has meals recorded; cannot remove.' });
  }
  row.deleteOne();
  await sheet.save();
  res.json({ ok: true });
});

router.post('/months/:id/close', async (req, res) => {
  const sheet = await MonthSheet.findById(req.params.id);
  if (!assertOpen(sheet, res)) return;
  sheet.status = 'closed';
  sheet.closedAt = new Date();
  await sheet.save();
  res.json({ ok: true, sheet });
});

router.post('/months/:id/reopen', async (req, res) => {
  const sheet = await MonthSheet.findById(req.params.id);
  if (!sheet) return res.status(404).json({ error: 'Sheet not found' });
  const open = await MonthSheet.findOne({ status: 'open', _id: { $ne: sheet._id } });
  if (open) {
    return res.status(400).json({ error: `${monthLabel(open)} is open. Close it before reopening another month.` });
  }
  sheet.status = 'open';
  sheet.closedAt = undefined;
  await sheet.save();
  res.json({ ok: true, sheet });
});

// ---------- PDF ----------
router.get('/months/:id/pdf', async (req, res) => {
  const sheet = await MonthSheet.findById(req.params.id);
  if (!sheet) return res.status(404).json({ error: 'Sheet not found' });
  const filename = `Lunch_Bill_${MONTH_NAMES[sheet.month - 1]}_${sheet.year}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  const disposition = req.query.download === '1' ? 'attachment' : 'inline';
  res.setHeader('Content-Disposition', `${disposition}; filename="${filename}"`);
  buildMonthPdf(sheet, res);
});

// ---------- Email ----------
router.post('/months/:id/send-emails', async (req, res) => {
  const sheet = await MonthSheet.findById(req.params.id);
  if (!sheet) return res.status(404).json({ error: 'Sheet not found' });
  try {
    const results = await sendMonthEmails(sheet);
    sheet.emailsSentAt = new Date();
    await sheet.save();
    res.json({ ok: true, results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = { router, MONTH_NAMES, monthLabel };
