/* Monthly department totals for the Recent entries management toolbar. */
(() => {
  'use strict';
  const dialog = $('departmentTimeDialog');
  const status = $('departmentTimeStatus');
  const total = $('departmentTimeTotal');
  const groups = $('departmentTimeGroups');
  const retry = $('departmentTimeRetry');
  let request, report, month, statusKey;
  const picker = ETimerPeriodPicker($('departmentTimeMonth'), {
    mode: 'month', minYear: 1900, maxYear: 9998,
    onSelect(value) { month = value; load(); }
  });

  function permitted(profile) {
    return !!profile?.company_id && profile.id === currentUser?.id &&
      !profile.archived_at && managesRecords(profile);
  }

  function cell(tag, text, scope) {
    const node = document.createElement(tag);
    node.textContent = text;
    if (scope) node.scope = scope;
    return node;
  }

  function render() {
    status.textContent = statusKey ? t(statusKey) : '';
    retry.hidden = statusKey !== 'loadFailed';
    total.hidden = !report?.departments.size;
    total.querySelector('strong').textContent = total.hidden ? '' : fmt(report.seconds);
    groups.replaceChildren();
    if (total.hidden) return;
    const collator = new Intl.Collator(lang, {numeric: true, sensitivity: 'base'});
    const sorted = (map, getName) => [...map.values()].sort((a, b) => collator.compare(getName(a), getName(b)));
    const departmentName = d => d.id == null ? t('noDepartment') : d.name || t('departmentTimeUnknownDept');
    const workerName = w => w.name || t('departmentTimeUnknownWorker');

    for (const dept of sorted(report.departments, departmentName)) {
      const section = document.createElement('details');
      section.className = 'department-time-group';
      section.open = true;
      const title = document.createElement('summary');
      title.append(cell('span', departmentName(dept)), cell('strong', fmt(dept.seconds)));
      const table = document.createElement('table');
      table.setAttribute('aria-label', departmentName(dept));
      const headings = table.createTHead().insertRow();
      for (const key of ['workerLabel', 'timerHeading', 'manualWorkTitle', 'recordsTotal']) {
        headings.append(cell('th', t(key), 'col'));
      }
      const body = table.createTBody();
      for (const worker of sorted(dept.workers, workerName)) {
        const row = body.insertRow();
        row.append(cell('th', workerName(worker), 'row'));
        for (const [label, seconds] of [['timerHeading', worker.timer], ['manualWorkTitle', worker.extra],
          ['recordsTotal', worker.timer + worker.extra]]) {
          const value = cell('td', fmt(seconds));
          value.dataset.label = t(label);
          row.append(value);
        }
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
    const result = {departments: new Map(), seconds: 0};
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
      entries('manual_work_records', fields)
    ]);
    if (!timer.length && !extra.length) return result;
    const people = await read(() => (head
      ? supabaseClient.rpc('department_head_workers')
      : supabaseClient.from('profiles').select('id,name').eq('company_id', company)).order('id'));
    const names = new Map(people.map(person => [person.id, person.name]));

    for (const [source, rows] of [['timer', timer], ['extra', extra]]) {
      const seen = new Set();
      for (const row of rows) {
        const id = row.department_id ?? null;
        if (row.company_id !== company || !row.work_date?.startsWith(period + '-') ||
            (head && !departmentNames.has(id)) || !row.id || seen.has(row.id)) {
          throw new Error('Invalid department time result');
        }
        seen.add(row.id);
        const saved = source === 'timer' ? (row.duration_seconds ?? row.assembly_seconds) : null;
        const seconds = saved == null
          ? recordDurationSeconds({start: ETimerPDF.time(row.start_time), end: ETimerPDF.time(row.end_time)})
          : Math.round(Number(saved));
        if (!Number.isSafeInteger(seconds) || seconds < 0) throw new Error('Invalid entry duration');
        if (!result.departments.has(id)) {
          result.departments.set(id, {id, name: departmentNames.get(id), workers: new Map(), seconds: 0});
        }
        const dept = result.departments.get(id);
        if (!dept.workers.has(row.user_id)) {
          dept.workers.set(row.user_id, {name: names.get(row.user_id), timer: 0, extra: 0});
        }
        dept.workers.get(row.user_id)[source] += seconds;
        dept.seconds += seconds;
        result.seconds += seconds;
      }
    }
    return result;
  }

  async function load() {
    request?.abort();
    const profile = currentProfile, period = month;
    if (!dialog.open || !permitted(profile)) { reset(); return; }
    const controller = new AbortController();
    request = controller;
    const role = profile.role, company = profile.company_id;
    const current = () => !controller.signal.aborted && dialog.open && request === controller &&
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
  }

  function reset() {
    request?.abort();
    request = null;
    report = null;
    month = '';
    statusKey = '';
    picker.close();
    if (dialog.open) dialog.close();
    render();
  }

  function localize() {
    if (!dialog.open) return;
    picker.set(month, lang);
    render();
  }

  $('departmentTimeBtn').onclick = () => {
    if (!permitted(currentProfile) || dialog.open) return;
    month = ($('modRecentWorker').value && $('modRecentMonth').value) || localDateISO().slice(0, 7);
    picker.set(month, lang);
    dialog.showModal();
    load();
  };
  $('departmentTimeClose').onclick = reset;
  retry.onclick = load;
  dialog.addEventListener('close', () => { if (!dialog.open) reset(); });
  window.ETimerDepartmentTime = {reset, localize};
})();
