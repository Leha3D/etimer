/* Statistics and recent entries share a panel and keep independent filters. */
(() => {
  'use strict';
  const panel = $('departmentTimePanel');
  const tabs = [$('statisticsTab'), $('recentTab')];
  const container = $('managerBlock');
  const recent = $('recentSection');
  const status = $('departmentTimeStatus');
  const groups = $('departmentTimeGroups');
  const refreshButton = $('departmentTimeRefresh');
  let request, report, month, statusKey;
  const picker = ETimerPeriodPicker($('departmentTimeMonth'), {
    mode: 'month', minYear: 1900, maxYear: 9998,
    onSelect(value) { month = value; load(); }
  });

  function permitted(profile) {
    return !!profile?.company_id && profile.id === currentUser?.id &&
      !profile.archived_at && managesRecords(profile);
  }

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function workerTotal(worker) {
    // Drop fractional minutes only after adding the two sources.
    const minutes = Math.floor((worker.timer + worker.manual) / 60);
    const hours = Math.floor(minutes / 60), rest = minutes % 60;
    if (lang === 'ru') return `${hours}ч ${rest}мин`;
    if (lang === 'et') return `${hours}t ${rest}min`;
    return `${hours}h ${rest}min`;
  }
  const workerName = worker => worker.name || t('departmentTimeUnknownWorker');
  const departmentName = dept => dept.id == null ? t('noDepartment') : dept.name || t('departmentTimeUnknownDept');

  function copyButton(range, label, success, getRows, state) {
    const button = element('button', null, 'stats-copy');
    button.type = 'button';
    button.title = t(label);
    button.setAttribute('aria-label', button.title);
    button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><g class="stats-copy-sheets"><path d="M15 6V4a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v12a1 1 0 0 0 1 1h2"/><rect x="8.5" y="7" width="11" height="14" rx="1.5"/></g><path class="stats-copy-check" d="m4.5 12 5 5L20 6.5"/></svg>';
    const feedback = state.feedback;
    button.onclick = async () => {
      if (!permitted(currentProfile) || panel.hidden) return;
      const currentAttempt = ++state.attempt;
      clearTimeout(state.resetTimer);
      state.button?.classList.remove('is-copied');
      state.button = button;
      const rows = getRows();
      const text = rows.map(row => row.join('\t')).join('\n');
      feedback.replaceChildren();
      try {
        await copyTable(rows, text, range, () => currentAttempt === state.attempt && button.isConnected);
        if (currentAttempt !== state.attempt || !button.isConnected) return;
        button.classList.add('is-copied');
        feedback.textContent = t(success);
        state.resetTimer = setTimeout(() => {
          button.classList.remove('is-copied');
          feedback.replaceChildren();
        }, 1000);
      } catch {
        if (currentAttempt !== state.attempt || !button.isConnected) return;
        const field = element('textarea');
        field.readOnly = true;
        field.value = text;
        field.setAttribute('aria-label', button.title);
        feedback.append(t('copyManually'), field);
        field.select();
      }
    };
    return button;
  }

  // Mail uses the table, spreadsheets and plain-text editors can use the tab-separated data.
  async function copyTable(rows, text, range, isCurrent) {
    if (navigator.clipboard?.write && window.ClipboardItem) {
      const table = element('table');
      table.style.cssText = 'border-collapse:collapse;border-spacing:0;font:400 14px/1.4 Arial,Helvetica,sans-serif';
      for (const [index, values] of rows.entries()) {
        const row = table.insertRow();
        for (const [column, value] of values.entries()) {
          const cell = row.insertCell();
          cell.textContent = value;
          // Keep the department and month in a single full-width title row.
          if (range === 'department' && index === 0) cell.colSpan = column === 0 ? 2 : 3;
          cell.setAttribute('align', 'center');
          cell.style.cssText = 'font:400 14px/1.4 Arial,Helvetica,sans-serif;text-align:center;vertical-align:middle;' +
            'padding:6px 10px;white-space:nowrap;border:1px solid #93a6a1';
        }
      }
      try {
        await navigator.clipboard.write([new ClipboardItem({
          'text/html': new Blob([table.outerHTML], {type:'text/html'}),
          'text/plain': new Blob([text], {type:'text/plain'})
        })]);
        return;
      } catch {
        if (!isCurrent()) return;
      }
    }
    await navigator.clipboard.writeText(text);
  }

  // Keep the two ranges in the same worker order, including empty cells.
  function clipboardRows(people, dept, range) {
    const cell = value => String(value).replace(/[\n\r\t]+/g, ' ');
    const rows = [];
    if (range === 'department') {
      rows.push([departmentName(dept), month],
        [t('workerLabel'), t('recordsTotal'), t('timerHeading'), t('manualWorkTitle'), t('entryPieces')]);
    } else if (range === 'names') {
      rows.push([t('teamWorkers'), t('recordsTotal')]);
    }
    for (const worker of people) {
      const row = [];
      if (range !== 'sources') row.push(workerName(worker), workerTotal(worker));
      if (range !== 'names') {
        row.push(worker.sources.has('timer') ? fmt(worker.timer) : '',
          worker.manual ? fmt(worker.manual) : '',
          worker.sources.has('manual') ? worker.pieces : '');
      }
      rows.push(row);
    }
    return rows.map(row => row.map(cell));
  }

  function pair(...cells) {
    const group = element('div', null, 'stats-pair');
    group.append(...cells);
    return group;
  }

  function sourceTime(worker, dept, kind) {
    const key = kind === 'timer' ? 'timerHeading' : 'manualWorkTitle';
    const target = worker.id && worker.sources.has(kind);
    const value = element(target ? 'button' : 'span', target ? fmt(worker[kind]) : '—', 'stats-time');
    value.dataset.label = t(kind === 'manual' ? 'extraTabLabel' : key);
    value.dataset.source = kind;
    if (kind === 'manual' && worker.sources.has(kind)) {
      const quantity = worker.pieces + ' ' + t('entryPieces');
      value.replaceChildren(element('strong', quantity, 'stats-pieces'));
      if (worker.manual) value.append(element('span', fmt(worker.manual), 'stats-duration'));
    }
    if (target) {
      value.type = 'button';
      value.setAttribute('aria-label', [workerName(worker), t(key), Array.from(value.childNodes, n=>n.textContent).join(' · '), t('recent')].join(' · '));
      value.onclick = () => {
        if (permitted(currentProfile) && !panel.hidden) openStatisticsEntries(worker, dept, kind, month);
      };
    }
    return value;
  }

  function render() {
    status.textContent = statusKey ? t(statusKey) : '';
    groups.replaceChildren();
    if (!report?.departments.size) return;
    const collator = new Intl.Collator(lang, {numeric: true, sensitivity: 'base'});
    const sorted = (map, getName) => [...map.values()].sort((a, b) => collator.compare(getName(a), getName(b)));
    for (const dept of sorted(report.departments, departmentName)) {
      const section = element('section', null, 'stats-group');
      section.setAttribute('aria-label', departmentName(dept));
      const title = element('div', null, 'stats-title');
      const people = sorted(dept.workers, workerName);
      const feedback = element('div', '', 'stats-feedback');
      feedback.setAttribute('role', 'status');
      feedback.setAttribute('aria-atomic', 'true');
      const state = {feedback, attempt: 0};
      const copy = (range, label, success) =>
        copyButton(range, label, success, () => clipboardRows(people, dept, range), state);
      title.append(element('h3', departmentName(dept)), feedback,
        copy('department', 'copyDepartment', 'copiedDepartment'));
      const table = element('div', null, 'stats-table');
      const columns = element('div', null, 'stats-columns');
      columns.append(
        pair(element('span', t('workerLabel')), element('span', t('recordsTotal')),
          copy('names', 'copyHours', 'copiedHours')),
        pair(element('span', t('timerHeading')), element('span', t('extraTabLabel')),
          copy('sources', 'copySources', 'copiedSources')));
      table.append(columns);
      for (const worker of people) {
        const row = element('div', null, 'stats-worker');
        row.append(
          pair(element('span', workerName(worker), 'stats-worker-name'),
            element('strong', workerTotal(worker), 'stats-worker-total')),
          pair(sourceTime(worker, dept, 'timer'), sourceTime(worker, dept, 'manual')));
        table.append(row);
      }
      section.append(title, table);
      groups.append(section);
    }
  }

  async function readReport(profile, period, signal, check) {
    const company = profile.company_id, head = profile.role === 'department_head';
    const bounds = moderatorMonthBounds(period);
    const read = query => ETimerPDF.fetchAll(() => query().abortSignal(signal), check);
    const departments = head
      ? (await read(() => supabaseClient.from('department_head_assignments')
          .select('department_id,departments!inner(id,name,active,company_id)')
          .eq('head_id', profile.id).eq('departments.company_id', company)
          .eq('departments.active', true).order('department_id'))).map(row => row.departments)
      : await read(() => supabaseClient.from('departments').select('id,name')
          .eq('company_id', company).order('id'));
    const departmentNames = new Map(departments.map(d => [d.id, d.name]));
    const result = {departments: new Map()};
    if (head && !departmentNames.size) return result;
    const allowed = [...departmentNames.keys()];
    const fields = 'id,user_id,department_id,company_id,work_date,start_time,end_time';

    function entries(table, columns) {
      return read(() => {
        let q = supabaseClient.from(table).select(columns).eq('company_id', company)
          .gte('work_date', bounds.start).lt('work_date', bounds.end);
        if (head) q = q.in('department_id', allowed);
        return q.order('id');
      });
    }
    const [timer, extra] = await Promise.all([
      entries('work_records', fields + ',duration_seconds,assembly_seconds'),
      entries('manual_work_records', fields + ',quantity_or_notes')
    ]);
    if (!timer.length && !extra.length) return result;
    const people = await read(() => (head
      ? supabaseClient.rpc('department_head_workers')
      : supabaseClient.from('profiles').select('id,name').eq('company_id', company)).order('id'));
    const names = new Map(people.map(person => [person.id, person.name]));

    for (const [source, rows] of [['timer', timer], ['manual', extra]]) {
      const seen = new Set();
      for (const row of rows) {
        const id = row.department_id ?? null;
        if (row.company_id !== company || !row.work_date?.startsWith(period + '-') ||
            (head && !departmentNames.has(id)) || !row.id || seen.has(row.id)) {
          throw new Error('Invalid department time result');
        }
        seen.add(row.id);
        const seconds = entrySeconds(row);
        if (!result.departments.has(id)) {
          result.departments.set(id, {id, name: departmentNames.get(id), workers: new Map()});
        }
        const dept = result.departments.get(id);
        if (!dept.workers.has(row.user_id)) {
          dept.workers.set(row.user_id, {id: row.user_id, name: names.get(row.user_id), timer: 0, manual: 0, pieces: 0n, sources: new Set()});
        }
        const worker = dept.workers.get(row.user_id);
        worker[source] += seconds;
        worker.sources.add(source);
        if (source === 'manual') {
          const quantity = String(row.quantity_or_notes ?? '').trim();
          if (/^\d+$/.test(quantity)) worker.pieces += BigInt(quantity);
        }
      }
    }
    return result;
  }

  async function load(force = false) {
    request?.abort();
    const profile = currentProfile, period = month;
    if (panel.hidden || !permitted(profile)) { reset(); return false; }
    void window.ETimerAttention?.load(period, force);
    const controller = new AbortController();
    request = controller;
    const role = profile.role, company = profile.company_id;
    const current = () => !controller.signal.aborted && !panel.hidden && request === controller &&
      currentProfile === profile && profile.role === role && profile.company_id === company && permitted(profile);
    const check = () => { if (!current()) throw new Error('View changed'); };
    report = null;
    statusKey = 'loading';
    render();
    try {
      const data = await readReport(profile, period, controller.signal, check);
      check();
      report = data;
      statusKey = data.departments.size ? '' : 'departmentTimeEmpty';
    } catch (error) {
      if (!current()) return;
      controller.abort();
      statusKey = 'loadFailed';
    }
    render();
    return statusKey !== 'loadFailed';
  }

  function reset() {
    request?.abort();
    request = null;
    report = null;
    month = '';
    statusKey = '';
    picker.close();
    panel.hidden = true;
    delete container.dataset.view;
    recent.removeAttribute('role');
    recent.removeAttribute('aria-labelledby');
    render();
  }

  function localize() {
    refreshButton.title = t('refreshErrors');
    if (panel.hidden) return;
    picker.set(month, lang);
    render();
  }

  function show(tab) {
    if (!permitted(currentProfile)) return;
    picker.close();
    closeModeratorCalendar();
    for (const item of tabs) {
      item.setAttribute('aria-selected', String(item === tab));
      item.tabIndex = item === tab ? 0 : -1;
    }
    container.dataset.view = tab === tabs[0] ? 'stats' : 'recent';
  }
  for (const tab of tabs) {
    tab.onclick = () => show(tab);
    tab.onkeydown = event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const next = event.key === 'Home' ? tabs[0] : event.key === 'End' ? tabs[1] : tabs.find(item => item !== tab);
      show(next);
      next.focus();
    };
  }
  function mount() {
    if (!permitted(currentProfile) || !panel.hidden) return;
    month = localDateISO().slice(0, 7);
    picker.set(month, lang);
    panel.hidden = false;
    recent.setAttribute('role', 'tabpanel');
    recent.setAttribute('aria-labelledby', tabs[1].id);
    show(tabs[0]);
    void load();
  }
  function refresh() {
    return panel.hidden || load(true);
  }
  refreshButton.onclick = refresh;
  window.ETimerDepartmentTime = {reset, localize, refresh, mount, showRecent: () => show(tabs[1])};
  localize();
  mount();
})();
