// Render the same worksheet nodes that are written into the downloadable workbook.
import {coord,letters,tags,first,cellText,relationPath,targetPath} from './company-workbook.js?v=109';
const attr=(n,k,d='')=>n?.getAttribute(k)??d;
const num=(n,k,d)=>{const a=n?.getAttribute(k);return a==null?d:Number(a);};
const enabled=(n,k)=>['1','true'].includes(attr(n,k));
function cumulative(sizes){const bounds=[0];for(const size of sizes)bounds.push(bounds[bounds.length-1]+size);return bounds;}
const A4=[595.303937,841.889764];
const relId=n=>n?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id');

function palette(m){
  const basic=['000000','ffffff','ff0000','00ff00','0000ff','ffff00','ff00ff','00ffff'];
  const scheme=first(m.theme,'clrScheme');
  const themes=['lt1','dk1','lt2','dk2','accent1','accent2','accent3','accent4','accent5','accent6','hlink','folHlink'].map(k=>{
    const col=first(scheme,k)?.firstElementChild;return attr(col,'lastClr')||attr(col,'val');
  });
  return (node,fallback='#151515')=>{
    let hex=attr(node,'rgb').slice(-6);
    if(!hex && node?.hasAttribute('theme'))hex=themes[num(node,'theme',0)];
    if(!hex && node?.hasAttribute('indexed')){const index=num(node,'indexed',0);hex=attr(tags(m.styles,'rgbColor')[index],'rgb').slice(-6)||basic[index<16?index%8:index];}
    if(!/^[a-f\d]{6}$/i.test(hex))return fallback;
    const tint=num(node,'tint',0);
    return '#'+hex.match(/../g).map(v=>{const n=parseInt(v,16);return Math.round(tint<0?n*(1+tint):n+(255-n)*tint).toString(16).padStart(2,'0');}).join('');
  };
}
function dimensions(sheet,m){
  const cells=tags(sheet,'c'),merges=tags(sheet,'mergeCell').map(n=>n.getAttribute('ref').split(':').map(coord));
  let lastX=1,lastY=1;
  for(const [x,y] of [...cells.map(c=>coord(c.getAttribute('r'))),...merges.map(r=>r[1])]){lastX=Math.max(lastX,x);lastY=Math.max(lastY,y);}
  let box=[1,1,lastX,lastY];
  const print=m.defined.find(n=>attr(n,'name')==='_xlnm.Print_Area');
  if(print){
    const address=/^(?:'(?:[^']|'')+'|[^!,]+)!(\$?[A-Z]+\$?\d+:\$?[A-Z]+\$?\d+)$/i.exec(print.textContent.trim());
    if(!address)throw Error('layout: Print_Area');
    const ref=address[1].toUpperCase().replaceAll('$','').split(':');
    if(ref.length!==2)throw Error('layout: Print_Area');
    box=[...coord(ref[0]),...coord(ref[1])];lastX=Math.max(lastX,box[2]);lastY=Math.max(lastY,box[3]);
  }
  if(lastX>64||lastY>500)throw Error('layout: Print_Area');
  const fmt=first(sheet,'sheetFormatPr'),widths=Array(lastX).fill(num(fmt,'defaultColWidth',8.43)*7*.75);
  for(const c of tags(sheet,'col'))for(let i=num(c,'min',1)-1;i<Math.min(num(c,'max',lastX),lastX);i++)widths[i]=enabled(c,'hidden')?0:Math.floor(num(c,'width',8.43)*7+.5)*.75;
  const heights=Array(lastY).fill(num(fmt,'defaultRowHeight',15));
  for(const r of tags(sheet,'row')){const n=num(r,'r',1);if(n<=lastY)heights[n-1]=enabled(r,'hidden')?0:num(r,'ht',heights[n-1]);}
  const xs=cumulative(widths),ys=cumulative(heights),covered=new Set(),ends=new Map();
  for(const [[a,b],[c,d]] of merges){
    ends.set(letters(a)+b,[c,d]);
    for(let i=a;i<=c;i++)for(let j=b;j<=d;j++)if(i!==a||j!==b)covered.add(letters(i)+j);
  }
  for(const ref of Object.values(m.mappings).flat()){
    const [x,y]=coord(ref);
    if(x<box[0]||y<box[1]||x>box[2]||y>box[3]||!widths[x-1]||!heights[y-1])throw Error('layout: '+ref+' / Print_Area');
  }
  return {xs,ys,box,covered,ends,cells};
}
async function pictures(m){
  const headers=[],drawings=[];
  async function bitmap(path){
    const part=m.zip.file(path);if(!part||!/\.(png|jpe?g)$/i.test(path))throw Error('layout: '+path);
    const raw=await part.async('uint8array'),blob=new Blob([raw],{type:/\.png$/i.test(path)?'image/png':'image/jpeg'});
    const url=URL.createObjectURL(blob);
    try{const img=new Image();img.src=url;await img.decode();return img;}finally{URL.revokeObjectURL(url);}
  }
  for(const rel of tags(m.sheetRels,'Relationship')){
    const path=targetPath(m.sheetPath,attr(rel,'Target')),drawing=await m.doc(path),rels=await m.doc(relationPath(path));
    const pic=async id=>{const r=tags(rels,'Relationship').find(r=>attr(r,'Id')===id);if(!r)throw Error('layout: image');return bitmap(targetPath(path,attr(r,'Target')));};
    if(attr(rel,'Type').endsWith('/vmlDrawing')){
      for(const shape of tags(drawing,'shape')){
        const image=first(shape,'imagedata');if(!image)continue;
        const id=image.getAttributeNS('urn:schemas-microsoft-com:office:office','relid'),style=attr(shape,'style');
        const size=k=>Number(style.match(new RegExp(k+':([.\\d]+)pt'))?.[1]||0);
        headers.push({image:await pic(id),pos:attr(shape,'id'),w:size('width'),h:size('height')});
      }
    }else{
      for(const anchor of drawing.documentElement.children){
        const blip=first(anchor,'blip'),from=first(anchor,'from');if(!blip||!from)throw Error('layout: drawing');
        const marker=n=>({x:Number(first(n,'col').textContent),y:Number(first(n,'row').textContent),dx:Number(first(n,'colOff').textContent)/12700,dy:Number(first(n,'rowOff').textContent)/12700});
        const ext=Array.from(anchor.children).find(c=>c.localName==='ext'),to=first(anchor,'to');
        drawings.push({image:await pic(blip.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','embed')),from:marker(from),to:to&&marker(to),w:num(ext,'cx',0)/12700,h:num(ext,'cy',0)/12700});
      }
    }
  }
  return {headers,drawings};
}
function writeText(ctx,value,rect,style){
  const {x,y,w,h}=rect;if(w<=0||h<=0||!value)return;
  ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.translate(x+w/2,y+h/2);
  const rotate=style.angle;if(rotate)ctx.rotate(-rotate*Math.PI/180);
  const vertical=Math.abs(rotate)===90,tw=(vertical?h:w)-3,th=vertical?w:h;
  let size=style.size;const font=()=>{ctx.font=(style.italic?'italic ':'')+(style.bold?'bold ':'')+size+'px '+style.family;};font();
  let lines=String(value).split('\n');
  if(style.wrap){
    lines=lines.flatMap(line=>{
      const list=[];let current='';
      for(const word of line.split(/\s+/)){
        const next=current?current+' '+word:word;
        if(current&&ctx.measureText(next).width>tw){list.push(current);current=word;}else current=next;
      }list.push(current);return list;
    });
  }
  if(style.shrink || !style.wrap){const longest=Math.max(1,...lines.map(s=>ctx.measureText(s).width));size*=Math.min(1,Math.max(1,tw)/longest);font();}
  const lh=size*1.14,top=style.v==='top'?-th/2+1:style.v==='center'?-lines.length*lh/2:th/2-lines.length*lh-1;
  ctx.fillStyle=style.color;ctx.textBaseline='top';ctx.textAlign=style.align;
  const tx=style.align==='left'?-tw/2:style.align==='right'?tw/2:0;
  lines.forEach((s,i)=>ctx.fillText(s,tx,top+i*lh));
  ctx.restore();
}
export async function renderSheets(PDFLib,m,docs){
  const output=await PDFLib.PDFDocument.create(),colors=palette(m),images=await pictures(m);
  const getList=n=>Array.from(first(m.styles,n)?.children||[]);
  const xfs=getList('cellXfs'),fonts=getList('fonts'),fills=getList('fills'),borders=getList('borders');
  const dates=new Set([m.mappings.REPORT_DATE,m.mappings.SIGN_DATE,...m.mappings.TRIP_DATE]);
  for(const sheet of docs){
    const {xs,ys,box,ends,covered,cells}=dimensions(sheet,m);
    const setup=first(sheet,'pageSetup'),margins=first(sheet,'pageMargins'),options=first(sheet,'printOptions');
    const [pw,ph]=attr(setup,'orientation')==='landscape'?[...A4].reverse():A4;
    const left=num(margins,'left',.25)*72,right=num(margins,'right',.25)*72,top=num(margins,'top',.75)*72,bottom=num(margins,'bottom',.75)*72;
    const startX=xs[box[0]-1],startY=ys[box[1]-1],width=xs[box[2]]-startX,height=ys[box[3]]-startY;
    const scale=Math.min((pw-left-right)/width,(ph-top-bottom)/height,num(setup,'scale',100)/100);
    if(!(scale>0&&Number.isFinite(scale)))throw Error('layout: page');
    const canvas=document.createElement('canvas'),resolution=3;canvas.width=Math.ceil(pw*resolution);canvas.height=Math.ceil(ph*resolution);
    const ctx=canvas.getContext('2d');ctx.scale(resolution,resolution);ctx.fillStyle='#fff';ctx.fillRect(0,0,pw,ph);
    const ox=left+(enabled(options,'horizontalCentered')?(pw-left-right-width*scale)/2:0);
    const oy=top+(enabled(options,'verticalCentered')?(ph-top-bottom-height*scale)/2:0);
    ctx.save();ctx.translate(ox,oy);ctx.scale(scale,scale);ctx.translate(-startX,-startY);
    ctx.beginPath();ctx.rect(startX,startY,width,height);ctx.clip();
    const text=[];
    for(const c of cells){
      const ref=attr(c,'r'),[x,y]=coord(ref);
      if(x<box[0]||x>box[2]||y<box[1]||y>box[3])continue;
      const [endX,endY]=ends.get(ref)||[x,y],r={x:xs[x-1],y:ys[y-1],w:xs[endX]-xs[x-1],h:ys[endY]-ys[y-1]};
      if(!r.w||!r.h)continue;
      const xf=xfs[num(c,'s',0)],font=fonts[num(xf,'fontId',0)],fill=first(fills[num(xf,'fillId',0)],'patternFill');
      if(attr(fill,'patternType')==='solid'){ctx.fillStyle=colors(first(fill,'fgColor'),'#fff');ctx.fillRect(r.x,r.y,r.w,r.h);}
      const border=borders[num(xf,'borderId',0)],rightX=r.x+r.w,lower=r.y+r.h;
      for(const [side,x1,y1,x2,y2] of [['left',r.x,r.y,r.x,lower],['top',r.x,r.y,rightX,r.y],['right',rightX,r.y,rightX,lower],['bottom',r.x,lower,rightX,lower]]){
        const edge=first(border,side),st=attr(edge,'style');if(!st||st==='none')continue;
        ctx.strokeStyle=colors(first(edge,'color'));ctx.lineWidth=st==='thick'?2:st.includes('medium')?1.5:st==='hair'?.35:.7;
        ctx.setLineDash(/dot/i.test(st)?[1,2]:/dash/i.test(st)?[4,2]:[]);
        ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();
      }
      if(covered.has(ref))continue;
      let v=cellText(c,m.shared),numeric=!['s','inlineStr','str'].includes(attr(c,'t'));
      if(dates.has(ref)&&v!==''&&numeric){
        const d=new Date((Number(v)-25569+(m.date1904?1462:0))*86400000);
        v=d.toISOString().slice(0,10).split('-').reverse().join('.');
      }
      const align=first(xf,'alignment'),h=attr(align,'horizontal'),rotation=num(align,'textRotation',0);
      text.push([v,r,{family:/Times|Cambria|Serif/i.test(attr(first(font,'name'),'val'))?'Times New Roman, serif':'Arial, sans-serif',
        size:num(first(font,'sz'),'val',11),bold:!!first(font,'b'),italic:!!first(font,'i'),color:colors(first(font,'color')),
        wrap:enabled(align,'wrapText'),shrink:enabled(align,'shrinkToFit'),align:['center','centerContinuous'].includes(h)?'center':h==='right'||(!h&&numeric)?'right':'left',
        v:attr(align,'vertical','bottom'),angle:rotation===255?90:rotation>90?90-rotation:rotation}]);
    }
    text.forEach(args=>writeText(ctx,...args));
    for(const img of images.drawings){
      const pos=m=>[xs[m.x]+m.dx,ys[m.y]+m.dy], [x,y]=pos(img.from),[x2,y2]=img.to?pos(img.to):[x+img.w,y+img.h];
      if([x,y,x2,y2].every(Number.isFinite))ctx.drawImage(img.image,x,y,x2-x,y2-y);
    }ctx.restore();
    for(const [tag,isFooter] of [['oddHeader',false],['oddFooter',true]]){
      const str=first(sheet,tag)?.textContent||'';
      const parts=[...str.matchAll(/&([LCR])((?:[^&]|&(?![LCR]))*)/g)];
      if(!parts.length&&str)parts.push([null,'C',str]);
      for(const [,pos,raw] of parts){
        const line=raw.replace(/&"[^"]*"|&\d+|&G/g,'').replace(/&P/g,String(docs.indexOf(sheet)+1)).replace(/&N/g,String(docs.length)).replace(/&&/g,'&');
        const y=isFooter?ph-num(margins,'footer',.3)*72:num(margins,'header',.3)*72;
        ctx.fillStyle='#151515';ctx.font=(10*scale)+'px Arial';ctx.textAlign={L:'left',C:'center',R:'right'}[pos];ctx.textBaseline=isFooter?'bottom':'top';
        ctx.fillText(line,pos==='L'?left:pos==='R'?pw-right:pw/2,y);
        const pic=images.headers.find(p=>p.pos===pos+(isFooter?'F':'H'));
        if(pic&&raw.includes('&G')){const w=pic.w*scale,h=pic.h*scale;ctx.drawImage(pic.image,pos==='R'?pw-right-w:pos==='C'?(pw-w)/2:left,isFooter?y-h:y,w,h);}
      }
    }
    const png=await new Promise((ok,fail)=>canvas.toBlob(blob=>blob?ok(blob):fail(Error('image')),'image/png'));
    const img=await output.embedPng(await png.arrayBuffer());output.addPage([pw,ph]).drawImage(img,{x:0,y:0,width:pw,height:ph});
    canvas.width=canvas.height=1;
  }
  return output.save();
}

