/* Lunch Bill — Compliance BD Ltd. */
'use strict';

const { t, getLanguage, translateError } = window.LunchBillI18n;

const state = {
  user: null,
  employees: [],
  sheet: null,        // sheet currently displayed on the Sheet tab
  readonly: false,    // true when viewing a closed/history sheet
  openSheetId: null,  // id of the currently open month (if any)
  dayDate: null,      // yyyy-mm-dd for Day Entry tab
};

// ---------------- helpers ----------------
const $ = (s) => document.querySelector(s);
function can(permission) { return state.user?.role === 'admin' || !!state.user?.permissions?.includes(permission); }
function applyPermissions(root = document) {
  root.querySelectorAll('[data-permission]').forEach((el) => { el.hidden = !can(el.dataset.permission); });
}

function toast(msg, isError) {
  const el = document.createElement('div');
  el.className = 'toast' + (isError ? ' error' : '');
  el.textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), isError ? 5000 : 2500);
}

async function api(path, opts = {}) {
  let res;
  try {
    res = await fetch('/api' + path, {
      headers: { 'Content-Type': 'application/json' },
      ...opts,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
  } catch (_) {
    throw new Error(t('networkError'));
  }
  if (res.status === 401) {
    location.href = '/login.html';
    throw new Error(t('notLoggedIn'));
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(translateError(data.error || 'Request failed'));
  return data;
}

function tk(n) { return (n || 0).toLocaleString('en-IN') + ' ' + t('tk'); }
function monthLabel(s) { return t('month' + s.month) + ' ' + s.year; }
function daysInMonth(s) { return new Date(s.year, s.month, 0).getDate(); }
function isFriday(s, d) { return new Date(s.year, s.month - 1, d).getDay() === 5; }
function formatDate(value, withTime = false) {
  const date = value instanceof Date ? value : new Date(value);
  const base = `${date.getDate()} ${t('month' + (date.getMonth() + 1))} ${date.getFullYear()}`;
  if (!withTime) return base;
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${base}, ${hours}:${minutes}`;
}
function localDateValue(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function mealsOf(row) { return row.meals || {}; }
function rowMeals(row) {
  let t = 0;
  for (const k in mealsOf(row)) t += mealsOf(row)[k] || 0;
  return t;
}

function bazarEntryTotal(entry) {
  return (entry.items || []).reduce((total, item) => total + (Number(item.cost) || 0), 0);
}

function totalBazarCost(s) {
  return (s.bazarEntries || []).reduce((total, entry) => total + bazarEntryTotal(entry), 0);
}

function showModal(html) {
  $('#modal').className = 'modal';
  $('#modal').innerHTML = html;
  $('#modalBackdrop').hidden = false;
}
function closeModal() { $('#modalBackdrop').hidden = true; }
$('#modalBackdrop').addEventListener('click', (e) => {
  if (e.target === $('#modalBackdrop')) closeModal();
});

// ---------------- tabs ----------------
$('#tabs').addEventListener('click', (e) => {
  const btn = e.target.closest('.tab');
  if (!btn) return;
  document.querySelectorAll('.tab').forEach((t) => t.classList.toggle('active', t === btn));
  document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
  $('#tab-' + btn.dataset.tab).classList.add('active');
  if (btn.dataset.tab === 'day') renderDay();
  if (btn.dataset.tab === 'employees') renderEmployees();
  if (btn.dataset.tab === 'history') renderHistory();
  if (btn.dataset.tab === 'users') window.LunchBillAdmin?.renderUsers();
  if (btn.dataset.tab === 'audit') window.LunchBillAdmin?.renderAudit();
});

$('#logoutBtn').addEventListener('click', async () => {
  await api('/logout', { method: 'POST' });
  location.href = '/login.html';
});

// ---------------- sheet tab ----------------
async function loadCurrent() {
  const sheet = await api('/months/current');
  state.openSheetId = sheet ? sheet._id : null;
  state.sheet = sheet;
  state.readonly = false;
  renderSheet();
}

function renderSheetToolbar() {
  const s = state.sheet;
  const bar = $('#sheetToolbar');
  if (!s) { bar.innerHTML = ''; return; }
  const totals = computeTotals(s);
  const isOpen = s.status === 'open';
  bar.innerHTML = `
    <span class="chip ${isOpen ? 'open' : 'closed'}"><b>${monthLabel(s)}</b> — ${isOpen ? t('open') : t('closed')}</span>
    <span class="chip">${t('meals')}: <b>${totals.grandMeals}</b></span>
    <span class="chip">${t('total')}: <b>${tk(totals.grandAmount)}</b></span>
    <span class="chip">${t('guest')}: <b>${totals.guestMeals}</b> (${tk(totals.guestAmount)})</span>
    <span class="spacer"></span>
    ${state.readonly && state.openSheetId !== s._id ? `<button class="btn" id="backCurrentBtn">← ${t('currentMonth')}</button>` : ''}
    <button class="btn" id="pdfBtn">${t('pdf')}</button>
    <button class="btn" id="downloadBtn">${t('download')}</button>
    <button class="btn" id="mailBtn">${t('sendEmails')}</button>
    ${isOpen
      ? `<button class="btn" id="guestRateBtn">${t('guestRate')}: ${s.guest.rate} ${t('tk')}</button>
         <button class="btn btn-danger" id="closeBtn">${t('closeMonth')}</button>`
      : `<button class="btn" id="reopenBtn">${t('reopen')}</button>`}
  `;
  bar.querySelector('.spacer').insertAdjacentHTML(
    'beforebegin',
    `<span class="chip bazar-total-chip">${t('totalBazar')}: <b>${tk(totalBazarCost(s))}</b></span>`
  );
  $('#downloadBtn').insertAdjacentHTML(
    'afterend',
    `<button class="btn btn-bazar" id="bazarBtn">${isOpen ? t('addBazar') : t('viewBazar')}</button>`
  );
  $('#pdfBtn').onclick = () => window.open('/api/months/' + s._id + '/pdf', '_blank');
  $('#downloadBtn').onclick = () => { location.href = '/api/months/' + s._id + '/pdf?download=1'; };
  $('#bazarBtn').onclick = () => openBazarModal(s);
  $('#mailBtn').onclick = () => confirmSendEmails(s);
  const back = $('#backCurrentBtn');
  if (back) back.onclick = () => loadCurrent();
  const closeBtn = $('#closeBtn');
  if (closeBtn) closeBtn.onclick = () => confirmCloseMonth(s);
  const reopenBtn = $('#reopenBtn');
  if (reopenBtn) reopenBtn.onclick = async () => {
    try {
      await api('/months/' + s._id + '/reopen', { method: 'POST' });
      toast(t('monthReopened', { month: monthLabel(s) }));
      await loadCurrent();
    } catch (e) { toast(e.message, true); }
  };
  const grBtn = $('#guestRateBtn');
  if (grBtn) grBtn.onclick = () => {
    showModal(`
      <h3>${t('guestMealRate')}</h3>
      <div class="row"><input type="number" id="mGuestRate" class="big-num" value="${s.guest.rate}" min="0"></div>
      <div class="modal-actions">
        <button class="btn" onclick="closeModal()">${t('cancel')}</button>
        <button class="btn btn-primary" id="mGuestSave">${t('save')}</button>
      </div>`);
    $('#mGuestSave').onclick = async () => {
      try {
        await api('/months/' + s._id + '/guest', { method: 'PUT', body: { rate: Number($('#mGuestRate').value) } });
        s.guest.rate = Number($('#mGuestRate').value);
        closeModal(); renderSheet(); toast(t('guestRateUpdated'));
      } catch (e) { toast(e.message, true); }
    };
  };
  for (const id of ['closeBtn', 'reopenBtn', 'guestRateBtn']) {
    const button = document.getElementById(id);
    if (button) button.hidden = !can('months.manage');
  }
  $('#mailBtn').hidden = !can('emails.send');
  if (state.user?.role === 'admin') {
    const button = document.createElement('button');
    button.className = 'btn'; button.textContent = t('sheetMealChanges');
    button.onclick = () => $('#sheetMealChanges').scrollIntoView({ behavior: 'smooth', block: 'start' });
    bar.appendChild(button);
  }
}

// ---------------- daily bazar ----------------
function bazarDateRange(s) {
  const month = String(s.month).padStart(2, '0');
  return {
    min: `${s.year}-${month}-01`,
    max: `${s.year}-${month}-${String(daysInMonth(s)).padStart(2, '0')}`,
  };
}

function defaultBazarDate(s) {
  const today = localDateValue();
  const range = bazarDateRange(s);
  return today >= range.min && today <= range.max ? today : range.min;
}

function bazarItemRow(item = {}) {
  return `
    <div class="bazar-input-row">
      <input type="text" class="bazar-item-name" maxlength="120" placeholder="${t('itemNamePlaceholder')}" value="${esc(item.name || '')}" required>
      <input type="number" class="bazar-item-cost" min="0" step="0.01" inputmode="decimal" placeholder="${t('cost')}" value="${item.cost ?? ''}" required>
      <button type="button" class="btn btn-danger btn-sm" data-bazar-act="remove-item" title="${t('removeItem')}">&times;</button>
    </div>`;
}

function formatBazarDate(value) {
  const date = new Date(value + 'T12:00:00');
  return `${t('weekday' + date.getDay())}, ${formatDate(date)}`;
}

function openBazarModal(s, editingId = null) {
  const editable = s.status === 'open' && can('bazar.write');
  const entries = [...(s.bazarEntries || [])].sort((a, b) => b.date.localeCompare(a.date));
  const editing = editingId ? entries.find((entry) => entry._id === editingId) : null;
  const range = bazarDateRange(s);
  const formDate = editing ? editing.date : defaultBazarDate(s);
  const inputItems = editing ? editing.items : [{}];
  const entryCards = entries.map((entry) => `
    <div class="bazar-entry" data-id="${entry._id}">
      <div class="bazar-entry-head">
        <div><b>${formatBazarDate(entry.date)}</b><span>${t('itemCount', { count: entry.items.length })}</span></div>
        <strong>${tk(bazarEntryTotal(entry))}</strong>
      </div>
      <div class="bazar-saved-items">
        ${entry.items.map((item) => `<div><span>${esc(item.name)}</span><b>${tk(item.cost)}</b></div>`).join('')}
      </div>
      ${editable ? `<div class="bazar-entry-actions">
        <button type="button" class="btn btn-sm" data-bazar-act="edit">${t('edit')}</button>
        <button type="button" class="btn btn-sm btn-danger" data-bazar-act="delete">${t('delete')}</button>
      </div>` : ''}
    </div>`).join('') || `<p class="bazar-empty">${t('noBazar')}</p>`;

  showModal(`
    <div class="bazar-modal-title">
      <div><h3>${editable ? (editing ? t('editBazar') : t('addBazar')) : t('bazarDetails')}</h3><small>${monthLabel(s)}</small></div>
      <div class="bazar-grand-total"><span>${t('totalBazarCost')}</span><b>${tk(totalBazarCost(s))}</b></div>
    </div>
    ${editable ? `
      <form id="bazarForm" class="bazar-form">
        <label>${t('bazarDate')}<input type="date" id="bazarDate" min="${range.min}" max="${range.max}" value="${formDate}" required></label>
        <div id="bazarInputRows">${inputItems.map(bazarItemRow).join('')}</div>
        <button type="button" class="btn btn-sm" id="addBazarItemBtn">${t('addAnotherItem')}</button>
        <div class="bazar-form-total">${t('thisDateTotal')}: <b id="bazarFormTotal">${tk(editing ? bazarEntryTotal(editing) : 0)}</b></div>
        <div class="modal-actions">
          ${editing ? `<button type="button" class="btn" id="cancelBazarEdit">${t('cancelEdit')}</button>` : ''}
          <button type="button" class="btn" onclick="closeModal()">${t('close')}</button>
          <button type="submit" class="btn btn-primary">${editing ? t('updateBazar') : t('saveBazar')}</button>
        </div>
      </form>` : `<div class="modal-actions"><button type="button" class="btn" onclick="closeModal()">${t('close')}</button></div>`}
    <div class="bazar-history-title">${t('dateWiseBazar')}</div>
    <div class="bazar-entries">${entryCards}</div>
  `);
  $('#modal').classList.add('bazar-modal');

  $('.bazar-entries').onclick = async (event) => {
    const btn = event.target.closest('[data-bazar-act]');
    if (!btn) return;
    const entryId = btn.closest('.bazar-entry').dataset.id;
    if (btn.dataset.bazarAct === 'edit') return openBazarModal(s, entryId);
    if (btn.dataset.bazarAct === 'delete') {
      const entry = entries.find((candidate) => candidate._id === entryId);
      if (!confirm(t('deleteBazarConfirm', { date: formatBazarDate(entry.date) }))) return;
      try {
        const result = await api(`/months/${s._id}/bazar/${entryId}`, { method: 'DELETE' });
        s.bazarEntries = result.bazarEntries;
        renderSheetToolbar();
        openBazarModal(s);
        toast(t('bazarDeleted'));
      } catch (error) { toast(error.message, true); }
    }
  };

  if (!editable) return;
  const rows = $('#bazarInputRows');
  const updateFormTotal = () => {
    const total = [...rows.querySelectorAll('.bazar-item-cost')]
      .reduce((sum, input) => sum + (Number(input.value) || 0), 0);
    $('#bazarFormTotal').textContent = tk(total);
  };
  $('#addBazarItemBtn').onclick = () => {
    rows.insertAdjacentHTML('beforeend', bazarItemRow());
    rows.lastElementChild.querySelector('.bazar-item-name').focus();
  };
  rows.addEventListener('input', updateFormTotal);
  rows.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-bazar-act="remove-item"]');
    if (!btn) return;
    if (rows.children.length === 1) {
      btn.closest('.bazar-input-row').querySelectorAll('input').forEach((input) => { input.value = ''; });
    } else {
      btn.closest('.bazar-input-row').remove();
    }
    updateFormTotal();
  });
  const cancelEdit = $('#cancelBazarEdit');
  if (cancelEdit) cancelEdit.onclick = () => openBazarModal(s);
  $('#bazarForm').onsubmit = async (event) => {
    event.preventDefault();
    const items = [...rows.querySelectorAll('.bazar-input-row')].map((row) => {
      const costValue = row.querySelector('.bazar-item-cost').value;
      return {
        name: row.querySelector('.bazar-item-name').value.trim(),
        cost: costValue === '' ? null : Number(costValue),
      };
    });
    if (items.some((item) => !item.name || item.cost === null || !Number.isFinite(item.cost) || item.cost < 0)) {
      return toast(t('invalidBazarRow'), true);
    }
    const submit = event.submitter;
    submit.disabled = true;
    try {
      const result = await api(`/months/${s._id}/bazar`, {
        method: 'POST',
        body: { entryId: editing ? editing._id : undefined, date: $('#bazarDate').value, items },
      });
      s.bazarEntries = result.bazarEntries;
      renderSheetToolbar();
      openBazarModal(s);
      toast(editing ? t('bazarUpdated') : t('bazarSaved'));
    } catch (error) {
      submit.disabled = false;
      toast(error.message, true);
    }
  };
}

function computeTotals(s) {
  let meals = 0, amount = 0;
  for (const r of s.rows) { const m = rowMeals(r); meals += m; amount += m * r.rate; }
  let guestMeals = 0;
  for (const k in (s.guest.meals || {})) guestMeals += s.guest.meals[k] || 0;
  const guestAmount = guestMeals * s.guest.rate;
  return { meals, amount, guestMeals, guestAmount, grandMeals: meals + guestMeals, grandAmount: amount + guestAmount };
}

function renderSheet() {
  const s = state.sheet;
  renderSheetToolbar();
  if (!s) {
    window.LunchBillAdmin?.refreshSheetChanges(null);
    $('#sheetWrap').hidden = true;
    $('#sheetHint').hidden = true;
    $('#noMonth').hidden = false;
    setupNewMonthForm();
    $('.new-month-form').hidden = !can('months.manage');
    return;
  }
  $('#noMonth').hidden = true;
  $('#sheetWrap').hidden = false;
  $('#sheetHint').hidden = s.status !== 'open' || !can('meals.write');

  const n = daysInMonth(s);
  const today = new Date();
  const todayDay = today.getFullYear() === s.year && today.getMonth() + 1 === s.month ? today.getDate() : 0;
  const editable = s.status === 'open' && can('meals.write');

  let html = `<thead><tr><th class="col-sl">${t('serial')}</th><th class="col-name">${t('employeeName')}</th>`;
  for (let d = 1; d <= n; d++) {
    const dow = t('weekdayShort' + new Date(s.year, s.month - 1, d).getDay());
    html += `<th class="${isFriday(s, d) ? 'fri' : ''}${d === todayDay ? ' today-col' : ''}">${d}<span class="dow">${dow}</span></th>`;
  }
  html += `<th>${t('meal')}</th><th>${t('amount')}</th></tr></thead><tbody>`;

  s.rows.forEach((row, i) => {
    html += `<tr data-row="${row._id}"><td class="col-sl">${i + 1}</td>
      <td class="col-name">${esc(row.name)} <span class="rate">(${row.rate})</span></td>`;
    for (let d = 1; d <= n; d++) {
      const v = mealsOf(row)[d] || '';
      html += `<td class="day-cell${isFriday(s, d) ? ' fri' : ''}${d === todayDay ? ' today-col' : ''}" data-day="${d}" data-row="${row._id}"><span class="meal-count">${v}</span></td>`;
    }
    const m = rowMeals(row);
    html += `<td class="num row-meals">${m || ''}</td><td class="num row-amount">${m ? m * row.rate : ''}</td></tr>`;
  });

  // guest row
  html += `<tr class="guest-row" data-row="guest"><td class="col-sl">—</td>
    <td class="col-name">${t('guest')} <span class="rate">(${s.guest.rate})</span></td>`;
  for (let d = 1; d <= n; d++) {
    const v = (s.guest.meals || {})[d] || '';
    html += `<td class="day-cell${isFriday(s, d) ? ' fri' : ''}${d === todayDay ? ' today-col' : ''}" data-day="${d}" data-row="guest"><span class="meal-count">${v}</span></td>`;
  }
  const gm = rowMeals({ meals: s.guest.meals });
  html += `<td class="num row-meals">${gm || ''}</td><td class="num row-amount">${gm ? gm * s.guest.rate : ''}</td></tr>`;

  // total row
  const totals = computeTotals(s);
  html += `<tr class="total-row"><td class="col-sl"></td><td class="col-name">${t('total')} =</td>`;
  for (let d = 1; d <= n; d++) {
    let sum = 0;
    for (const r of s.rows) sum += mealsOf(r)[d] || 0;
    sum += (s.guest.meals || {})[d] || 0;
    html += `<td class="day-total" data-day="${d}">${sum || ''}</td>`;
  }
  html += `<td class="grand-meals">${totals.grandMeals}</td><td class="grand-amount">${totals.grandAmount}</td></tr></tbody>`;

  const table = $('#sheetTable');
  table.innerHTML = html;
  table.classList.toggle('readonly', !editable);
  if (editable) attachCellHandlers(table);
  window.LunchBillAdmin?.refreshSheetChanges(s);
  scrollToToday();
}

// bring today's column into view (right after the sticky Sl+Name columns)
function scrollToToday() {
  requestAnimationFrame(() => {
    const table = $('#sheetTable');
    const todayTh = table.querySelector('thead th.today-col');
    if (!todayTh) return;
    const wrap = $('#sheetWrap');
    const stickyW = table.querySelector('th.col-sl').offsetWidth + table.querySelector('th.col-name').offsetWidth;
    wrap.scrollLeft = Math.max(0, todayTh.offsetLeft - stickyW - 8);
  });
}

function esc(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// tap = toggle 1/0 (guest: +1) ; double-tap / long-press = enter number
function attachCellHandlers(table) {
  if (table.dataset.handlersAttached) return;
  table.dataset.handlersAttached = '1';
  const canEdit = () => state.sheet?.status === 'open' && can('meals.write');
  let pressTimer = null;
  let longPressed = false;
  let lastTap = { key: '', time: 0 };

  table.addEventListener('pointerdown', (e) => {
    const cell = e.target.closest('td.day-cell');
    if (!cell || !canEdit()) return;
    longPressed = false;
    pressTimer = setTimeout(() => {
      longPressed = true;
      openCountModal(cell);
    }, 500);
  });
  table.addEventListener('pointerup', () => clearTimeout(pressTimer));
  table.addEventListener('pointerleave', () => clearTimeout(pressTimer), true);
  table.addEventListener('pointercancel', () => clearTimeout(pressTimer));

  table.addEventListener('click', (e) => {
    const cell = e.target.closest('td.day-cell');
    if (!cell || longPressed || !canEdit()) return;
    const key = cell.dataset.row + ':' + cell.dataset.day;
    const now = Date.now();
    if (lastTap.key === key && now - lastTap.time < 350) {
      lastTap = { key: '', time: 0 };
      openCountModal(cell);
      return;
    }
    lastTap = { key, time: now };
    const isGuest = cell.dataset.row === 'guest';
    const cur = cellMealCount(cell);
    const next = isGuest ? cur + 1 : cur ? 0 : 1;
    saveCell(cell, next);
  });

  table.addEventListener('contextmenu', (e) => {
    const cell = e.target.closest('td.day-cell');
    if (!cell || !canEdit()) return;
    e.preventDefault();
    openCountModal(cell);
  });
}

function openCountModal(cell) {
  if (!can('meals.write') || state.sheet?.status !== 'open') return;
  const s = state.sheet;
  const day = cell.dataset.day;
  const isGuest = cell.dataset.row === 'guest';
  const row = isGuest ? null : s.rows.find((r) => r._id === cell.dataset.row);
  const name = isGuest ? t('guest') : row.name;
  const cur = cellMealCount(cell);
  showModal(`
    <h3>${t('dayNumber', { name: esc(name), day })}</h3>
    <div class="row"><input type="number" id="mCount" class="big-num" value="${cur}" min="0" max="20"></div>
    <div class="modal-actions">
      <button class="btn btn-danger" id="mClear">${t('clear')}</button>
      <button class="btn" onclick="closeModal()">${t('cancel')}</button>
      <button class="btn btn-primary" id="mSave">${t('save')}</button>
    </div>`);
  const input = $('#mCount');
  input.focus(); input.select();
  const save = (val) => { closeModal(); saveCell(cell, Math.max(0, Math.floor(Number(val) || 0))); };
  $('#mSave').onclick = () => save(input.value);
  $('#mClear').onclick = () => save(0);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(input.value); });
}

function cellMealCount(cell) {
  const row = cell.dataset.row === 'guest' ? state.sheet.guest : state.sheet.rows.find((item) => item._id === cell.dataset.row);
  return Number(mealsOf(row)[cell.dataset.day]) || 0;
}

async function saveCell(cell, count) {
  if (!can('meals.write') || state.sheet?.status !== 'open') return;
  const s = state.sheet;
  const day = Number(cell.dataset.day);
  const isGuest = cell.dataset.row === 'guest';
  try {
    if (isGuest) {
      await api('/months/' + s._id + '/guest', { method: 'PUT', body: { day, count } });
      if (!s.guest.meals) s.guest.meals = {};
      if (count === 0) delete s.guest.meals[day]; else s.guest.meals[day] = count;
    } else {
      await api('/months/' + s._id + '/meal', { method: 'PUT', body: { rowId: cell.dataset.row, day, count } });
      const row = s.rows.find((r) => r._id === cell.dataset.row);
      if (!row.meals) row.meals = {};
      if (count === 0) delete row.meals[day]; else row.meals[day] = count;
    }
    updateSheetCells(cell, isGuest);
    window.LunchBillAdmin?.refreshSheetChanges(s);
  } catch (e) {
    toast(e.message, true);
  }
}

// in-place DOM update so the table doesn't re-render (keeps scroll position)
function updateSheetCells(cell, isGuest) {
  const s = state.sheet;
  const day = Number(cell.dataset.day);
  const tr = cell.closest('tr');
  const row = isGuest ? { meals: s.guest.meals, rate: s.guest.rate } : s.rows.find((r) => r._id === cell.dataset.row);
  cell.innerHTML = `<span class="meal-count">${mealsOf(row)[day] || ''}</span>`;
  const m = rowMeals(row);
  tr.querySelector('.row-meals').textContent = m || '';
  tr.querySelector('.row-amount').textContent = m ? m * row.rate : '';
  // column + grand totals
  let colSum = 0;
  for (const r of s.rows) colSum += mealsOf(r)[day] || 0;
  colSum += (s.guest.meals || {})[day] || 0;
  const table = $('#sheetTable');
  table.querySelector(`.day-total[data-day="${day}"]`).textContent = colSum || '';
  const totals = computeTotals(s);
  table.querySelector('.grand-meals').textContent = totals.grandMeals;
  table.querySelector('.grand-amount').textContent = totals.grandAmount;
  renderSheetToolbar();
}

// ---------------- new month ----------------
function setupNewMonthForm() {
  const mSel = $('#newMonthSel');
  const ySel = $('#newYearSel');
  const now = new Date();
  if (!mSel.options.length) {
    for (let month = 1; month <= 12; month++) mSel.add(new Option(t('month' + month), month));
    for (let y = now.getFullYear() - 1; y <= now.getFullYear() + 1; y++) ySel.add(new Option(y, y));
    mSel.value = now.getMonth() + 1;
    ySel.value = now.getFullYear();
  } else {
    [...mSel.options].forEach((option) => { option.textContent = t('month' + option.value); });
  }
  $('#startMonthBtn').onclick = async () => {
    try {
      await api('/months', { method: 'POST', body: { year: Number(ySel.value), month: Number(mSel.value) } });
      toast(t('newMonthStarted'));
      await loadCurrent();
    } catch (e) { toast(e.message, true); }
  };
}

// ---------------- close month / emails ----------------
function confirmCloseMonth(s) {
  const totals = computeTotals(s);
  showModal(`
    <h3>${t('closeMonthQuestion', { month: monthLabel(s) })}</h3>
    <p>${t('closeMonthSummary', { meals: `<b>${totals.grandMeals}</b>`, amount: `<b>${tk(totals.grandAmount)}</b>`, guestMeals: totals.guestMeals })}</p>
    <p>${t('closeMonthHelp')}</p>
    <div class="modal-actions">
      <button class="btn" onclick="closeModal()">${t('cancel')}</button>
      <button class="btn btn-primary" id="mCloseGo">${t('closeMonth')}</button>
    </div>`);
  $('#mCloseGo').onclick = async () => {
    try {
      await api('/months/' + s._id + '/close', { method: 'POST' });
      closeModal();
      toast(t('monthClosed', { month: monthLabel(s) }));
      await loadCurrent();
    } catch (e) { toast(e.message, true); }
  };
}

function confirmSendEmails(s) {
  const withMail = s.rows.filter((r) => r.email).length;
  const withoutMail = s.rows.length - withMail;
  showModal(`
    <h3>${t('sendBillsTitle', { month: monthLabel(s) })}</h3>
    <p>${t('sendBillsHelp')}</p>
    <p>${t('workersHaveEmail', { count: `<b>${withMail}</b>` })}${withoutMail ? t('workersNoEmail', { count: `<b>${withoutMail}</b>` }) : ''}</p>
    ${s.emailsSentAt ? `<p>${t('alreadySent', { date: formatDate(s.emailsSentAt, true) })}</p>` : ''}
    <div class="modal-actions">
      <button class="btn" onclick="closeModal()">${t('cancel')}</button>
      <button class="btn btn-primary" id="mMailGo" ${withMail ? '' : 'disabled'}>${t('sendEmailCount', { count: withMail })}</button>
    </div>`);
  $('#mMailGo').onclick = async () => {
    const btn = $('#mMailGo');
    btn.disabled = true; btn.textContent = t('sending');
    try {
      const { results } = await api('/months/' + s._id + '/send-emails', { method: 'POST' });
      const rows = results.map((r) => {
        const cls = r.status === 'sent' ? 'ok' : r.status === 'failed' ? 'fail' : 'skip';
        const icon = r.status === 'sent' ? '✔' : r.status === 'failed' ? '✖' : '−';
        const detail = r.detail === 'no email address'
          ? t('noEmail')
          : r.detail && getLanguage() === 'bn' ? t('emailSendFailed') : r.detail;
        return `<div class="${cls}">${icon} ${esc(r.name)} ${r.email ? '&lt;' + esc(r.email) + '&gt;' : ''} ${detail ? '— ' + esc(detail) : ''}</div>`;
      }).join('');
      const sent = results.filter((r) => r.status === 'sent').length;
      showModal(`
        <h3>${t('emailResult')}</h3>
        <p>${t('emailResultSummary', { sent: `<b>${sent}</b>`, failed: results.filter((r) => r.status === 'failed').length, skipped: results.filter((r) => r.status === 'skipped').length })}</p>
        <div class="mail-result">${rows}</div>
        <div class="modal-actions"><button class="btn btn-primary" onclick="closeModal()">${t('done')}</button></div>`);
      s.emailsSentAt = new Date().toISOString();
    } catch (e) {
      closeModal();
      toast(e.message, true);
    }
  };
}

// ---------------- day entry tab ----------------
function defaultDayDate() {
  const s = state.sheet && state.sheet.status === 'open' ? state.sheet : null;
  const today = new Date();
  if (s && today.getFullYear() === s.year && today.getMonth() + 1 === s.month) {
    return today.toISOString().slice(0, 10);
  }
  if (s) return `${s.year}-${String(s.month).padStart(2, '0')}-01`;
  return today.toISOString().slice(0, 10);
}

async function renderDay() {
  // day entry always works on the OPEN month
  if (!state.openSheetId) {
    $('#dayList').innerHTML = `<div class="card center-card"><h2>${t('noOpenMonth')}</h2><p>${t('startMonthFirst')}</p></div>`;
    $('#dayInfo').textContent = '';
    return;
  }
  let s = state.sheet;
  if (!s || s._id !== state.openSheetId) s = await api('/months/' + state.openSheetId);
  if (!state.dayDate) state.dayDate = defaultDayDate();

  const picker = $('#dayPicker');
  picker.min = `${s.year}-${String(s.month).padStart(2, '0')}-01`;
  picker.max = `${s.year}-${String(s.month).padStart(2, '0')}-${String(daysInMonth(s)).padStart(2, '0')}`;
  if (state.dayDate < picker.min || state.dayDate > picker.max) state.dayDate = picker.min;
  picker.value = state.dayDate;

  const day = Number(state.dayDate.slice(8, 10));
  const dateObj = new Date(s.year, s.month - 1, day);
  const dayName = t('weekday' + dateObj.getDay());
  let marked = 0;
  for (const r of s.rows) if (mealsOf(r)[day]) marked++;
  $('#dayInfo').innerHTML = `${dayName}${dateObj.getDay() === 5 ? ' 🕌' : ''} — ${t('marked', { marked: `<b>${marked}</b>`, total: s.rows.length })}`;

  const list = $('#dayList');
  let html = '';

  // guest counter first
  const gv = (s.guest.meals || {})[day] || 0;
  html += `
    <div class="day-item guest-item" data-row="guest">
      <div class="who"><div class="nm">👤 ${t('guest')}</div><div class="sub">${t('ratePerMeal', { rate: s.guest.rate })} — ${t('notLinked')}</div></div>
      <div class="counter">
        <button data-act="minus" title="${t('decreaseMeal')}">−</button>
        <span class="cnt">${gv}</span>
        <button data-act="plus" title="${t('increaseMeal')}">＋</button>
      </div>
    </div>`;

  for (const r of s.rows) {
    const v = mealsOf(r)[day] || 0;
    html += `
      <div class="day-item${v ? ' has-meal' : ''}" data-row="${r._id}">
        <div class="who"><div class="nm">${esc(r.name)}</div><div class="sub">${t('ratePerMeal', { rate: r.rate })}</div></div>
        <div class="counter">
          <button data-act="minus" title="${t('decreaseMeal')}" ${v ? '' : 'disabled'}>−</button>
          <span class="cnt">${v}</span>
          <button data-act="plus" title="${t('increaseMeal')}">＋</button>
        </div>
      </div>`;
  }
  list.innerHTML = html;
  list.querySelectorAll('.counter button').forEach((button) => { if (!can('meals.write')) button.disabled = true; });

  list.onclick = async (e) => {
    if (!can('meals.write')) return;
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const item = btn.closest('.day-item');
    const rowId = item.dataset.row;
    const cnt = item.querySelector('.cnt');
    const cur = Number(cnt.textContent) || 0;
    const next = btn.dataset.act === 'plus' ? cur + 1 : Math.max(0, cur - 1);
    if (next === cur) return;
    try {
      if (rowId === 'guest') {
        await api('/months/' + s._id + '/guest', { method: 'PUT', body: { day, count: next } });
        if (!s.guest.meals) s.guest.meals = {};
        if (next === 0) delete s.guest.meals[day]; else s.guest.meals[day] = next;
      } else {
        await api('/months/' + s._id + '/meal', { method: 'PUT', body: { rowId, day, count: next } });
        const row = s.rows.find((r) => r._id === rowId);
        if (!row.meals) row.meals = {};
        if (next === 0) delete row.meals[day]; else row.meals[day] = next;
      }
      cnt.textContent = next;
      item.classList.toggle('has-meal', next > 0 && rowId !== 'guest');
      const minus = item.querySelector('[data-act="minus"]');
      minus.disabled = rowId !== 'guest' && next === 0;
      if (state.sheet && state.sheet._id === s._id) renderSheetToolbar();
      if (state.sheet && state.sheet._id === s._id) window.LunchBillAdmin?.refreshSheetChanges(s);
      let marked2 = 0;
      for (const r of s.rows) if (mealsOf(r)[day]) marked2++;
      $('#dayInfo').innerHTML = `${dayName}${dateObj.getDay() === 5 ? ' 🕌' : ''} — ${t('marked', { marked: `<b>${marked2}</b>`, total: s.rows.length })}`;
    } catch (ex) {
      toast(ex.message, true);
    }
  };
}

$('#dayPicker').addEventListener('change', (e) => { state.dayDate = e.target.value; renderDay(); });
$('#dayPrev').addEventListener('click', () => shiftDay(-1));
$('#dayNext').addEventListener('click', () => shiftDay(1));
function shiftDay(delta) {
  const p = $('#dayPicker');
  const d = new Date(state.dayDate + 'T12:00:00');
  d.setDate(d.getDate() + delta);
  const v = d.toISOString().slice(0, 10);
  if (v < p.min || v > p.max) return;
  state.dayDate = v;
  renderDay();
}

// ---------------- employees tab ----------------
async function renderEmployees() {
  state.employees = await api('/employees');
  const showInactive = $('#showInactive').checked;
  const list = state.employees.filter((e) => showInactive || e.active);
  $('#empCount').innerHTML = t('activeEmployees', { count: `<b>${state.employees.filter((e) => e.active).length}</b>` });
  $('#empList').innerHTML = list.map((e) => `
    <div class="emp-item${e.active ? '' : ' inactive'}" data-id="${e._id}">
      <div class="who">
        <div class="nm">${esc(e.name)}</div>
        <div class="sub">${t('ratePerMeal', { rate: e.rate })} ${e.email ? '· 📧 ' + esc(e.email) : `· <i>${t('noEmail')}</i>`}${e.active ? '' : ` · ${t('inactive')}`}</div>
      </div>
      <div class="actions" ${can('employees.manage') ? '' : 'hidden'}>
        <button class="btn btn-sm" data-act="edit" title="${t('edit')}">✏️</button>
        ${e.active
          ? `<button class="btn btn-sm btn-danger" data-act="off" title="${t('deactivate')}">🚫</button>`
          : `<button class="btn btn-sm" data-act="on" title="${t('reactivate')}">↩️</button>`}
      </div>
    </div>`).join('') || `<div class="card center-card"><p>${t('noEmployees')}</p></div>`;

  $('#empList').onclick = (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const id = btn.closest('.emp-item').dataset.id;
    const emp = state.employees.find((x) => x._id === id);
    if (btn.dataset.act === 'edit') return editEmployeeModal(emp);
    toggleEmployee(emp, btn.dataset.act === 'on');
  };
}

async function toggleEmployee(emp, active) {
  try {
    await api('/employees/' + emp._id, { method: 'PUT', body: { active } });
    toast(t(active ? 'employeeReactivated' : 'employeeDeactivated', { name: emp.name }));
    await renderEmployees();
    if (state.sheet && state.sheet._id === state.openSheetId) await loadCurrent();
  } catch (e) { toast(e.message, true); }
}

function editEmployeeModal(emp) {
  showModal(`
    <h3>${t('editEmployeeTitle')}</h3>
    <div class="row"><input type="text" id="mEmpName" value="${esc(emp.name)}" placeholder="${t('name')}"></div>
    <div class="row"><input type="email" id="mEmpEmail" value="${esc(emp.email || '')}" placeholder="${t('email')}"></div>
    <div class="row"><input type="number" id="mEmpRate" value="${emp.rate}" min="0" placeholder="${t('ratePlaceholder')}"></div>
    <div class="modal-actions">
      <button class="btn" onclick="closeModal()">${t('cancel')}</button>
      <button class="btn btn-primary" id="mEmpSave">${t('save')}</button>
    </div>`);
  $('#mEmpSave').onclick = async () => {
    try {
      await api('/employees/' + emp._id, {
        method: 'PUT',
        body: {
          name: $('#mEmpName').value.trim(),
          email: $('#mEmpEmail').value.trim(),
          rate: Number($('#mEmpRate').value) || 0,
        },
      });
      closeModal();
      toast(t('employeeSaved'));
      renderEmployees();
      if (state.sheet && state.sheet._id === state.openSheetId) loadCurrent();
    } catch (e) { toast(e.message, true); }
  };
}

$('#empForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  let rate = $('#empRate').value;
  if (rate === 'custom') {
    rate = prompt(t('customRatePrompt'), '30');
    if (rate === null) return;
  }
  try {
    const emp = await api('/employees', {
      method: 'POST',
      body: { name: $('#empName').value, email: $('#empEmail').value, rate: Number(rate) || 30 },
    });
    $('#empName').value = ''; $('#empEmail').value = ''; $('#empRate').value = '30';
    toast(emp.addedToSheet ? t('employeeAddedSheet', { name: emp.name }) : t('employeeAddedNoMonth'));
    renderEmployees();
    if (emp.addedToSheet) await loadCurrent();
  } catch (ex) { toast(ex.message, true); }
});

$('#showInactive').addEventListener('change', renderEmployees);

$('#syncRowsBtn').addEventListener('click', async () => {
  if (!state.openSheetId) return toast(t('noOpenMonthShort'), true);
  try {
    const res = await api('/months/' + state.openSheetId + '/sync-rows', { method: 'POST' });
    toast(res.added ? t('employeesSynced', { count: res.added }) : t('employeesAlreadySynced'));
    if (res.added) loadCurrent();
  } catch (e) { toast(e.message, true); }
});

// ---------------- history tab ----------------
async function renderHistory() {
  const months = await api('/months');
  $('#historyList').innerHTML = months.map((m) => `
    <div class="history-item" data-id="${m._id}">
      <span class="label">${monthLabel(m)}</span>
      <span class="chip ${m.status === 'open' ? 'open' : 'closed'}">${m.status === 'open' ? t('open') : t('closed')}</span>
      <span class="stats">
        ${m.workers} ${t('workers')} · ${m.totals.grandMeals} ${t('meals')} · <b>${tk(m.totals.grandAmount)}</b>
        · ${t('guest')}: ${m.totals.guestMeals}
        · ${t('bazar')}: <b>${tk(m.bazarTotal)}</b>
        ${m.emailsSentAt ? ` · 📧 ${t('sentOn')} ${formatDate(m.emailsSentAt)}` : ''}
      </span>
      <span class="actions">
        <button class="btn btn-sm" data-act="view">${t('view')}</button>
        <button class="btn btn-sm" data-act="pdf">${t('pdf')}</button>
        <button class="btn btn-sm" data-act="download">${t('download')}</button>
        ${can('emails.send') ? `<button class="btn btn-sm" data-act="mail">${t('emails')}</button>` : ''}
      </span>
    </div>`).join('') || `<div class="card center-card"><p>${t('noMonths')}</p></div>`;

  $('#historyList').onclick = async (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const id = btn.closest('.history-item').dataset.id;
    if (btn.dataset.act === 'pdf') return window.open('/api/months/' + id + '/pdf', '_blank');
    if (btn.dataset.act === 'download') {
      location.href = '/api/months/' + id + '/pdf?download=1';
      return;
    }
    const sheet = await api('/months/' + id);
    if (btn.dataset.act === 'mail') return confirmSendEmails(sheet);
    // view
    state.sheet = sheet;
    state.readonly = sheet.status !== 'open';
    renderSheet();
    document.querySelector('.tab[data-tab="sheet"]').click();
  };
}

window.addEventListener('languagechange', () => {
  if (!state.user) return;
  renderSheet();
  const activeTab = document.querySelector('.tab.active')?.dataset.tab;
  if (activeTab === 'day') renderDay();
  if (activeTab === 'employees') renderEmployees();
  if (activeTab === 'history') renderHistory();
});

// ---------------- boot ----------------
window.addEventListener('DOMContentLoaded', async function init() {
  try {
    const { user } = await api('/me');
    state.user = user;
    $('#signedInUser').textContent = `${user.name} · ${user.roleName}`;
    $('#syncRowsBtn').dataset.permission = 'months.manage';
    applyPermissions();
    window.LunchBillAdmin?.init(user);
  } catch { return; }
  try {
    await loadCurrent();
  } catch (e) {
    toast(e.message, true);
  }
});
