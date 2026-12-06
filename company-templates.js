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
    <label><span data-i18n="templateKind108"></span><select id="tplKind"><option value="manual" data-i18n="tplManual"></option><option value="car" data-i18n="tplCar"></option></select></label>
    <label><span data-i18n="tplActive"></span><select id="tplMode"><option value="standard" data-i18n="tplStandard"></option><option value="custom" data-i18n="tplUploaded"></option></select></label>
    <p data-i18n="tplNote"></p><a id="tplExample" download data-i18n="tplSample"></a>
    <div class="template-choices"><button type="button" id="tplChoose" data-i18n="tplChoose"></button><button type="button" id="tplFromDevice" data-i18n="tplFromDevice" hidden></button><input id="tplFile" type="file" accept=".pdf,application/pdf" hidden></div>
    <label id="tplLegacy" hidden><input type="checkbox" id="tplTimer"><span data-i18n="tplLegacyTimer"></span></label>
    <iframe id="tplFrame" hidden title="PDF"></iframe><output id="tplMessage" aria-live="polite"></output>
    <div class="mod-form-actions"><button type="button" id="tplApply" class="mod-save" data-i18n="tplPublish"></button></div>`;
  document.body.append(dialog);
  const kind=$('tplKind'),mode=$('tplMode'),file=$('tplFile'),message=$('tplMessage'),apply=$('tplApply'),frame=$('tplFrame');
  let session=null,seq=0,meta=null,pending=null,url=null,busy=false,library=null;
  function pdfLibrary(){
    if(window.PDFLib)return Promise.resolve(window.PDFLib);
    return library??=new Promise((resolve,reject)=>{
      const s=document.createElement('script');s.src='vendor/pdf-lib.min.js';s.onload=()=>resolve(window.PDFLib);
      s.onerror=()=>{library=null;reject(Error(t('loadFailed')));};document.head.append(s);
    });
  }
  function clean(){pending=null;frame.hidden=true;frame.removeAttribute('src');if(url)URL.revokeObjectURL(url);url=null;file.value='';}
  function valid(n){return n===seq&&dialog.open&&currentProfile===session&&isModerator();}
  function deviceTemplate(){
    if(!session||kind.value!=='manual')return null;
    try{return localStorage.getItem('etimer_pdf_template_'+session.company_id);}catch{return null;}
  }
  function controls(){
    $('tplFromDevice').hidden=!meta||meta.revision!==0||!deviceTemplate();
    $('tplFromDevice').disabled=busy;
    $('tplLegacy').hidden=!deviceTemplate();$('tplTimer').disabled=busy;
    if(!$('tplLegacy').hidden){
      try{$('tplTimer').checked=localStorage.getItem('etimer_pdf_template_mode_'+session.company_id)!=='standard';}catch{}
    }
    $('tplChoose').disabled=busy||!meta;kind.disabled=busy;mode.disabled=busy||!meta;
    mode.options[1].disabled=!pending&&!meta?.revision;
    apply.disabled=busy||!meta||(!pending&&meta.enabled===(mode.value==='custom'));
  }
  async function load(){
    const n=++seq;clean();meta=null;mode.value='standard';message.textContent=t('loading');
    $('tplExample').href=kind.value==='car'?'auto-comp/blank-a4.pdf':'pdf-assets/blank.pdf';
    busy=false;controls();
    try{
      const {data,error}=await supabaseClient.rpc('company_template_v108',{p_company:session.company_id,p_kind:kind.value,p_content:false});
      if(error)throw error;if(!valid(n))return;
      meta=data;mode.value=meta.enabled?'custom':'standard';message.textContent='';controls();
    }catch(e){if(valid(n))message.textContent=departmentError(e);}
  }
  $('companyTemplatesBtn').onclick=()=>{
    if(!isModerator()||!currentProfile?.company_id)return;
    session=currentProfile;kind.value='manual';
    for(const node of dialog.querySelectorAll('[data-i18n]'))node.textContent=t(node.dataset.i18n);
    $('tplClose').setAttribute('aria-label',t('dismiss'));dialog.showModal();void load();
  };
  $('tplTimer').onchange=()=>{
    if(!valid(seq)||!deviceTemplate())return;
    try{localStorage.setItem('etimer_pdf_template_mode_'+session.company_id,$('tplTimer').checked?'custom':'standard');}
    catch(e){message.textContent=departmentError(e);controls();}
  };
  $('tplClose').onclick=()=>dialog.close();
  dialog.addEventListener('close',()=>{if(dialog.open)return;seq++;session=null;meta=null;clean();});
  kind.onchange=load;mode.onchange=()=>{
    if(mode.value==='standard' && pending){clean();message.textContent='';}controls();
  };
  $('tplChoose').onclick=()=>file.click();
  file.onchange=()=>{if(file.files[0])void previewFile(file.files[0]);};
  $('tplFromDevice').onclick=()=>{
    try{const saved=deviceTemplate();if(saved)void previewFile(new Blob([Uint8Array.from(atob(saved),c=>c.charCodeAt(0))]));}
    catch{message.textContent=t('tplBad');}
  };
  async function previewFile(chosen){
    if(!session||busy||!meta)return;
    const n=++seq;clean();busy=true;controls();message.textContent=t('loading');
    try{
      if(chosen.size>5*1024*1024)throw Error('size');
      const lib=await pdfLibrary();const bytes=await fitCompanyPage(lib,new Uint8Array(await chosen.arrayBuffer()),kind.value);
      // A disposable proof places sample values where the actual report writer will place them.
      const proof=await lib.PDFDocument.load(bytes),page=proof.getPage(0);
      const samples=kind.value==='car'?[[202,755,'E. Tamm'],[383,742,'31.01.2026'],[124,624,'12.01.2026'],[294,624,'18'],[338,624,'Tallinn']]:
        [[82,720,'E. Tamm'],[82,699,'Jaanuar 2026'],[22,639,'12.01.2026'],[70,640,'09:00'],[206,639,'Test'],[436,639,'12']];
      for(const [x,y,text] of samples)page.drawText(text,{x,y,size:8,color:lib.rgb(.05,.46,.32)});
      const preview=await proof.save();if(!valid(n))return;
      pending=bytes;mode.value='custom';url=URL.createObjectURL(new Blob([preview],{type:'application/pdf'}));frame.src=url;frame.hidden=false;
      message.textContent=t('tplPreview');
    }catch{if(valid(n)){mode.value=meta.enabled?'custom':'standard';message.textContent=t('tplBad');}}
    finally{if(valid(n)){busy=false;controls();}}
  };
  apply.onclick=async()=>{
    if(!meta||busy||!valid(seq))return;
    const n=++seq;busy=true;controls();message.textContent=t('manualSaving');
    try{
      let pdf=null;
      if(pending){let s='';for(let i=0;i<pending.length;i+=16384)s+=String.fromCharCode(...pending.subarray(i,i+16384));pdf=btoa(s);}
      const {error}=await supabaseClient.rpc('save_company_template_v108',{p_company:session.company_id,p_kind:kind.value,p_revision:meta.revision,p_enabled:mode.value==='custom',p_pdf:pdf});
      if(error)throw error;if(!valid(n))return;
      meta={revision:meta.revision+1,enabled:mode.value==='custom'};clean();message.textContent=t('tplReady');
    }catch(e){if(valid(n)){
      if(e.message==='settings_changed'){await load();if(dialog.open)message.textContent=t('settingsChanged');}
      else message.textContent=departmentError(e);
    }}finally{if(valid(n)){busy=false;controls();}}
  };
})();

