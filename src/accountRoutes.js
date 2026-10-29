const { randomUUID } = require('crypto');
const { User, Role, AuditLog } = require('./models');
const { createRouter } = require('./router');
const { audit, snapshot } = require('./audit');
const { PERMISSIONS, BUILTIN_ROLES, hashPassword, verifyPassword, publicUser, getRole,
  requireAuth, requirePermission, requireAdmin } = require('./auth');

const router = createRouter();
const attempts = new Map();
const attemptCleanup = setInterval(() => {
  for (const [key, value] of attempts) if (value.until < Date.now()) attempts.delete(key);
}, 60_000);
attemptCleanup.unref();
const normalizeUsername = (value) => typeof value === 'string' ? value.trim().toLowerCase() : '';

router.post('/login', async (req, res) => {
  const username = normalizeUsername(req.body?.username);
  const password = req.body?.password;
  if (!username || typeof password !== 'string' || !password.length) {
    return res.status(401).json({ error: 'Wrong username or password' });
  }
  const key = `${req.ip}:${username}`;
  let attempt = attempts.get(key);
  if (!attempt || attempt.until < Date.now()) attempt = { count: 0, until: Date.now() + 60_000 };
  attempts.set(key, attempt);
  if (attempt.count >= 20) return res.status(429).json({ error: 'Too many login attempts. Try again in a minute.' });
  attempt.count++;

  let principal, user;
  if (username === normalizeUsername(process.env.ADMIN_USERNAME) && process.env.ADMIN_PASSWORD && password === process.env.ADMIN_PASSWORD) {
    principal = { kind: 'env-admin', username: process.env.ADMIN_USERNAME };
    user = { username: principal.username, name: principal.username, role: 'admin', active: true };
  } else if (username !== normalizeUsername(process.env.ADMIN_USERNAME)) {
    const record = await User.findOne({ username }).select('+passwordHash');
    if (record?.active && await verifyPassword(password, record.passwordHash)) {
      principal = { id: String(record._id), version: record.sessionVersion };
      user = publicUser(record);
    }
  }
  const role = user && await getRole(user.role);
  if (!role) return res.status(401).json({ error: 'Wrong username or password' });
  await new Promise((resolve, reject) => req.session.regenerate((err) => err ? reject(err) : resolve()));
  req.session.user = principal;
  req.session.cookie.maxAge = req.body.rememberMe === true ? 30 * 24 * 60 * 60 * 1000 : null;
  req.user = { ...user, permissions: role.permissions, roleName: role.name };
  await audit(req, 'login', 'session', { label: user.username });
  await new Promise((resolve, reject) => req.session.save((err) => err ? reject(err) : resolve()));
  attempts.delete(key);
  res.json({ ok: true, user: req.user });
});

router.use(requireAuth);
router.get('/me', (req, res) => res.json({ user: req.user }));
router.post('/logout', async (req, res) => {
  await audit(req, 'logout', 'session', { label: req.user.username });
  await new Promise((resolve, reject) => req.session.destroy((err) => err ? reject(err) : resolve()));
  res.clearCookie('connect.sid', { path: '/', httpOnly: true, sameSite: 'lax' });
  res.json({ ok: true });
});

router.get('/audit-logs', requirePermission('audit.view'), async (req, res) => {
  const filter = {};
  for (const field of ['action', 'entity']) if (typeof req.query[field] === 'string' && req.query[field]) filter[field] = req.query[field];
  if (typeof req.query.username === 'string' && req.query.username.trim()) filter['actor.username'] = req.query.username.trim();
  for (const field of ['from', 'to']) {
    if (!req.query[field]) continue;
    if (typeof req.query[field] !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(req.query[field])) return res.status(400).json({ error: 'Invalid report date.' });
    const calendarDate = new Date(`${req.query[field]}T00:00:00Z`);
    if (!Number.isFinite(calendarDate.getTime()) || calendarDate.toISOString().slice(0, 10) !== req.query[field]) return res.status(400).json({ error: 'Invalid report date.' });
    const date = new Date(`${req.query[field]}T${field === 'from' ? '00:00:00.000' : '23:59:59.999'}+06:00`);
    if (!Number.isFinite(date.getTime())) return res.status(400).json({ error: 'Invalid report date.' });
    filter.createdAt ||= {};
    filter.createdAt[field === 'from' ? '$gte' : '$lte'] = date;
  }
  if (req.query.from && req.query.to && req.query.from > req.query.to) return res.status(400).json({ error: 'Start date must be before end date.' });
  const rawPage = req.query.page === undefined ? 1 : Number(req.query.page);
  if (!Number.isSafeInteger(rawPage) || rawPage < 1 || rawPage > 1_000_000) return res.status(400).json({ error: 'Invalid report page.' });
  const page = rawPage;
  const limit = 30;
  const [logs, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1, _id: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    AuditLog.countDocuments(filter),
  ]);
  res.json({ logs, total, page, pages: Math.ceil(total / limit) });
});

router.use('/users', requireAdmin);
router.use('/roles', requireAdmin);
router.get('/roles', async (req, res) => res.json({ roles: [...BUILTIN_ROLES, ...await Role.find().sort({ name: 1 }).lean()], permissions: PERMISSIONS }));

function roleInput(body) {
  if (typeof body?.name !== 'string' || !body.name.trim()) return null;
  if (!Array.isArray(body.permissions) || body.permissions.some((p) => !PERMISSIONS.includes(p))) return null;
  return { name: body.name.trim(), permissions: [...new Set(body.permissions)] };
}
router.post('/roles', async (req, res) => {
  const input = roleInput(req.body);
  if (!input) return res.status(400).json({ error: 'Enter a role name and valid permissions.' });
  const role = await Role.create({ ...input, key: randomUUID() });
  await audit(req, 'create', 'role', { id: role._id, label: role.name }, null, role);
  res.json(role);
});
router.put('/roles/:key', async (req, res) => {
  const role = await Role.findOne({ key: req.params.key });
  if (!role) return res.status(404).json({ error: 'Custom role not found. Built-in roles cannot be changed.' });
  const input = roleInput(req.body);
  if (!input) return res.status(400).json({ error: 'Enter a role name and valid permissions.' });
  const before = snapshot(role);
  Object.assign(role, input);
  await role.save();
  await audit(req, 'update', 'role', { id: role._id, label: role.name }, before, role);
  res.json(role);
});
router.delete('/roles/:key', async (req, res) => {
  const role = await Role.findOne({ key: req.params.key });
  if (!role) return res.status(404).json({ error: 'Custom role not found. Built-in roles cannot be changed.' });
  if (await User.exists({ role: role.key })) return res.status(400).json({ error: 'This role is assigned to users. Change their roles first.' });
  await role.deleteOne();
  await audit(req, 'delete', 'role', { id: role._id, label: role.name }, role, null);
  res.json({ ok: true });
});

router.get('/users', async (req, res) => res.json((await User.find().sort({ createdAt: 1 })).map(publicUser)));
async function userInput(body, creating) {
  const username = normalizeUsername(body?.username);
  if (typeof body?.name !== 'string' || !body.name.trim() || !username) return { error: 'Name and username are required.' };
  if (username === normalizeUsername(process.env.ADMIN_USERNAME)) return { error: 'This username is reserved for the existing admin.' };
  if (!await getRole(typeof body.role === 'string' ? body.role : '')) return { error: 'Choose a valid role.' };
  if ((creating || body.password !== undefined) && (typeof body.password !== 'string' || !body.password.length)) return { error: 'Password is required.' };
  const input = { name: body.name.trim(), username, role: body.role, active: body.active !== false };
  if (body.password !== undefined) input.passwordHash = await hashPassword(body.password);
  return { input };
}
router.post('/users', async (req, res) => {
  const { input, error } = await userInput(req.body, true);
  if (error) return res.status(400).json({ error });
  const user = await User.create(input);
  await audit(req, 'create', 'user', { id: user._id, label: user.username }, null, publicUser(user));
  res.json(publicUser(user));
});
router.put('/users/:id', async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  const { input, error } = await userInput(req.body, false);
  if (error) return res.status(400).json({ error });
  if (String(req.user._id) === String(user._id) && (!input.active || input.role !== 'admin')) return res.status(400).json({ error: 'You cannot disable or demote your own admin account.' });
  const before = publicUser(user);
  Object.assign(user, input);
  if (input.passwordHash || !input.active) user.sessionVersion++;
  await user.save();
  await audit(req, 'update', 'user', { id: user._id, label: user.username }, before, { ...publicUser(user), passwordChanged: !!input.passwordHash });
  res.json(publicUser(user));
});
router.delete('/users/:id', async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found.' });
  if (String(req.user._id) === String(user._id)) return res.status(400).json({ error: 'You cannot delete your own admin account.' });
  await user.deleteOne();
  await audit(req, 'delete', 'user', { id: user._id, label: user.username }, publicUser(user), null);
  res.json({ ok: true });
});

module.exports = { accountRouter: router };
