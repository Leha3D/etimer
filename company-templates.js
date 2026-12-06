/* PDF artwork is fitted once before publishing. ETimer's data grid stays in its native coordinates. */
async function fitCompanyPage(lib,bytes,kind){
  if(!bytes.length || bytes.length>5*1024*1024)throw Error('size');
  const source=await lib.PDFDocument.load(bytes,{updateMetadata:false});
  const first=source.getPages()[0];if(!first)throw Error('page');
  const {x,y,width:w,height:h}=first.getCropBox();
  const turn=((first.getRotation().angle%360)+360)%360;
  if(![0,90,180,270].includes(turn)||!(w>0&&h>0))throw Error('geometry');
  const [width,height]=kind==='car'?[595.303937,841.889764]:[612,792];
  const sideways=turn===90||turn===270,sw=sideways?h:w,sh=sideways?w:h;
  const scale=Math.min(width/sw,height/sh);
  const out=await lib.PDFDocument.create(),page=out.addPage([width,height]);
  // Use the visible crop, translated to the form origin before applying PDF's clockwise rotation.
  if(first.node.Contents()){
    const mark=await out.embedPage(first,{left:x,bottom:y,right:x+w,top:y+h},[1,0,0,1,-x,-y]);
    page.drawPage(mark,{x:(width-sw*scale)/2+([180,270].includes(turn)?sw*scale:0),
      y:(height-sh*scale)/2+([90,180].includes(turn)?sh*scale:0),xScale:scale,yScale:scale,rotate:lib.degrees(-turn)});
  }else{page.drawLine({start:{x:0,y:0},end:{x:0,y:0},thickness:0});}
  return out.save();
}
(()=>{
  const dialog=document.createElement('dialog');dialog.id='templateManager';dialog.setAttribute('aria-labelledby','templateTitle');
  dialog.innerHTML=`<header class="admin-head"><h3 id="templateTitle" data-i18n="companyTemplates"></h3><button type="button" class="admin-close" id="tplClose" data-i18n-aria="dismiss">×</button></header>
    <div class="dept-tabs"><button type="button" data-kind="manual" data-i18n="tplWork"></button><button type="button" data-kind="car" data-i18n="tplCar"></button></div>
    <p class="tpl-active"><span data-i18n="tplCurrent"></span><strong id="tplName"></strong></p>
    <label><span data-i18n="tplActive"></span><select id="tplMode"><option value="standard" data-i18n="tplStandard"></option><option value="custom" data-i18n="tplUploaded"></option></select></label>
    <p id="tplTip" class="tpl-note"></p>
    <div class="tpl-samples" role="group" aria-labelledby="tplSampleLabel">
      <span id="tplSampleLabel" data-i18n="tplSample"></span>
      <div class="tpl-links">
        <a id="tplExample" class="tpl-sample" download data-i18n-aria="tplExamplePdf">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
            <path d="M13.5 2.5H6a2 2 0 0 0-2 2v15a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M13.5 2.5V9H20M8 13h8M8 17h5"/>
          </svg>
          <span>PDF</span>
        </a>
        <button id="tplExcelSample" class="tpl-sample" type="button" data-i18n-aria="tplExampleExcel">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
            <rect x="2.5" y="4" width="19" height="16" rx="2"/><path d="M2.5 9h19M2.5 14.5h19M10 9v11"/>
          </svg>
          <span>Excel</span>
        </button>
      </div>
    </div>
    <div class="template-choices"><button type="button" id="tplChoose" data-i18n="tplReplace"></button><button type="button" id="tplFromDevice" data-i18n="tplFromDevice" hidden></button><input id="tplFile" type="file" hidden></div>
    <iframe id="tplFrame" hidden title="PDF"></iframe><output id="tplMessage" aria-live="polite"></output>
    <div class="mod-form-actions"><button type="button" id="tplApply" class="mod-save" data-i18n="tplPublish"></button></div>`;
  document.body.append(dialog);
  const tabs=Array.from(dialog.querySelectorAll('[data-kind]')),mode=$('tplMode'),file=$('tplFile'),message=$('tplMessage'),apply=$('tplApply'),frame=$('tplFrame');
  const libs=new Map();let session=null,seq=0,kind='manual',meta=null,pending=null,url=null,busy=false;
  function library(name,path){
    if(window[name])return Promise.resolve(window[name]);
    if(!libs.has(name))libs.set(name,new Promise((resolve,reject)=>{
      const s=document.createElement('script');s.src=path;s.onload=()=>resolve(window[name]);
      s.onerror=()=>{libs.delete(name);s.remove();reject(Error(t('loadFailed')));};document.head.append(s);
    }));return libs.get(name);
  }
  const zipLib=()=>library('JSZip','auto-comp/jszip.min.js');
  function clearDraft(){pending=null;frame.hidden=true;frame.removeAttribute('src');if(url)URL.revokeObjectURL(url);url=null;file.value='';}
  function valid(n){return n===seq&&dialog.open&&currentProfile===session&&isModerator();}
  function deviceTemplate(){
    if(!session||kind!=='manual')return null;
    try{return localStorage.getItem('etimer_pdf_template_'+session.company_id);}catch{return null;}
  }
  function controls(){
    for(const tab of tabs){tab.setAttribute('aria-pressed',String(tab.dataset.kind===kind));tab.disabled=busy;}
    $('tplChoose').disabled=busy||!meta;mode.disabled=busy||!meta;
    $('tplExcelSample').hidden=kind!=='car';$('tplExcelSample').disabled=busy;
    $('tplFromDevice').hidden=!meta||meta.revision!==0||!deviceTemplate();$('tplFromDevice').disabled=busy;
    mode.options[1].disabled=!pending&&!meta?.revision;
    mode.options[1].textContent=pending?.name||meta?.name||t('tplUploaded');
    apply.disabled=busy||!meta||(!pending&&meta.enabled===(mode.value==='custom'));
  }
  async function load(){
    const n=++seq;clearDraft();meta=null;mode.value='standard';message.textContent='';$('tplName').textContent=t('loading');
    $('tplExample').href=kind==='car'?'auto-comp/blank-a4.pdf':'pdf-assets/blank.pdf';
    file.accept=kind==='car'?'.pdf,.xlsx':'.pdf';
    $('tplTip').textContent=kind==='car'?t('tplExcelNote'):t('tplChangeNote')+' '+t('tplNote');
    busy=false;controls();
    try{
      const data=await readCompanyTemplate(session.company_id,kind);if(!valid(n))return;
      meta=data;mode.value=data.enabled?'custom':'standard';$('tplName').textContent=companyTemplateLabel(data);controls();
    }catch(e){if(valid(n)){$('tplName').textContent='—';message.textContent=departmentError(e);}}
  }
  function refreshActionLabels(){
    const b=$('companyTemplatesBtn');b.title=t('companyTemplates');b.setAttribute('aria-label',b.title);
    for(const action of dialog.querySelectorAll('.tpl-sample')){
      action.title=t(action.dataset.i18nAria);action.setAttribute('aria-label',action.title);
    }
  }
  refreshActionLabels();new MutationObserver(refreshActionLabels).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  $('companyTemplatesBtn').onclick=()=>{
    if(!isModerator()||!currentProfile?.company_id)return;
    session=currentProfile;kind='manual';
    for(const node of dialog.querySelectorAll('[data-i18n]'))node.textContent=t(node.dataset.i18n);
    $('tplClose').setAttribute('aria-label',t('dismiss'));dialog.showModal();void load();
  };
  $('tplClose').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{if(dialog.open)return;seq++;session=null;meta=null;clearDraft();});
  tabs.forEach(b=>b.onclick=()=>{if(kind!==b.dataset.kind){kind=b.dataset.kind;void load();}});
  mode.onchange=()=>{if(mode.value==='standard'&&pending){clearDraft();message.textContent='';}controls();};
  $('tplChoose').onclick=()=>file.click();
  file.onchange=()=>{if(file.files[0])void previewFile(file.files[0]);};
  $('tplFromDevice').onclick=()=>{
    try{const saved=deviceTemplate();if(saved)void previewFile(new File([Uint8Array.from(atob(saved),c=>c.charCodeAt(0))],'ETimer.pdf'));}
    catch{message.textContent=t('tplBad');}
  };
  $('tplExcelSample').onclick=async()=>{
    const n=seq;
    try{
      const [lib,feature]=await Promise.all([zipLib(),import('./auto-comp/company-workbook.js?v=1091')]);
      const bytes=await feature.downloadSampleBook(lib,$('appUserCompany')?.textContent?.trim()||'');if(!valid(n))return;
      const link=document.createElement('a');link.href=URL.createObjectURL(new Blob([bytes]));link.download='ETimer-auto.xlsx';dialog.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
    }catch(e){if(valid(n))message.textContent=departmentError(e);}
  };
  async function previewFile(chosen){
    if(!session||busy||!meta)return;
    const n=++seq;clearDraft();busy=true;controls();message.textContent=t('loading');
    const excel=kind==='car'&&/\.xlsx$/i.test(chosen.name);
    try{
      if(chosen.size>5*1024*1024||(!excel&&!/\.pdf$/i.test(chosen.name)))throw Error('format');
      const [lib,raw]=await Promise.all([library('PDFLib','vendor/pdf-lib.min.js'),chosen.arrayBuffer()]);if(!valid(n))return;
      const bytes=new Uint8Array(raw);let artwork,preview,workbook=null,cleared=false;
      if(excel){
        const [feature,zip]=await Promise.all([import('./auto-comp/company-workbook.js?v=1091'),zipLib()]);
        const sample={name:'E. Tamm',job:'',department:'',model:'Auto',plate:'123 ABC',company:'ETimer',use:'owned',month:'2026-01',reportDate:'2026-01-31',
          trips:[{date:'2026-01-12',start:100,end:118,km:18,purpose:'Tallinn – Jüri'}]};
        const generated=await feature.workbookReport(zip,lib,bytes,sample,true);
        preview=generated.pdf;artwork=generated.blank;workbook=generated.workbook;cleared=generated.cleared>0;
        if(!workbook?.length||workbook.length>5*1024*1024)throw Error('size');
      }else{
        artwork=await fitCompanyPage(lib,bytes,kind);
        const proof=await lib.PDFDocument.load(artwork),page=proof.getPage(0);
        const samples=kind==='car'?[[202,755,'E. Tamm'],[383,742,'31.01.2026'],[124,624,'12.01.2026'],[294,624,'18'],[338,624,'Tallinn']]:
          [[82,720,'E. Tamm'],[82,699,'Jaanuar 2026'],[22,639,'12.01.2026'],[70,640,'09:00'],[206,639,'Test'],[436,639,'12']];
        for(const [x,y,text] of samples)page.drawText(text,{x,y,size:8,color:lib.rgb(.05,.46,.32)});
        preview=await proof.save();
      }
      if(!valid(n))return;
      pending={artwork,workbook,name:chosen.name.slice(0,255)};mode.value='custom';
      url=URL.createObjectURL(new Blob([preview],{type:'application/pdf'}));frame.src=url;frame.hidden=false;
      message.textContent=t('tplPending')+' · '+pending.name+'. '+t(cleared?'tplCleared':'tplPreview');
    }catch(e){if(valid(n)){
      mode.value=meta.enabled?'custom':'standard';
      message.textContent=e.message?.startsWith('layout: ')?t('tplLayoutIssue')+' · '+e.message.slice(8):t(excel?'tplExcelBad':'tplBad');
    }}finally{if(valid(n)){busy=false;controls();}}
  }
  function encode(bytes){
    if(!bytes)return null;let s='';for(let i=0;i<bytes.length;i+=16384)s+=String.fromCharCode(...bytes.subarray(i,i+16384));return btoa(s);
  }
  apply.onclick=async()=>{
    if(!meta||busy||!valid(seq))return;
    const n=++seq;busy=true;controls();message.textContent=t('manualSaving');
    try{
      const enabled=mode.value==='custom';
      const {error}=await supabaseClient.rpc('save_company_template_v109',{p_company:session.company_id,p_kind:kind,p_revision:meta.revision,p_enabled:enabled,
        p_pdf:encode(pending?.artwork),p_name:pending?.name||null,p_workbook:encode(pending?.workbook)});
      if(error)throw error;if(!valid(n))return;
      meta={revision:meta.revision+1,enabled,name:pending?.name||meta.name,format:pending?(pending.workbook?'xlsx':'pdf'):meta.format};
      clearDraft();$('tplName').textContent=companyTemplateLabel(meta);message.textContent=t('tplReady');
    }catch(e){if(valid(n)){
      if(e.message==='settings_changed'){await load();if(dialog.open)message.textContent=t('settingsChanged');}
      else message.textContent=departmentError(e);
    }}finally{if(valid(n)){busy=false;controls();}}
  };
})();
