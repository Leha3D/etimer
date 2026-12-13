/* Monthly department totals for the Recent entries management toolbar. */
(() => {
  'use strict';
  const panel = $('departmentTimePanel');
  const toggle = $('departmentTimeBtn');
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
    if (lang === 'et') return `${hours} t ${rest} min`;
    return `${hours}h ${rest}min`;
  }
  const workerName = worker => worker.name || t('departmentTimeUnknownWorker');
  const departmentName = dept => dept.id == null ? t('noDepartment') : dept.name || t('departmentTimeUnknownDept');

  function copyButton(dept, people, feedback) {
    const button = element('button', null, 'stats-copy');
    button.type = 'button';
    button.title = t('copyHours');
    button.setAttribute('aria-label', button.title + ' · ' + departmentName(dept));
    button.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 8V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h3"/></svg>';
    button.onclick = async () => {
      if (!permitted(currentProfile) || panel.hidden) return;
      const text = people.map(worker => workerName(worker).replace(/[\n\r\t]+/g, ' ') + '\t' + workerTotal(worker)).join('\n');
      feedback.replaceChildren();
      try {
        await navigator.clipboard.writeText(text);
        feedback.textContent = t('copiedHours');
        setTimeout(() => { if (!feedback.querySelector('textarea')) feedback.textContent = ''; }, 2200);
      } catch {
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

  function sourceTime(worker, dept, kind) {
    const key = kind === 'timer' ? 'timerHeading' : 'manualWorkTitle';
    const target = worker.id && worker.sources.has(kind);
    const value = element(target ? 'button' : 'span', target ? fmt(worker[kind]) : '—', 'stats-time');
    value.dataset.label = t(key);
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
      const title = element('div', null, 'stats-title');
      const people = sorted(dept.workers, workerName);
      const feedback = element('div', '', 'stats-feedback');
      feedback.setAttribute('role', 'status');
      title.append(element('h3', departmentName(dept)));
      const columns = element('div', null, 'stats-columns');
      const totalHeading = element('div', null, 'stats-total-heading');
      totalHeading.append(element('span', t('recordsTotal')), copyButton(dept, people, feedback));
      columns.append(element('span', t('workerLabel')), totalHeading,
        element('span', t('timerHeading'), 'stats-source-heading'), element('span', t('manualWorkTitle'), 'stats-source-heading'));
      section.append(title, columns, feedback);
      for (const worker of people) {
        const row = element('div', null, 'stats-worker');
        row.append(element('span', workerName(worker), 'stats-worker-name'),
          element('strong', workerTotal(worker), 'stats-worker-total'),
          sourceTime(worker, dept, 'timer'), sourceTime(worker, dept, 'manual'));
        section.append(row);
      }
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

  async function load() {
    request?.abort();
    const profile = currentProfile, period = month;
    if (panel.hidden || !permitted(profile)) { reset(); return false; }
    void window.ETimerAttention?.load(period);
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
    toggle.setAttribute('aria-expanded', 'false');
    render();
  }

  function localize() {
    refreshButton.title = t('refreshErrors');
    if (panel.hidden) return;
    picker.set(month, lang);
    render();
  }

  toggle.onclick = () => {
    if (!permitted(currentProfile) || !panel.hidden) { reset(); return; }
    month = window.ETimerAttention?.period() || ($('modRecentWorker').value && $('modRecentMonth').value) || localDateISO().slice(0, 7);
    picker.set(month, lang);
    panel.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    load();
  };
  function refresh(){
    void window.ETimerAttention?.load(panel.hidden?null:month,true);
    return panel.hidden || load();
  }
  refreshButton.onclick = refresh;
  window.ETimerDepartmentTime = {reset, localize, refresh};
  localize();
})();
