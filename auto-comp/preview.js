import {reportPages,validate,originalHeader} from './report.js?v=100';

const date=s=>s.split('-').reverse().join('.');
const months='jaanuar veebruar märts aprill mai juuni juuli august september oktoober november detsember'.split(' ');
const families=['Serif-Regular','Serif-Bold','Sans-Regular','Sans-Bold'];

export async function readArtwork(JSZip,bytes){
  const zip=await JSZip.loadAsync(bytes);
  const read=name=>zip.file(name).async('uint8array');
  const [form,logo,...fonts]=await Promise.all(['form.pdf','header.png',...families.map(f=>'Liberation'+f+'.ttf')].map(read));
  return {form,logo,fonts};
}

// Coordinates in PDF points measured from a native print of populated template cells.
// The background is the actual A4 worksheet, not an HTML reconstruction.
export async function makePrintPDF(report,{PDFLib,fontkit,art,companyForm}){
  validate(report);
  const doc=await PDFLib.PDFDocument.create();
  doc.setTitle('ETimer-auto-'+report.month);doc.setLanguage('et-EE');doc.registerFontkit(fontkit);
  const [sheet]=await doc.embedPdf(companyForm || art.form,[0]);
  const fonts=await Promise.all(art.fonts.map(bytes=>doc.embedFont(bytes,{subset:true})));
  const supported=fonts.map(f=>new Set(f.getCharacterSet()));
  const branded=originalHeader(report.company),logo=branded && !companyForm?await doc.embedPng(art.logo):null;
  for(const rows of reportPages(report.trips)){
    const page=doc.addPage([sheet.width,sheet.height]);page.drawPage(sheet);
    // Cells stay fixed even for long text. Never draw over labels or neighbouring data.
    function cell(value,x,y,width,face=2,align='center',size=6.101){
      if(value==null || value==='')return;
      const text=String(value),font=fonts[face];
      if([...text].some(c=>!supported[face].has(c.codePointAt(0))))throw Error('Unsupported print glyph');
      const natural=font.widthOfTextAtSize(text,size);
      const drawSize=natural>width?size*width/natural:size;
      const used=font.widthOfTextAtSize(text,drawSize);
      page.drawText(text,{font,size:drawSize,x:x+(align==='center'?(width-used)/2:align==='right'?width-used:0),y});
    }
    cell(branded?'Eugesta Eesti AS':report.company,17.978,815.675,355,2,'left',5.1);
    // Excel header: right margin 0.25", top 0.3", VML shape 108 x 46.5pt scaled with sheet.
    if(logo){const scale=6.101/12,w=108*scale,h=46.5*scale;page.drawImage(logo,{x:sheet.width-18-w,y:sheet.height-21.6-h,width:w,height:h});}
    cell(report.name,182.8,755.077,145,1);cell(report.job,369,755.077,117.9,1);
    cell(report.department,182.8,741.704,145,1);cell(date(report.reportDate),369,741.704,117.9,1);
    cell(report.model+' / '+report.plate,118.6,712.646,368.4,0);
    if(report.use==='owned')cell('X',118.6,692.595,63.15,0);
    else cell('X',283.25,692.898,44.34,2,'center',5.103);
    cell(months[+report.month.slice(5)-1]+' '+report.month.slice(0,4),233.5,672.153,93.71,1);
    rows.forEach((r,i)=>{
      const y=624.041-i*14.90486;
      cell(date(r.date),118.6,y,63.15);
      cell(r.start,183.0,y-3.556,48.94,3,'right');cell(r.end,233.5,y,48.03,3);
      cell(r.km,283.25,y,44.34);cell(r.purpose,328.85,y,158.0);
    });
    cell(rows.reduce((s,r)=>s+r.km,0),283.25,247.863,44.34,3);
    cell(date(report.reportDate),368.805,217.635,118,1,'left');
  }
  return doc.save();
}
