const { createRouter } = require('./router');
const { accountRouter } = require('./accountRoutes');
const { requirePermission, requireAdmin } = require('./auth');
const { audit, snapshot } = require('./audit');
const {
  Employee,
  MonthSheet,
  AuditLog,
  rowTotals,
  visibleRows,
  sheetTotals,
  bazarEntryTotal,
  bazarTotal,
} = require('./models');
const { buildMonthPdf } = require('./pdf');
const { sendMonthEmails } = require('./mailer');
const { refreshEmployeeVisibility, findMonthSheet } = require('./sheetEmployees');

const router = createRouter();

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function monthLabel(sheet) {
  return `${MONTH_NAMES[sheet.month - 1]} ${sheet.year}`;
}

router.use(accountRouter);
router.use((req, res, next) => {
  if (req.method === 'GET') return next();
  let permission;
  if (req.path.startsWith('/employees')) permission = 'employees.manage';
  else if (/\/meal$/.test(req.path)) permission = 'meals.write';
  else if (/\/guest$/.test(req.path)) {
    const permissions = [];
    if (req.body?.rate !== undefined) permissions.push('months.manage');
    if (req.body?.day !== undefined || req.body?.rate === undefined) permissions.push('meals.write');
    return requirePermission(...permissions)(req, res, next);
  }
  else if (/\/bazar(?:\/|$)/.test(req.path)) permission = 'bazar.write';
  else if (/\/send-emails$/.test(req.path)) permission = 'emails.send';
  else if (req.path.startsWith('/months')) permission = 'months.manage';
  if (permission) return requirePermission(permission)(req, res, next);
  next();
});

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
  await audit(req, 'create', 'employee', { id: emp._id, label: emp.name }, null, { ...emp.toObject(), addedToSheet });
  res.json({ ...emp.toObject(), addedToSheet });
});

router.put('/employees/:id', async (req, res) => {
  const { name, email, rate, active } = req.body || {};
  const emp = await Employee.findById(req.params.id);
  if (!emp) return res.status(404).json({ error: 'Employee not found' });
  const before = snapshot(emp);
  if (name !== undefined) emp.name = String(name).trim();
  if (email !== undefined) emp.email = String(email).trim();
  if (rate !== undefined) emp.rate = Number(rate) || 0;
  if (active !== undefined) emp.active = !!active;
  await emp.save();

  // Keep visibility and billing details in sync without erasing meal records.
  const open = await refreshEmployeeVisibility(await MonthSheet.findOne({ status: 'open' }));
  if (open) {
    const row = open.rows.find((r) => String(r.employee) === String(emp._id));
    if (row) {
      row.name = emp.name;
      row.email = emp.email;
      row.rate = emp.rate;
      await open.save();
    }
  }
  await audit(req, 'update', 'employee', { id: emp._id, label: emp.name }, before, emp);
  res.json(emp);
});

router.delete('/employees/:id', async (req, res) => {
  const emp = await Employee.findById(req.params.id);
  if (!emp) return res.status(404).json({ error: 'Employee not found' });
  const before = snapshot(emp);
  emp.active = false;
  await emp.save();
  const open = await refreshEmployeeVisibility(await MonthSheet.findOne({ status: 'open' }));
  if (open) await open.save();
  await audit(req, 'delete', 'employee', { id: emp._id, label: emp.name }, before, emp);
  res.json({ ok: true });
});

// ---------- Month sheets ----------
router.get('/months', async (req, res) => {
  const sheets = await MonthSheet.find().sort({ year: -1, month: -1 });
  await Promise.all(sheets.map(refreshEmployeeVisibility));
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
      workers: visibleRows(s).length,
    }))
  );
});

router.get('/months/current', async (req, res) => {
  const sheet = await MonthSheet.findOne({ status: 'open' }).sort({ year: -1, month: -1 });
  await refreshEmployeeVisibility(sheet);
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
  await audit(req, 'create', 'month', { id: sheet._id, label: monthLabel(sheet) }, null, sheet);
  res.json(sheet);
});

router.get('/months/:id', async (req, res) => {
  const sheet = await findMonthSheet(req.params.id);
  if (!sheet) return res.status(404).json({ error: 'Sheet not found' });
  res.json(sheet);
});

// Includes older audit records, whose entityId already contains the sheet ID.
router.get('/months/:id/meal-changes', requireAdmin, async (req, res) => {
  const sheet = await findMonthSheet(req.params.id);
  if (!sheet) return res.status(404).json({ error: 'Sheet not found' });
  const logs = await AuditLog.find({ entityId: String(sheet._id), entity: { $in: ['meal', 'guest'] } })
    .sort({ createdAt: -1, _id: -1 }).lean();
  res.json({ sheetId: String(sheet._id), logs });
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
  return Number.isInteger(d) && d >= 1 && d <= daysInMonth ? d : null;
}

router.put('/months/:id/meal', async (req, res) => {
  const sheet = await findMonthSheet(req.params.id);
  if (!assertOpen(sheet, res)) return;
  const { rowId, day, count } = req.body || {};
  const row = sheet.rows.id(rowId);
  if (!row || row.hidden) return res.status(404).json({ error: 'Row not found' });
  const d = validDay(sheet, day);
  if (!d) return res.status(400).json({ error: 'Invalid day' });
  const c = Math.max(0, Math.floor(Number(count) || 0));
  const before = { name: row.name, day: d, count: row.meals.get(String(d)) || 0 };
  if (c === 0) row.meals.delete(String(d));
  else row.meals.set(String(d), c);
  await sheet.save();
  await audit(req, c === 0 ? 'delete' : before.count === 0 ? 'create' : 'update', 'meal',
    { id: sheet._id, label: `${monthLabel(sheet)} / ${row.name} / ${d}`,
      context: { sheetId: String(sheet._id), rowId: String(row._id), employeeId: String(row.employee || ''), year: sheet.year, month: sheet.month, day: d } },
    before, { name: row.name, day: d, count: c });
  res.json({ ok: true, totals: rowTotals(row), sheetTotals: sheetTotals(sheet) });
});

router.put('/months/:id/guest', async (req, res) => {
  const sheet = await findMonthSheet(req.params.id);
  if (!assertOpen(sheet, res)) return;
  const { day, count, rate } = req.body || {};
  const before = snapshot(sheet.guest);
  if (rate !== undefined) sheet.guest.rate = Math.max(0, Number(rate) || 0);
  if (day !== undefined) {
    const d = validDay(sheet, day);
    if (!d) return res.status(400).json({ error: 'Invalid day' });
    const c = Math.max(0, Math.floor(Number(count) || 0));
    if (c === 0) sheet.guest.meals.delete(String(d));
    else sheet.guest.meals.set(String(d), c);
  }
  await sheet.save();
  await audit(req, 'update', 'guest', { id: sheet._id, label: `${monthLabel(sheet)} / Guest${day !== undefined ? ' / ' + day : ''}`,
    context: { sheetId: String(sheet._id), rowId: 'guest', year: sheet.year, month: sheet.month, ...(day !== undefined ? { day: Number(day) } : {}) } }, before, sheet.guest);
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
  const sheet = await findMonthSheet(req.params.id);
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

  const before = snapshot(entry);
  if (entry) {
    entry.date = validDate;
    entry.items = cleanedItems;
  } else {
    sheet.bazarEntries.push({ date: validDate, items: cleanedItems });
    entry = sheet.bazarEntries[sheet.bazarEntries.length - 1];
  }
  await sheet.save();
  await audit(req, before ? 'update' : 'create', 'bazar', { id: entry._id, label: `${monthLabel(sheet)} / ${entry.date}` }, before, entry);
  res.json({
    ok: true,
    entry: { ...entry.toObject(), total: bazarEntryTotal(entry) },
    bazarEntries: sheet.bazarEntries,
    total: bazarTotal(sheet),
  });
});

router.delete('/months/:id/bazar/:entryId', async (req, res) => {
  const sheet = await findMonthSheet(req.params.id);
  if (!assertOpen(sheet, res)) return;
  const entry = sheet.bazarEntries.id(req.params.entryId);
  if (!entry) return res.status(404).json({ error: 'Bazar entry not found.' });
  const before = snapshot(entry);
  entry.deleteOne();
  await sheet.save();
  await audit(req, 'delete', 'bazar', { id: before._id, label: `${monthLabel(sheet)} / ${before.date}` }, before, null);
  res.json({ ok: true, bazarEntries: sheet.bazarEntries, total: bazarTotal(sheet) });
});

// add active employees that are missing from the open sheet (joined mid-month)
router.post('/months/:id/sync-rows', async (req, res) => {
  const sheet = await findMonthSheet(req.params.id);
  if (!assertOpen(sheet, res)) return;
  const employees = await Employee.find({ active: true }).sort({ order: 1, createdAt: 1 });
  const have = new Set(sheet.rows.map((r) => String(r.employee)));
  const before = snapshot(sheet.rows);
  let added = 0;
  for (const e of employees) {
    if (!have.has(String(e._id))) {
      sheet.rows.push({ employee: e._id, name: e.name, email: e.email, rate: e.rate });
      added++;
    }
  }
  await sheet.save();
  await audit(req, 'update', 'month', { id: sheet._id, label: `${monthLabel(sheet)} / Sync employees` }, before, sheet.rows);
  res.json({ ok: true, added, sheet });
});

// remove a row that has no meals (added by mistake)
router.delete('/months/:id/rows/:rowId', async (req, res) => {
  const sheet = await findMonthSheet(req.params.id);
  if (!assertOpen(sheet, res)) return;
  const row = sheet.rows.id(req.params.rowId);
  if (!row) return res.status(404).json({ error: 'Row not found' });
  if (rowTotals(row).meals > 0) {
    return res.status(400).json({ error: 'Row has meals recorded; cannot remove.' });
  }
  const before = snapshot(row);
  row.deleteOne();
  await sheet.save();
  await audit(req, 'delete', 'row', { id: row._id, label: `${monthLabel(sheet)} / ${row.name}` }, before, null);
  res.json({ ok: true });
});

router.post('/months/:id/close', async (req, res) => {
  const sheet = await findMonthSheet(req.params.id);
  if (!assertOpen(sheet, res)) return;
  sheet.status = 'closed';
  sheet.closedAt = new Date();
  await sheet.save();
  await audit(req, 'close', 'month', { id: sheet._id, label: monthLabel(sheet) }, { status: 'open' }, { status: sheet.status, closedAt: sheet.closedAt });
  res.json({ ok: true, sheet });
});

router.post('/months/:id/reopen', async (req, res) => {
  const sheet = await findMonthSheet(req.params.id);
  if (!sheet) return res.status(404).json({ error: 'Sheet not found' });
  const open = await MonthSheet.findOne({ status: 'open', _id: { $ne: sheet._id } });
  if (open) {
    return res.status(400).json({ error: `${monthLabel(open)} is open. Close it before reopening another month.` });
  }
  const before = { status: sheet.status, closedAt: sheet.closedAt };
  sheet.status = 'open';
  sheet.closedAt = undefined;
  await refreshEmployeeVisibility(sheet);
  await sheet.save();
  await audit(req, 'reopen', 'month', { id: sheet._id, label: monthLabel(sheet) }, before, { status: sheet.status });
  res.json({ ok: true, sheet });
});

// ---------- PDF ----------
router.get('/months/:id/pdf', async (req, res) => {
  const sheet = await findMonthSheet(req.params.id);
  if (!sheet) return res.status(404).json({ error: 'Sheet not found' });
  const filename = `Lunch_Bill_${MONTH_NAMES[sheet.month - 1]}_${sheet.year}.pdf`;
  res.setHeader('Content-Type', 'application/pdf');
  const disposition = req.query.download === '1' ? 'attachment' : 'inline';
  res.setHeader('Content-Disposition', `${disposition}; filename="${filename}"`);
  buildMonthPdf(sheet, res);
});

// ---------- Email ----------
router.post('/months/:id/send-emails', async (req, res) => {
  const sheet = await findMonthSheet(req.params.id);
  if (!sheet) return res.status(404).json({ error: 'Sheet not found' });
  try {
    const results = await sendMonthEmails(sheet);
    sheet.emailsSentAt = new Date();
    await sheet.save();
    await audit(req, 'send-emails', 'month', { id: sheet._id, label: monthLabel(sheet) }, null,
      { sent: results.filter((r) => r.status === 'sent').length, failed: results.filter((r) => r.status === 'failed').length, skipped: results.filter((r) => r.status === 'skipped').length });
    res.json({ ok: true, results });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = { router, MONTH_NAMES, monthLabel };
