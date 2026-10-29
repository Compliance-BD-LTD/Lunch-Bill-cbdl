const { test } = require('node:test');
const assert = require('node:assert/strict');
const createAuditView = require('../public/js/audit-view');
const view = createAuditView({ t: (key, values = {}) => key === 'dayLabel' ? `Day ${values.day}` : key });

test('existing meal logs show employee, meal date and both counts without raw JSON', () => {
  const html = view.renderChanges({ entity: 'meal', label: 'October 2026 / Md. Raihan Khan / 22',
    before: { name: 'Md. Raihan Khan', day: 22, count: 1 }, after: { name: 'Md. Raihan Khan', day: 22, count: 0 } });
  assert.match(html, /Md\. Raihan Khan/);
  assert.match(html, /October 2026 · Day 22/);
  assert.match(html, /change-before[\s\S]*<strong>1<\/strong>/);
  assert.match(html, /change-after[\s\S]*<strong>0<\/strong>/);
  assert.ok(!html.includes('<pre>'));
  assert.ok(!html.includes('"count":'));
});

test('guest history identifies only changed days and keeps rate changes readable', () => {
  const log = { entity: 'guest', context: { year: 2026, month: 10 },
    before: { rate: 30, meals: { 1: 1, 2: 3 } }, after: { rate: 40, meals: { 1: 1, 2: 0, 3: 2 } } };
  const changes = view.mealChanges(log);
  assert.deepEqual(changes.map(({ day, before, after }) => ({ day, before, after })), [{ day: 2, before: 3, after: 0 }, { day: 3, before: 0, after: 2 }]);
  const html = view.renderChanges(log);
  assert.match(html, /mealRateLabel/);
  assert.match(html, /30/); assert.match(html, /40/);
  assert.ok(!html.includes('"meals"'));
});

test('readable bazar and user comparisons escape names and hide database fields', () => {
  const bazar = view.renderChanges({ entity: 'bazar', before: { _id: 'private-id', items: [{ name: '<img src=x onerror=alert(1)>', cost: 10 }] },
    after: { _id: 'private-id', items: [{ name: 'Rice', cost: 20 }] } });
  assert.ok(!bazar.includes('<img'));
  assert.match(bazar, /&lt;img/); assert.match(bazar, /Rice · 20/);
  assert.ok(!bazar.includes('private-id'));
  const user = view.renderChanges({ entity: 'user', before: { name: 'Naim', active: true }, after: { name: 'Naim', active: false, passwordChanged: true } });
  assert.match(user, /active/); assert.match(user, /noLabel/); assert.match(user, /passwordChangedLabel/);
  assert.ok(!user.includes('<pre>'));
});
