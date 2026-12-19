import {labels} from './labels.js?v=120';
import {ROWS,monthDays,validate,makeWorkbook} from './report.js?v=100';
import {makePrintPDF,readArtwork} from './preview.js?v=108';
import {vehicles,updateVehicles} from './cars.js';

const asset=name=>new URL(name,import.meta.url).href;
let dialog=null,draft=null,styleReady,zipReady;
let printDeps;
const pad=n=>String(n).padStart(2,'0');
function today(){const d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;}
function fresh(p){const reportDate=today();return {month:reportDate.slice(0,7),reportDate,company:p.company,name:p.name,department:'',job:'',model:'',plate:'',use:'',days:new Set(),step:1,same:true,common:{purpose:'',km:''},perDay:new Map()};}
function resource(tag,attrs){return new Promise((ok,fail)=>{const el=Object.assign(document.createElement(tag),attrs);el.onload=ok;el.onerror=()=>{el.remove();fail(Error('asset'));};document.head.append(el);});}
function style(){return styleReady??=resource('link',{rel:'stylesheet',href:asset('form.css?v=113')}).catch(e=>{styleReady=null;throw e;});}
function zipLib(){return zipReady??=resource('script',{src:asset('jszip.min.js')}).then(()=>window.JSZip).catch(e=>{zipReady=null;throw e;});}
function printAssets(){
  const load=(key,path)=>window[key]?Promise.resolve(window[key]):resource('script',{src:asset('print-vendor/'+path)}).then(()=>window[key]);
  return printDeps??=Promise.all([load('PDFLib','pdf-lib.min.js'),load('fontkit','fontkit.umd.min.js'),zipLib(),
    fetch(asset('print-form.zip?v=101')).then(r=>{if(!r.ok)throw Error('artwork');return r.arrayBuffer();})])
    .then(async([PDFLib,fontkit,zip,bytes])=>({PDFLib,fontkit,art:await readArtwork(zip,bytes)}))
    .catch(e=>{printDeps=null;throw e;});
}
export function reset(){
  const previous=dialog;dialog=null;
  if(previous){if(previous.open)previous.close();previous.remove();}
  draft=null;
}
export async function open(p){
  await style();if(!p.active() || dialog?.open)return;
  dialog?.remove();const d=document.createElement('dialog');dialog=d;d.className='ac-form';d.lang=p.lang;
  const l=labels[p.lang]||labels.en;const locale={ru:'ru-RU',et:'et-EE',en:'en-GB'}[p.lang]||'en-GB';
  const formatDay=new Intl.DateTimeFormat(locale,{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const showDate=s=>formatDay.format(new Date(s+'T00:00:00Z'));
  const data=draft??=fresh(p);
  const text=(k,max,optional=false)=>`<label>${l[k]}${optional?` <small>(${l.optional})</small>`:''}<input name="${k}" maxlength="${max}" ${optional?'':'required'}></label>`;
  const symbols={
    close:'M6 6l12 12M18 6 6 18', next:'m9 5 7 7-7 7', back:'m15 5-7 7 7 7',
    reset:'M3 10a9 9 0 1 1 2 8M3 4v6h6', forget:'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14',
    preview:'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
    share:'M12 15V3m-4 4 4-4 4 4M7 10H4v11h16V10h-3',
    print:'M7 8V3h10v5M7 17H4V9h16v8h-3M7 14h10v7H7zm9-3h1',
    download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',
    edit:'m4 16-1 5 5-1L20 8l-4-4Z M13 7l4 4'
  };
  function button(classes,symbol,label,attrs='',type='button'){
    return `<button type="${type}" class="ac-icon ${classes}" title="${label}" aria-label="${label}" ${attrs}><svg aria-hidden="true" focusable="false" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${symbols[symbol]}"/></svg></button>`;
  }
  const routeFields=`<label>${l.route}<input data-field="purpose" maxlength="160" required></label>
    <label>${l.distance}<input data-field="km" type="number" inputmode="numeric" min="1" max="99999999" step="1" required></label>`;
  // Only application-owned translations are interpolated. User values are assigned below.
  d.setAttribute('aria-labelledby','ac-title');
  d.innerHTML=`<header><div><small class="ac-brand"></small><h2 id="ac-title">${l.title}</h2></div>${button('ac-close','close',l.close)}</header>
  <form class="ac-details"><h3 tabindex="-1">1 · ${l.details}</h3><div class="ac-grid">
  <div class="period-field"><label id="acDateLabel" for="acDateButton">${l.reportDate}</label><div class="period-picker" id="acDate"></div></div>
  ${text('name',100)}${text('job',100,true)}${text('department',100,true)}<div class="ac-saved" hidden><label>${l.saved}<select class="ac-car-select"></select></label>${button('ac-forget','forget',l.forget,'hidden')}</div>${text('model',60)}${text('plate',20)}
  <label>${l.use}<select name="use" required><option value="">${l.select}</option><option value="owned">${l.owned}</option><option value="leased">${l.leased}</option></select></label></div><label class="ac-toggle"><input type="checkbox" class="ac-remember">${l.remember}</label>
  <div class="ac-actions">${button('ac-reset','reset',l.reset)}${button('ac-next ac-primary','next',l.toDays,'','submit')}</div></form>
  <section class="ac-trips" hidden><h3 tabindex="-1">2 · ${l.days}</h3><p class="ac-period"></p>
  <label class="ac-toggle"><input type="checkbox" class="ac-weekdays">${l.weekdays}</label>
  <div class="ac-calendar" role="group" aria-label="${l.days}"></div>
  <div class="ac-actions">${button('ac-back','back',l.back)}${button('ac-to-route ac-primary','next',l.toRoute)}</div></section>
  <form class="ac-trip" hidden><h3 tabindex="-1">3 · ${l.routeStep}</h3>
  <fieldset class="ac-common ac-grid">${routeFields}</fieldset>
  <label class="ac-toggle"><input type="checkbox" class="ac-same">${l.same}</label>
  <div class="ac-individual"></div><div class="ac-actions">${button('ac-back-days','back',l.backDays)}${button('ac-view ac-primary','preview',l.preview,'','submit')}</div></form>
  <section class="ac-preview" hidden><h3 tabindex="-1">4 · ${l.preview}</h3><div class="ac-preview-total"></div><p class="ac-form-name"></p>
  <div class="ac-paper-slot"></div><p class="ac-pdf-message" role="status"></p>${button('ac-retry','reset',l.retry,'hidden')}
  <div class="ac-actions">${button('ac-edit-details','edit',l.editDetails)}${button('ac-edit-trips','back',l.editTrips)}${button('ac-share-pdf','share',l.sharePdf,'disabled')}${button('ac-print','print',l.print,'disabled')}${button('ac-download ac-primary','download',l.download)}</div></section>
  <p class="ac-status" role="status" aria-live="polite"></p>`;
  document.body.append(d);
  const $=s=>d.querySelector(s),field=n=>d.querySelector(`[name="${n}"]`);
  const details=$('.ac-details'),tripForm=$('.ac-trip'),download=$('.ac-download');
  $('.ac-brand').textContent=[p.company,'Excel'].filter(Boolean).join(' · ');
  for(const input of details.querySelectorAll('[name]'))input.value=data[input.name]??'';
  let busy=false,preview=null;
  const saved=$('.ac-car-select');let cars;
  function drawCars(){cars=vehicles(p.account,p.companyId);saved.replaceChildren(new Option(l.select,''));cars.forEach((c,i)=>saved.add(new Option(`${c.plate} · ${c.model}`,String(i))));$('.ac-saved').hidden=!cars.length;$('.ac-forget').hidden=true;}
  saved.onchange=()=>{const c=saved.value===''?null:cars[Number(saved.value)];$('.ac-forget').hidden=!c;if(c)for(const k of ['model','plate','use'])field(k).value=data[k]=c[k];};
  $('.ac-forget').onclick=()=>{if(saved.value!=='' && p.active()){updateVehicles(p.account,p.companyId,cars[Number(saved.value)],true);$('.ac-remember').checked=false;drawCars();}};drawCars();
  const notice=(msg='',bad=false)=>{const n=$('.ac-status');n.textContent=msg;n.classList.toggle('ac-error',bad);};

  function drawDays(){
    const cal=$('.ac-calendar');cal.replaceChildren();const count=monthDays(data.month);
    const weekdays = [];
    const toggle = $('.ac-weekdays');
    function syncWeekdays() {
      const selected = weekdays.filter(date => data.days.has(date)).length;
      toggle.checked = selected === weekdays.length;
      toggle.indeterminate = selected > 0 && !toggle.checked;
    }
    for(let i=0;i<7;i++){
      const el=document.createElement('small');el.textContent=new Intl.DateTimeFormat(locale,{weekday:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2024,0,1+i)));cal.append(el);
    }
    for(let day=1;day<=count;day++){
      const key=data.month+'-'+pad(day),b=document.createElement('button');b.type='button';b.textContent=day;b.setAttribute('aria-label',showDate(key));b.setAttribute('aria-pressed',String(data.days.has(key)));
      const column = (new Date(key+'T00:00:00Z').getUTCDay()+6)%7+1;
      if (column <= 5) weekdays.push(key);
      if (day === 1) b.style.gridColumnStart = String(column);
      b.onclick=()=>{if(busy)return;if(data.days.has(key))data.days.delete(key);else data.days.add(key);b.setAttribute('aria-pressed',String(data.days.has(key)));syncWeekdays();notice();};cal.append(b);
    }
    toggle.onchange = () => {
      for (const date of weekdays) {
        if (toggle.checked) data.days.add(date);
        else data.days.delete(date);
      }
      drawDays();
      notice();
    };
    syncWeekdays();
  }
  function routeFor(date){
    const row=data.perDay.get(date)||{};
    return {...data.common,...row};
  }
  const selected=()=>Array.from(data.days).sort();
  const control=(group,key)=>group.querySelector(`[data-field="${key}"]`);
  function updateReadings(group,row){
    const {start='',end=''}=row;
    const km=control(group,'km'),last=control(group,'end');
    const hasReading=start!==''||end!=='';
    control(group,'start').required=last.required=hasReading;
    last.setCustomValidity(start!=='' && end!=='' && Number(end)<=Number(start)?l.meterPair:'');
    km.readOnly=hasReading;
    km.value=hasReading?(start!=='' && end!=='' && Number(end)>Number(start)?String(Number(end)-Number(start)):''):row.km;
  }
  function drawRoutes(){
    const common=$('.ac-common'),list=$('.ac-individual');
    common.hidden=common.disabled=!data.same;
    $('.ac-same').checked=data.same;
    list.replaceChildren();
    for(const key of ['purpose','km'])control(common,key).value=data.common[key];
    if(data.same)return;
    for(const date of selected()){
      const row=routeFor(date),group=document.createElement('fieldset');
      group.className='ac-day';group.dataset.date=date;
      group.innerHTML=`<legend></legend><div class="ac-grid">${routeFields}</div>
        <details><summary>${l.readings} <small>(${l.optional})</small></summary><div class="ac-grid">
        <label>${l.start}<input data-field="start" type="number" inputmode="numeric" min="0" max="99999999" step="1"></label>
        <label>${l.end}<input data-field="end" type="number" inputmode="numeric" min="1" max="99999999" step="1"></label></div></details>`;
      group.querySelector('legend').textContent=showDate(date);
      for(const key of ['purpose','start','end'])control(group,key).value=row[key]??'';
      group.querySelector('details').open=Boolean(row.start||row.end);
      updateReadings(group,row);list.append(group);
    }
  }
  tripForm.oninput=e=>{
    const input=e.target,key=input.dataset.field;
    if(!key)return;
    const group=input.closest('fieldset'),date=group.dataset.date;
    if(date){
      const overrides=data.perDay.get(date)||{};
      overrides[key]=input.value;data.perDay.set(date,overrides);
      if(key==='start'||key==='end')updateReadings(group,routeFor(date));
    }else data.common[key]=input.value;
    notice();
  };
  $('.ac-same').onchange=e=>{data.same=e.target.checked;drawRoutes();notice();};
  tripForm.addEventListener('invalid',e=>{
    const section=e.target.closest('details');
    if(section)section.open=true;
  },true);
  function reportRows(){
    return selected().map(date=>{
      const row=data.same?data.common:routeFor(date);
      const start=row.start?Number(row.start):null,end=row.end?Number(row.end):null;
      return {date,purpose:row.purpose.trim(),start,end,km:start===null?Number(row.km):end-start};
    });
  }
  function clearPaper(){
    $('.ac-form-name').textContent='';const old=preview;preview=null;$('.ac-paper-slot').replaceChildren();
    if(old?.url)URL.revokeObjectURL(old.url);
    $('.ac-share-pdf').disabled=$('.ac-print').disabled=true;$('.ac-retry').hidden=true;
  }
  function workbookFiles(request,form){
    if(!request.files)request.files=Promise.all([import('./company-workbook.js?v=1091'),zipLib(),printAssets()])
      .then(([feature,zip,{PDFLib}])=>feature.workbookReport(zip,PDFLib,form.bytes,request.snapshot));
    return request.files;
  }
  async function showPaper(request){
    const active=()=>preview===request && p.active() && dialog===d && d.open;
    $('.ac-pdf-message').textContent=l.printing;
    try{
      const form=await request.form;if(!active())return;
      $('.ac-form-name').textContent=p.templateLabel(form);
      let bytes;
      if(form.enabled&&form.format==='xlsx'){
        const files=await workbookFiles(request,form);bytes=files.pdf;
      }else{
        const deps=await printAssets();if(!active())return;
        bytes=await makePrintPDF(request.snapshot,{...deps,companyForm:form.bytes});
      }
      if(!active())return;
      request.file = new File([bytes], `ETimer-auto-${request.snapshot.month}.pdf`, {type:'application/pdf'});
      const url=request.url=URL.createObjectURL(request.file);
      const frame=request.frame=document.createElement('iframe');frame.title=l.preview;frame.className='ac-paper';
      frame.onload=()=>{if(active())$('.ac-print').disabled=false;};
      frame.src=url+'#view=FitH';$('.ac-paper-slot').replaceChildren(frame);
      $('.ac-share-pdf').disabled=false;$('.ac-pdf-message').textContent='';
    }catch{if(active()){$('.ac-pdf-message').textContent=l.previewFailed;$('.ac-retry').hidden=false;}}
  }
  function step(n,focus=true){
    if(!p.active()||busy)return;
    if(n===4){
      const trips=reportRows();
      try{validate({...data,trips});}catch{notice(l.invalid,true);return;}
      clearPaper();
      const {month,reportDate,name,job,department,model,plate,use,company}=data;
      const snapshot={month,reportDate,name,job,department,model,plate,use,company,trips};
      preview={snapshot,form:p.readTemplate()};
      $('.ac-preview-total').textContent=`${l.count}: ${trips.length} · ${l.total}: ${trips.reduce((s,r)=>s+r.km,0)} ${l.km} · ${l.sheets}: ${Math.ceil(trips.length/ROWS)}`;
      void showPaper(preview);
    }else clearPaper();
    data.step=n;
    const sections=[details,$('.ac-trips'),tripForm,$('.ac-preview')];
    sections.forEach((section,i)=>{section.hidden=i+1!==n;});
    if(n===2){
      $('.ac-period').textContent=new Intl.DateTimeFormat(locale,{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(data.month+'-01T00:00:00Z'));
      drawDays();
    }else if(n===3)drawRoutes();
    notice();d.scrollTop=0;
    if(focus)sections[n-1].querySelector('h3').focus();
  }
  const picker=window.ETimerPeriodPicker($('#acDate'),{
    mode:'day',minYear:1901,maxYear:9999,
    onSelect(date){
      const month=date.slice(0,7);
      if(month!==data.month){
        if((data.perDay.size || data.days.size) && !window.confirm(l.change))return false;
        data.days.clear();data.perDay.clear();data.common={purpose:'',km:''};data.same=true;
      }
      data.reportDate=date;data.month=month;notice();
      return true;
    }
  });
  picker.set(data.reportDate,p.lang);
  details.oninput=e=>{if(e.target.name)data[e.target.name]=e.target.value;notice();};
  details.onsubmit=e=>{e.preventDefault();picker.close();
    for(const input of details.querySelectorAll('[name]')){
      input.value=input.value.trim();if(!input.reportValidity())return;data[input.name]=input.value;
    }if($('.ac-remember').checked && p.active()){updateVehicles(p.account,p.companyId,data);$('.ac-remember').checked=false;drawCars();}step(2);};
  $('.ac-back').onclick=()=>step(1);
  $('.ac-to-route').onclick=()=>{
    if(!data.days.size){notice(l.daysError,true);return;}
    step(3);
  };
  $('.ac-back-days').onclick=()=>step(2);
  tripForm.onsubmit=e=>{e.preventDefault();step(4);};
  $('.ac-edit-trips').onclick=()=>step(3);
  $('.ac-edit-details').onclick=()=>step(1);
  $('.ac-retry').onclick=()=>step(4);
  $('.ac-share-pdf').onclick = () => {
    const request = preview;
    if (!request?.file) return;
    void window.ETimerSharePDF(request.file, request.url, $('.ac-pdf-message'),
      () => preview === request && dialog === d && d.open && p.active());
  };
  $('.ac-print').onclick=()=>{
    if(busy || !preview?.frame || !d.open || !p.active())return;
    try{preview.frame.contentWindow.focus();preview.frame.contentWindow.print();}catch{notice(l.viewerHint,true);}
  };
  $('.ac-close').onclick=()=>d.close();
  d.addEventListener('close',()=>{clearPaper();d.remove();if(dialog===d)dialog=null;});
  $('.ac-reset').onclick=()=>{if(window.confirm(l.clear)){reset();void open(p);}};
  download.onclick=async()=>{
    if(busy||!preview||!p.active())return;
    const request=preview,current=()=>p.active() && dialog===d && d.open && preview===request;
    const snapshot=request.snapshot;
    busy=true;download.disabled=true;notice(l.working);
    try{
      const form=await request.form;if(!current())return;
      let file;
      if(form.enabled&&form.format==='xlsx')file=(await workbookFiles(request,form)).xlsx;
      else{
        const [lib,bytes]=await Promise.all([zipLib(),fetch(asset('form.xlsx')).then(r=>{if(!r.ok)throw Error('template');return r.arrayBuffer();})]);
        if(!current())return;file=await makeWorkbook(lib,bytes,snapshot);
      }
      if(!current())return;
      const url=URL.createObjectURL(new Blob([file],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
      const link=document.createElement('a');link.href=url;link.download=`ETimer-auto-${snapshot.month}.xlsx`;d.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);notice(l.done);
    }catch{if(current())notice(l.failed,true);}finally{busy=false;download.disabled=false;}
  };
  d.showModal();step(data.step,false);
}
