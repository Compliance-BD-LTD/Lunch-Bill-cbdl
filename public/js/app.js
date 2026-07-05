/* Lunch Bill — Compliance BD Ltd. */
'use strict';

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const DOW = ['S','M','T','W','T','F','S'];

const state = {
  employees: [],
  sheet: null,        // sheet currently displayed on the Sheet tab
  readonly: false,    // true when viewing a closed/history sheet
  openSheetId: null,  // id of the currently open month (if any)
  dayDate: null,      // yyyy-mm-dd for Day Entry tab
};

// ---------------- helpers ----------------
const $ = (s) => document.querySelector(s);

function toast(msg, isError) {
  const el = document.createElement('div');
  el.className = 'toast' + (isError ? ' error' : '');
  el.textContent = msg;
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), isError ? 5000 : 2500);
}

async function api(path, opts = {}) {
  const res = await fetch('/api' + path, {
    headers: { 'Content-Type': 'application/json' },
    ...opts,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  if (res.status === 401) {
    location.href = '/login.html';
    throw new Error('Not logged in');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'Request failed');
  return data;
}

function tk(n) { return (n || 0).toLocaleString('en-IN') + ' Tk'; }
function monthLabel(s) { return MONTHS[s.month - 1] + ' ' + s.year; }
function daysInMonth(s) { return new Date(s.year, s.month, 0).getDate(); }
function isFriday(s, d) { return new Date(s.year, s.month - 1, d).getDay() === 5; }

function mealsOf(row) { return row.meals || {}; }
function rowMeals(row) {
  let t = 0;
  for (const k in mealsOf(row)) t += mealsOf(row)[k] || 0;
  return t;
}

function showModal(html) {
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
  const t = computeTotals(s);
  const isOpen = s.status === 'open';
  bar.innerHTML = `
    <span class="chip ${isOpen ? 'open' : 'closed'}"><b>${monthLabel(s)}</b> — ${isOpen ? 'Open' : 'Closed'}</span>
    <span class="chip">Meals: <b>${t.grandMeals}</b></span>
    <span class="chip">Total: <b>${tk(t.grandAmount)}</b></span>
    <span class="chip">Guest: <b>${t.guestMeals}</b> (${tk(t.guestAmount)})</span>
    <span class="spacer"></span>
    ${state.readonly && state.openSheetId !== s._id ? `<button class="btn" id="backCurrentBtn">← Current month</button>` : ''}
    <button class="btn" id="pdfBtn">🧾 PDF</button>
    <button class="btn" id="mailBtn">📧 Send Emails</button>
    ${isOpen
      ? `<button class="btn" id="guestRateBtn">Guest rate: ${s.guest.rate} Tk</button>
         <button class="btn btn-danger" id="closeBtn">🔒 Close Month</button>`
      : `<button class="btn" id="reopenBtn">🔓 Reopen</button>`}
  `;
  $('#pdfBtn').onclick = () => window.open('/api/months/' + s._id + '/pdf', '_blank');
  $('#mailBtn').onclick = () => confirmSendEmails(s);
  const back = $('#backCurrentBtn');
  if (back) back.onclick = () => loadCurrent();
  const closeBtn = $('#closeBtn');
  if (closeBtn) closeBtn.onclick = () => confirmCloseMonth(s);
  const reopenBtn = $('#reopenBtn');
  if (reopenBtn) reopenBtn.onclick = async () => {
    try {
      await api('/months/' + s._id + '/reopen', { method: 'POST' });
      toast(monthLabel(s) + ' reopened');
      await loadCurrent();
    } catch (e) { toast(e.message, true); }
  };
  const grBtn = $('#guestRateBtn');
  if (grBtn) grBtn.onclick = () => {
    showModal(`
      <h3>Guest meal rate</h3>
      <div class="row"><input type="number" id="mGuestRate" class="big-num" value="${s.guest.rate}" min="0"></div>
      <div class="modal-actions">
        <button class="btn" onclick="closeModal()">Cancel</button>
        <button class="btn btn-primary" id="mGuestSave">Save</button>
      </div>`);
    $('#mGuestSave').onclick = async () => {
      try {
        await api('/months/' + s._id + '/guest', { method: 'PUT', body: { rate: Number($('#mGuestRate').value) } });
        s.guest.rate = Number($('#mGuestRate').value);
        closeModal(); renderSheet(); toast('Guest rate updated');
      } catch (e) { toast(e.message, true); }
    };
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
    $('#sheetWrap').hidden = true;
    $('#sheetHint').hidden = true;
    $('#noMonth').hidden = false;
    setupNewMonthForm();
    return;
  }
  $('#noMonth').hidden = true;
  $('#sheetWrap').hidden = false;
  $('#sheetHint').hidden = s.status !== 'open';

  const n = daysInMonth(s);
  const today = new Date();
  const todayDay = today.getFullYear() === s.year && today.getMonth() + 1 === s.month ? today.getDate() : 0;
  const editable = s.status === 'open';

  let html = '<thead><tr><th class="col-sl">Sl</th><th class="col-name">Employee Name</th>';
  for (let d = 1; d <= n; d++) {
    const dow = DOW[new Date(s.year, s.month - 1, d).getDay()];
    html += `<th class="${isFriday(s, d) ? 'fri' : ''}${d === todayDay ? ' today-col' : ''}">${d}<span class="dow">${dow}</span></th>`;
  }
  html += '<th>Meal</th><th>Amount</th></tr></thead><tbody>';

  s.rows.forEach((row, i) => {
    html += `<tr data-row="${row._id}"><td class="col-sl">${i + 1}</td>
      <td class="col-name">${esc(row.name)} <span class="rate">(${row.rate})</span></td>`;
    for (let d = 1; d <= n; d++) {
      const v = mealsOf(row)[d] || '';
      html += `<td class="day-cell${isFriday(s, d) ? ' fri' : ''}${d === todayDay ? ' today-col' : ''}" data-day="${d}" data-row="${row._id}">${v}</td>`;
    }
    const m = rowMeals(row);
    html += `<td class="num row-meals">${m || ''}</td><td class="num row-amount">${m ? m * row.rate : ''}</td></tr>`;
  });

  // guest row
  html += `<tr class="guest-row" data-row="guest"><td class="col-sl">—</td>
    <td class="col-name">Guest <span class="rate">(${s.guest.rate})</span></td>`;
  for (let d = 1; d <= n; d++) {
    const v = (s.guest.meals || {})[d] || '';
    html += `<td class="day-cell${isFriday(s, d) ? ' fri' : ''}${d === todayDay ? ' today-col' : ''}" data-day="${d}" data-row="guest">${v}</td>`;
  }
  const gm = rowMeals({ meals: s.guest.meals });
  html += `<td class="num row-meals">${gm || ''}</td><td class="num row-amount">${gm ? gm * s.guest.rate : ''}</td></tr>`;

  // total row
  const t = computeTotals(s);
  html += `<tr class="total-row"><td class="col-sl"></td><td class="col-name">Total =</td>`;
  for (let d = 1; d <= n; d++) {
    let sum = 0;
    for (const r of s.rows) sum += mealsOf(r)[d] || 0;
    sum += (s.guest.meals || {})[d] || 0;
    html += `<td class="day-total" data-day="${d}">${sum || ''}</td>`;
  }
  html += `<td class="grand-meals">${t.grandMeals}</td><td class="grand-amount">${t.grandAmount}</td></tr></tbody>`;

  const table = $('#sheetTable');
  table.innerHTML = html;
  table.classList.toggle('readonly', !editable);
  if (editable) attachCellHandlers(table);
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
  let pressTimer = null;
  let longPressed = false;
  let lastTap = { key: '', time: 0 };

  table.addEventListener('pointerdown', (e) => {
    const cell = e.target.closest('td.day-cell');
    if (!cell) return;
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
    if (!cell || longPressed) return;
    const key = cell.dataset.row + ':' + cell.dataset.day;
    const now = Date.now();
    if (lastTap.key === key && now - lastTap.time < 350) {
      lastTap = { key: '', time: 0 };
      openCountModal(cell);
      return;
    }
    lastTap = { key, time: now };
    const isGuest = cell.dataset.row === 'guest';
    const cur = Number(cell.textContent) || 0;
    const next = isGuest ? cur + 1 : cur ? 0 : 1;
    saveCell(cell, next);
  });

  table.addEventListener('contextmenu', (e) => {
    const cell = e.target.closest('td.day-cell');
    if (!cell) return;
    e.preventDefault();
    openCountModal(cell);
  });
}

function openCountModal(cell) {
  const s = state.sheet;
  const day = cell.dataset.day;
  const isGuest = cell.dataset.row === 'guest';
  const row = isGuest ? null : s.rows.find((r) => r._id === cell.dataset.row);
  const name = isGuest ? 'Guest' : row.name;
  const cur = Number(cell.textContent) || 0;
  showModal(`
    <h3>${esc(name)} — Day ${day}</h3>
    <div class="row"><input type="number" id="mCount" class="big-num" value="${cur}" min="0" max="20"></div>
    <div class="modal-actions">
      <button class="btn btn-danger" id="mClear">Clear</button>
      <button class="btn" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="mSave">Save</button>
    </div>`);
  const input = $('#mCount');
  input.focus(); input.select();
  const save = (val) => { closeModal(); saveCell(cell, Math.max(0, Math.floor(Number(val) || 0))); };
  $('#mSave').onclick = () => save(input.value);
  $('#mClear').onclick = () => save(0);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') save(input.value); });
}

async function saveCell(cell, count) {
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
  cell.textContent = mealsOf(row)[day] || '';
  const m = rowMeals(row);
  tr.querySelector('.row-meals').textContent = m || '';
  tr.querySelector('.row-amount').textContent = m ? m * row.rate : '';
  // column + grand totals
  let colSum = 0;
  for (const r of s.rows) colSum += mealsOf(r)[day] || 0;
  colSum += (s.guest.meals || {})[day] || 0;
  const table = $('#sheetTable');
  table.querySelector(`.day-total[data-day="${day}"]`).textContent = colSum || '';
  const t = computeTotals(s);
  table.querySelector('.grand-meals').textContent = t.grandMeals;
  table.querySelector('.grand-amount').textContent = t.grandAmount;
  renderSheetToolbar();
}

// ---------------- new month ----------------
function setupNewMonthForm() {
  const mSel = $('#newMonthSel');
  const ySel = $('#newYearSel');
  if (mSel.options.length) return;
  const now = new Date();
  MONTHS.forEach((m, i) => mSel.add(new Option(m, i + 1)));
  for (let y = now.getFullYear() - 1; y <= now.getFullYear() + 1; y++) ySel.add(new Option(y, y));
  mSel.value = now.getMonth() + 1;
  ySel.value = now.getFullYear();
  $('#startMonthBtn').onclick = async () => {
    try {
      await api('/months', { method: 'POST', body: { year: Number(ySel.value), month: Number(mSel.value) } });
      toast('New month started');
      await loadCurrent();
    } catch (e) { toast(e.message, true); }
  };
}

// ---------------- close month / emails ----------------
function confirmCloseMonth(s) {
  const t = computeTotals(s);
  showModal(`
    <h3>Close ${monthLabel(s)}?</h3>
    <p>Total <b>${t.grandMeals}</b> meals — <b>${tk(t.grandAmount)}</b> (incl. guest ${t.guestMeals} meals).</p>
    <p>After closing, the sheet becomes read-only and you can start the next month. You can still view it, download the PDF and send emails from History.</p>
    <div class="modal-actions">
      <button class="btn" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="mCloseGo">Close Month</button>
    </div>`);
  $('#mCloseGo').onclick = async () => {
    try {
      await api('/months/' + s._id + '/close', { method: 'POST' });
      closeModal();
      toast(monthLabel(s) + ' closed ✔');
      await loadCurrent();
    } catch (e) { toast(e.message, true); }
  };
}

function confirmSendEmails(s) {
  const withMail = s.rows.filter((r) => r.email).length;
  const withoutMail = s.rows.length - withMail;
  showModal(`
    <h3>Send lunch bills — ${monthLabel(s)}</h3>
    <p>Each worker gets their own bill: dates, total meals and amount.</p>
    <p><b>${withMail}</b> workers have an email address.${withoutMail ? ` <b>${withoutMail}</b> have none and will be skipped (add emails in the Employees tab).` : ''}</p>
    ${s.emailsSentAt ? `<p>⚠️ Already sent on ${new Date(s.emailsSentAt).toLocaleString()}. Sending again will email everyone again.</p>` : ''}
    <div class="modal-actions">
      <button class="btn" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="mMailGo" ${withMail ? '' : 'disabled'}>Send ${withMail} emails</button>
    </div>`);
  $('#mMailGo').onclick = async () => {
    const btn = $('#mMailGo');
    btn.disabled = true; btn.textContent = 'Sending…';
    try {
      const { results } = await api('/months/' + s._id + '/send-emails', { method: 'POST' });
      const rows = results.map((r) => {
        const cls = r.status === 'sent' ? 'ok' : r.status === 'failed' ? 'fail' : 'skip';
        const icon = r.status === 'sent' ? '✔' : r.status === 'failed' ? '✖' : '−';
        return `<div class="${cls}">${icon} ${esc(r.name)} ${r.email ? '&lt;' + esc(r.email) + '&gt;' : ''} ${r.detail ? '— ' + esc(r.detail) : ''}</div>`;
      }).join('');
      const sent = results.filter((r) => r.status === 'sent').length;
      showModal(`
        <h3>Email result</h3>
        <p><b>${sent}</b> sent, ${results.filter((r) => r.status === 'failed').length} failed, ${results.filter((r) => r.status === 'skipped').length} skipped.</p>
        <div class="mail-result">${rows}</div>
        <div class="modal-actions"><button class="btn btn-primary" onclick="closeModal()">Done</button></div>`);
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
    $('#dayList').innerHTML = '<div class="card center-card"><h2>No open month</h2><p>Start a new month on the Sheet tab first.</p></div>';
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
  const dayName = dateObj.toLocaleDateString('en-GB', { weekday: 'long' });
  let marked = 0;
  for (const r of s.rows) if (mealsOf(r)[day]) marked++;
  $('#dayInfo').innerHTML = `${dayName}${dateObj.getDay() === 5 ? ' 🕌' : ''} — <b>${marked}</b>/${s.rows.length} marked`;

  const list = $('#dayList');
  let html = '';

  // guest counter first
  const gv = (s.guest.meals || {})[day] || 0;
  html += `
    <div class="day-item guest-item" data-row="guest">
      <div class="who"><div class="nm">👤 Guest</div><div class="sub">${s.guest.rate} Tk/meal — not linked to anyone</div></div>
      <div class="counter">
        <button data-act="minus">−</button>
        <span class="cnt">${gv}</span>
        <button data-act="plus">＋</button>
      </div>
    </div>`;

  for (const r of s.rows) {
    const v = mealsOf(r)[day] || 0;
    html += `
      <div class="day-item${v ? ' has-meal' : ''}" data-row="${r._id}">
        <div class="who"><div class="nm">${esc(r.name)}</div><div class="sub">${r.rate} Tk/meal</div></div>
        <div class="counter">
          <button data-act="minus" ${v ? '' : 'disabled'}>−</button>
          <span class="cnt">${v}</span>
          <button data-act="plus">＋</button>
        </div>
      </div>`;
  }
  list.innerHTML = html;

  list.onclick = async (e) => {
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
      let marked2 = 0;
      for (const r of s.rows) if (mealsOf(r)[day]) marked2++;
      $('#dayInfo').innerHTML = `${dayName}${dateObj.getDay() === 5 ? ' 🕌' : ''} — <b>${marked2}</b>/${s.rows.length} marked`;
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
  $('#empCount').innerHTML = `<b>${state.employees.filter((e) => e.active).length}</b> active employees`;
  $('#empList').innerHTML = list.map((e) => `
    <div class="emp-item${e.active ? '' : ' inactive'}" data-id="${e._id}">
      <div class="who">
        <div class="nm">${esc(e.name)}</div>
        <div class="sub">${e.rate} Tk/meal ${e.email ? '· 📧 ' + esc(e.email) : '· <i>no email</i>'}${e.active ? '' : ' · INACTIVE'}</div>
      </div>
      <div class="actions">
        <button class="btn btn-sm" data-act="edit">✏️</button>
        ${e.active
          ? '<button class="btn btn-sm btn-danger" data-act="off" title="Deactivate">🚫</button>'
          : '<button class="btn btn-sm" data-act="on" title="Reactivate">↩️</button>'}
      </div>
    </div>`).join('') || '<div class="card center-card"><p>No employees yet. Add one above or run <code>npm run seed</code>.</p></div>';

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
    toast(emp.name + (active ? ' reactivated' : ' deactivated'));
    renderEmployees();
  } catch (e) { toast(e.message, true); }
}

function editEmployeeModal(emp) {
  showModal(`
    <h3>Edit employee</h3>
    <div class="row"><input type="text" id="mEmpName" value="${esc(emp.name)}" placeholder="Name"></div>
    <div class="row"><input type="email" id="mEmpEmail" value="${esc(emp.email || '')}" placeholder="Email"></div>
    <div class="row"><input type="number" id="mEmpRate" value="${emp.rate}" min="0" placeholder="Rate (Tk/meal)"></div>
    <div class="modal-actions">
      <button class="btn" onclick="closeModal()">Cancel</button>
      <button class="btn btn-primary" id="mEmpSave">Save</button>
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
      toast('Saved. Open sheet updated too.');
      renderEmployees();
      if (state.sheet && state.sheet._id === state.openSheetId) loadCurrent();
    } catch (e) { toast(e.message, true); }
  };
}

$('#empForm').addEventListener('submit', async (e) => {
  e.preventDefault();
  let rate = $('#empRate').value;
  if (rate === 'custom') {
    rate = prompt('Rate (Tk per meal):', '30');
    if (rate === null) return;
  }
  try {
    const emp = await api('/employees', {
      method: 'POST',
      body: { name: $('#empName').value, email: $('#empEmail').value, rate: Number(rate) || 30 },
    });
    $('#empName').value = ''; $('#empEmail').value = ''; $('#empRate').value = '30';
    toast(emp.addedToSheet ? emp.name + ' added to the current sheet ✔' : 'Employee added (no open month yet)');
    renderEmployees();
    if (emp.addedToSheet) await loadCurrent();
  } catch (ex) { toast(ex.message, true); }
});

$('#showInactive').addEventListener('change', renderEmployees);

$('#syncRowsBtn').addEventListener('click', async () => {
  if (!state.openSheetId) return toast('No open month', true);
  try {
    const res = await api('/months/' + state.openSheetId + '/sync-rows', { method: 'POST' });
    toast(res.added ? `${res.added} employee(s) added to the sheet` : 'Sheet already has all active employees');
    if (res.added) loadCurrent();
  } catch (e) { toast(e.message, true); }
});

// ---------------- history tab ----------------
async function renderHistory() {
  const months = await api('/months');
  $('#historyList').innerHTML = months.map((m) => `
    <div class="history-item" data-id="${m._id}">
      <span class="label">${m.label}</span>
      <span class="chip ${m.status === 'open' ? 'open' : 'closed'}">${m.status === 'open' ? 'Open' : 'Closed'}</span>
      <span class="stats">
        ${m.workers} workers · ${m.totals.grandMeals} meals · <b>${tk(m.totals.grandAmount)}</b>
        · Guest: ${m.totals.guestMeals}
        ${m.emailsSentAt ? ' · 📧 sent ' + new Date(m.emailsSentAt).toLocaleDateString('en-GB') : ''}
      </span>
      <span class="actions">
        <button class="btn btn-sm" data-act="view">👁 View</button>
        <button class="btn btn-sm" data-act="pdf">🧾 PDF</button>
        <button class="btn btn-sm" data-act="mail">📧 Emails</button>
      </span>
    </div>`).join('') || '<div class="card center-card"><p>No months yet.</p></div>';

  $('#historyList').onclick = async (e) => {
    const btn = e.target.closest('button[data-act]');
    if (!btn) return;
    const id = btn.closest('.history-item').dataset.id;
    if (btn.dataset.act === 'pdf') return window.open('/api/months/' + id + '/pdf', '_blank');
    const sheet = await api('/months/' + id);
    if (btn.dataset.act === 'mail') return confirmSendEmails(sheet);
    // view
    state.sheet = sheet;
    state.readonly = sheet.status !== 'open';
    renderSheet();
    document.querySelector('.tab[data-tab="sheet"]').click();
  };
}

// ---------------- boot ----------------
(async function init() {
  try {
    await api('/me');
  } catch { return; }
  try {
    await loadCurrent();
  } catch (e) {
    toast(e.message, true);
  }
})();
