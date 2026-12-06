import {originalHeader,reportPages,validate} from './report.js?v=100';

const REL='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PKG='http://schemas.openxmlformats.org/package/2006/relationships';
const MAIN='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const TYPES='http://schemas.openxmlformats.org/package/2006/content-types';
const sheetType='application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml';
const scalar={NAME:'C5',JOB:'G5',DEPARTMENT:'C7',REPORT_DATE:'G7',VEHICLE:'B11',OWNED:'B14',LEASED:'E14',MONTH:'D17',TOTAL_KM:'E46',SIGN_DATE:'G49'};
const trip={DATE:'B',START:'C',END:'D',KM:'E',PURPOSE:'F'};
const days=v=>Date.parse(v+'T00:00:00Z')/86400000+25569;
const serial=new XMLSerializer();
const xml=new DOMParser();
export const tags=(node,name)=>Array.from(node?.getElementsByTagNameNS('*',name)||[]);
export const first=(node,name)=>tags(node,name)[0];
export function coord(ref){
  const m=/^([A-Z]+)([1-9]\d*)$/.exec(ref);
  if(!m)throw Error('layout: '+ref);
  return [Array.from(m[1]).reduce((a,c)=>a*26+c.charCodeAt(0)-64,0),Number(m[2])];
}
export function letters(n){let out='';for(;n>0;n=Math.floor((n-1)/26))out=String.fromCharCode(65+(n-1)%26)+out;return out;}
export function relationPath(part){const i=part.lastIndexOf('/')+1;return part.slice(0,i)+'_rels/'+part.slice(i)+'.rels';}
export function targetPath(part,target){
  const u=new URL(target,new URL(part,'https://workbook.invalid/'));
  if(u.origin!=='https://workbook.invalid')throw Error('layout: external link');
  return decodeURIComponent(u.pathname.slice(1));
}
function xmlDoc(s){const doc=xml.parseFromString(s,'application/xml');if(first(doc,'parsererror'))throw Error('layout: XML');return doc;}
export async function openWorkbook(JSZip,bytes,{importTemplate=false}={}){
  if(bytes.length>5*1024*1024)throw Error('size');
  const zip=await JSZip.loadAsync(bytes),parts=Object.values(zip.files).filter(f=>!f.dir);
  if(parts.length>300 || parts.reduce((s,f)=>s+(f._data?.uncompressedSize||0),0)>32*1024*1024)throw Error('size');
  if(parts.some(f=>/vbaProject|activeX|embeddings\/|externalLinks\/|connections\.xml|\/pivot|\/tables\/|\/charts\/|queryTables/i.test(f.name)))throw Error('layout: XLSX');
  const doc=async path=>{const f=zip.file(path);if(!f)throw Error('layout: '+path);return xmlDoc(await f.async('string'));};
  for(const part of parts.filter(p=>p.name.endsWith('.rels'))){
    const rels=await doc(part.name);
    if(tags(rels,'Relationship').some(r=>r.getAttribute('TargetMode')==='External'))throw Error('layout: external link');
  }
  const book=await doc('xl/workbook.xml'),rels=await doc('xl/_rels/workbook.xml.rels'),types=await doc('[Content_Types].xml');
  const sheets=tags(book,'sheet');
  if(sheets.length!==1||['hidden','veryHidden'].includes(sheets[0].getAttribute('state')))throw Error('layout: 1 sheet');
  const locate=type=>tags(rels,'Relationship').find(r=>r.getAttribute('Type')?.endsWith('/'+type))?.getAttribute('Target');
  const sheetRel=tags(rels,'Relationship').find(r=>r.getAttribute('Id')===sheets[0].getAttributeNS(REL,'id'));
  const sheetPath=targetPath('xl/workbook.xml',sheetRel.getAttribute('Target')),sheet=await doc(sheetPath);
  const optional=async type=>locate(type)?doc(targetPath('xl/workbook.xml',locate(type))):null;
  const [styles,strings,theme]=await Promise.all(['styles','sharedStrings','theme'].map(optional));
  const shared=tags(strings,'si').map(si=>tags(si,'t').map(n=>n.textContent).join(''));
  const cells=new Map(tags(sheet,'c').map(c=>[c.getAttribute('r'),c]));
  const merges=tags(sheet,'mergeCell').map(m=>m.getAttribute('ref').split(':').map(coord));
  if(cells.size>12000 || merges.length>3000 || tags(sheet,'row').some(r=>Number(r.getAttribute('r'))>500)
    || [...cells.keys()].some(ref=>coord(ref)[0]>64))throw Error('layout: A1:BL500');
  const mappings={},defined=tags(book,'definedName');
  const explicit=defined.some(n=>n.getAttribute('name').toUpperCase().startsWith('ETIMER_'));
  const reference=(key,fallback)=>{
    const node=defined.find(n=>n.getAttribute('name').toUpperCase()==='ETIMER_'+key);
    if(!node){if(explicit)throw Error('layout: ETIMER_'+key+' ('+fallback+')');return fallback;}
    const match=/^(?:'((?:[^']|'')+)'|([^!]+))!(.+)$/.exec(node.textContent.trim());
    if(!match||(match[1]||match[2]).replaceAll("''","'")!==sheets[0].getAttribute('name'))throw Error('layout: ETIMER_'+key);
    return match[3].replaceAll('$','').toUpperCase();
  };
  if(!explicit){
    const anchors={B46:'Kokku',B49:'Allkiri',B13:'(sõiduauto mark, registreerimismärk)',B5:'Ees- ja perekonnanimi',F7:'Kuupäev',B20:'Sõidu kuupäev',E20:'Läbitud kilomeetrid',F20:'Sõidu eesmärk'};
    const bad=Object.entries(anchors).filter(([ref,title])=>cellText(cells.get(ref),shared).trim()!==title);
    if(bad.length)throw Error('layout: '+bad.map(([ref,title])=>ref+' ('+title+')').join(', '));
  }
  const used=new Set();
  function claim(ref,key){
    const [x,y]=coord(ref);
    if(x>64||y>500||used.has(ref)||merges.some(([[a,b],[c,d]])=>x>=a&&x<=c&&y>=b&&y<=d&&(x!==a||y!==b)))
      throw Error('layout: '+key+' ('+ref+')');
    used.add(ref);const cell=cells.get(ref),formula=first(cell,'f');
    if(!importTemplate&&(cellText(cell,shared)!==''||formula)){
      if(!(['TOTAL_KM','TRIP_KM'].includes(key)&&formula))throw Error('layout: '+key+' ('+ref+')');
    }
    return ref;
  }
  for(const [key,def] of Object.entries(scalar))mappings[key]=claim(reference(key,def),key);
  for(const [key,col] of Object.entries(trip)){
    const k='TRIP_'+key,r=reference(k,col+'21:'+col+'45').split(':');
    if(r.length!==2)throw Error('layout: '+k);
    const [x,y]=coord(r[0]),[x2,y2]=coord(r[1]);if(x!==x2||y2!==y+24)throw Error('layout: '+k+' (25)');
    mappings[k]=Array.from({length:25},(_,i)=>claim(letters(x)+(y+i),k));
  }
  if(new Set(Object.keys(trip).map(k=>coord(mappings['TRIP_'+k][0])[1])).size!==1)throw Error('layout: TRIP_DATE / TRIP_KM');
  const editableFormulas=new Set([mappings.TOTAL_KM,...mappings.TRIP_KM]);
  for(const [ref,cell] of cells)if(first(cell,'f')&&!editableFormulas.has(ref))throw Error('layout: '+ref+' (ƒ)');
  for(const tag of ['conditionalFormatting','sheetProtection','sheetBackgroundPicture','oleObjects'])
    if(first(sheet,tag))throw Error('layout: '+tag);
  const date1904=['1','true'].includes(first(book,'workbookPr')?.getAttribute('date1904'));
  const model={zip,doc,book,rels,types,sheets,sheetPath,sheet,styles,shared,theme,mappings,date1904,defined,
    stylePath:locate('styles')&&targetPath('xl/workbook.xml',locate('styles')),dateStyles:new Map()};
  if(!styles||!first(styles,'cellXfs'))throw Error('layout: styles');
  // Each added page gets its own drawing part. Embedded images are immutable and can be shared.
  if(zip.file(relationPath(sheetPath))){
    const r=await doc(relationPath(sheetPath));
    if(importTemplate){
      // Keep paper size, orientation and margins. The printer driver itself is local to the author.
      for(const rel of tags(r,'Relationship').filter(n=>n.getAttribute('Type')===REL+'/printerSettings')){
        const path=targetPath(sheetPath,rel.getAttribute('Target'));
        if(!/^xl\/printerSettings\/[^/]+\.bin$/i.test(path))throw Error('layout: printerSettings');
        for(const setup of tags(sheet,'pageSetup')){
          if(setup.getAttributeNS(REL,'id')===rel.getAttribute('Id'))setup.removeAttributeNS(REL,'id');
        }
        zip.remove(path);rel.remove();
        tags(types,'Override').find(n=>n.getAttribute('PartName')==='/'+path)?.remove();
      }
      zip.file(relationPath(sheetPath),serial.serializeToString(r));
    }
    if(tags(r,'Relationship').some(n=>!/(\/drawing|\/vmlDrawing)$/.test(n.getAttribute('Type'))))throw Error('layout: worksheet relationships');
    model.sheetRels=r;
  }
  if(importTemplate){
    model.clearedInputs=0;
    for(const ref of used){
      const cell=cells.get(ref);
      if(!cell)continue;
      if(cellText(cell,shared).trim()!==''&&!first(cell,'f'))model.clearedInputs++;
      cell.replaceChildren();cell.removeAttribute('t');
    }
    if(strings){
      // An Excel file can retain previously deleted names/routes in its shared string table.
      const entries=tags(strings,'si'),indices=new Map();
      let references=0;
      for(const cell of cells.values()){
        if(cell.getAttribute('t')!=='s')continue;
        const value=first(cell,'v'),id=value?.textContent.trim();
        if(!id){cell.removeAttribute('t');value?.remove();continue;}
        if(!/^\d+$/.test(id)||!entries[Number(id)])throw Error('layout: '+cell.getAttribute('r'));
        const old=Number(id);if(!indices.has(old))indices.set(old,indices.size);
        value.textContent=String(indices.get(old));references++;
      }
      const root=strings.documentElement;
      for(const entry of entries)entry.remove();
      const insertBefore=root.firstElementChild;
      for(const id of indices.keys())root.insertBefore(entries[id],insertBefore);
      root.setAttribute('count',String(references));root.setAttribute('uniqueCount',String(indices.size));
      model.shared=Array.from(indices.keys(),id=>shared[id]);
      zip.file(targetPath('xl/workbook.xml',locate('sharedStrings')),serial.serializeToString(strings));
    }
    // Office may embed a picture of the previous report as the workbook thumbnail.
    const rootRels=await doc('_rels/.rels');
    for(const rel of tags(rootRels,'Relationship').filter(n=>n.getAttribute('Type')?.endsWith('/thumbnail'))){
      const path=targetPath('',rel.getAttribute('Target'));
      if(!path.startsWith('docProps/'))throw Error('layout: thumbnail');
      zip.remove(path);rel.remove();
      tags(types,'Override').find(n=>n.getAttribute('PartName')==='/'+path)?.remove();
    }
    zip.file('_rels/.rels',serial.serializeToString(rootRels));
  }
  return model;
}
export function cellText(c,shared){
  if(!c)return '';
  const type=c.getAttribute('t'),value=first(c,'v')?.textContent??'';
  if(type==='s')return value.trim()===''?'':shared[Number(value)]??'';
  if(type==='inlineStr')return tags(c,'t').map(t=>t.textContent).join('');
  return value;
}
function assign(doc,sheetData,rows,cells,ref,val){
  const [x,y]=coord(ref);let row=rows.get(y),c=cells.get(ref);
  if(!row){
    row=doc.createElementNS(MAIN,'row');row.setAttribute('r',String(y));
    sheetData.insertBefore(row,[...sheetData.children].find(r=>+r.getAttribute('r')>y)||null);rows.set(y,row);
  }
  if(!c){
    c=doc.createElementNS(MAIN,'c');c.setAttribute('r',ref);row.insertBefore(c,[...row.children].find(n=>n.localName!=='c'||coord(n.getAttribute('r'))[0]>x)||null);cells.set(ref,c);
  }
  c.replaceChildren();c.removeAttribute('t');
  const append=(parent,tag,text)=>{const n=doc.createElementNS(MAIN,tag);parent.append(n);if(text!=null)n.textContent=String(text);return n;};
  if(val==null||val==='')return;
  if(typeof val==='string'){
    c.setAttribute('t','inlineStr');append(append(c,'is'),'t',val).setAttributeNS('http://www.w3.org/XML/1998/namespace','xml:space','preserve');
  }else if(typeof val==='object'){append(c,'f',val.formula);append(c,'v',val.cached);}
  else append(c,'v',val);
}
function applyDateStyle(m,cell){
  const origin=Number(cell.getAttribute('s')||0),xfList=first(m.styles,'cellXfs');
  if(!m.dateStyles.has(origin)){
    let formats=first(m.styles,'numFmts');
    if(!formats){
      formats=m.styles.createElementNS(MAIN,'numFmts');
      m.styles.documentElement.insertBefore(formats,m.styles.documentElement.firstElementChild);
    }
    let format=tags(formats,'numFmt').find(f=>f.getAttribute('formatCode')==='dd.mm.yyyy');
    if(!format){
      const id=Math.max(163,...tags(formats,'numFmt').map(f=>Number(f.getAttribute('numFmtId'))))+1;
      format=m.styles.createElementNS(MAIN,'numFmt');format.setAttribute('numFmtId',String(id));format.setAttribute('formatCode','dd.mm.yyyy');
      formats.append(format);formats.setAttribute('count',String(formats.children.length));
    }
    const base=xfList.children[origin];if(!base)throw Error('layout: '+cell.getAttribute('r'));
    const id=format.getAttribute('numFmtId');
    if(base.getAttribute('numFmtId')===id)m.dateStyles.set(origin,origin);
    else{
      const xf=base.cloneNode(true);xf.setAttribute('numFmtId',id);xf.setAttribute('applyNumberFormat','1');
      m.dateStyles.set(origin,xfList.children.length);xfList.append(xf);xfList.setAttribute('count',String(xfList.children.length));
    }
  }
  cell.setAttribute('s',String(m.dateStyles.get(origin)));
}
function filledSheet(m,report,trips){
  const doc=m.sheet.cloneNode(true),sd=first(doc,'sheetData'),cells=new Map(tags(sd,'c').map(c=>[c.getAttribute('r'),c])),rows=new Map(tags(sd,'row').map(r=>[+r.getAttribute('r'),r]));
  const put=(ref,val)=>assign(doc,sd,rows,cells,ref,val),map=m.mappings,day=v=>days(v)-(m.date1904?1462:0);
  const values={NAME:report.name,JOB:report.job,DEPARTMENT:report.department,REPORT_DATE:day(report.reportDate),SIGN_DATE:day(report.reportDate),
    VEHICLE:report.model+' / '+report.plate,OWNED:report.use==='owned'?'X':'',LEASED:report.use==='leased'?'X':'',
    MONTH:new Intl.DateTimeFormat('et-EE',{month:'long',year:'numeric',timeZone:'UTC'}).format(new Date(report.month+'-01T00:00:00Z'))};
  for(const [key,v] of Object.entries(values))put(map[key],v);
  for(let i=0;i<25;i++){
    const r=trips[i],km=r&&r.start!=null?{formula:map.TRIP_END[i]+'-'+map.TRIP_START[i],cached:r.km}:r?.km;
    for(const [key,value] of Object.entries({DATE:r?day(r.date):null,START:r?.start,END:r?.end,KM:km,PURPOSE:r?.purpose}))put(map['TRIP_'+key][i],value);
  }
  put(map.TOTAL_KM,{formula:'SUM('+map.TRIP_KM[0]+':'+map.TRIP_KM[24]+')',cached:trips.reduce((s,r)=>s+r.km,0)});
  for(const ref of [map.REPORT_DATE,map.SIGN_DATE,...map.TRIP_DATE])applyDateStyle(m,cells.get(ref));
  return doc;
}

async function saveSheets(m,docs){
  const {zip,book,rels,types,sheetPath}=m,original=m.sheets[0],name=original.getAttribute('name'),reservedIds=new Set(tags(rels,'Relationship').map(n=>n.getAttribute('Id')));
  const addRel=(parent,ns,tag,attrs)=>{const e=parent.ownerDocument.createElementNS(ns,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);parent.append(e);return e;};
  const sourcePrint=m.defined.filter(n=>['_xlnm.Print_Area','_xlnm.Print_Titles'].includes(n.getAttribute('name'))&&n.getAttribute('localSheetId')==='0');
  // The source calculation order may refer to formulas replaced during filling.
  for(const entry of tags(rels,'Relationship').filter(r=>r.getAttribute('Type')?.endsWith('/calcChain'))){
    const path=targetPath('xl/workbook.xml',entry.getAttribute('Target'));
    zip.remove(path);entry.remove();
    tags(types,'Override').find(n=>n.getAttribute('PartName')==='/'+path)?.remove();
  }
  first(book,'calcPr')?.setAttribute('fullCalcOnLoad','1');
  for(const [index,sheet] of docs.entries()){
    if(!index){zip.file(sheetPath,serial.serializeToString(sheet));continue;}
    const no=index+1;let suffix='ETimer'+no;
    while(zip.file(sheetPath.replace(/[^/]+$/,suffix+'.xml')))suffix+='x';
    const newPath=sheetPath.replace(/[^/]+$/,suffix+'.xml');
    let id='rId'+suffix;while(reservedIds.has(id))id+='x';reservedIds.add(id);
    const title=name.slice(0,31-String(no).length-1)+' '+no;
    const n=addRel(original.parentNode,MAIN,'sheet',{name:title,sheetId:String(+original.getAttribute('sheetId')+index)});
    n.setAttributeNS(REL,'r:id',id);
    addRel(rels.documentElement,PKG,'Relationship',{Id:id,Type:REL+'/worksheet',Target:'/'+newPath});
    addRel(types.documentElement,TYPES,'Override',{PartName:'/'+newPath,ContentType:sheetType});
    for(const def of sourcePrint){const copy=def.cloneNode(true);copy.setAttribute('localSheetId',String(index));copy.textContent="'"+title.replaceAll("'","''")+"'!"+def.textContent.split('!').pop();def.parentNode.append(copy);}
    for(const view of tags(sheet,'sheetView'))view.setAttribute('tabSelected','0');
    for(const a of Array.from(sheet.documentElement.attributes))if(a.localName==='uid')sheet.documentElement.removeAttributeNode(a);
    if(m.sheetRels){
      const clone=m.sheetRels.cloneNode(true);
      for(const r of tags(clone,'Relationship')){
        const src=targetPath(sheetPath,r.getAttribute('Target')),dst=src.replace(/(\.[^/.]+)$/,'-'+suffix+'$1');
        zip.file(dst,await zip.file(src).async('uint8array'));r.setAttribute('Target','/'+dst);
        const dep=zip.file(relationPath(src));if(dep)zip.file(relationPath(dst),await dep.async('uint8array'));
        const ct=tags(types,'Override').find(n=>n.getAttribute('PartName')==='/'+src);
        if(ct)addRel(types.documentElement,TYPES,'Override',{PartName:'/'+dst,ContentType:ct.getAttribute('ContentType')});
      }
      zip.file(relationPath(newPath),serial.serializeToString(clone));
    }
    zip.file(newPath,serial.serializeToString(sheet));
  }
  zip.file(m.stylePath,serial.serializeToString(m.styles));
  zip.file('xl/workbook.xml',serial.serializeToString(book));zip.file('xl/_rels/workbook.xml.rels',serial.serializeToString(rels));zip.file('[Content_Types].xml',serial.serializeToString(types));
  return zip.generateAsync({type:'uint8array',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
export async function workbookReport(JSZip,PDFLib,bytes,report,proofOnly=false){
  const m=await openWorkbook(JSZip,bytes,{importTemplate:proofOnly});
  validate(report);
  const docs=reportPages(report.trips).map(trips=>filledSheet(m,report,trips));
  const {renderSheets}=await import('./sheet-print.js?v=109');
  const pdf=await renderSheets(PDFLib,m,docs);
  if(proofOnly)return {pdf,blank:await renderSheets(PDFLib,m,[m.sheet]),workbook:await saveSheets(m,[m.sheet]),cleared:m.clearedInputs};
  return {pdf,xlsx:await saveSheets(m,docs)};
}


export async function downloadSampleBook(JSZip,company){
  const res=await fetch(new URL('./form.xlsx',import.meta.url));
  if(!res.ok)throw Error('template');
  const model=await openWorkbook(JSZip,new Uint8Array(await res.arrayBuffer()));
  if(company!==undefined&&!originalHeader(company)){
    const header=first(model.sheet,'oddHeader');
    if(header)header.textContent='&L'+String(company||'').replace(/[\x00-\x1f\ufffe\uffff]/g,'').slice(0,100).replaceAll('&','&&');
    first(model.sheet,'legacyDrawingHF')?.remove();
    for(const part of [relationPath(model.sheetPath),'xl/drawings/vmlDrawing1.vml','xl/drawings/_rels/vmlDrawing1.vml.rels','xl/media/image1.png'])model.zip.remove(part);
    model.zip.file(model.sheetPath,serial.serializeToString(model.sheet));
  }
  const book=model.book,names=first(book,'definedNames');
  const prefix="'"+model.sheets[0].getAttribute('name').replaceAll("'","''")+"'!";
  const absolute=s=>s.replace(/([A-Z]+)(\d+)/g,(_,$col,$row)=>'$'+$col+'$'+$row);
  for(const [key,ref] of Object.entries(model.mappings)){
    const def=book.createElementNS(MAIN,'definedName');def.setAttribute('name','ETIMER_'+key);
    def.textContent=prefix+absolute(Array.isArray(ref)?ref[0]+':'+ref[24]:ref);names.append(def);
  }
  model.zip.file('xl/workbook.xml',serial.serializeToString(book));
  return model.zip.generateAsync({type:'uint8array',compression:'DEFLATE'});
}
