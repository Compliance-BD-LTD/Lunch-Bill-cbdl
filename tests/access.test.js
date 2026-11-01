const { test } = require('node:test');
const assert = require('node:assert/strict');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

test('role access, account lifecycle, session cookies and audit reports', async (t) => {
  // Deliberately bypass connectDB and never use MONGODB_URI or production accounts.
  process.env.ADMIN_USERNAME = 'test-admin';
  process.env.ADMIN_PASSWORD = 'test-admin-password';
  process.env.SESSION_SECRET = 'isolated-integration-test-secret';
  process.env.MAIL_DRY_RUN = '1';
  const memory = await MongoMemoryServer.create();
  let server;
  try {
    await mongoose.connect(memory.getUri('isolated-access-tests'));
    const { User, Role, AuditLog, Employee, MonthSheet, sheetTotals } = require('../src/models');
    await User.init();
    const { createApp } = require('../server');
    server = createApp().listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const base = `http://127.0.0.1:${server.address().port}/api`;
    const client = () => ({ cookie: '' });
    const admin = client(), staff = client(), viewer = client();
    async function request(jar, path, method = 'GET', body, status = 200) {
      const response = await fetch(base + path, { method, headers: {
        'Content-Type': 'application/json', ...(jar.cookie ? { Cookie: jar.cookie } : {}),
      }, body: body === undefined ? undefined : JSON.stringify(body) });
      const data = await response.json();
      const setCookie = response.headers.get('set-cookie') || '';
      if (setCookie) jar.cookie = setCookie.split(';')[0];
      assert.equal(response.status, status, `${method} ${path}: ${JSON.stringify(data)}`);
      return { data, setCookie };
    }
    const login = (jar, username, password, rememberMe = false, status = 200) => request(jar, '/login', 'POST', { username, password, rememberMe }, status);
    let staffUser, viewerUser, customRole, sheet, employee;

    await t.test('no users or custom roles are automatically created; anonymous access is blocked', async () => {
      assert.equal(await User.countDocuments(), 0);
      assert.equal(await Role.countDocuments(), 0);
      await request(client(), '/employees', 'GET', undefined, 401);
      await request(client(), '/users', 'GET', undefined, 401);
      await login(client(), 'test-admin', 'wrong', false, 401);
      await request(client(), '/login', 'POST', { username: { $ne: '' }, password: '1' }, 401);
      const { setCookie } = await login(admin, 'test-admin', 'test-admin-password');
      assert.ok(!/expires=|max-age=/i.test(setCookie), 'unchecked Remember me uses a session cookie');
      assert.match(setCookie, /HttpOnly/i);
      assert.match(setCookie, /SameSite=Lax/i);
      assert.equal((await request(admin, '/me')).data.user.role, 'admin');
    });

    await t.test('admin can create accounts with simple passwords and custom roles without leaking secrets', async () => {
      customRole = (await request(admin, '/roles', 'POST', { name: 'Bazar only', permissions: ['bazar.write'] })).data;
      staffUser = (await request(admin, '/users', 'POST', { name: 'Test staff', username: 'STAFF-ONE', password: '1', role: 'staff' })).data;
      viewerUser = (await request(admin, '/users', 'POST', { name: 'Test viewer', username: 'viewer-one', password: ' ', role: 'viewer' })).data;
      assert.equal(staffUser.username, 'staff-one');
      assert.ok(!JSON.stringify(staffUser).includes('password'));
      const record = await User.findById(staffUser._id).select('+passwordHash');
      assert.notEqual(record.passwordHash, '1');
      assert.match(record.passwordHash, /^[a-f0-9]{32}:[a-f0-9]{128}$/);
      await request(admin, '/users', 'POST', { name: 'Empty', username: 'empty', password: '', role: 'staff' }, 400);
      await request(admin, '/users', 'POST', { name: 'Duplicate', username: 'staff-one', password: '1', role: 'staff' }, 409);
      await request(admin, '/users', 'POST', { name: 'Reserved', username: 'TEST-ADMIN', password: '1', role: 'admin' }, 400);
      await request(admin, '/roles', 'POST', { name: 'Invalid', permissions: ['users.manage'] }, 400);
      const { setCookie } = await login(staff, 'STAFF-ONE', '1', true);
      const expiry = new Date(/Expires=([^;]+)/i.exec(setCookie)[1]).getTime();
      assert.ok(Math.abs(expiry - Date.now() - 30 * 86400_000) < 5000);
      const oldCookie = staff.cookie;
      await login(staff, 'staff-one', '1', true);
      assert.notEqual(staff.cookie, oldCookie, 'login rotates the session id');
      await login(viewer, 'viewer-one', ' ');
    });

    await t.test('staff and viewer cannot bypass account, role, month or employee permissions', async () => {
      for (const jar of [staff, viewer]) {
        await request(jar, '/users', 'GET', undefined, 403);
        await request(jar, '/roles', 'POST', { name: 'Escalated', permissions: [] }, 403);
        await request(jar, '/audit-logs', 'GET', undefined, 403);
        await request(jar, '/employees', 'POST', { name: 'Denied' }, 403);
        await request(jar, '/months', 'POST', { year: 2026, month: 10 }, 403);
      }
      employee = (await request(admin, '/employees', 'POST', { name: 'Test employee', email: '', rate: 30 })).data;
      sheet = (await request(admin, '/months', 'POST', { year: 2026, month: 10 })).data;
      for (const suffix of ['close', 'reopen', 'sync-rows', 'send-emails']) await request(staff, `/months/${sheet._id}/${suffix}`, 'POST', {}, 403);
      await request(staff, `/months/${sheet._id}/guest`, 'PUT', { day: 1, count: 1, rate: 1 }, 403);
      await request(viewer, `/months/${sheet._id}/meal`, 'PUT', { rowId: sheet.rows[0]._id, day: 1, count: 1 }, 403);
      await request(viewer, `/months/${sheet._id}/bazar`, 'POST', {}, 403);
      assert.equal((await request(viewer, '/months')).data.length, 1);
    });

    await t.test('meal, guest and bazar changes keep attributable before/after records', async () => {
      const path = `/months/${sheet._id}`;
      for (const count of [1, 3, 0]) await request(staff, path + '/meal', 'PUT', { rowId: sheet.rows[0]._id, day: 2, count });
      await request(staff, path + '/guest', 'PUT', { day: 2, count: 2 });
      const entry = (await request(staff, path + '/bazar', 'POST', { date: '2026-10-02', items: [{ name: 'Rice', cost: 50 }] })).data.entry;
      await request(staff, path + '/bazar', 'POST', { entryId: entry._id, date: entry.date, items: [{ name: 'Rice', cost: 75 }] });
      await request(staff, path + '/bazar/' + entry._id, 'DELETE');
      const meals = await AuditLog.find({ entity: 'meal' }).sort({ createdAt: 1, _id: 1 }).lean();
      assert.deepEqual(meals.map((log) => log.action), ['create', 'update', 'delete']);
      assert.deepEqual(meals.map((log) => log.before.count), [0, 1, 3]);
      assert.deepEqual(meals.map((log) => log.after.count), [1, 3, 0]);
      assert.ok(meals.every((log) => log.actor.username === 'staff-one' && log.actor.name === 'Test staff'));
      const bazar = await AuditLog.find({ entity: 'bazar' }).sort({ createdAt: 1, _id: 1 }).lean();
      assert.deepEqual(bazar.map((log) => log.action), ['create', 'update', 'delete']);
      assert.equal(bazar[1].before.items[0].cost, 50);
      assert.equal(bazar[2].before.items[0].cost, 75);
      assert.equal(bazar[2].after, null);
      const guest = await AuditLog.findOne({ entity: 'guest' }).lean();
      assert.equal(guest.after.meals['2'], 2);
      assert.equal(meals[0].context.rowId, sheet.rows[0]._id);
      assert.equal(meals[0].context.month, 10);
      assert.equal(meals[0].context.day, 2);
    });

    await t.test('sheet meal history is admin-only, including for a custom role with legacy audit permission', async () => {
      await request(staff, `/months/${sheet._id}/meal-changes`, 'GET', undefined, 403);
      await request(viewer, `/months/${sheet._id}/meal-changes`, 'GET', undefined, 403);
      await request(client(), `/months/${sheet._id}/meal-changes`, 'GET', undefined, 401);
      const legacy = await AuditLog.create({ entity: 'meal', entityId: sheet._id, action: 'update', label: 'October 2026 / Test employee / 3',
        actor: { name: 'Former staff', username: 'former-staff', role: 'staff' }, before: { name: 'Test employee', day: 3, count: 1 }, after: { name: 'Test employee', day: 3, count: 2 } });
      const report = (await request(admin, `/months/${sheet._id}/meal-changes`)).data;
      assert.equal(report.logs.length, 5);
      assert.equal(report.sheetId, sheet._id);
      assert.ok(report.logs.some((log) => log._id === String(legacy._id)));
      assert.ok(report.logs.every((log) => log.entityId === sheet._id));
      const role = await Role.create({ key: 'legacy-auditor', name: 'Legacy auditor', permissions: ['audit.view'] });
      await request(admin, '/users/' + viewerUser._id, 'PUT', { ...viewerUser, role: role.key });
      await request(viewer, '/audit-logs', 'GET', undefined, 403);
      await request(viewer, `/months/${sheet._id}/meal-changes`, 'GET', undefined, 403);
      await request(admin, '/users/' + viewerUser._id, 'PUT', viewerUser);
      await role.deleteOne();
      await legacy.deleteOne();
    });

    await t.test('role changes take effect immediately and assigned custom roles cannot be deleted', async () => {
      staffUser = (await request(admin, '/users/' + staffUser._id, 'PUT', { ...staffUser, role: customRole.key })).data;
      await request(staff, `/months/${sheet._id}/meal`, 'PUT', { rowId: sheet.rows[0]._id, day: 2, count: 1 }, 403);
      await request(staff, `/months/${sheet._id}/bazar`, 'POST', { date: '2026-10-03', items: [{ name: 'Oil', cost: 25 }] });
      await request(admin, '/roles/' + customRole.key, 'DELETE', undefined, 400);
      await request(admin, '/roles/' + customRole.key, 'PUT', { name: 'Read only now', permissions: [] });
      await request(staff, `/months/${sheet._id}/bazar`, 'POST', {}, 403);
      staffUser = (await request(admin, '/users/' + staffUser._id, 'PUT', { ...staffUser, role: 'staff' })).data;
      await request(admin, '/roles/' + customRole.key, 'DELETE');
      const monthRole = (await request(admin, '/roles', 'POST', { name: 'Months only', permissions: ['months.manage'] })).data;
      await request(admin, '/users/' + viewerUser._id, 'PUT', { ...viewerUser, role: monthRole.key });
      await request(viewer, `/months/${sheet._id}/guest`, 'PUT', { rate: 35 });
      await request(viewer, `/months/${sheet._id}/guest`, 'PUT', { day: 2, count: 5 }, 403);
      await request(viewer, `/months/${sheet._id}/guest`, 'PUT', { day: 2, count: 5, rate: 35 }, 403);
      await request(admin, '/users/' + viewerUser._id, 'PUT', viewerUser);
      await request(admin, '/roles/' + monthRole.key, 'DELETE');
    });

    await t.test('reset, disable, delete and logout revoke sessions; logs survive deleted users', async () => {
      await request(admin, '/users/' + staffUser._id, 'PUT', { ...staffUser, password: '2' });
      await request(staff, '/me', 'GET', undefined, 401);
      await login(staff, 'staff-one', '1', false, 401);
      await login(staff, 'staff-one', '2');
      staffUser = (await request(admin, '/users/' + staffUser._id, 'PUT', { ...staffUser, active: false })).data;
      await request(staff, '/me', 'GET', undefined, 401);
      await login(staff, 'staff-one', '2', false, 401);
      await request(admin, '/users/' + staffUser._id, 'PUT', { ...staffUser, active: true });
      await login(staff, 'staff-one', '2');
      const beforeLogout = client(); beforeLogout.cookie = staff.cookie;
      const { setCookie } = await request(staff, '/logout', 'POST', {});
      assert.match(setCookie, /Expires=Thu, 01 Jan 1970/i);
      await request(beforeLogout, '/me', 'GET', undefined, 401);
      await login(staff, 'staff-one', '2');
      await request(admin, '/users/' + staffUser._id, 'DELETE');
      await request(staff, '/me', 'GET', undefined, 401);
      assert.equal(await AuditLog.countDocuments({ 'actor.username': 'staff-one', entity: 'meal' }), 3);
      const logs = JSON.stringify(await AuditLog.find().lean());
      assert.ok(!logs.includes('passwordHash'));
      assert.ok(!logs.includes('test-admin-password'));
      assert.ok(!logs.includes('sessionVersion'));
    });

    await t.test('employee, row and month actions are logged; closed months reject staff writes', async () => {
      await request(admin, '/employees/' + employee._id, 'PUT', { name: 'Renamed employee', rate: 40 });
      const extra = (await request(admin, '/employees', 'POST', { name: 'Extra worker' })).data;
      const updated = (await request(admin, `/months/${sheet._id}`)).data;
      const row = updated.rows.find((r) => r.employee === extra._id);
      await request(admin, `/months/${sheet._id}/rows/${row._id}`, 'DELETE');
      await request(admin, `/months/${sheet._id}/sync-rows`, 'POST', {});
      await request(admin, '/employees/' + extra._id, 'DELETE');
      await request(admin, `/months/${sheet._id}/close`, 'POST', {});
      await login(viewer, 'viewer-one', ' ');
      await request(admin, `/months/${sheet._id}/meal`, 'PUT', { rowId: sheet.rows[0]._id, day: 2, count: 1 }, 400);
      await request(admin, `/months/${sheet._id}/reopen`, 'POST', {});
      assert.equal(await AuditLog.countDocuments({ action: 'close' }), 1);
      assert.equal(await AuditLog.countDocuments({ action: 'reopen' }), 1);
      assert.equal(await AuditLog.countDocuments({ action: 'delete', entity: 'row' }), 1);
    });

    await t.test('reports filter, paginate and honor Dhaka date boundaries', async () => {
      const filtered = (await request(admin, '/audit-logs?username=staff-one&entity=meal&action=update')).data;
      assert.equal(filtered.total, 1); assert.equal(filtered.logs[0].after.count, 3);
      const first = (await request(admin, '/audit-logs')).data;
      assert.equal(first.logs.length, 30); assert.ok(first.pages > 1);
      const second = (await request(admin, '/audit-logs?page=2')).data;
      assert.ok(second.logs.every((log) => !first.logs.some((other) => other._id === log._id)));
      await AuditLog.create([
        { actor: { username: 'boundary-test' }, action: 'update', entity: 'month', createdAt: new Date('2026-10-28T18:00:00Z') },
        { actor: { username: 'boundary-test' }, action: 'update', entity: 'month', createdAt: new Date('2026-10-29T18:00:00Z') },
      ]);
      const boundary = (await request(admin, '/audit-logs?username=boundary-test&from=2026-10-29&to=2026-10-29')).data;
      assert.equal(boundary.total, 1);
      assert.equal(boundary.logs[0].createdAt, '2026-10-28T18:00:00.000Z');
      await request(admin, '/audit-logs?from=invalid', 'GET', undefined, 400);
      await request(admin, '/audit-logs?from=2026-02-30', 'GET', undefined, 400);
      await request(admin, '/audit-logs?from=2026-10-30&to=2026-10-29', 'GET', undefined, 400);
      await request(admin, '/audit-logs?page=Infinity', 'GET', undefined, 400);
    });

    await t.test('removed employees disappear immediately without losing meals or changing closed history', async () => {
      const path = `/months/${sheet._id}`;
      const worker = (await request(admin, '/employees', 'POST', { name: 'Removed worker', rate: 40 })).data;
      const current = (await request(admin, '/months/current')).data;
      const row = current.rows.find((item) => item.employee === worker._id);
      await request(admin, path + '/meal', 'PUT', { rowId: row._id, day: 4, count: 3 });
      const totalsBefore = (await request(admin, '/months')).data.find((item) => item._id === sheet._id).totals;
      const history = await MonthSheet.create({ year: 2026, month: 9, status: 'closed',
        rows: [{ employee: worker._id, name: worker.name, rate: 40, meals: { 4: 2 } }] });

      await request(admin, '/employees/' + worker._id, 'PUT', { active: false });
      for (const endpoint of ['/months/current', path]) {
        const visible = (await request(admin, endpoint)).data;
        assert.ok(!visible.rows.some((item) => item.employee === worker._id));
      }
      const report = (await request(admin, '/months')).data.find((item) => item._id === sheet._id);
      assert.equal(report.workers, current.rows.length - 1);
      assert.equal(report.totals.grandMeals, totalsBefore.grandMeals - 3);
      assert.equal(report.totals.grandAmount, totalsBefore.grandAmount - 120);
      const stored = await MonthSheet.findById(sheet._id);
      assert.equal(stored.rows.id(row._id).meals.get('4'), 3);
      assert.equal(stored.rows.id(row._id).hidden, true);
      assert.equal(sheetTotals(stored).grandAmount, report.totals.grandAmount);
      await request(admin, path + '/meal', 'PUT', { rowId: row._id, day: 4, count: 9 }, 404);
      const emails = (await request(admin, path + '/send-emails', 'POST', {})).data.results;
      assert.ok(!emails.some((item) => item.name === worker.name));
      const synced = (await request(admin, path + '/sync-rows', 'POST', {})).data.sheet;
      assert.ok(!synced.rows.some((item) => item.employee === worker._id));
      const old = (await request(admin, '/months/' + history._id)).data;
      assert.equal(old.rows[0].meals['4'], 2);

      await request(admin, '/employees/' + worker._id, 'PUT', { active: true });
      const restored = (await request(admin, '/months/current')).data.rows.filter((item) => item.employee === worker._id);
      assert.equal(restored.length, 1);
      assert.equal(restored[0]._id, row._id);
      assert.equal(restored[0].meals['4'], 3);
      await request(admin, '/employees/' + worker._id, 'DELETE');
      assert.ok(!(await request(admin, '/months/current')).data.rows.some((item) => item.employee === worker._id));
    });

    await t.test('previously inactive employees are hidden on read and remain hidden after closing', async () => {
      const worker = (await request(admin, '/employees', 'POST', { name: 'Legacy inactive worker' })).data;
      // Simulate the old implementation, which only changed Employee.active.
      await Employee.updateOne({ _id: worker._id }, { $set: { active: false } });
      const path = `/months/${sheet._id}`;
      assert.ok(!(await request(admin, path)).data.rows.some((item) => item.employee === worker._id));
      const closed = (await request(admin, path + '/close', 'POST', {})).data.sheet;
      assert.ok(!closed.rows.some((item) => item.employee === worker._id));
      await request(admin, '/employees/' + worker._id, 'PUT', { active: true });
      assert.ok(!(await request(admin, path)).data.rows.some((item) => item.employee === worker._id));
      const reopened = (await request(admin, path + '/reopen', 'POST', {})).data.sheet;
      assert.ok(reopened.rows.some((item) => item.employee === worker._id));
    });
  } finally {
    if (server) await new Promise((resolve, reject) => server.close((err) => err ? reject(err) : resolve()));
    await mongoose.disconnect();
    await memory.stop();
  }
});
