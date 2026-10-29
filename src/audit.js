const { AuditLog } = require('./models');

function snapshot(value) {
  return value == null ? null : JSON.parse(JSON.stringify(value));
}

async function audit(req, action, entity, target, before, after) {
  const user = req?.user || { username: 'system', name: 'Monthly automation', role: 'system' };
  await AuditLog.create({
    actor: { id: user._id ? String(user._id) : undefined, username: user.username, name: user.name, role: user.role },
    action, entity, entityId: target?.id ? String(target.id) : undefined,
    label: target?.label || '', context: target?.context, before: snapshot(before), after: snapshot(after),
  });
}

module.exports = { audit, snapshot };
