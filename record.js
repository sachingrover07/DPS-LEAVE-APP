/* My leaves: the teacher's own record, kept on this phone, with an Excel file to download.
   The school year runs from 1 April to 31 March. */
(()=>{
const LKEY='dps-leave-sent';
let list=[];try{const v=JSON.parse(localStorage.getItem(LKEY));if(Array.isArray(v))list=v;}catch{}
const session=d=>{const y=+d.slice(0,4)-(+d.slice(5,7)<4?1:0);return `${y}-${String(y+1).slice(2)}`;};
const sum=l=>l.reduce((t,x)=>t+(+x.days||0),0),plural=n=>`${n} day${n===1?'':'s'}`;
const byDate=(a,b)=>a.from<b.from?-1:a.from>b.from?1:0;
function save(){try{localStorage.setItem(LKEY,JSON.stringify(list));return true;}catch{return false;}}
function show(){
  list.sort(byDate);
  const now=session(iso(new Date())),mine=list.filter(x=>session(x.from)===now);
  $('mineCount').textContent=`April ${now.slice(0,4)} to March 20${now.slice(5)}: ${plural(sum(mine))}`;
  $('mineNone').hidden=!!list.length;$('mineExcel').hidden=!list.length;
  $('mineList').innerHTML=list.map((x,i)=>`<li><label><span><b>${dmy(x.from)}${x.to!==x.from?' to '+dmy(x.to):''} (${plural(+x.days)})</b><small>${esc(x.reason)}</small></span></label><button type="button" data-del="${i}" aria-label="Remove leave of ${dmy(x.from)}">Remove</button></li>`).reverse().join('');
}
function add(x){
  if(x.id&&list.some(y=>y.id===x.id))return true;
  list.push(x);const ok=save();show();return ok;
}
addEventListener('leave-sent',e=>{const r=e.detail;add({id:r.id,name:r.name.toUpperCase(),block:r.block,from:r.from,to:r.to,days:+r.days,reason:r.reason.toUpperCase(),sent:r.date});});
$('mineList').addEventListener('click',e=>{
  const i=e.target.dataset.del;if(i===undefined)return;
  if(confirm(`Remove the leave of ${dmy(list[i].from)} from your own record? The school's sheet does not change.`)){list.splice(i,1);save();show();}
});

/* older leaves, such as those given on paper */
$('oldReasons').innerHTML=REASONS.filter(x=>x!=='OTHER').map(x=>`<option value="${x}">`).join('');
const of=$('oldFrom'),ot=$('oldTo'),od=$('oldDays');
function oldDays(){ot.min=of.value;if(of.value&&(!ot.value||ot.value<of.value))ot.value=of.value;if(of.value&&ot.value)od.value=Math.round((Date.parse(ot.value)-Date.parse(of.value))/864e5)+1;}
of.addEventListener('change',oldDays);ot.addEventListener('change',oldDays);
$('oldForm').addEventListener('submit',e=>{
  e.preventDefault();const reason=val('oldReason').toUpperCase(),msg=$('oldMsg');
  msg.textContent=!of.value||!ot.value||ot.value<of.value?'Please check the dates.':!(+od.value>0)||!od.checkValidity()?'Please check the days.':!reason?'Please fill in the reason.':'';
  if(msg.textContent)return;
  if(list.some(x=>x.from===of.value&&x.to===ot.value)){msg.textContent='This leave is already in your list.';return;}
  if(!add({name:val('name').toUpperCase(),block:block.value,from:of.value,to:ot.value,days:+od.value,reason,sent:''}))msg.textContent='This phone could not save it.';
  else e.target.reset();
});

/* a small .xlsx writer, so no outside library is needed */
const xml=v=>String(v).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const serial=d=>Date.parse(d)/864e5+25569;
const CRC=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xEDB88320^(n>>>1):n>>>1;return n>>>0;});
const crc=b=>{let c=~0;for(const x of b)c=CRC[(c^x)&255]^(c>>>8);return ~c>>>0;};
function zip(files){
  const enc=new TextEncoder(),parts=[],dir=[];let at=0;
  for(const [name,text] of files){
    const n=enc.encode(name),d=enc.encode(text),h=new DataView(new ArrayBuffer(26));
    h.setUint16(0,20,true);h.setUint16(2,0x800,true);h.setUint16(8,0x21,true);h.setUint32(10,crc(d),true);h.setUint32(14,d.length,true);h.setUint32(18,d.length,true);h.setUint16(22,n.length,true);
    const pos=new DataView(new ArrayBuffer(14));pos.setUint32(10,at,true);
    parts.push(new Uint8Array([80,75,3,4]),h,n,d);dir.push(new Uint8Array([80,75,1,2,20,0]),h,pos,n);at+=30+n.length+d.length;
  }
  const size=dir.reduce((t,x)=>t+x.byteLength,0),end=new DataView(new ArrayBuffer(22));
  end.setUint32(0,0x06054b50,true);end.setUint16(8,files.length,true);end.setUint16(10,files.length,true);end.setUint32(12,size,true);end.setUint32(16,at,true);
  return new Blob([...parts,...dir,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
}
function workbook(){
  const rows=[],T=(v,s=0)=>({v,s}),N=(v,s=0)=>({n:v,s}),names=[...new Set(list.map(x=>x.name).filter(Boolean))];
  rows.push([T('DASMESH PUBLIC SCHOOL, FARIDKOT',1)],[T('MY LEAVE RECORD'+(names.length===1?': '+names[0]:''),1)],[]);
  for(const y of [...new Set(list.map(x=>session(x.from)))].sort().reverse()){
    const l=list.filter(x=>session(x.from)===y);
    rows.push([T(`APRIL ${y.slice(0,4)} TO MARCH 20${y.slice(5)}`,1)],['S.No.','Name','From','To','Days','Reason','Block','Sent on'].map(v=>T(v,2)));
    const first=rows.length+1;
    l.forEach((x,i)=>rows.push([N(i+1,3),T(x.name,3),N(serial(x.from),4),N(serial(x.to),4),N(+x.days,3),T(x.reason,5),T(x.block,3),x.sent?N(serial(x.sent),4):T('',3)]));
    rows.push([T('',2),T('TOTAL DAYS',2),T('',2),T('',2),{n:sum(l),f:`SUM(E${first}:E${rows.length})`,s:2},T('',2),T('',2),T('',2)],[]);
  }
  const body=rows.map((r,i)=>`<row r="${i+1}">`+r.map((c,j)=>{const ref='ABCDEFGH'[j]+(i+1);return 'n'in c?`<c r="${ref}" s="${c.s}">${c.f?`<f>${c.f}</f>`:''}<v>${c.n}</v></c>`:`<c r="${ref}" s="${c.s}" t="inlineStr"><is><t xml:space="preserve">${xml(c.v)}</t></is></c>`;}).join('')+'</row>').join('');
  const H='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>',M='http://schemas.openxmlformats.org/spreadsheetml/2006/main',R='http://schemas.openxmlformats.org/officeDocument/2006/relationships',P='http://schemas.openxmlformats.org/package/2006/',A='application/vnd.openxmlformats-officedocument.spreadsheetml.';
  const xf=(num,font,fill,border,al)=>`<xf numFmtId="${num}" fontId="${font}" fillId="${fill}" borderId="${border}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment ${al}/></xf>`,mid='horizontal="center" vertical="center"';
  return zip([
    ['[Content_Types].xml',`${H}<Types xmlns="${P}content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${A}sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="${A}worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="${A}styles+xml"/></Types>`],
    ['_rels/.rels',`${H}<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml',`${H}<workbook xmlns="${M}" xmlns:r="${R}"><sheets><sheet name="My Leaves" sheetId="1" r:id="rId1"/></sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels',`${H}<Relationships xmlns="${P}relationships"><Relationship Id="rId1" Type="${R}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml',`${H}<styleSheet xmlns="${M}"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="3"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="13"/><color rgb="FF143B70"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF143B70"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"/><right style="thin"/><top style="thin"/><bottom style="thin"/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6">${xf(0,0,0,0,'vertical="center"')}${xf(0,1,0,0,'vertical="center"')}${xf(0,2,2,1,mid)}${xf(0,0,0,1,mid)}${xf(164,0,0,1,mid)}${xf(0,0,0,1,'vertical="center" wrapText="1"')}</cellXfs></styleSheet>`],
    ['xl/worksheets/sheet1.xml',`${H}<worksheet xmlns="${M}"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><cols>${[7,26,13,13,8,36,16,13].map((c,i)=>`<col min="${i+1}" max="${i+1}" width="${c}" customWidth="1"/>`).join('')}</cols><sheetData>${body}</sheetData><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>`]
  ]);
}
$('mineExcel').addEventListener('click',async()=>{
  const name=`My-Leaves-${iso(new Date())}.xlsx`,blob=workbook(),file=new File([blob],name,{type:blob.type});
  /* iPhone apps on the home screen save files through the share sheet */
  if(/iPhone|iPad|iPod/.test(navigator.userAgent)&&navigator.canShare&&navigator.canShare({files:[file]})){try{await navigator.share({files:[file]});return;}catch(e){if(e.name==='AbortError')return;}}
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),60000);
});
show();
})();
