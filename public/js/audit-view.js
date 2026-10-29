/* Shared, readable audit presentation. Also exported for isolated rendering checks. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory;
  else root.LunchBillAudit = factory({ t: (...args) => root.LunchBillI18n.t(...args) });
})(typeof window === 'object' ? window : this, function ({ t }) {
  const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
  const hiddenFields = new Set(['_id', '__v', 'key', 'createdAt', 'updatedAt', 'employee', 'passwordHash', 'sessionVersion']);
  const fields = { name: 'name', username: 'username', email: 'email', rate: 'mealRateLabel', active: 'active', role: 'role', status: 'statusLabel',
    date: 'bazarDate', items: 'bazarItemsLabel', rows: 'tabEmployees', meals: 'meals', count: 'meals', day: 'mealDay',
    year: 'yearLabel', month: 'monthLabel', closedAt: 'closedTime', permissions: 'permissions', passwordChanged: 'passwordChangedLabel',
    addedToSheet: 'addedToSheetLabel', sent: 'sentCount', failed: 'failedCount', skipped: 'skippedCount', reason: 'reasonLabel' };
  function label(key) { return fields[key] ? t(fields[key]) : key.replace(/([a-z])([A-Z])/g, '$1 $2'); }

  function mealChanges(log) {
    if (log.entity === 'meal') {
      const before = log.before || {}, after = log.after || {};
      return [{ name: after.name || before.name || '', rowId: log.context?.rowId,
        day: Number(log.context?.day || after.day || before.day), before: Number(before.count || 0), after: Number(after.count || 0) }];
    }
    if (log.entity !== 'guest') return [];
    const before = log.before?.meals || {}, after = log.after?.meals || {};
    return [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((day) => Number(before[day] || 0) !== Number(after[day] || 0))
      .map((day) => ({ name: t('guest'), rowId: 'guest', day: Number(day), before: Number(before[day] || 0), after: Number(after[day] || 0) }));
  }

  function mealDate(log, change) {
    if (log.context?.year && log.context?.month) return `${change.day} ${t('month' + log.context.month)} ${log.context.year}`;
    const month = (log.label || '').split(' / ')[0];
    return month ? `${month} · ${t('dayLabel', { day: change.day })}` : t('dayLabel', { day: change.day });
  }

  function renderMealChange(log, change) {
    return `<div class="meal-change-card"><div class="meal-change-person"><b>${esc(change.name || t('guest'))}</b><small>${esc(mealDate(log, change))}</small></div>
      <div class="meal-change-values"><div class="change-value change-before"><span>${t('before')}</span><strong>${change.before}</strong><small>${t('meals')}</small></div>
        <span class="change-arrow" aria-hidden="true">→</span><div class="change-value change-after"><span>${t('after')}</span><strong>${change.after}</strong><small>${t('meals')}</small></div></div></div>`;
  }

  function display(value, key) {
    if (value === null || value === undefined || value === '') return '—';
    if (typeof value === 'boolean') return t(value ? 'yesLabel' : 'noLabel');
    if (Array.isArray(value)) return value.map((item) => item && typeof item === 'object' && item.name
      ? item.name + (item.cost !== undefined ? ` · ${item.cost} ${t('tk')}` : item.rate !== undefined ? ` · ${item.rate} ${t('tk')}` : '')
      : display(item, key)).join('\n') || '—';
    if (typeof value === 'object') return Object.entries(value).filter(([field]) => !hiddenFields.has(field))
      .map(([field, item]) => `${key === 'meals' ? t('dayLabel', { day: field }) : label(field)}: ${display(item, field)}`).join('\n') || '—';
    if (key === 'status' && ['open', 'closed'].includes(value)) return t(value);
    if (key === 'role' && ['admin', 'staff', 'viewer'].includes(value)) return t({ admin: 'roleAdmin', staff: 'roleStaff', viewer: 'roleViewer' }[value]);
    return String(value);
  }

  function renderChanges(log) {
    const changes = mealChanges(log);
    const mealCards = changes.map((change) => renderMealChange(log, change)).join('');
    if (log.entity === 'meal') return mealCards;
    const before = log.before, after = log.after;
    if (before == null && after == null) return '<span class="audit-empty-change">—</span>';
    const keys = Array.isArray(before) || Array.isArray(after) ? ['rows'] : [...new Set([...Object.keys(before || {}), ...Object.keys(after || {})])];
    const rows = keys.filter((key) => !hiddenFields.has(key) && !(log.entity === 'guest' && key === 'meals'))
      .map((key) => ({ key, before: Array.isArray(before) ? before : before?.[key], after: Array.isArray(after) ? after : after?.[key] }))
      .filter((row) => JSON.stringify(row.before) !== JSON.stringify(row.after));
    const table = rows.length ? `<div class="change-fields"><div class="change-fields-heading"><span>${t('fieldLabel')}</span><span>${t('before')}</span><span>${t('after')}</span></div>
      ${rows.map((row) => `<div class="change-field-row"><b>${esc(label(row.key))}</b><span class="field-before">${esc(display(row.before, row.key))}</span><span class="field-after">${esc(display(row.after, row.key))}</span></div>`).join('')}</div>` : '';
    if (log.entity === 'guest') return mealCards + table || `<span class="hint">${t('noValueChange')}</span>`;
    return `<details class="audit-change-details"><summary>${t('changes')}${rows.length ? ` (${rows.length})` : ''}</summary>${table || `<p class="hint">${t('noValueChange')}</p>`}</details>`;
  }
  return { mealChanges, mealDate, renderChanges, renderMealChange };
});
