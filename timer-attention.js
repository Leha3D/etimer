/* Managers review saved timer entries in their scope for the Statistics month. */
(() => {
  'use strict';
  const badge=$('attentionToggle'), stats=$('departmentTimeSection'), view=$('attentionView');
  const list=$('attentionRows'), feedback=$('attentionFeedback'), resetButton=$('attentionReset');
  let owner, period='', rows=null, request, failed=false, active=false, notice='';
  const pending=new Map();
  const revision = row => row.rev ?? row.signature;
  const permitted=()=>managesRecords() && currentUser?.id===currentProfile?.id && !!currentProfile?.company_id && !currentProfile.archived_at;
  const text=(tag,value,cls)=>{const n=document.createElement(tag);n.textContent=value;if(cls)n.className=cls;return n;};

  function time(seconds){
    const value=Math.round(Number(seconds));
    const units=[[Math.floor(value/3600),'hour'],[Math.floor(value/60)%60,'minute'],[value%60,'second']];
    return units.filter(([v])=>v).map(([v,unit])=>new Intl.NumberFormat(lang,{style:'unit',unit,unitDisplay:'short'}).format(v)).join(' ') || '0';
  }
  function clock(s){return String(s||'').replace(/:00$/,(v,offset)=>offset===5?'':v);}
  function slot(row){
    const plus=row.finish_date && row.finish_date!==row.date?' ('+formatISODateForDisplay(row.finish_date)+')':'';
    return clock(row.start)+'–'+clock(row.end)+plus;
  }
  function shop(row){return row.store||t('noStore');}

  function action(label,fn,primary=false){
    const button=text('button',label,primary?'attention-review':'attention-edit');
    button.type='button';button.onclick=fn;return button;
  }
  function showReviewState(button, row) {
    const checked = !!row.checked;
    const saving = pending.has(row.id);
    button.disabled = checked || saving;
    button.classList.toggle('is-reviewed', checked);
    button.setAttribute('aria-busy', String(saving));
    button.textContent = (checked ? '✓ ' : '') + t('attentionReviewed');
  }
  function reviewRow(row,name,subject){
    const article=document.createElement('article');
    const heading=text('div',null,'attention-record-title');
    heading.append(text('strong',shop(row)),text('strong',time(row.seconds),'attention-duration'));
    article.append(heading,text('div',formatISODateForDisplay(row.date)+' · '+slot(row),'attention-meta'));
    if(subject && row.median!=null){
      article.append(text('p',tm('attentionBaseline',{time:time(row.median),n:row.samples}),'attention-reason'));
    }
    const actions=text('div',null,'attention-actions');
    const edit=action(t('editAction'),()=>{if(permitted())openModeratorErrorEdit(null,{work_record_id:row.id,worker:name});});
    actions.append(edit);
    if(subject){
      const done=action(t('attentionReviewed'),()=>ack(row),true);
      done.dataset.record = row.id;
      showReviewState(done, row);
      actions.append(done);
    }else if(row.date.startsWith(period)){
      // Both sides of an overlap in this month are subjects until one is reviewed.
      actions.append(text('small','✓ '+t('attentionReviewed'),'attention-checked'));
    }else actions.append(text('small',t('attentionContext'),'attention-meta'));
    article.append(actions);return article;
  }

  // Group linked entries together. Show each record and each overlapping pair once.
  function workerGroups(person){
    const section=document.createElement('section'), nodes=new Map(),edges=new Map();
    section.append(text('h3',person.name));
    for(const row of person.rows)nodes.set(row.id,{row,subject:true,links:new Set()});
    for(const row of person.rows)for(const p of row.partners){
      if(!nodes.has(p.id))nodes.set(p.id,{row:p,subject:false,links:new Set()});
      nodes.get(p.id).links.add(row.id);nodes.get(row.id).links.add(p.id);
      const key=[p.id,row.id].sort().join('/');
      if(!edges.has(key))edges.set(key,{a:row,b:p,seconds:p.overlap});
    }
    const seen=new Set(),byDate=(a,b)=>a.row.date.localeCompare(b.row.date)||a.row.start.localeCompare(b.row.start)||a.row.id.localeCompare(b.row.id);
    for(const seed of [...nodes.values()].sort(byDate)){
      if(seen.has(seed.row.id))continue;
      const group=[],queue=[seed.row.id],groupEdges=new Set();
      while(queue.length){
        const id=queue.pop();if(seen.has(id))continue;
        seen.add(id);const node=nodes.get(id);group.push(node);
        for(const other of node.links){groupEdges.add([id,other].sort().join('/'));if(!seen.has(other))queue.push(other);}
      }
      const card=text('div',null,'attention-group'),entries=text('div',null,'attention-entries');
      const sorted=group.sort(byDate);
      for(const node of sorted)entries.append(reviewRow(node.row,person.name,node.subject));
      card.append(entries);
      for(const key of groupEdges){
        const e=edges.get(key);
        const label=r=>shop(r)+' '+formatISODateForDisplay(r.date)+' '+clock(r.start);
        const msg=t('attentionIntersection')+' · '+time(e.seconds)+(group.length>2?' · '+label(e.a)+' ↔ '+label(e.b):'');
        card.append(text('p',msg,'attention-reason'));
      }
      section.append(card);
    }
    return section;
  }
  function updateHeader(){
    badge.hidden=!permitted();if(badge.hidden)return;
    badge.setAttribute('aria-pressed',String(active));
    const count=rows?rows.filter(row=>!row.checked).length:failed?'!':'…';
    badge.textContent=t('attentionTitle')+' · '+count;
    const label=period?monthLabel(Number(period.slice(5))-1)+' '+period.slice(0,4):'';
    badge.title=label+' · '+(failed?t('loadFailed'):t('attentionTitle'));
    if(!active)return;
    $('attentionPeriod').textContent=t('attentionTitle')+' · '+label;
    resetButton.title=t('attentionReset');
    feedback.textContent=notice?t(notice):failed?t('loadFailed'):!rows?t('loadingRecords'):!rows.length?t('attentionNone'):'';
    $('attentionRetry').hidden=!failed && notice!=='attentionChanged';
    $('attentionRetry').textContent=t('refreshErrors');
  }
  function render(){
    updateHeader();
    if(!active || badge.hidden)return;
    list.replaceChildren();if(!rows)return;
    const people=new Map();
    for(const row of rows){
      if(!people.has(row.worker))people.set(row.worker,{name:row.name||t('departmentTimeUnknownWorker'),rows:[]});
      people.get(row.worker).rows.push(row);
    }
    for(const person of [...people.values()].sort((a,b)=>a.name.localeCompare(b.name,lang)))list.append(workerGroups(person));
  }
  function close(focus=false){
    if(rows)rows=rows.filter(row=>!row.checked);
    active=false;stats.classList.remove('attention-active');view.hidden=true;list.replaceChildren();
    badge.setAttribute('aria-pressed','false');
    if(focus && !badge.hidden)badge.focus({preventScroll:true});
  }
  function reset(){
    request?.controller.abort();request=null;owner=null;period='';rows=null;failed=false;notice='';pending.clear();
    close();badge.hidden=true;feedback.textContent='';
  }
  async function load(month,force=false){
    if(!permitted()){reset();return;}
    month=month||period||localDateISO().slice(0,7);
    if(owner!==currentProfile){reset();owner=currentProfile;}
    if(!force && month===period && (request||rows))return;
    notice='';
    period=month;request?.controller.abort();
    const read={controller:new AbortController(),reviewed:new Map()};
    request=read;
    const profile=currentProfile;
    rows=null;failed=false;render();
    try{
      const {data,error}=await supabaseClient.rpc('head_timer_attention',{p_month:month+'-01'}).abortSignal(read.controller.signal);
      if(read!==request || currentProfile!==profile || !permitted())return;
      if(error || !Array.isArray(data))throw Error('report');
      // A refresh started before an acknowledgement can finish after it.
      rows=data.filter(row=>read.reviewed.get(row.id)!==revision(row));
    }catch{
      if(read!==request || currentProfile!==profile || !permitted())return;
      failed=true;
    }finally{
      if(request===read){request=null;render();}
    }
  }
  async function ack(row){
    if(!permitted() || !active || pending.has(row.id) || !rows?.includes(row))return;
    const month=period,profile=owner;
    pending.set(row.id,row);
    notice='';
    function updateButton(){
      const current=rows?.find(item=>item.id===row.id);
      const button=list.querySelector(`button[data-record="${row.id}"]`);
      if(current && button)showReviewState(button,current);
      updateHeader();
    }
    updateButton();
    try{
      const {data,error}=await supabaseClient.rpc('head_review_timer',{p_month:month+'-01',p_id:row.id,p_signature:row.signature});
      if(pending.get(row.id)!==row || owner!==profile || !permitted() || period!==month)return;
      if(error)throw Error('save');
      if(data!==true){notice='attentionChanged';return;}
      request?.reviewed.set(row.id,revision(row));
      const current=rows?.find(item=>item.id===row.id && revision(item)===revision(row));
      if(current){
        if(active)current.checked=true;
        else rows=rows.filter(item=>item!==current);
      }
    }catch{
      if(pending.get(row.id)===row && owner===profile && period===month)notice='saveFailed';
    }finally{
      if(pending.get(row.id)===row){
        pending.delete(row.id);
        if(owner===profile && permitted())updateButton();
      }
    }
  }
  badge.onclick=()=>{
    if(!permitted())return;
    if(active){close(true);return;}
    active=true;notice='';stats.classList.add('attention-active');view.hidden=false;
    render();if(failed || !period)void load(period,true);
    resetButton.focus({preventScroll:true});
  };
  resetButton.onclick=()=>close(true);
  $('attentionRetry').onclick=()=>{notice='';void load(period,true);};
  window.ETimerAttention={load,reset,close,localize:render,period:()=>period};
})();

