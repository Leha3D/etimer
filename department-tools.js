/* Company templates and the department directory use the signed-in Supabase client. */
const departmentWords={
  changeWorker:['Изменить работника','Edit worker','Muuda töötajat'],
  passwordOptional:['Новый пароль (необязательно)','New password (optional)','Uus parool (valikuline)'],
  passwordKeep:['Оставьте поле пароля пустым, чтобы сохранить прежний пароль.','Leave blank to keep the current password','Senise parooli säilitamiseks jäta tühjaks'],
  emailUsed:['Этот адрес уже используется.','This email address is already in use.','See e-posti aadress on juba kasutusel.'],
  emailInvalid:['Проверьте адрес электронной почты.','Check the email address.','Kontrolli e-posti aadressi.'],
  passwordPolicy:['Укажите другой пароль длиной от 6 символов.','Choose a different password of at least 6 characters.','Vali teine, vähemalt 6 tähemärgi pikkune parool.'],
  blockedWorker:['Работник больше недоступен или у вас нет прав на этот отдел.','Worker unavailable or department access denied.','Töötaja pole saadaval või puudub ligipääs osakonnale.'],
  workerChanged:['Данные изменились. Откройте карточку работника заново.','Details have changed. Reopen the worker profile.','Andmed on muutunud. Ava töötaja andmed uuesti.'],
  accountCheck:['Сохранение не подтверждено. Проверьте данные работника перед повтором.','Save not confirmed. Check the worker details before retrying.','Salvestamine pole kinnitatud. Enne uuesti proovimist kontrolli töötaja andmeid.'],
  accountRejected:['Проверьте почту и требования к паролю.','Check the email address and password requirements.','Kontrolli e-posti aadressi ja paroolinõudeid.'],
  confirmCredentials:['Изменить данные для входа этого работника?','Change this worker’s sign-in details?','Kas muuta selle töötaja sisselogimisandmeid?'],
  workersTab:['Работники','Workers','Töötajad'],workerPanelsTab:['Блоки работника','Worker panels','Töötaja vaated'],
  departmentLabel:['Отдел','Department','Osakond'],deptAll:['Все мои отделы','All my departments','Kõik minu osakonnad'],
  registerWorker:['Зарегистрировать работника','Register worker','Registreeri töötaja'],
  restoreWorker:['Вернуть из архива','Restore worker','Taasta arhiivist'],
  restored108:['Работник возвращён в активный список.','Worker restored to the active list.','Töötaja on taas aktiivsete töötajate loendis.'],
  confirmRestore:['Вернуть работника в активный список?','Restore this worker to the active list?','Kas taastada töötaja aktiivsete töötajate loendisse?'],
  confirmArchive108:['Работник потеряет доступ к приложению. История сохранится. Вернуть его можно во вкладке «Архив». Архивировать?','The worker will lose access. Their history will be kept. You can restore them from Archived. Archive this worker?','Töötaja kaotab ligipääsu. Ajalugu säilib ja töötaja saab arhiivist taastada. Kas arhiveerida?'],
  timerHelpExample:['09:00 → 09:30 · 30 мин','09:00 → 09:30 · 30 min','09:00 → 09:30 · 30 min'],
  extraHelpExample:['Разгрузка · 12 шт.','Unloading · 12 pcs','Mahalaadimine · 12 tk'],
  carHelpExample:['Tallinn → Jüri · 18 км','Tallinn → Jüri · 18 km','Tallinn → Jüri · 18 km'],
  timerHelpTitle:['О таймере','About the timer','Taimeri kohta'],
  extraHelpTitle:['О дополнительных работах','About additional work','Lisatööde kohta'],
  carHelpTitle:['Об автокомпенсации','About car compensation','Autohüvitise kohta'],
  timerHelp:['Работник выбирает магазин, запускает таймер и завершает смену. В этой же группе можно внести время вручную и посмотреть последние записи.','Workers choose a store, start the timer and stop it when finished. They can also enter times manually and view recent records.','Töötaja valib kaupluse, käivitab taimeri ja lõpetab töö. Samas vaates saab aega käsitsi lisada ja viimaseid kirjeid vaadata.'],
  extraHelp:['Отдельная запись для задания. Работник указывает вид работы и при необходимости количество или время.','A separate entry for a task. Workers enter the type of work and, when needed, the quantity or time.','Ülesande jaoks tehakse eraldi kirje. Töötaja sisestab töö liigi ning vajadusel koguse või aja.'],
  carHelp:['Значок автомобиля открывает отчёт о рабочих поездках. Работник заполняет данные машины, даты, маршрут и километры.','The car icon opens a business trip report. Workers enter vehicle details, dates, routes and kilometres.','Autoikoon avab töösõitude aruande. Töötaja sisestab auto andmed, kuupäevad, marsruudid ja kilomeetrid.'],
  accountMissing108:['Учётная запись для входа удалена. Обратитесь к администратору для восстановления доступа.','The sign-in account was deleted. Contact the administrator to recover access.','Sisselogimiskonto on kustutatud. Ligipääsu taastamiseks pöördu administraatori poole.'],
  archiveIncomplete108:['Модератору нужно завершить архивирование в управлении компанией.','Ask the moderator to finish archiving in Company management.','Palu moderaatoril ettevõtte halduses arhiveerimine lõpule viia.'],
  otherBan108:['У аккаунта есть отдельная блокировка. Обратитесь к администратору.','The account has a separate sign-in block. Contact the administrator.','Kontol on eraldi sisselogimiskeeld. Pöördu administraatori poole.'],
  deptSaved108:['Сохранено','Saved','Salvestatud'],deptNoPeople:['В этом списке пока нет работников.','No workers in this list yet.','Selles loendis pole veel töötajaid.'],
  companyTemplates:['Бланки компании','Company templates','Ettevõtte vormid'],templateKind108:['Вид бланка','Template type','Vormi liik'],
  tplWork:['Отчёт по работам','Work report','Tööaruanne'],tplCurrent:['Сейчас используется','Current template','Praegune vorm'],
  tplReplace:['Заменить бланк','Replace template','Asenda vorm'],tplExamplePdf:['Образец PDF','PDF sample','PDF-näidis'],
  tplExampleExcel:['Образец Excel','Excel sample','Exceli näidis'],tplCaption:['Бланк','Template','Vorm'],
  tplNameLegacy:['Бланк компании (PDF)','Company template (PDF)','Ettevõtte vorm (PDF)'],
  tplChangeNote:['Таймер и дополнительные работы используют один бланк. В смешанной выгрузке они остаются на отдельных листах.','Timer and additional work use this form on separate sheets.','Taimeri kirjed ja lisatööd kasutavad sama vormi eraldi lehtedel.'],
  tplExcelNote:['Выберите пустой PDF или однолистовой XLSX по образцу, до 5 МБ. В Excel можно использовать заполненный пример. ETimer очистит поля работника и строки поездок.','Choose a blank PDF or a single-sheet XLSX based on the sample, up to 5 MB. You can use a filled Excel example. ETimer clears the worker fields and trip rows.','Vali tühi PDF või näidisel põhinev ühe lehega XLSX (kuni 5 MB). Kasutada võib ka täidetud Exceli näidist. ETimer tühjendab töötaja väljad ja sõitude read.'],
  tplCleared:['Поля отчёта и поездки из примера очищены. В предпросмотре показана тестовая поездка. Перед публикацией проверьте шапку, подписи и остальной текст бланка.','The example’s report fields and trips have been cleared. The preview shows a test trip. Check the header, signatures and remaining text before publishing.','Näidise aruandeväljad ja sõitude read on tühjendatud. Eelvaates kuvatakse proovisõit. Enne avaldamist kontrolli päist, allkirju ja ülejäänud teksti.'],
  tplLayoutIssue:['Проверьте поле или структуру Excel','Check the Excel field or layout','Kontrolli Exceli välja või vormi ülesehitust'],
  tplExcelBad:['Не удалось прочитать Excel. Используйте однолистовой XLSX по образцу, до 5 МБ.','Could not read the workbook. Use a single-sheet XLSX based on the sample, up to 5 MB.','Exceli faili lugemine ebaõnnestus. Kasuta näidisel põhinevat ühe lehega XLSX-faili (kuni 5 MB).'],
  tplPending:['К применению','Ready to apply','Rakendamiseks valitud'],
  tplManual:['Дополнительная работа','Additional work','Lisatöö'],tplCar:['Автокомпенсация','Car compensation','Autohüvitis'],
  tplStandard:['Стандартный','Standard','Standardvorm'],tplUploaded:['Загруженный','Uploaded','Üleslaaditud'],
  tplActive:['Использовать','Use template','Kasutatav vorm'],tplChoose:['Выбрать PDF','Choose PDF','Vali PDF'],
  tplPublish:['Применить для компании','Apply for company','Rakenda ettevõttele'],
  tplReady:['Бланк компании обновлён.','Company template updated.','Ettevõtte vorm on uuendatud.'],
  tplPreview:['Проверьте бланк перед применением.','Review the template before applying.','Kontrolli vormi enne rakendamist.'],
  tplNote:['Выберите пустой PDF до 5 МБ. Первая страница будет приведена к размеру бланка. Проверьте расположение полей по образцу.','Choose a blank PDF up to 5 MB. Its first page is fitted to the form size. Check that the fields align with the sample.','Vali kuni 5 MB suurune tühi PDF. Esimene leht sobitatakse vormi mõõtu. Kontrolli näidise järgi väljade paigutust.'],
  tplFromDevice:['Взять прежний бланк с этого устройства','Use previous template from this device','Kasuta selle seadme varasemat vormi'],
  tplSample:['Скачать образец','Download sample','Laadi näidis alla'],
  tplBad:['Не удалось прочитать PDF. Проверьте формат, размер и защиту файла.','Could not read the PDF. Check its format, size and password protection.','PDF-i lugemine ebaõnnestus. Kontrolli vormingut, suurust ja paroolikaitset.'],
  password108:['Пароль','Password','Parool'],cancel108:['Отмена','Cancel','Loobu']
};
for(const [key,words] of Object.entries(departmentWords)){
  ['ru','en','et'].forEach((locale,i)=>translations[locale][key]=words[i]);
}
function departmentError(error){
  const key={email_used:'emailUsed',invalid_email:'emailInvalid',password_policy:'passwordPolicy',check_account:'accountCheck',account_rejected:'accountRejected',unauthorized:'blockedWorker',configuration:'saveFailed',invalid_request:'saveFailed',auth_missing:'accountMissing108',archive_incomplete:'archiveIncomplete108',separate_ban:'otherBan108',settings_changed:'workerChanged',department_scope:'blockedWorker'}[error?.message];
  return key?t(key):error?.message||t('saveFailed');
}
async function readCompanyTemplate(company,kind,content=false){
  const {data,error}=await supabaseClient.rpc('company_template_v109',{p_company:company,p_kind:kind,p_content:content});
  if(error)throw error;
  if(typeof data?.enabled!=='boolean'||!['pdf','xlsx'].includes(data.format)||!Number.isSafeInteger(data.revision)
      || (kind==='manual'&&data.format!=='pdf') || (content&&data.enabled&&!data.file))throw Error(t('loadFailed'));
  const bytes=content&&data.enabled?Uint8Array.from(atob(data.file),c=>c.charCodeAt(0)):null;
  return {enabled:data.enabled,revision:data.revision,name:data.name,format:data.format,bytes};
}
function companyTemplateLabel(info){
  if(!info?.enabled)return t('tplStandard');
  return info.name||t('tplNameLegacy');
}
(()=>{
  const dialog=$('departmentPanel'), filter=$('deptFilter'),form=$('deptPerson'),list=$('deptPeople'),feedback=$('deptFeedback');
  const members=form.elements;
  let depts=[],people=[],editing=null,tab='active',generation=0,opening=0,locked=false,ready=false;
  const actions=$('deptTabs').querySelectorAll('[data-view]');
  function notice(text='',bad=false){
    feedback.textContent=text;feedback.className='mod-status '+(bad?'err':'ok');
    if(bad && dialog.open)feedback.scrollIntoView({block:'nearest'});
  }
  let editRequest=0;
  function hideForm(){
    editRequest++;form.hidden=true;form.reset();editing=null;
    form.querySelectorAll('details').forEach(node=>node.open=false);
    list.hidden=false;$('deptRosterFilter').hidden=false;$('deptAdd').hidden=tab!=='active';
  }
  function switchTab(next){
    tab=next;hideForm();notice();
    actions.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.view===tab)));
    draw();
  }
  function draw(){
    list.replaceChildren();if(!ready)return;
    const visible=people.filter(w=>w.archived===(tab==='archive')&&(!filter.value||w.department_id===filter.value));
    if(!visible.length){list.textContent=t('deptNoPeople');return;}
    for(const w of visible){
      const row=document.createElement('div'),who=document.createElement('div'),dept=document.createElement('small'),buttons=document.createElement('div');
      row.className='dept-row';who.className='who';buttons.className='actions';who.textContent=w.name;
      dept.textContent=depts.find(d=>d.id===w.department_id)?.name||'';who.append(dept);
      for(const [key,label] of w.archived?[['restore','restoreWorker']]:[['edit','editAction'],['archive','archiveWorkerAction']]){
        const b=document.createElement('button');b.type='button';b.dataset.person=w.id;b.dataset.action=key;
        b.title=t(label);b.setAttribute('aria-label',b.title+' · '+w.name);
        b.className='team-action'+(key==='archive'?' danger':'');
        b.innerHTML=uiSymbol(key);buttons.append(b);
      }
      row.append(who,buttons);list.append(row);
    }
  }
  async function load(keep=''){
    const epoch=++generation,p=currentProfile;ready=false;list.replaceChildren();$('deptAdd').disabled=true;notice(t('loading'));
    try{
      const [ds,ws]=await Promise.all([
        allAccountRows(()=>supabaseClient.from('departments').select('id,name').eq('company_id',p.company_id).eq('active',true).order('name').order('id')),
        allAccountRows(()=>supabaseClient.rpc('head_directory_v108').order('name').order('id'))
      ]);
      if(epoch!==generation||!dialog.open||p!==currentProfile)return;
      depts=ds;people=ws;ready=true;filter.replaceChildren(new Option(t('deptAll'),''));
      ds.forEach(d=>filter.add(new Option(d.name,d.id)));filter.value=ds.some(d=>d.id===keep)?keep:'';
      $('deptAdd').disabled=!ds.length;notice();draw();
    }catch(e){if(epoch===generation&&dialog.open)notice(departmentError(e),true);}
  }
  async function account(body) {
    const {data,error}=await supabaseClient.functions.invoke('department-worker',{body});
    if(error||data?.error){
      const details=error?.context?.clone ? await error.context.clone().json().catch(()=>null) : null;
      throw Error(details?.error||data?.error||'check_account');
    }
    if(body.action==='details'){
      const w=data?.worker;
      if(w?.id!==body.id || !depts.some(d=>d.id===w.department_id) ||
        !['show_timer_panels','show_extra_panels','show_auto_comp'].every(k=>typeof w[k]==='boolean'))
        throw Error('department_scope');
      return w;
    }
    if(!data?.success)throw Error('check_account');
    return {data};
  }
  async function showForm(worker){
    if(!ready||locked||!isDepartmentHead())return;
    hideForm();const request=editRequest,profile=currentProfile;
    const current=()=>request===editRequest && dialog.open && profile===currentProfile && !locked;
    notice(worker?t('loading'):'');
    let person=null;
    if(worker){
      try{person=await account({action:'details',id:worker.id});}
      catch(e){if(current())notice(departmentError(e),true);return;}
    }
    if(!current())return;
    notice();editing=person;
    $('deptFormTitle').textContent=t(person?'changeWorker':'registerWorker');
    members.name.value=person?.name||'';
    members.department.replaceChildren(new Option(t('chooseDepartment'),''));
    for(const d of depts)members.department.add(new Option(d.name,d.id));
    members.department.value=person?.department_id||filter.value||(depts.length===1?depts[0].id:'');
    members.email.value=person?.email||'';
    members.password.required=!person;members.password.value='';
    members.password.placeholder=t('teamPasswordMin');$('deptPasswordHelp').hidden=!person;
    $('deptPasswordLabel').textContent=t(person?'passwordOptional':'password108');
    $('panelTimer').checked=person?.show_timer_panels??true;
    $('panelExtra').checked=person?.show_extra_panels??true;
    $('panelAutoComp').checked=person?.show_auto_comp??true;
    list.hidden=true;$('deptRosterFilter').hidden=true;$('deptAdd').hidden=true;form.hidden=false;
    dialog.scrollTop=0;members.name.focus({preventScroll:true});
  }
  async function mutate(operation,done){
    if(locked||!ready||!isDepartmentHead())return;
    editRequest++;locked=true;$('departmentPanelClose').disabled=true;const epoch=generation,instance=opening,p=currentProfile,keep=filter.value;
    const current=()=>epoch===generation&&p===currentProfile&&dialog.open;
    $('deptRoster').inert=true;$('deptTabs').inert=true;notice(t('manualSaving'));
    try{
      const {data,error}=await operation();
      if(error){
        if(error.context?.clone){const payload=await error.context.clone().json().catch(()=>null);if(payload?.error)throw Error(payload.error);}
        throw error;
      }
      if(data?.error)throw Error(data.error);
      if(!current())return;hideForm();await load(keep);
      if(opening===instance && dialog.open && p===currentProfile && ready){notice(t(done));await initModeratorRecentView();}
    }catch(e){if(opening===instance&&dialog.open&&p===currentProfile)notice(departmentError(e),true);}
    finally{if(opening===instance&&dialog.open&&p===currentProfile){locked=false;$('departmentPanelClose').disabled=false;$('deptRoster').inert=false;$('deptTabs').inert=false;}}
  }
  dialog.addEventListener('cancel',e=>{if(locked)e.preventDefault();});
  $('departmentMenuBtn').onclick=()=>{
    if(!isDepartmentHead())return;
    $('menuPanel').classList.remove('show');$('menuBtn').setAttribute('aria-expanded','false');
    opening++;locked=false;$('departmentPanelClose').disabled=false;ready=false;$('deptRoster').inert=false;$('deptTabs').inert=false;switchTab('active');dialog.showModal();void load();
  };
  dialog.addEventListener('close',()=>{if(dialog.open)return;opening++;generation++;ready=false;people=[];depts=[];hideForm();list.replaceChildren();});
  actions.forEach(b=>b.onclick=()=>switchTab(b.dataset.view));
  filter.onchange=()=>{hideForm();notice();draw();};
  $('deptAdd').onclick=()=>showForm(null);$('deptCancel').onclick=()=>{hideForm();notice();};
  list.onclick=e=>{
    const b=e.target.closest('button[data-person]'),w=people.find(person=>person.id===b?.dataset.person);
    if(!w||locked)return;
    if(b.dataset.action==='edit'){showForm(w);return;}
    const archive=b.dataset.action==='archive';
    if(!archive&&!w.auth_ready){notice(t('archiveIncomplete108'),true);return;}
    if(confirm(w.name+'\n\n'+t(archive?'confirmArchive108':'confirmRestore')))
      void mutate(()=>supabaseClient.rpc('worker_archive_state_v108',{p_worker:w.id,p_archive:archive}),archive?'archiveWorkerDone':'restored108');
  };
  form.onsubmit=e=>{
    e.preventDefault();
    if(form.hidden||locked||!ready||!isDepartmentHead())return;
    const name=members.name.value.trim(),dep=members.department.value,w=editing;
    const email=members.email.value.trim(),password=members.password.value;
    if(!name||!depts.some(d=>d.id===dep)){notice(t('saveFailed'),true);return;}
    const changed=w&&(password||email.toLowerCase()!==w.email?.toLowerCase());
    if(changed && !confirm(w.name+'\n'+email+'\n\n'+t('confirmCredentials')))return;
    const body={
      action:w?'edit':'create',name,department_id:dep,email,
      show_timer_panels:$('panelTimer').checked,show_extra_panels:$('panelExtra').checked,
      show_auto_comp:$('panelAutoComp').checked,
      ...(w?{id:w.id,expected:w}:{}),...(password?{password}:{})
    };
    void mutate(()=>account(body),'deptSaved108');
  };
  for(const [listId,mod] of [['modWorkerList',true],['workerList',false]]){
    $(listId).addEventListener('click',async e=>{
      const b=e.target.closest('[data-worker-restore]');if(!b||b.disabled||(mod?!isModerator():!isAdmin()))return;
      const name=b.closest('.mod-row,.worker-row')?.querySelector('.worker-name')?.firstChild?.textContent||'';
      if(!confirm(name+'\n\n'+t('confirmRestore')))return;
      const p=currentProfile,status=$(mod?'modStatus':'adminStatus');b.disabled=true;
      try{
        const {error}=await supabaseClient.rpc('worker_archive_state_v108',{p_worker:b.dataset.workerRestore,p_archive:false});if(error)throw error;
        if(p!==currentProfile)return;if(mod){await loadModWorkers();if(p===currentProfile)await initModeratorRecentView();}else await loadWorkers();
        if(p===currentProfile)status.textContent=t('restored108');
      }catch(err){if(p===currentProfile)status.textContent=departmentError(err);}finally{b.disabled=false;}
    });
  }
  // These labels are installed after the main application dictionary.
  $('deptCancel').dataset.i18n='cancel108';
  dialog.querySelectorAll('[data-i18n-aria]').forEach(n=>n.setAttribute('aria-label',t(n.dataset.i18nAria)));
  for(const n of [...dialog.querySelectorAll('[data-i18n]'),...$('companyTemplatesBtn').querySelectorAll('[data-i18n]')])n.textContent=t(n.dataset.i18n);
})();

