import {labels} from './labels.js?v=101';
import {ROWS,monthDays,validate,makeWorkbook} from './report.js?v=100';
import {makePrintPDF,readArtwork} from './preview.js?v=108';
import {vehicles,updateVehicles} from './cars.js';

const asset=name=>new URL(name,import.meta.url).href;
let dialog=null,draft=null,styleReady,zipReady;
let printDeps;
const pad=n=>String(n).padStart(2,'0');
function today(){const d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;}
function fresh(p){const reportDate=today();return {month:reportDate.slice(0,7),reportDate,company:p.company,name:p.name,department:'',job:'',model:'',plate:'',use:'',trips:[],days:new Set(),step:1,purpose:'',km:'',start:'',end:'',meter:false};}
function resource(tag,attrs){return new Promise((ok,fail)=>{const el=Object.assign(document.createElement(tag),attrs);el.onload=ok;el.onerror=()=>{el.remove();fail(Error('asset'));};document.head.append(el);});}
function style(){return styleReady??=resource('link',{rel:'stylesheet',href:asset('form.css?v=100')}).catch(e=>{styleReady=null;throw e;});}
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
  const tr=k=>l[k];
  const formatDay=new Intl.DateTimeFormat(locale,{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
  const showDate=s=>formatDay.format(new Date(s+'T00:00:00Z'));
  const data=draft??=fresh(p);
  const text=(k,max,optional=false)=>`<label>${tr(k)}${optional?` <small>(${l.optional})</small>`:''}<input name="${k}" maxlength="${max}" ${optional?'':'required'}></label>`;
  const number=(k,min)=>`<label>${tr(k==='km'?'distance':k)}<input name="${k}" type="number" inputmode="numeric" min="${min}" max="99999999" step="1" required></label>`;
  // Only application-owned translations are interpolated; all user values use DOM properties.
  d.setAttribute('aria-labelledby','ac-title');
  d.innerHTML=`<header><div><small class="ac-brand"></small><h2 id="ac-title">${l.title}</h2></div><button type="button" class="ac-close" aria-label="${l.close}" title="${l.close}">×</button></header>
  <form class="ac-details"><h3 tabindex="-1">1 · ${l.details}</h3><div class="ac-grid">
  <div class="period-field"><label id="acDateLabel" for="acDateButton">${l.reportDate}</label><div class="period-picker" id="acDate"></div></div>
  ${text('name',100)}${text('job',100,true)}${text('department',100,true)}<div class="ac-saved" hidden><label>${l.saved}<select class="ac-car-select"></select></label><button type="button" class="ac-forget" hidden>${l.forget}</button></div>${text('model',60)}${text('plate',20)}
  <label>${l.use}<select name="use" required><option value="">${l.select}</option><option value="owned">${l.owned}</option><option value="leased">${l.leased}</option></select></label></div><label class="ac-toggle"><input type="checkbox" class="ac-remember">${l.remember}</label>
  <p>${l.note}</p><div class="ac-actions"><button type="button" class="ac-reset">${l.reset}</button><button class="ac-primary">${l.next} →</button></div></form>
  <section class="ac-trips" hidden><h3 tabindex="-1">2 · ${l.trips}</h3><div class="ac-period"></div>
  <fieldset class="ac-days"><legend>${l.days}</legend><p>${l.dayHint}</p><div class="ac-calendar"></div></fieldset>
  <form class="ac-trip"><div class="ac-grid">${text('purpose',160)}<div class="ac-km">${number('km',1)}</div></div>
  <label class="ac-toggle"><input type="checkbox" name="meter">${l.meter}</label><div class="ac-meter" hidden><p>${l.meterHint}</p><div class="ac-grid">${number('start',0)}${number('end',1)}</div></div>
  <button class="ac-add">${l.add}</button></form>
  <h4>${l.list}</h4><ol class="ac-list"></ol><div class="ac-total"></div>
  <div class="ac-actions"><button type="button" class="ac-back">← ${l.back}</button><button type="button" class="ac-view ac-primary">${l.preview} →</button></div></section>
  <section class="ac-preview" hidden><h3 tabindex="-1">3 · ${l.preview}</h3><div class="ac-preview-total"></div><p class="ac-form-name"></p>
  <div class="ac-paper-slot"></div><p class="ac-pdf-message" role="status"></p><button type="button" class="ac-retry" hidden>${l.retry}</button>
  <div class="ac-actions"><button type="button" class="ac-edit-details">${l.editDetails}</button><button type="button" class="ac-edit-trips">${l.editTrips}</button><button type="button" class="ac-open-pdf" disabled>${l.openPdf}</button><button type="button" class="ac-print" disabled>${l.print}</button><button type="button" class="ac-download ac-primary">${l.download}</button></div></section>
  <p class="ac-status" role="status" aria-live="polite"></p>`;
  document.body.append(d);
  const $=s=>d.querySelector(s),field=n=>d.querySelector(`[name="${n}"]`);
  const details=$('.ac-details'),tripForm=$('.ac-trip'),download=$('.ac-download');
  $('.ac-brand').textContent=[p.company,'Excel'].filter(Boolean).join(' · ');
  for(const input of d.querySelectorAll('[name]')){
    if(input.name==='meter') input.checked=data.meter;else input.value=data[input.name]??'';
  }
  let busy=false,preview=null;
  const saved=$('.ac-car-select');let cars;
  function drawCars(){cars=vehicles(p.account,p.companyId);saved.replaceChildren(new Option(l.select,''));cars.forEach((c,i)=>saved.add(new Option(`${c.plate} · ${c.model}`,String(i))));$('.ac-saved').hidden=!cars.length;$('.ac-forget').hidden=true;}
  saved.onchange=()=>{const c=saved.value===''?null:cars[Number(saved.value)];$('.ac-forget').hidden=!c;if(c)for(const k of ['model','plate','use'])field(k).value=data[k]=c[k];};
  $('.ac-forget').onclick=()=>{if(saved.value!=='' && p.active()){updateVehicles(p.account,p.companyId,cars[Number(saved.value)],true);$('.ac-remember').checked=false;drawCars();}};drawCars();
  const notice=(msg='',bad=false)=>{const n=$('.ac-status');n.textContent=msg;n.classList.toggle('ac-error',bad);};
  function drawMeter(){const use=data.meter;$('.ac-meter').hidden=!use;$('.ac-km').hidden=use;field('km').disabled=use;field('start').disabled=field('end').disabled=!use;}
  function drawDays(){
    const cal=$('.ac-calendar');cal.replaceChildren();const count=monthDays(data.month);
    for(let i=0;i<7;i++){
      const el=document.createElement('small');el.textContent=new Intl.DateTimeFormat(locale,{weekday:'short',timeZone:'UTC'}).format(new Date(Date.UTC(2024,0,1+i)));cal.append(el);
    }
    for(let day=1;day<=count;day++){
      const key=data.month+'-'+pad(day),b=document.createElement('button');b.type='button';b.textContent=day;b.setAttribute('aria-label',showDate(key));b.setAttribute('aria-pressed',String(data.days.has(key)));
      if(day===1)b.style.gridColumnStart=String((new Date(key+'T00:00:00Z').getUTCDay()+6)%7+1);
      b.onclick=()=>{if(busy)return;if(data.days.has(key))data.days.delete(key);else data.days.add(key);b.setAttribute('aria-pressed',String(data.days.has(key)));notice();};cal.append(b);
    }
  }
  function drawList(){
    const list=$('.ac-list');list.replaceChildren();const rows=data.trips;rows.sort((a,b)=>a.date.localeCompare(b.date));
    if(!rows.length){const li=document.createElement('li');li.textContent=l.empty;list.append(li);}
    rows.forEach((r,i)=>{
      const li=document.createElement('li'),s=document.createElement('span'),del=document.createElement('button');
      s.textContent=`${showDate(r.date)} · ${r.purpose} · ${r.km} ${l.km}`;del.type='button';del.textContent='×';del.title=l.remove;del.setAttribute('aria-label',l.remove+': '+s.textContent);
      del.onclick=()=>{if(!busy){rows.splice(i,1);drawList();notice();}};li.append(s,del);list.append(li);
    });
    $('.ac-total').textContent=summary();
  }
  function summary(){return `${l.count}: ${data.trips.length} · ${l.total}: ${data.trips.reduce((s,r)=>s+r.km,0)} ${l.km} · ${l.sheets}: ${Math.ceil(data.trips.length/ROWS)}`;}
  function clearPaper(){
    $('.ac-form-name').textContent='';const old=preview;preview=null;$('.ac-paper-slot').replaceChildren();
    if(old?.url)URL.revokeObjectURL(old.url);
    $('.ac-open-pdf').disabled=$('.ac-print').disabled=true;$('.ac-retry').hidden=true;
  }
  function workbookFiles(request,form){
    if(!request.files)request.files=Promise.all([import('./company-workbook.js?v=109'),zipLib(),printAssets()])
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
      const url=request.url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));
      const frame=request.frame=document.createElement('iframe');frame.title=l.preview;frame.className='ac-paper';
      frame.onload=()=>{if(active())$('.ac-print').disabled=false;};
      frame.src=url+'#view=FitH';$('.ac-paper-slot').replaceChildren(frame);
      $('.ac-open-pdf').disabled=false;$('.ac-pdf-message').textContent=l.viewerHint;
    }catch{if(active()){$('.ac-pdf-message').textContent=l.previewFailed;$('.ac-retry').hidden=false;}}
  }
  function step(n,focus=true){
    if(n===3){
      if(data.days.size){notice(l.pending,true);return;}if(!data.trips.length){notice(l.noTrips,true);return;}
      const snap={...data,trips:data.trips.map(r=>({...r}))};
      try{validate(snap);}catch{notice(l.invalid,true);return;}
      clearPaper();preview={snapshot:snap,form:p.readTemplate()};void showPaper(preview);
      $('.ac-preview-total').textContent=summary();
    }else{
      clearPaper();
    }
    data.step=n;details.hidden=n!==1;$('.ac-trips').hidden=n!==2;$('.ac-preview').hidden=n!==3;notice();if(n===2){
    $('.ac-period').textContent=new Intl.DateTimeFormat(locale,{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(data.month+'-01T00:00:00Z'))+' · '+data.plate;drawDays();drawList();drawMeter();
  }d.scrollTop=0;if(focus)$(['','.ac-details h3','.ac-trips h3','.ac-preview h3'][n]).focus();}
  const picker=window.ETimerPeriodPicker($('#acDate'),{
    mode:'day',minYear:1901,maxYear:9999,
    onSelect(date){
      const month=date.slice(0,7);
      if(month!==data.month){
        if((data.trips.length || data.days.size) && !window.confirm(l.change))return false;
        data.trips=[];data.days.clear();
      }
      data.reportDate=date;data.month=month;notice();
      return true;
    }
  });
  picker.set(data.reportDate,p.lang);
  d.oninput=e=>{const el=e.target;if(el.name){data[el.name]=el.type==='checkbox'?el.checked:el.value;if(el.name==='meter')drawMeter();notice();}};
  details.onsubmit=e=>{e.preventDefault();picker.close();
    for(const input of details.querySelectorAll('[name]')){
      input.value=input.value.trim();if(!input.reportValidity())return;data[input.name]=input.value;
    }if($('.ac-remember').checked && p.active()){updateVehicles(p.account,p.companyId,data);$('.ac-remember').checked=false;drawCars();}step(2);};
  tripForm.onsubmit=e=>{e.preventDefault();if(busy)return;
    if(!data.days.size){notice(l.daysError,true);return;}
    const purpose=field('purpose').value.trim(),meter=data.meter,start=meter?field('start').valueAsNumber:null,end=meter?field('end').valueAsNumber:null,km=meter?end-start:field('km').valueAsNumber;
    if(meter && (data.days.size!==1 || !(end>start))){notice(l.meterError,true);return;}
    const added=[...data.days].map(date=>({date,purpose,km,start,end}));
    try{validate({...data,trips:added});}catch{notice(l.invalid,true);return;}
    data.trips.push(...added);data.days.clear();if(meter){field('start').value=field('end').value=data.start=data.end='';}drawDays();drawList();notice(`${l.added} ${added.length}`);
  };
  $('.ac-back').onclick=()=>{if(!busy)step(1);};
  $('.ac-view').onclick=()=>{if(!busy && p.active())step(3);};
  $('.ac-edit-trips').onclick=()=>{if(!busy)step(2);};
  $('.ac-edit-details').onclick=()=>{if(!busy)step(1);};
  $('.ac-retry').onclick=()=>{if(!busy && p.active())step(3);};
  $('.ac-open-pdf').onclick=()=>{if(preview?.url && d.open && p.active())window.open(preview.url,'_blank','noopener,noreferrer');};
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
  step(data.step,false);d.showModal();
}
