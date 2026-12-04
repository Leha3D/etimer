// This module only edits known, empty input cells in the supplied, versioned template.
export const ROWS = 25;
export function reportPages(trips){
  const rows=[...trips].sort((a,b)=>a.date.localeCompare(b.date)), pages=[];
  for(let i=0;i<rows.length;i+=ROWS)pages.push(rows.slice(i,i+ROWS));
  return pages;
}
const monthNames = 'jaanuar veebruar märts aprill mai juuni juuli august september oktoober november detsember'.split(' ');
export function monthDays(month) {
  if (!/^(?:19\d\d|[2-9]\d{3})-(?:0[1-9]|1[012])$/.test(month) || month < '1901-01') throw Error('month');
  const [y,m] = month.split('-').map(Number);
  return new Date(Date.UTC(y,m,0)).getUTCDate();
}
function dateNumber(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || +day.slice(8)<1 || +day.slice(8)>monthDays(day.slice(0,7))) throw Error('date');
  return Date.parse(day+'T00:00:00Z') / 86400000 + 25569;
}
const integer = n => Number.isSafeInteger(n) && n>=0 && n<=99999999;
const validText = (s,max) => typeof s==='string' && s.trim() && s.length<=max && !/[\u0000-\u001f\ufffe\uffff]/.test(s);
export function validate(data) {
  monthDays(data.month);dateNumber(data.reportDate);
  for (const [k,max] of Object.entries({name:100,model:60,plate:20})) if (!validText(data[k],max)) throw Error('fields');
  for (const k of ['job','department']) if (data[k] && !validText(data[k],100)) throw Error('fields');
  if (!['owned','leased'].includes(data.use)) throw Error('fields');
  if (!Array.isArray(data.trips) || !data.trips.length) throw Error('trips');
  for (const r of data.trips) {
    dateNumber(r.date);
    if (r.date.slice(0,7)!==data.month || !validText(r.purpose,160) || !integer(r.km) || r.km===0) throw Error('trip');
    if (r.start!=null || r.end!=null) {
      if (!integer(r.start) || !integer(r.end) || r.end-r.start!==r.km) throw Error('meter');
    }
  }
}
const xmlText = s => s.replace(/_x(?=[\da-f]{4}_)/gi,'_x005F_x').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
export const originalHeader = company => ['eugesta ee','eugesta eesti as'].includes(String(company||'').trim().toLowerCase());
function fill(xml, report, rows) {
  const values = new Map(), put=(ref,val)=>{if(val!=='' && val!=null)values.set(ref,val);};
  put('C5',report.name);put('G5',report.job);put('C7',report.department);put('G7',dateNumber(report.reportDate));
  put('B11',`${report.model} / ${report.plate}`);put(report.use==='owned'?'B14':'E14','X');
  put('D17',`${monthNames[+report.month.slice(5)-1]} ${report.month.slice(0,4)}`);
  put('G49',dateNumber(report.reportDate));
  rows.forEach((r,i)=>{
    const n=21+i;put('B'+n,dateNumber(r.date));put('C'+n,r.start);put('D'+n,r.end);
    put('E'+n,r.start==null?r.km:{formula:`D${n}-C${n}`,cache:r.km});put('F'+n,r.purpose);
  });
  put('E46',{formula:'SUM(E21:E45)',cache:rows.reduce((s,r)=>s+r.km,0)});
  const result=xml.replace(/<c r="([A-G]\d+)"([^<>]*?)\/>/g,(orig,ref,attrs)=>{
    if (!values.has(ref)) return orig;
    const value=values.get(ref); values.delete(ref);
    if (typeof value==='string') return `<c r="${ref}"${attrs} t="inlineStr"><is><t xml:space="preserve">${xmlText(value)}</t></is></c>`;
    if (typeof value==='object') return `<c r="${ref}"${attrs}><f>${value.formula}</f><v>${value.cache}</v></c>`;
    return `<c r="${ref}"${attrs}><v>${value}</v></c>`;
  });
  if(values.size) throw Error('template');
  return result;
}
export async function makeWorkbook(JSZip,template,report) {
  validate(report);
  const zip=await JSZip.loadAsync(template), read=p=>zip.file(p).async('string');
  const sheetPath='xl/worksheets/sheet1.xml', bookPath='xl/workbook.xml', relPath='xl/_rels/workbook.xml.rels', typesPath='[Content_Types].xml';
  const [sheet,book,rels,types,sheetRels,vml,vmlRels]=await Promise.all([sheetPath,bookPath,relPath,typesPath,'xl/worksheets/_rels/sheet1.xml.rels','xl/drawings/vmlDrawing1.vml','xl/drawings/_rels/vmlDrawing1.vml.rels'].map(read));
  const branded=originalHeader(report.company);
  if(!branded){
    for(const path of ['xl/worksheets/_rels/sheet1.xml.rels','xl/drawings/vmlDrawing1.vml','xl/drawings/_rels/vmlDrawing1.vml.rels','xl/media/image1.png'])zip.remove(path);
  }
  const pages=reportPages(report.trips);
  let newSheets='', newRels='', newTypes='';
  for(const [index,rows] of pages.entries()){
    const n=index+1;
    let layout=sheet;
    if(!branded){
      const company=String(report.company||'').replace(/[\u0000-\u001f\ufffe\uffff]/g,'').slice(0,100).replaceAll('&','&&');
      layout=layout.replace(/<oddHeader>[^<]*<\/oddHeader>/,()=>`<oddHeader>&amp;L${xmlText(company)}</oddHeader>`).replace(/<legacyDrawingHF\b[^>]*\/>/,'');
    }
    if(n>1){
      layout=layout.replace(/ xr:uid="[^"]*"/,'').replace('tabSelected="1"','tabSelected="0"');
      newSheets+=`<sheet name="Sõidud ${n}" sheetId="${20+n-1}" r:id="rIdAuto${n}"/>`;
      newRels+=`<Relationship Id="rIdAuto${n}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${n}.xml"/>`;
      newTypes+=`<Override PartName="/xl/worksheets/sheet${n}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`;
      if(branded){zip.file(`xl/worksheets/_rels/sheet${n}.xml.rels`,sheetRels.replace('vmlDrawing1.vml',`vmlDrawing${n}.vml`));
        zip.file(`xl/drawings/vmlDrawing${n}.vml`,vml);zip.file(`xl/drawings/_rels/vmlDrawing${n}.vml.rels`,vmlRels);}
    }
    zip.file(`xl/worksheets/sheet${n}.xml`,fill(layout,report,rows));
  }
  zip.file(bookPath,book.replace('</sheets>',newSheets+'</sheets>'));
  zip.file(relPath,rels.replace('</Relationships>',newRels+'</Relationships>'));
  zip.file(typesPath,types.replace('</Types>',newTypes+'</Types>'));
  return zip.generateAsync({type:'uint8array',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
