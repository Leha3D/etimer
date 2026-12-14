/* Worker timer, V110. Account/company drafts and completed, unacknowledged entries
   share an IndexedDB transaction, so terminating a page cannot split a finish. */
const timerWords110={
  finishStoreNote:["Таймер идёт. После выбора магазина нажмите «Закончить» ещё раз.","The timer is running. Select a store, then press Finish again.","Taimer käib. Vali kauplus ja vajuta uuesti „Lõpeta“."],
  finishStoreEmpty:["В компании нет доступных магазинов.","No company stores are available.","Ettevõttel pole saadaolevaid kauplusi."],
  storeChanged:["Магазин изменился в другом окне. Проверьте выбор.","The store changed in another window. Check the selection.","Kauplust muudeti teises aknas. Kontrolli valikut."],
  timerReloadWarning:["Таймер запущен. После обновления выберите «Продолжить отсчёт» или укажите время окончания. Обновить страницу?","A timer is running. After refreshing, continue the timer or specify its end time. Reload the page?","Taimer käib. Pärast värskendamist jätka ajavõttu või määra lõpuaeg. Kas laadida leht uuesti?"],
  timerDiscard:["Отменить таймер","Discard timer","Tühista taimer"],
  timerDiscardQuestion:["Отменить таймер?","Discard this timer?","Kas tühistada taimer?"],
  timerDiscardMessage:["Время этой сессии не будет сохранено.","The time from this session won’t be saved.","Selle seansi aega ei salvestata."],
  carCompPaused:["Автокомпенсация временно недоступна","Car compensation is temporarily unavailable","Sõiduhüvitis pole ajutiselt saadaval"],
  timerHeading:["Таймер","Timer","Taimer"],timerStart:["Старт","Start","Alusta"],
  timerManual:["Добавить вручную","Add manually","Lisa käsitsi"],
  timerManualSave:["Сохранить запись","Save entry","Salvesta kirje"],
  timerReview:["Восстановить таймер","Review timer","Taasta taimer"],
  timerUnfinished:["Незавершённый таймер","Unfinished timer","Lõpetamata taimer"],
  timerEndAt:["Время окончания","End date and time","Lõpetamise kuupäev ja kellaaeg"],
  timerFinishAt:["Завершить в указанное время","Finish at this time","Lõpeta valitud ajal"],
  timerContinue:["Продолжить отсчёт","Continue timer","Jätka ajavõttu"],
  timerSince:["Начало","Started","Algus"],timerLastSeen:["Последняя отметка","Last seen","Viimane salvestatud aeg"],
  timerBadEnd:["Укажите время после начала и не позже текущего.","Choose a time after the start and no later than now.","Vali algusest hilisem aeg, mis ei ole tulevikus."],
  timerShort:["Прошло меньше секунды.","Less than one second has elapsed.","Möödunud on vähem kui sekund."],
  timerQueued:["Запись на устройстве. Отправим при восстановлении связи.","Saved on this device. We’ll send the entry when the connection returns.","Kirje on seadmes. Saadame selle ühenduse taastumisel."],
  timerRetry:["Запись на устройстве. Повторим отправку.","Saved on this device. We’ll retry sending it.","Kirje on seadmes. Proovime seda uuesti saata."],
  timerStorage:["Не удалось сохранить таймер на устройстве. Проверьте свободное место и повторите.","Could not save the timer on this device. Check the available space and try again.","Taimerit ei saanud seadmesse salvestada. Kontrolli vaba ruumi ja proovi uuesti."]
};

function createWorkerTimer({element:$,translate:t,format,status,owner,send,refresh,onDisplay,loadStores}){
  let dbPromise,context=null,lastFigures="";
  const oldKey="eugesta_active_session_v1",signal="etimer.timer.change.v110";
  const oldWorker=localStorage.getItem("eugesta_worker");
  const store=$("store"),dialog=$("timerRecovery"),endInput=$("recoveryEnd");
  const discard=$("discardTimerDialog");
  const storeField=$("timerStoreField"),timerActions=storeField.nextElementSibling;
  const choices=$("timerStoreChoices"),notice=$("timerStoreNotice"),recoverySlot=$("recoveryStoreSlot");
  const fields=$("manualRecordContent"),manualToggle=$("timerManualToggle");
  const channel=typeof BroadcastChannel==="function"?new BroadcastChannel(signal):null;
  const masks=["abcdef","bc","abdeg","abcdg","bcfg","acdfg","acdefg","abc","abcdefg","abcdfg"];
  const digitBars=[];
  for(let n=0;n<6;n++){
    if(n===2||n===4){const dot=document.createElement("span");dot.className="timer-colon";$("timerFigures").append(dot);}
    const digit=document.createElement("span");digit.className="timer-digit";$("timerFigures").append(digit);
    digitBars.push(Array.from("abcdefg",key=>{
      const bar=document.createElement("i");digit.append(bar);return {key,bar};
    }));
  }
  function database(){
    if(!dbPromise)dbPromise=new Promise((resolve,reject)=>{
      const req=indexedDB.open("etimer-worker-timer",1);
      req.onupgradeneeded=()=>req.result.createObjectStore("accounts");
      req.onerror=()=>reject(req.error);
      req.onsuccess=()=>{
        const db=req.result;
        db.onversionchange=()=>{db.close();dbPromise=null;};
        resolve(db);
      };
    }).catch(error=>{dbPromise=null;throw error;});
    return dbPromise;
  }
  async function accountState(ctx,change){
    const db=await database();
    return new Promise((resolve,reject)=>{
      const tx=db.transaction("accounts",change?"readwrite":"readonly"),accounts=tx.objectStore("accounts");
      const req=accounts.get(ctx.key);let state;
      req.onsuccess=()=>{
        state=req.result||{active:null,pending:[],version:0};
        if(change&&change(state)){state.version++;accounts.put(state,ctx.key);}
      };
      tx.oncomplete=()=>resolve(state);
      tx.onabort=tx.onerror=()=>reject(tx.error||Error("timer_storage"));
    });
  }
  function current(ctx){
    const profile=owner();
    return !!ctx && ctx===context && ctx.user===profile?.id && ctx.company===profile?.company_id;
  }
  const lastKey=d=>"etimer.timer.last."+d.id;
  function lastMark(d){
    try{return Math.max(d.start,d.last,Number(localStorage.getItem(lastKey(d)))||0);}
    catch{return Math.max(d.start,d.last);}
  }
  function checkpoint(ctx,at){
    const draft=ctx?.state?.active;
    if(!draft||ctx.runId!==draft.id)return;
    const time=Math.max(draft.start,at);
    try{localStorage.setItem(lastKey(draft),String(Math.max(lastMark(draft),time)));}
    catch{void accountState(ctx,s=>{if(s.active?.id!==draft.id)return false;s.active.last=Math.max(s.active.last,time);return true;}).catch(()=>{});}
    ctx.checkpoint=time;
  }
  function tell(ctx){
    if(channel)channel.postMessage(ctx.key);
    else try{localStorage.setItem(signal,JSON.stringify([ctx.key,crypto.randomUUID()]));}catch{}
  }
  function draw(){
    const ctx=context,draft=current(ctx)?ctx.state?.active:null;
    const active=draft && ctx.runId===draft.id;
    const seconds=draft?Math.max(0,((active?Date.now():lastMark(draft))-draft.start)/1000):0;
    const value=format(seconds);
    onDisplay?.(value,!!active,!!draft);
    if(value===lastFigures)return;
    lastFigures=value;$("timerText").textContent=value;
    const digits=value.replaceAll(":","");
    $("display").classList.toggle("long-duration",digits.length!==6);
    if(digits.length===6)digitBars.forEach((bars,i)=>bars.forEach(({key,bar})=>bar.classList.toggle("on",masks[Number(digits[i])].includes(key))));
  }
  function showStore(draft){
    const old=store.querySelector("[data-timer-snapshot]");
    if(old && (!draft||old.value!==draft.store)){
      const selected=old.selected;
      old.remove();
      if(selected)store.selectedIndex=-1;
    }
    if(!draft)return;
    if(draft.store && !Array.from(store.options).some(o=>o.value===draft.store)){
      const opt=new Option(draft.store,draft.store);opt.dataset.timerSnapshot="1";store.add(opt);
    }
    const option=Array.from(store.options).find(o=>o.dataset.storeId===draft.storeId && o.value===draft.store);
    if(option)store.selectedIndex=option.index;
    else store.value=draft.store||"";
  }
  function render(){
    const ctx=context,ready=current(ctx)&&ctx.ready,enabled=owner()?.show_timer_panels!==false;
    const draft=ready&&ctx.state.active,active=!!draft&&ctx.runId===draft.id,review=!!draft&&!active;
    const busy=!ready||ctx.busy;
    if(discard.open && discard.dataset.timerId!==draft?.id)discard.close();
    if(!dialog.open && recoverySlot.contains(storeField)){
      timerActions.before(storeField);
      if(!draft)store.selectedIndex=-1;
      clearStorePrompt();
    }
    if(!draft || storeField.dataset.timerId!==draft.id)clearStorePrompt();
    else if(draft.store)closeChoices();
    document.body.classList.toggle("worker-finishing",!!draft);
    $("display").classList.toggle("timer-running",active);
    $("start").hidden=!!draft;$("start").disabled=busy||!enabled;
    $("finish").hidden=$("cancelTimer").hidden=!active;
    $("finish").disabled=$("cancelTimer").disabled=busy;
    $("reviewRestrictedTimer").hidden=!draft || enabled;
    $("reviewRestrictedTimer").disabled=busy;
    $("reviewTimer").hidden=!review;$("reviewTimer").disabled=busy;
    $("recoveryContinue").disabled=busy||!enabled;
    $("recoveryFinish").disabled=busy;
    store.disabled=busy || (review ? !recoverySlot.contains(storeField) : !enabled&&!active);
    if(!busy)showStore(draft);
    draw();
  }
  function localDateTime(ms){
    const d=new Date(ms),two=n=>String(n).padStart(2,"0");
    return d.getFullYear()+"-"+two(d.getMonth()+1)+"-"+two(d.getDate())+"T"+[two(d.getHours()),two(d.getMinutes()),two(d.getSeconds())].join(":");
  }
  function review(ctx,finishRestricted=false){
    if(!current(ctx)||dialog.open)return;
    const d=ctx.state.active;
    if(!d||(ctx.runId===d.id && !(finishRestricted && owner()?.show_timer_panels===false)))return;
    const locale=document.documentElement.lang||"en";
    const date=ms=>new Date(ms).toLocaleString(locale,{dateStyle:"short",timeStyle:"medium"});
    const last=lastMark(d);
    $("recoveryDescription").textContent=[d.store,t("timerSince")+" · "+date(d.start),t("timerLastSeen")+" · "+date(last)].filter(Boolean).join("\n");
    ctx.proposedEnd=ctx.runId===d.id ? Date.now() : last;endInput.value=localDateTime(ctx.proposedEnd);ctx.proposedValue=endInput.value;endInput.min=localDateTime(d.start);
    $("recoveryError").textContent="";ctx.prompted=d.id;dialog.showModal();
  }
  function accept(ctx,state){
    if(!current(ctx)||state.version<ctx.state.version)return;
    if(ctx.state.active?.id!==state.active?.id){
      ctx.prompted=null;if(dialog.open)dialog.close();
    }
    ctx.state=state;ctx.ready=true;
    if(ctx.runId!==state.active?.id)ctx.runId=null;
    render();
  }
  async function reconcile(ctx){
    if(!current(ctx))return;
    try{
      accept(ctx,await accountState(ctx));
      if(current(ctx)&&ctx.state.active&&!ctx.busy&&ctx.runId!==ctx.state.active.id&&ctx.prompted!==ctx.state.active.id&&!document.hidden)review(ctx);
    }catch{if(current(ctx))status("timerStorage","err");}
  }
  function makeDraft(profile,start,shop,id,dept){
    return {id:crypto.randomUUID(),start,last:start,store:shop,storeId:id||null,departmentId:dept||null,worker:profile.name};
  }
  function legacy(profile){
    try{
      const raw=localStorage.getItem(oldKey),old=JSON.parse(raw);
      if(!old||oldWorker!==profile.name||old.worker!==profile.name||!old.store)return null;
      const shop=Array.from(store.options).find(o=>o.value===old.store);
      if(!shop||old.department && old.department!==profile.department_name)return null;
      const start=Math.round(Number(old.startedAt)*1000),last=Math.round(Number(old.lastObservedAt)*1000);
      if(!(start>0&&last>=start&&last<=Date.now()))return null;
      return {raw,draft:{...makeDraft(profile,start,old.store,shop.dataset.storeId,profile.department_id),last}};
    }catch{return null;}
  }
  function manualOpen(open){
    fields.hidden=!open;manualToggle.setAttribute("aria-expanded",String(open));
    if(open && !$("manualRecordStore").value)$("manualRecordStore").value=store.value;
  }
  manualToggle.onclick=()=>manualOpen(fields.hidden);
  function closeChoices(){
    if(choices.hidden)return;
    choices.hidden=true;
    choices.replaceChildren();
  }
  function storeNotice(key){
    if(key)notice.dataset.i18n=key;
    else delete notice.dataset.i18n;
    notice.textContent=key?t(key):"";
  }
  function clearStorePrompt(){
    if(!storeField.dataset.timerId)return;
    delete storeField.dataset.timerId;
    closeChoices();
    storeNotice("");
  }

  // Use one field and one source of options, including while recovering an end time.
  async function askStore(ctx,id,kind){
    const recovering=kind==="recover";
    if(recovering && !recoverySlot.contains(storeField)){
      recoverySlot.append(storeField);
      showStore(ctx.state.active);
    }
    store.disabled=false;
    storeField.dataset.timerId=id;
    const valid=()=>current(ctx) && ctx.state.active?.id===id && !ctx.state.active.store &&
      storeField.dataset.timerId===id && (recovering ? dialog.open : ctx.runId===id);
    if(!store.options.length){
      if(notice.dataset.i18n==="loading")return;
      storeNotice("loading");
      try{await loadStores(valid,true);}
      catch{if(valid())storeNotice("loadFailed");return;}
      if(!valid())return;
      if(!store.options.length){storeNotice("finishStoreEmpty");return;}
    }
    storeNotice(recovering?"":"finishStoreNote");
    // Expand in place. Mobile browsers cannot always open a native select from a different button.
    choices.replaceChildren();
    for(const option of store.options){
      const button=document.createElement("button");
      button.type="button";
      button.textContent=option.label;
      button.onclick=()=>{
        if(!valid() || ctx.busy)return;
        if(!store.contains(option)){void askStore(ctx,id,kind);return;}
        store.selectedIndex=option.index;
        store.dispatchEvent(new Event("change",{bubbles:true}));
      };
      choices.append(button);
    }
    choices.hidden=false;
    choices.scrollTop=0;
    choices.firstElementChild.focus({preventScroll:true});
    storeField.scrollIntoView({block:"center"});
  }
  store.onchange=async()=>{
    const ctx=context;
    if(!current(ctx) || !ctx.state.active || !store.value)return;
    const fromList=!choices.hidden,id=ctx.state.active.id;
    closeChoices();
    const option=store.selectedOptions[0];
    await action("store",{store:option.value,storeId:option.dataset.storeId||null});
    if(fromList && current(ctx) && ctx.state.active?.id===id){
      const finish=dialog.open?$("recoveryFinish"):$("finish");
      (ctx.state.active.store?finish:store).focus({preventScroll:true});
    }
  };
  store.addEventListener("pointerdown",closeChoices);
  choices.onkeydown=event=>{
    if(event.key!=="Escape")return;
    event.preventDefault();
    closeChoices();
    store.focus();
  };
  document.addEventListener("click",event=>{
    if(!choices.hidden && !event.target.closest("#timerStoreField,#finish,#recoveryFinish"))closeChoices();
  });
  dialog.addEventListener("close",render);
  function hideAccount(mode){
    if(mode==="loading"&&current(context))return;
    if(dialog.open)dialog.close();
    const ctx=context;
    if(ctx){if(!ctx.away)checkpoint(ctx,Date.now());clearTimeout(ctx.retry);}
    context=null;manualOpen(false);render();
  }
  async function attach(allowLegacy){
    const profile=owner();
    if(!profile?.company_id){hideAccount();return;}
    if(current(context)){await reconcile(context);void flush(context);return;}
    hideAccount();
    const ctx=context={key:profile.company_id+":"+profile.id,user:profile.id,company:profile.company_id,
      state:{version:0,active:null,pending:[]},ready:false,away:document.hidden,busy:false,runId:null,delay:5000};
    const old=allowLegacy?legacy(profile):null;
    try{
      const state=await accountState(ctx,old?s=>{
        if(s.active||s.legacyStart===old.draft.start)return false;
        s.active=old.draft;s.legacyStart=old.draft.start;return true;
      }:null);
      if(old&&state.legacyStart===old.draft.start&&localStorage.getItem(oldKey)===old.raw)localStorage.removeItem(oldKey);
      if(!current(ctx))return;
      accept(ctx,state);
      if(state.active&&!document.hidden)review(ctx);
      void flush(ctx);
    }catch{if(current(ctx)){ctx.ready=true;render();status("timerStorage","err");}}
  }
  async function action(kind,shop=null){
    const ctx=context;if(!current(ctx)||ctx.busy||!ctx.ready)return;
    const at=Date.now(),profile=owner(),d=ctx.state.active;
    let newDraft,ending=at;
    if(kind==="start"){
      if(d||profile.show_timer_panels===false)return;
      newDraft=makeDraft(profile,at,store.value,store.selectedOptions[0]?.dataset.storeId,profile.department_id);
    }else{
      if(!d)return;
      if(kind==="finish" && ctx.runId!==d.id)return;
      if(kind==="store" && ctx.runId!==d.id && !(dialog.open && recoverySlot.contains(storeField)))return;
      if(kind==="resume"&&profile.show_timer_panels===false)return;
      if(kind==="recover"){
        ending=endInput.value===ctx.proposedValue?ctx.proposedEnd:new Date(endInput.value).getTime();
        if(!endInput.value||!Number.isFinite(ending)||ending<=d.start||ending>at){
          $("recoveryError").textContent=t("timerBadEnd");endInput.focus();return;
        }
      }
      if((kind==="finish" || kind==="recover") && !d.store){
        return askStore(ctx,d.id,kind);
      }
      if(kind==="finish"&&ending-d.start<500){status("timerShort","err");return;}
    }
    ctx.busy=true;render();let committed=false;
    try{
      const state=await accountState(ctx,s=>{
        if(!current(ctx)||s.active?.id!==d?.id)return false;
        if(d && (s.active.store!==d.store || s.active.storeId!==d.storeId))return false;
        committed=true;
        if(kind==="start"){s.active=newDraft;return true;}
        if(kind==="store"){Object.assign(s.active,shop);return true;}
        if(kind==="resume"){s.active.last=Math.max(d.last,at);return true;}
        if(kind!=="cancel")s.pending.push({id:d.id,user_id:ctx.user,company_id:ctx.company,
          department_id:d.departmentId,store_id:d.storeId,store_name:d.store,
          ...workRecordTimes({start:d.start,end:ending,duration:Math.max(1,Math.round((ending-d.start)/1000))})});
        s.active=null;return true;
      });
      if(committed){
        if(!state.active && d){try{localStorage.removeItem(lastKey(d));}catch{}}
        tell(ctx);
      }
      if(!current(ctx))return;
      if(committed && kind==="store"){
        // A store change must not resume a recovered timer or replace its chosen end time.
        if(dialog.open)$("recoveryError").textContent="";
        status("");
      }else if(committed){
        ctx.runId=state.active?.id||null;ctx.away=document.hidden;
        if(!state.active)store.selectedIndex=-1;
        if(dialog.open)dialog.close();
        status(kind==="cancel"?"cancelled":state.active?"":"timerSaving",kind==="cancel"?"":state.active?"":"wait");
      }else if(d && state.active?.id===d.id){
        status("storeChanged","err");
        if(dialog.open)$("recoveryError").textContent=t("storeChanged");
      }
      accept(ctx,state);
      if(committed&&!state.active&&kind!=="cancel")void flush(ctx);
    }catch{if(current(ctx)){status("timerStorage","err");if(dialog.open)$("recoveryError").textContent=t("timerStorage");}}
    finally{if(current(ctx)){ctx.busy=false;render();if(ctx.state.active&&!ctx.runId&&!ctx.prompted)review(ctx);}}
  }
  $("start").onclick=()=>action("start");$("finish").onclick=()=>action("finish");
  $("cancelTimer").onclick=()=>{
    const ctx=context;
    if(!current(ctx)||!ctx.ready||ctx.busy||!ctx.runId||discard.open)return;
    discard.dataset.timerId=ctx.runId;
    discard.showModal();
  };
  $("keepTimer").onclick=()=>discard.close();
  $("confirmDiscardTimer").onclick=()=>{
    if(!discard.open)return;
    const id=discard.dataset.timerId;
    discard.close();
    if(current(context) && context.runId===id)void action("cancel");
  };
  $("reviewRestrictedTimer").onclick=()=>review(context,true);
  $("reviewTimer").onclick=()=>{if(current(context))review(context);};
  $("recoveryContinue").onclick=()=>action("resume");$("recoveryFinish").onclick=()=>action("recover");
  async function flush(ctx){
    if(!current(ctx)||!ctx.ready)return;
    if(ctx.sending){ctx.drainAgain=true;return;}
    ctx.sending=true;clearTimeout(ctx.retry);
    let sent=false,failed=false;
    try{
      while(current(ctx)){
        const state=await accountState(ctx),row=state.pending[0];
        if(!current(ctx)||!row)break;
        if(!navigator.onLine)throw Error("offline");
        await send(row,()=>current(ctx));
        await accountState(ctx,s=>{s.pending=s.pending.filter(r=>r.id!==row.id);return true;});
        sent=true;
      }
    }catch{
      failed=true;
      if(current(ctx)){
        status(navigator.onLine?"timerRetry":"timerQueued","wait");
        ctx.retry=setTimeout(()=>flush(ctx),ctx.delay);ctx.delay=Math.min(300000,ctx.delay*2);
      }
    }finally{
      ctx.sending=false;
      const again=ctx.drainAgain;ctx.drainAgain=false;
      if(again&&!failed&&current(ctx))void flush(ctx);
      if(sent&&current(ctx)){if(!failed){status("timerSaved","ok");ctx.delay=5000;}refresh();}
    }
  }
  function hide(){
    const ctx=context;if(!ctx||ctx.away)return;
    checkpoint(ctx,Date.now());ctx.away=true;
  }
  function visible(){
    const ctx=context;if(!current(ctx)||document.hidden)return;
    ctx.away=false;void reconcile(ctx);void flush(ctx);
  }
  function changed(key){if(current(context)&&context.key===key)void reconcile(context);}
  if(channel)channel.onmessage=e=>changed(e.data);
  else window.addEventListener("storage",e=>{if(e.key===signal&&e.newValue){try{changed(JSON.parse(e.newValue)[0]);}catch{}}});
  document.addEventListener("visibilitychange",()=>document.hidden?hide():visible());
  window.addEventListener("pagehide",hide);window.addEventListener("pageshow",visible);
  window.addEventListener("online",()=>{if(context)void flush(context);});
  return {attach,hideAccount,render,allowReload(){
    const ctx=context;
    if(!current(ctx))return true;
    if(ctx.busy)return false;
    if(!ctx.state.active)return true;
    if(!window.confirm(t("timerReloadWarning")))return false;
    checkpoint(ctx,Date.now());
    return true;
  },closeSavedManual(){
    const focused=fields.contains(document.activeElement);
    manualOpen(false);$("manualRecordStore").value="";
    if(focused)manualToggle.focus({preventScroll:true});
  },tick(){
    const ctx=context;
    if(current(ctx)&&ctx.runId&&!ctx.away&&!document.hidden && Date.now()-(ctx.checkpoint||0)>=5000)checkpoint(ctx,Date.now());
    draw();
  }};
}
