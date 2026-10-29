const { randomBytes, scrypt: scryptCallback, timingSafeEqual } = require('crypto');
const { promisify } = require('util');
const { User, Role } = require('./models');
const scrypt = promisify(scryptCallback);

const PERMISSIONS = ['meals.write', 'bazar.write', 'employees.manage', 'months.manage', 'emails.send', 'audit.view'];
const BUILTIN_ROLES = [
  { key: 'admin', name: 'Admin', permissions: PERMISSIONS, builtin: true },
  { key: 'staff', name: 'Staff', permissions: ['meals.write', 'bazar.write'], builtin: true },
  { key: 'viewer', name: 'Viewer', permissions: [], builtin: true },
];

async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await scrypt(password, salt, 64);
  return `${salt}:${key.toString('hex')}`;
}

async function verifyPassword(password, encoded) {
  const [salt, hex] = (encoded || '').split(':');
  if (!salt || !hex) return false;
  const key = await scrypt(password, salt, 64);
  const expected = Buffer.from(hex, 'hex');
  return key.length === expected.length && timingSafeEqual(key, expected);
}

function publicUser(user) {
  return { _id: user._id, name: user.name, username: user.username, role: user.role, active: user.active };
}

async function getRole(key) {
  return BUILTIN_ROLES.find((role) => role.key === key) || await Role.findOne({ key }).lean();
}

async function requireAuth(req, res, next) {
  const principal = req.session?.user;
  let user;
  if (principal?.kind === 'env-admin' && principal.username === process.env.ADMIN_USERNAME) {
    user = { username: principal.username, name: principal.username, role: 'admin', active: true };
  } else if (principal?.id) {
    const record = await User.findById(principal.id);
    if (record?.active && record.sessionVersion === principal.version) user = publicUser(record);
  }
  if (!user) return res.status(401).json({ error: 'Not logged in' });
  const role = await getRole(user.role);
  if (!role) return res.status(401).json({ error: 'Not logged in' });
  req.user = { ...user, permissions: role.permissions, roleName: role.name };
  next();
}

function requirePermission(...permissions) {
  return (req, res, next) => {
    if (req.user.role === 'admin' || permissions.every((permission) => req.user.permissions.includes(permission))) return next();
    res.status(403).json({ error: 'You do not have permission for this action.' });
  };
}

function requireAdmin(req, res, next) {
  if (req.user.role === 'admin') return next();
  res.status(403).json({ error: 'Only admins can manage users and roles.' });
}

module.exports = { PERMISSIONS, BUILTIN_ROLES, hashPassword, verifyPassword, publicUser, getRole, requireAuth, requirePermission, requireAdmin };
