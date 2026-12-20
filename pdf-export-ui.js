/* Read-only monthly exports. A worker's scope always comes from the signed-in account. */
(function () {
  'use strict';
  const messages = {
    ru: {
      "title": "Выгрузка в PDF",
      "month": "Месяц и год",
      "department": "Отдел",
      "choose": "Выберите…",
      "noDept": "Без отдела",
      "recordType": "Тип записей",
      "allEntries": "Все записи",
      "timerEntries": "Записи таймера",
      "manualEntries": "Записи доп. работы",
      "build": "Сформировать PDF",
      "loading": "Загружаю данные…",
      "building": "Формирую PDF…",
      "empty": "За выбранный месяц записей нет. Измените условия выгрузки.",
      "failed": "Не удалось сформировать PDF.",
      "close": "Закрыть",
      "download": "Сохранить PDF",
      "share": "Поделиться PDF",
      "worker": "Работник", "allWorkers": "Все работники",
      "workerFailed": "Не удалось загрузить список работников.", "retry": "Повторить",
      "print": "Печать",
      "preview": "Предварительный просмотр PDF",
      "summary": "Работников: {workers} · Записей: {records} · Листов: {pages}",
      "workerSummary": "{name} · Записей: {records} · Листов: {pages} · Время: {duration} · Количество: {pieces} шт.",
      "personalSummary": "{name}\nЗаписей: {records} · Листов: {pages}\nВремя: {duration} · {pieces} шт.",
      "legacy": "Внимание: {count} старых значений «Количество» содержат текст. Их TK оставлена пустой; исходные записи не изменены. Исправьте количество и сформируйте PDF заново.",
      "selected": "Выберите месяц и отдел.",
      "ready": "PDF готов",
      "noAccess": "Нет доступа к этому отделу.",
      "assets": "Не удалось загрузить файлы PDF. Проверьте, что папки vendor и pdf-assets опубликованы вместе с приложением.",
      "cancelled": "Сеанс изменился. Откройте выгрузку заново.",
      "exportButton": "Выгрузка в PDF"
},
    en: {
      "title": "Export to PDF",
      "month": "Month and year",
      "department": "Department",
      "choose": "Select…",
      "noDept": "No department",
      "recordType": "Entry type",
      "allEntries": "All entries",
      "timerEntries": "Timer entries",
      "manualEntries": "Extra work entries",
      "build": "Generate PDF",
      "loading": "Loading records…",
      "building": "Generating PDF…",
      "empty": "No records for this month and selection.",
      "failed": "Could not generate PDF.",
      "close": "Close",
      "download": "Save PDF",
      "share": "Share PDF",
      "worker": "Worker", "allWorkers": "All workers",
      "workerFailed": "Could not load the worker list.", "retry": "Try again",
      "print": "Print",
      "preview": "PDF preview",
      "summary": "Workers: {workers} · Records: {records} · Pages: {pages}",
      "workerSummary": "{name} · Records: {records} · Pages: {pages} · Work time: {duration} · Quantity: {pieces} pcs",
      "personalSummary": "{name}\nRecords: {records} · Pages: {pages}\nWork time: {duration} · {pieces} pcs",
      "legacy": "Warning: {count} old quantity values contain text. Their TK is empty; source records are unchanged. Correct the quantities and generate again.",
      "selected": "Select a month and a department.",
      "ready": "PDF ready",
      "noAccess": "No access to this department.",
      "assets": "PDF assets could not be loaded. Publish the vendor and pdf-assets folders with the app.",
      "cancelled": "Your session changed. Reopen the export dialog.",
      "exportButton": "Export to PDF"
},
    et: {
      "title": "PDF-eksport",
      "month": "Kuu ja aasta",
      "department": "Osakond",
      "choose": "Vali…",
      "noDept": "Osakonnata",
      "recordType": "Kirje tüüp",
      "allEntries": "Kõik kirjed",
      "timerEntries": "Taimeri kirjed",
      "manualEntries": "Lisatöö kirjed",
      "build": "Loo PDF",
      "loading": "Laadin andmeid…",
      "building": "Loon PDF-i…",
      "empty": "Valitud kuul ja tingimustel kirjeid pole.",
      "failed": "PDF-i loomine ebaõnnestus.",
      "close": "Sulge",
      "download": "Salvesta PDF",
      "share": "Jaga PDF-i",
      "worker": "Töötaja", "allWorkers": "Kõik töötajad",
      "workerFailed": "Töötajate loendi laadimine ebaõnnestus.", "retry": "Proovi uuesti",
      "print": "Prindi",
      "preview": "PDF-i eelvaade",
      "summary": "Töötajaid: {workers} · Kirjeid: {records} · Lehti: {pages}",
      "workerSummary": "{name} · Kirjeid: {records} · Lehti: {pages} · Tööaeg: {duration} · Kogus: {pieces} tk",
      "personalSummary": "{name}\nKirjeid: {records} · Lehti: {pages}\nTööaeg: {duration} · {pieces} tk",
      "legacy": "Hoiatus: {count} varasemat koguse väärtust sisaldavad teksti. Nende TK on tühi; algandmeid ei muudeta. Paranda kogused ja loo PDF uuesti.",
      "selected": "Vali kuu ja osakond.",
      "ready": "PDF on valmis",
      "noAccess": "Puudub ligipääs sellele osakonnale.",
      "assets": "PDF-i faile ei õnnestunud laadida. Avalda rakendusega kaustad vendor ja pdf-assets.",
      "cancelled": "Seanss muutus. Ava eksport uuesti.",
      "exportButton": "PDF-eksport"
},
  };
  const tr = (key, values = {}) => (messages[typeof lang === 'string' ? lang : 'ru'] || messages.ru)[key].replace(/\{(\w+)\}/g, (_, k) => String(values[k] ?? ''));
  const el = id => document.getElementById(id);
  const icon = path => `<svg aria-hidden="true" focusable="false" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
  const overlay = document.createElement('div');
  overlay.className = 'pdf-overlay'; overlay.id = 'pdfExportOverlay'; overlay.hidden = true;
  overlay.innerHTML = `<section class="pdf-dialog" role="dialog" aria-modal="true" aria-labelledby="pdfTitle" tabindex="-1">
    <header class="pdf-head"><h2 id="pdfTitle" data-pdf-text="title"></h2><button type="button" class="pdf-close" id="pdfClose">×</button></header>
    <form id="pdfForm"><div class="pdf-grid">
      <div class="pdf-field" id="pdfPeriodField"><label id="pdfPeriodLabel" for="pdfPeriodButton" data-pdf-text="month"></label><div class="period-picker" id="pdfPeriod"></div></div>
      <div class="pdf-field full" id="pdfTypeField" hidden>
        <label for="pdfType" data-pdf-text="recordType"></label>
        <select id="pdfType" disabled>
          <option value="all" data-pdf-text="allEntries"></option>
          <option value="timer" data-pdf-text="timerEntries"></option>
          <option value="manual" data-pdf-text="manualEntries"></option>
        </select>
      </div>
      <div class="pdf-field" id="pdfDepartmentField"><label for="pdfTarget" id="pdfTargetLabel" data-pdf-text="department"></label>
        <div class="pdf-department"><svg class="ui-symbol" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="3" width="8" height="6" rx="1.5"/><rect x="2" y="15" width="8" height="6" rx="1.5"/><rect x="14" y="15" width="8" height="6" rx="1.5"/><path d="M12 9v3m-6 3v-3h12v3"/></svg><select id="pdfTarget" required></select></div>
      </div>
      <div class="pdf-field full" id="pdfWorkerField" hidden>
        <label for="pdfWorker" data-pdf-text="worker"></label><select id="pdfWorker"></select>
        <button type="button" id="pdfRetryWorkers" data-pdf-text="retry" hidden></button>
      </div>
    </div><div class="pdf-actions"><button type="submit" class="pdf-primary" id="pdfBuild" data-pdf-text="build"></button></div></form>
    <div class="pdf-status" id="pdfStatus" role="status" aria-live="polite"></div>
    <div class="pdf-preview" id="pdfPreview" hidden><div class="pdf-summary" id="pdfSummary"></div><p class="pdf-warning" id="pdfWarning"></p>
      <div class="pdf-actions pdf-file-actions">
        <a id="pdfDownload" class="pdf-primary" data-pdf-action="download">${icon('M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5')}</a>
        <button id="pdfShare" type="button" data-pdf-action="share">${icon('M12 15V3m-4 4 4-4 4 4M7 10H4v11h16V10h-3')}</button>
        <button id="pdfPrint" type="button" data-pdf-action="print">${icon('M7 8V3h10v5M7 17H4V9h16v8h-3M7 14h10v7H7zm9-3h1')}</button>
      </div>
      <iframe id="pdfFrame"></iframe>
    </div></section>`;
  document.body.appendChild(overlay);
  let selectedMonth;
  const monthPicker=window.ETimerPeriodPicker(el('pdfPeriod'),{
    mode:'month',minYear:1900,maxYear:9998,
    onSelect(month){
      if (busy) return false;
      selectedMonth=month;
      invalidate();
      if (workerState !== 'error') status('');
    }
  });
  let departments = [], generation = 0, busy = false, objectURL = null, previousFocus = null, abort = null;
  let pdfFile = null, dialogContext = null;
  let workers = [], workerRequest = null, workerState = 'idle';
  let assetsPromise = null;
  const exportButton = el('pdfExportBtn');
  const syncMenuLabel = () => {
    el('pdfExportLabel').textContent = tr('exportButton');
  };
  syncMenuLabel();
  function localize() {
    overlay.querySelectorAll('[data-pdf-text]').forEach(node => { node.textContent = tr(node.dataset.pdfText); });
    overlay.querySelectorAll('[data-pdf-action]').forEach(node => {
      node.title = tr(node.dataset.pdfAction);
      node.setAttribute('aria-label', node.title);
    });
    el('pdfClose').setAttribute('aria-label', tr('close'));
    el('pdfFrame').title = tr('preview');
  }
  new MutationObserver(() => {
    syncMenuLabel();
    if (!overlay.hidden) {
      monthPicker.set(selectedMonth,lang);
      localize();
      if (!el('pdfDepartmentField').hidden) {
        const selected = el('pdfTarget').value;
        fillTargets(); el('pdfTarget').value = selected;
        fillWorkers(el('pdfWorker').value);
      }
    }
  }).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  function status(text, kind = '') { el('pdfStatus').textContent = text; el('pdfStatus').className = 'pdf-status ' + kind; }
  function invalidate() {
    el('pdfPreview').hidden = true; el('pdfFrame').removeAttribute('src');
    el('pdfDownload').removeAttribute('href');
    pdfFile = null;
    el('pdfSummary').textContent = ''; el('pdfWarning').textContent = '';
    if (objectURL) URL.revokeObjectURL(objectURL);
    objectURL = null;
  }
  function setBusy(value) {
    busy = value;
    el('pdfForm').querySelectorAll('input,select,button').forEach(node => { node.disabled = value; });
    el('pdfForm').setAttribute('aria-busy', String(value));
    syncWorkerControls();
  }
  function close() {
    generation++; abort?.abort(); abort = null;
    dialogContext = null;
    resetWorkers();
    monthPicker.close(); overlay.hidden = true; invalidate(); setBusy(false); departments = [];
    el('pdfTarget').replaceChildren(); status('');
    if (previousFocus?.isConnected) previousFocus.focus();
    previousFocus = null;
  }
  function authorized() {
    return !!currentUser?.id && currentProfile?.id === currentUser.id && !!currentProfile.company_id &&
      !currentProfile.archived_at && !el('authScreen').classList.contains('show') &&
      (currentProfile.role === 'worker' || managesRecords());
  }
  function sameAccount(ctx) {
    return !!ctx && authorized() && currentUser.id === ctx.user &&
      currentProfile.company_id === ctx.company && currentProfile.role === ctx.role;
  }
  function context() {
    if (!authorized()) throw new Error(tr('noAccess'));
    return { user: currentUser.id, company: currentProfile.company_id, role: currentProfile.role };
  }
  function guard(token, ctx) {
    if (token !== generation || overlay.hidden || !sameAccount(ctx)) throw new Error(tr('cancelled'));
  }
  function fillTargets() {
    const target = el('pdfTarget');
    target.replaceChildren(new Option(tr('choose'), ''));
    if (isModerator() || (isDepartmentHead() && departments.length)) target.add(new Option(tr('noDept'), '__all__'));
    for (const item of departments) target.add(new Option(item.name || '—', item.id));
  }
  function syncWorkerControls() {
    const pending = workerState === 'loading' || workerState === 'error';
    el('pdfTarget').disabled = busy || el('pdfDepartmentField').hidden;
    el('pdfType').disabled = busy || el('pdfTypeField').hidden;
    el('pdfWorker').disabled = busy || pending || el('pdfWorkerField').hidden;
    el('pdfBuild').disabled = busy || pending;
    el('pdfRetryWorkers').hidden = workerState !== 'error';
  }
  function fillWorkers(selected = '') {
    const select = el('pdfWorker');
    if (el('pdfWorkerField').hidden) {
      select.replaceChildren();
      syncWorkerControls();
      return;
    }
    select.replaceChildren(new Option(tr(workerState === 'loading' ? 'loading' : 'allWorkers'), ''));
    for (const worker of workers) {
      const suffix = worker.archived_at ? ' · ' + t('archiveLabel') : '';
      select.add(new Option((worker.name || '—') + suffix, worker.id));
    }
    if (workers.some(worker => worker.id === selected)) select.value = selected;
    syncWorkerControls();
  }
  function resetWorkers() {
    workerRequest?.abort();
    workerRequest = null;
    workers = [];
    workerState = 'idle';
    el('pdfWorkerField').hidden = true;
    fillWorkers();
  }
  function profilesForExport(ctx, signal, check) {
    if (ctx.role === 'worker') return [{id:ctx.user, name:currentProfile.name}];
    return ETimerPDF.fetchAll(() => {
      const query = ctx.role === 'department_head'
        ? supabaseClient.rpc('department_head_workers')
        : supabaseClient.from('profiles').select('id,name,role,archived_role,archived_at').eq('company_id',ctx.company);
      return query.order('id').abortSignal(signal);
    }, check);
  }
  // The directory is independent of month and does not require downloading entries.
  async function loadWorkers() {
    resetWorkers();
    if (el('pdfTarget').value !== '__all__' || !managesRecords() || !sameAccount(dialogContext)) return;
    const ctx = dialogContext, token = generation;
    const request = new AbortController();
    workerRequest = request;
    const check = () => {
      guard(token, ctx);
      if (request.signal.aborted) throw new Error(tr('cancelled'));
    };
    el('pdfWorkerField').hidden = false;
    workerState = 'loading';
    fillWorkers();
    try {
      const names = await profilesForExport(ctx, request.signal, check);
      check();
      workers = names.filter(p => (p.archived_role || p.role) === 'worker')
        .sort((a,b) => (a.name || '').localeCompare(b.name || '',lang) || a.id.localeCompare(b.id));
      workerState = 'ready';
    } catch (error) {
      if (request.signal.aborted || generation !== token || overlay.hidden) return;
      workerState = 'error';
      status(tr('workerFailed'), 'error');
    } finally {
      if (workerRequest === request) fillWorkers();
    }
  }
  function filtersChanged() {
    invalidate();
    status('');
    void loadWorkers();
  }
  async function availableDepartments(ctx, check, records = []) {
    if (ctx.role === 'worker') {
      const ids = [...new Set(records.map(r => r.department_id).filter(Boolean))];
      if (!ids.length) return [];
      return ETimerPDF.fetchAll(() => supabaseClient.from('departments').select('id,name')
        .eq('company_id',ctx.company).in('id',ids).order('id').abortSignal(abort.signal),check);
    }
    if (ctx.role === 'department_head') {
      const assignments = await ETimerPDF.fetchAll(() => supabaseClient.from('department_head_assignments')
        .select('department_id,departments!inner(id,name,active,company_id)')
        .eq('head_id', ctx.user).eq('departments.company_id', ctx.company).eq('departments.active',true)
        .order('department_id').abortSignal(abort.signal),check);
      return assignments.map(row=>row.departments).sort((a,b)=>a.name.localeCompare(b.name,lang));
    }
    return ETimerPDF.fetchAll(() => supabaseClient.from('departments').select('id,name')
      .eq('company_id',ctx.company).order('name').order('id').abortSignal(abort.signal),check);
  }
  async function open() {
    let ctx; try { ctx = context(); } catch (err) { alert(err.message); return; }
    dialogContext = ctx;
    previousFocus = document.activeElement; el('menuPanel').classList.remove('show');
    resetWorkers();
    invalidate(); overlay.hidden = false;
    const personal = ctx.role === 'worker';
    el('pdfPeriodField').classList.toggle('full', personal);
    el('pdfTypeField').hidden = !personal;
    el('pdfType').value = 'all';
    el('pdfDepartmentField').hidden = personal;
    el('pdfTarget').required = !personal;
    localize();
    const today = new Date();
    selectedMonth = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}`;
    monthPicker.set(selectedMonth,lang);
    el('pdfTarget').replaceChildren(new Option(tr('loading'), ''));
    const token = ++generation; abort?.abort(); abort = new AbortController();
    setBusy(true); status(tr('loading')); el('pdfClose').focus();
    try {
      if (personal) { el('pdfTarget').replaceChildren(); status(''); return; }
      const check = () => guard(token, ctx);
      const units = await availableDepartments(ctx,check);
      check();departments=units;fillTargets();status('');
    } catch (err) { if (token === generation) status(tr('failed') + ' ' + (err.message || ''), 'error'); }
    finally { if (token === generation) setBusy(false); }
  }
  function script(src, globalName) {
    if (window[globalName]) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const node = document.createElement('script'); node.src = src;
      node.onload = () => window[globalName] ? resolve() : reject(new Error(tr('assets')));
      node.onerror = () => { node.remove(); reject(new Error(tr('assets'))); };
      document.head.appendChild(node);
    });
  }
  function decodeAsset(value) {
    const binary = atob(value); const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  async function loadAssets() {
    if (!assetsPromise) assetsPromise = (async () => {
      await Promise.all([script('vendor/pdf-lib.min.js', 'PDFLib'), script('vendor/fontkit.umd.min.js', 'fontkit')]);
      // The inline copy keeps exports working on hosts that do not serve binary
      // files correctly (and when an installed PWA has an old base URL).
      if (window.ETimerPdfAssets?.templateBytes && window.ETimerPdfAssets?.fontBytes) {
        return { PDFLib: window.PDFLib, fontkit: window.fontkit,
          templateBytes: decodeAsset(window.ETimerPdfAssets.templateBytes),
          fontBytes: decodeAsset(window.ETimerPdfAssets.fontBytes) };
      }
      const get = async relativePath => {
        const url = new URL(relativePath, document.baseURI).href;
        let response;
        try { response = await fetch(url, { cache: 'no-store' }); }
        catch (error) { throw new Error(`${tr('assets')} (${url}: ${error.message || error})`); }
        if (!response.ok) throw new Error(`${tr('assets')} (${url}: HTTP ${response.status})`);
        return new Uint8Array(await response.arrayBuffer());
      };
      const [templateBytes, fontBytes] = await Promise.all([get('pdf-assets/blank.pdf'), get('pdf-assets/DejaVuSans.ttf')]);
      return { PDFLib: window.PDFLib, fontkit: window.fontkit, templateBytes, fontBytes };
    })().catch(err => { assetsPromise = null; throw err; });
    return assetsPromise;
  }
  async function generate(event) {
    event.preventDefault(); if (busy || overlay.hidden || workerState === 'loading' || workerState === 'error') return;
    invalidate();
    monthPicker.close();
    const ctx = dialogContext, month = selectedMonth;
    if (!sameAccount(ctx)) { close(); return; }
    const personal = ctx.role === 'worker', head = ctx.role === 'department_head';
    const type = personal ? el('pdfType').value : 'all';
    if (!['all', 'timer', 'manual'].includes(type)) { status(tr('failed'), 'error'); return; }
    const department = personal ? null : el('pdfTarget').value;
    const across = department === '__all__';
    let workerId = personal ? ctx.user : '';
    if (!personal) {
      if (head && !departments.length) { status(tr('noAccess'), 'error'); return; }
      if (across) {
        workerId = el('pdfWorker').value;
        if (workerState !== 'ready' || (workerId && !workers.some(w => w.id === workerId))) {
          status(tr('selected'), 'error'); return;
        }
      } else if (!departments.some(d => d.id === department)) {
        status(tr('selected'), 'error'); return;
      }
    }
    const scope = !personal && !across ? 'department' : workerId ? 'worker' : 'company';
    const target = scope === 'department' ? department : workerId || ctx.company;
    let range;
    try { range = ETimerPDF.monthRange(month); }
    catch (err) { status(tr('selected'), 'error'); return; }
    const token = ++generation; abort?.abort(); abort = new AbortController();
    const check = () => guard(token, ctx);
    setBusy(true); status(tr('loading'));
    try {
      const types = type === 'all' ? ['timer', 'manual'] : [type];
      const signal = abort.signal;
      const batches = await Promise.all(types.map(async recordType => {
        const table = recordType === 'manual' ? 'manual_work_records' : 'work_records';
        const fields = 'id,user_id,company_id,department_id,work_date,start_time,end_time,' + (recordType === 'manual' ? 'work_type,quantity_or_notes' : 'store_name,duration_seconds,assembly_seconds');
        const rows = await ETimerPDF.fetchAll(() => {
          let q = supabaseClient.from(table).select(fields).eq('company_id', ctx.company).gte('work_date', range.start).lt('work_date', range.end);
          if (head && across) q = q.in('department_id', departments.map(d => d.id));
          else if (department && !across) q = q.eq('department_id', department);
          if (workerId) q = q.eq('user_id', workerId);
          return q.order('work_date').order('start_time').order('id').abortSignal(signal);
        }, check);
        return rows.map(row => ({ ...row, record_type:recordType }));
      }));
      check();
      const records = batches.flat();
      if (records.some(row => row.company_id !== ctx.company || (workerId && row.user_id !== workerId))) throw new Error(tr('noAccess'));
      if (!records.length) { status(tr('empty')); return; }
      const [freshProfiles, freshDepartments] = await Promise.all([
        profilesForExport(ctx, signal, check),
        availableDepartments(ctx,check,records)
      ]);
      check();
      if (head) {
        const allowed = new Set(freshDepartments.map(d => d.id));
        if (records.some(row => !allowed.has(row.department_id))) throw new Error(tr('noAccess'));
      }
      status(tr('building'));
      const prepared = ETimerPDF.prepare({ records, profiles:freshProfiles, departments:freshDepartments, companyId:ctx.company, month, type, scope, target });
      const [assets, form]=await Promise.all([loadAssets(),readCompanyTemplate(ctx.company,'manual',true)]);
      check();
      const result=await ETimerPDF.build(prepared,{...assets,templateBytes:form.bytes||assets.templateBytes});check();
      pdfFile = new File([result.bytes], `ETimer_${month}_${type}.pdf`, {type:'application/pdf'});
      objectURL = URL.createObjectURL(pdfFile);
      el('pdfDownload').href = objectURL; el('pdfDownload').download = pdfFile.name;
      el('pdfFrame').src = objectURL;
      el('pdfSummary').textContent = personal ? tr('personalSummary', result.pageCounts[0]) :
        tr('summary', {workers:result.pageCounts.length, records:prepared.recordCount, pages:result.pages}) +
        '\n' + result.pageCounts.map(p => tr('workerSummary',p)).join('\n');
      el('pdfWarning').textContent = prepared.legacyQuantity ? tr('legacy', {count:prepared.legacyQuantity}) : '';
      el('pdfPreview').hidden = false; status(tr('ready'), 'success');
    } catch (err) { if (token === generation) { invalidate(); status(tr('failed') + ' ' + (err.message || ''), 'error'); } }
    finally { if (token === generation) setBusy(false); }
  }
  exportButton.addEventListener('click', open);
  el('pdfClose').addEventListener('click', close);
  overlay.addEventListener('click', e => { if (e.target === overlay) close(); });
  el('pdfForm').addEventListener('submit', generate);
  el('pdfTarget').addEventListener('change', filtersChanged);
  el('pdfType').addEventListener('change', () => { invalidate(); status(''); });
  el('pdfWorker').addEventListener('change', () => { invalidate(); status(''); });
  el('pdfRetryWorkers').addEventListener('click', filtersChanged);
  function fileReady() {
    if (!pdfFile || !objectURL || overlay.hidden) return false;
    if (!sameAccount(dialogContext)) { close(); return false; }
    return true;
  }
  el('pdfDownload').addEventListener('click', event => { if (!fileReady()) event.preventDefault(); });
  el('pdfShare').addEventListener('click', () => {
    if (!fileReady()) return;
    const file = pdfFile;
    const isCurrent = () => file === pdfFile && !overlay.hidden && sameAccount(dialogContext);
    void window.ETimerSharePDF(file, objectURL, el('pdfStatus'), isCurrent);
  });
  el('pdfPrint').addEventListener('click', () => {
    if (!fileReady()) return;
    try { el('pdfFrame').contentWindow.focus(); el('pdfFrame').contentWindow.print(); }
    catch (_) { window.open(objectURL, '_blank', 'noopener'); }
  });
  overlay.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    if (e.key !== 'Tab') return;
    const items = [...overlay.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled),a[href],iframe')].filter(n => n.getClientRects().length);
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  });
  window.ETimerPdfUI = { reset: close };
})();
