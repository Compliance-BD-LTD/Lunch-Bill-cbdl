(() => {
  let currentUser;
  let users = [], roles = [], permissionKeys = [];
  let reportPage = 1;
  const filters = {};
  const permissionLabels = {
    'meals.write': 'permissionMeals', 'bazar.write': 'permissionBazar', 'employees.manage': 'permissionEmployees',
    'months.manage': 'permissionMonths', 'emails.send': 'permissionEmails', 'audit.view': 'permissionAudit',
  };
  const actions = { create: 'actionCreate', update: 'actionUpdate', delete: 'actionDelete', close: 'actionClose', reopen: 'actionReopen', login: 'actionLogin', logout: 'actionLogout', 'send-emails': 'actionSendEmails' };
  const entities = { employee: 'entityEmployee', month: 'entityMonth', meal: 'entityMeal', guest: 'entityGuest', bazar: 'entityBazar', row: 'entityRow', user: 'entityUser', role: 'entityRole', session: 'entitySession' };
  const roleLabel = (role) => role.builtin ? t({ admin: 'roleAdmin', staff: 'roleStaff', viewer: 'roleViewer' }[role.key]) : role.name;

  function init(user) {
    currentUser = user;
    const tabs = [];
    if (user.role === 'admin') tabs.push(['users', 'tabUsers']);
    if (user.role === 'admin') tabs.push(['audit', 'tabAudit']);
    for (const [key, label] of tabs) {
      const button = document.createElement('button');
      button.className = 'tab'; button.dataset.tab = key; button.dataset.i18n = label; button.textContent = t(label);
      $('#tabs').appendChild(button);
      const panel = document.createElement('section');
      panel.id = `tab-${key}`; panel.className = 'tab-panel';
      document.querySelector('main').appendChild(panel);
    }
  }

  async function renderUsers() {
    if (currentUser?.role !== 'admin') return;
    const panel = $('#tab-users');
    try {
      const result = await Promise.all([api('/users'), api('/roles')]);
      users = result[0]; roles = result[1].roles; permissionKeys = result[1].permissions;
      panel.innerHTML = `<p class="hint">${t('usersHelp')}</p><div class="admin-grid">
        <div class="card"><div class="admin-heading"><h3>${t('users')} (${users.length})</h3><button class="btn btn-primary" id="addUserBtn">＋ ${t('addUser')}</button></div>
          ${users.map((user) => `<div class="account-item" data-user-id="${user._id}"><div><b>${esc(user.name)}</b><small>${esc(user.username)} · ${esc(roleLabel(roles.find((r) => r.key === user.role) || { name: user.role }))} · ${t(user.active ? 'active' : 'inactive')}</small></div>
            <div class="actions"><button class="btn btn-sm" data-user-act="edit">${t('edit')}</button><button class="btn btn-sm btn-danger" data-user-act="delete">${t('delete')}</button></div></div>`).join('') || `<p class="hint">${t('noUsers')}</p>`}</div>
        <div class="card"><div class="admin-heading"><h3>${t('roles')}</h3><button class="btn btn-primary" id="addRoleBtn">＋ ${t('addRole')}</button></div>
          ${roles.map((role) => `<div class="account-item" data-role-key="${role.key}"><div><b>${esc(roleLabel(role))}</b><small>${role.builtin ? t('builtInRole') + ' · ' : ''}${role.permissions.filter((p) => p !== 'audit.view' || role.key === 'admin').map((p) => t(permissionLabels[p])).join(' · ') || t('roleViewer')}</small></div>
            ${role.builtin ? '' : `<div class="actions"><button class="btn btn-sm" data-role-act="edit">${t('edit')}</button><button class="btn btn-sm btn-danger" data-role-act="delete">${t('delete')}</button></div>`}</div>`).join('')}</div></div>`;
      $('#addUserBtn').onclick = () => editUser();
      $('#addRoleBtn').onclick = () => editRole();
      panel.onclick = async (event) => {
        const userButton = event.target.closest('[data-user-act]');
        const roleButton = event.target.closest('[data-role-act]');
        try {
          if (userButton) {
            const user = users.find((item) => item._id === userButton.closest('[data-user-id]').dataset.userId);
            if (userButton.dataset.userAct === 'edit') return editUser(user);
            if (!confirm(t('deleteUserConfirm', { name: user.name }))) return;
            userButton.disabled = true;
            await api(`/users/${user._id}`, { method: 'DELETE' });
          } else if (roleButton) {
            const role = roles.find((item) => item.key === roleButton.closest('[data-role-key]').dataset.roleKey);
            if (roleButton.dataset.roleAct === 'edit') return editRole(role);
            if (!confirm(t('deleteRoleConfirm', { name: role.name }))) return;
            roleButton.disabled = true;
            await api(`/roles/${role.key}`, { method: 'DELETE' });
          } else return;
          toast(t('removed')); await renderUsers();
        } catch (error) {
          if (userButton) userButton.disabled = false;
          if (roleButton) roleButton.disabled = false;
          toast(error.message, true);
        }
      };
    } catch (error) { toast(error.message, true); }
  }

  function editUser(user) {
    showModal(`<h3>${t(user ? 'editUser' : 'addUser')}</h3><form id="accountForm" class="account-form">
      <label>${t('name')}<input id="accountName" value="${esc(user?.name || '')}" required autocomplete="off"></label>
      <label>${t('username')}<input id="accountUsername" value="${esc(user?.username || '')}" required autocomplete="off" autocapitalize="none" spellcheck="false"></label>
      <label>${t('role')}<select id="accountRole">${roles.map((role) => `<option value="${role.key}" ${(user?.role || 'staff') === role.key ? 'selected' : ''}>${esc(roleLabel(role))}</option>`).join('')}</select></label>
      <label>${t(user ? 'passwordOptional' : 'password')}<span class="password-field"><input id="accountPassword" type="password" autocomplete="new-password" ${user ? '' : 'required'}><button type="button" class="password-toggle" data-toggle-password="accountPassword"></button></span></label>
      <p class="hint">${t('passwordHelp')}</p>
      <label><input type="checkbox" id="accountActive" ${user?.active !== false ? 'checked' : ''}> ${t('active')}</label>
      <div class="modal-actions"><button type="button" class="btn" onclick="closeModal()">${t('cancel')}</button><button type="submit" class="btn btn-primary">${t('save')}</button></div></form>`);
    window.refreshPasswordToggles();
    $('#accountForm').onsubmit = async (event) => {
      event.preventDefault();
      const button = event.submitter; button.disabled = true;
      const body = { name: $('#accountName').value, username: $('#accountUsername').value, role: $('#accountRole').value, active: $('#accountActive').checked };
      const password = $('#accountPassword').value;
      if (!user || password !== '') body.password = password;
      try {
        await api(user ? `/users/${user._id}` : '/users', { method: user ? 'PUT' : 'POST', body });
        closeModal(); toast(t('saved')); await renderUsers();
      } catch (error) { button.disabled = false; toast(error.message, true); }
    };
  }

  function editRole(role) {
    showModal(`<h3>${t(role ? 'editRole' : 'addRole')}</h3><form id="roleForm" class="account-form">
      <label>${t('roleName')}<input id="roleName" value="${esc(role?.name || '')}" required></label>
      <fieldset class="permission-options"><legend>${t('permissions')}</legend>${permissionKeys.map((key) => `<label><input type="checkbox" name="permission" value="${key}" ${role?.permissions.includes(key) ? 'checked' : ''}> ${t(permissionLabels[key])}</label>`).join('')}</fieldset>
      <div class="modal-actions"><button type="button" class="btn" onclick="closeModal()">${t('cancel')}</button><button type="submit" class="btn btn-primary">${t('save')}</button></div></form>`);
    $('#roleForm').onsubmit = async (event) => {
      event.preventDefault(); const button = event.submitter; button.disabled = true;
      try {
        await api(role ? `/roles/${role.key}` : '/roles', { method: role ? 'PUT' : 'POST', body: {
          name: $('#roleName').value, permissions: [...document.querySelectorAll('#roleForm input[name="permission"]:checked')].map((input) => input.value),
        } });
        closeModal(); toast(t('saved')); await renderUsers();
      } catch (error) { button.disabled = false; toast(error.message, true); }
    };
  }

  function options(mapping, selected) {
    return `<option value="">${t('all')}</option>` + Object.entries(mapping).map(([value, label]) => `<option value="${value}" ${selected === value ? 'selected' : ''}>${t(label)}</option>`).join('');
  }
  let reportRequest = 0;
  async function renderAudit() {
    if (currentUser?.role !== 'admin') return;
    const request = ++reportRequest;
    try {
      const result = await api('/audit-logs?' + new URLSearchParams({ ...filters, page: reportPage }));
      if (request !== reportRequest) return;
      const panel = $('#tab-audit');
      const timeFormat = new Intl.DateTimeFormat(getLanguage() === 'bn' ? 'bn-BD' : 'en-GB', { timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'medium' });
      panel.innerHTML = `<p class="hint">${t('auditHelp')}</p><form id="auditFilters" class="card audit-filters">
        <label>${t('username')}<input name="username" value="${esc(filters.username || '')}" autocomplete="off"></label>
        <label>${t('action')}<select name="action">${options(actions, filters.action)}</select></label>
        <label>${t('entity')}<select name="entity">${options(entities, filters.entity)}</select></label>
        <label>${t('fromDate')}<input name="from" type="date" value="${esc(filters.from || '')}"></label>
        <label>${t('toDate')}<input name="to" type="date" value="${esc(filters.to || '')}"></label>
        <button class="btn btn-primary" type="submit">${t('filter')}</button><button class="btn" type="button" id="resetAudit">${t('reset')}</button></form>
        <div class="card"><div class="audit-table-wrap"><table class="audit-table"><thead><tr>${['time', 'actor', 'action', 'entity', 'target', 'changes'].map((key) => `<th>${t(key)}</th>`).join('')}</tr></thead><tbody>
          ${result.logs.map((log) => `<tr><td>${timeFormat.format(new Date(log.createdAt))}</td><td>${esc(log.actor?.name || log.actor?.username || '')}<small>${esc(log.actor?.username || '')} · ${esc(log.actor?.role || '')}</small></td>
            <td>${esc(actions[log.action] ? t(actions[log.action]) : log.action)}</td><td>${esc(entities[log.entity] ? t(entities[log.entity]) : log.entity)}</td><td>${esc(log.label || log.entityId || '')}</td>
            <td class="audit-change-cell">${window.LunchBillAudit.renderChanges(log)}</td></tr>`).join('') || `<tr><td colspan="6">${t('noLogs')}</td></tr>`}
        </tbody></table></div><div class="audit-pagination"><button class="btn btn-sm" id="auditPrev" ${result.page <= 1 ? 'disabled' : ''}>${t('previous')}</button><span>${t('auditPage', { page: result.page, pages: Math.max(1, result.pages), total: result.total })}</span><button class="btn btn-sm" id="auditNext" ${result.page >= result.pages ? 'disabled' : ''}>${t('next')}</button></div></div>`;
      $('#auditFilters').onsubmit = (event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        if (form.get('from') && form.get('to') && form.get('from') > form.get('to')) return toast(t('invalidDay'), true);
        for (const key of ['username', 'action', 'entity', 'from', 'to']) filters[key] = String(form.get(key) || '');
        reportPage = 1; renderAudit();
      };
      $('#resetAudit').onclick = () => { for (const key in filters) delete filters[key]; reportPage = 1; renderAudit(); };
      $('#auditPrev').onclick = () => { reportPage--; renderAudit(); };
      $('#auditNext').onclick = () => { reportPage++; renderAudit(); };
    } catch (error) { toast(error.message, true); }
  }

  window.addEventListener('languagechange', () => {
    const activeTab = document.querySelector('.tab.active')?.dataset.tab;
    if (activeTab === 'users') renderUsers();
    if (activeTab === 'audit') renderAudit();
  });
  let sheetRequest = 0, sheetPage = 1, sheetLogId = null, sheetLogs = [];
  const dhakaTime = (value) => new Intl.DateTimeFormat(getLanguage() === 'bn' ? 'bn-BD' : 'en-GB', {
    timeZone: 'Asia/Dhaka', dateStyle: 'medium', timeStyle: 'short',
  }).format(new Date(value));
  function changeRowId(sheet, change) {
    return change.rowId || sheet.rows.find((row) => row.name === change.name)?._id;
  }
  function openCellHistory(sheet, rowId, day) {
    const matches = sheetLogs.flatMap((log) => window.LunchBillAudit.mealChanges(log)
      .filter((change) => String(changeRowId(sheet, change)) === rowId && change.day === day).map((change) => ({ log, change })));
    showModal(`<h3>${t('cellHistory')}</h3><div class="cell-history-list">${matches.map(({ log, change }) =>
      `<article class="cell-history-item">${window.LunchBillAudit.renderMealChange(log, change)}<div class="change-actor"><b>${esc(log.actor?.name || log.actor?.username || '')}</b><span>${t('changedBy')} · ${esc(dhakaTime(log.createdAt))}</span></div></article>`).join('') || `<p class="hint">${t('noMealChanges')}</p>`}</div>
      <div class="modal-actions"><button class="btn" onclick="closeModal()">${t('close')}</button></div>`);
    $('#modal').classList.add('meal-history-modal');
  }
  function annotateSheet(sheet) {
    const table = $('#sheetTable');
    table.querySelectorAll('.cell-editor').forEach((badge) => badge.remove());
    table.querySelectorAll('.meal-edited').forEach((cell) => cell.classList.remove('meal-edited'));
    const latest = new Map();
    const cells = new Map([...table.querySelectorAll('.day-cell')].map((cell) => [`${cell.dataset.row}:${cell.dataset.day}`, cell]));
    for (const log of sheetLogs) {
      for (const change of window.LunchBillAudit.mealChanges(log)) {
        const rowId = changeRowId(sheet, change);
        if (!rowId || change.before === change.after) continue;
        const key = `${rowId}:${change.day}`;
        if (!latest.has(key)) latest.set(key, { log, change, rowId });
      }
    }
    for (const { log, change, rowId } of latest.values()) {
      const cell = cells.get(`${rowId}:${change.day}`);
      if (!cell) continue;
      const actor = log.actor?.name || log.actor?.username || '';
      const badge = document.createElement('button');
      badge.type = 'button'; badge.className = 'cell-editor'; badge.textContent = actor;
      badge.title = `${t('changedBy')}: ${actor} · ${change.before} → ${change.after} · ${dhakaTime(log.createdAt)}`;
      badge.setAttribute('aria-label', `${t('cellHistory')}: ${change.name}, ${change.day}, ${actor}`);
      badge.onpointerdown = (event) => event.stopPropagation();
      badge.onclick = (event) => { event.stopPropagation(); openCellHistory(sheet, String(rowId), change.day); };
      cell.classList.add('meal-edited'); cell.appendChild(badge);
    }
  }
  function renderSheetChanges(sheet) {
    const panel = $('#sheetMealChanges');
    const pageSize = 8, pages = Math.max(1, Math.ceil(sheetLogs.length / pageSize));
    sheetPage = Math.min(sheetPage, pages);
    const visible = sheetLogs.slice((sheetPage - 1) * pageSize, sheetPage * pageSize);
    panel.innerHTML = `<div class="card sheet-changes-card"><div class="admin-heading"><div><h3>${t('sheetMealChanges')}</h3><p class="hint">${t('sheetChangesHelp')}</p></div><div class="sheet-changes-actions"><span class="admin-only-badge">${t('adminOnlyLabel')}</span><button class="btn btn-sm" id="refreshMealChanges">↻ ${t('refreshLabel')}</button></div></div>
      <div class="sheet-change-list">${visible.map((log) => `<article class="sheet-change-item"><div class="sheet-change-record">${window.LunchBillAudit.renderChanges(log)}</div><div class="change-actor"><span>${t('changedBy')}</span><b>${esc(log.actor?.name || log.actor?.username || '')}</b><small>${esc(log.actor?.username || '')} · ${esc(dhakaTime(log.createdAt))}</small></div></article>`).join('') || `<p class="hint">${t('noMealChanges')}</p>`}</div>
      <div class="audit-pagination"><button class="btn btn-sm" id="sheetChangesPrev" ${sheetPage <= 1 ? 'disabled' : ''}>${t('previous')}</button><span>${t('auditPage', { page: sheetPage, pages, total: sheetLogs.length })}</span><button class="btn btn-sm" id="sheetChangesNext" ${sheetPage >= pages ? 'disabled' : ''}>${t('next')}</button></div></div>`;
    $('#sheetChangesPrev').onclick = () => { sheetPage--; renderSheetChanges(sheet); };
    $('#sheetChangesNext').onclick = () => { sheetPage++; renderSheetChanges(sheet); };
    $('#refreshMealChanges').onclick = async (event) => {
      const button = event.currentTarget; button.disabled = true;
      try {
        const updated = await api(`/months/${sheet._id}`);
        if (state.sheet?._id !== sheet._id) return;
        state.sheet = updated; renderSheet();
      } catch (error) { button.disabled = false; toast(error.message, true); }
    };
  }
  async function refreshSheetChanges(sheet) {
    const request = ++sheetRequest;
    const panel = $('#sheetMealChanges');
    if (!panel) return;
    panel.hidden = currentUser?.role !== 'admin' || !sheet;
    if (panel.hidden) { panel.innerHTML = ''; return; }
    if (sheetLogId !== sheet._id) { sheetPage = 1; sheetLogs = []; panel.innerHTML = ''; }
    sheetLogId = sheet._id;
    try {
      const result = await api(`/months/${sheet._id}/meal-changes`);
      if (request !== sheetRequest || state.sheet?._id !== sheet._id) return;
      sheetLogs = result.logs; annotateSheet(sheet); renderSheetChanges(sheet);
    } catch (error) {
      if (request !== sheetRequest) return;
      panel.innerHTML = `<p class="hint">${esc(error.message)}</p>`;
    }
  }
  window.LunchBillAdmin = { init, renderUsers, renderAudit, refreshSheetChanges };
})();
