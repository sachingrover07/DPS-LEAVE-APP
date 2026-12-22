const $=id=>document.getElementById(id);
const form=$('leaveForm'),from=$('fromDate'),to=$('toDate'),days=$('days'),block=$('block'),feedback=$('feedback');
/* web app address of the school's Google Sheet; empty = sending is switched off */
const SEND_URL='https://script.google.com/macros/s/AKfycbxnals2R1uA10ct_u2X0zl8SqSOY7tca7C2N_sBzi6DJMZFLdNlmzQzmU_mwfm-CT4GgQ/exec';
const KEY='dps-leave-me',ME=['block','title','name','designation','designationOther','kind','subject','subjectOther'],MAX_PERIODS=20;
const iso=d=>new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,10);
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const dmy=v=>v.split('-').reverse().join('/');
const val=id=>$(id).value.trim();

/* choices: edit these lists to add or remove one */
const NTH=['1ST','2ND','3RD','4TH','5TH','6TH','7TH','8TH','9TH','10TH'];
const PERIODS=NTH;
const CLASSES=['1','2','3','4','5','6','7','8','9','10','XI','XII'];
const STREAMS=['MEDICAL','NON MEDICAL','COMMERCE'];
const TEACHING_JOBS=['TEACHER','PRT','TGT','PGT','DPE','COMPUTER TEACHER','MUSIC TEACHER','ART TEACHER','DANCE TEACHER','LIBRARIAN','CO-ORDINATOR','VICE PRINCIPAL','ADMIN','IT HEAD','EDP HEAD','SUPERVISOR','OTHER'];
const OTHER_JOBS=['DPE','ADMIN','IT HEAD','EDP HEAD','SUPERVISOR','CLERK','ACCOUNTANT','RECEPTIONIST','COMPUTER OPERATOR','LIBRARIAN','LAB ATTENDANT','NURSE','PEON','DRIVER','CONDUCTOR','HELPER','SECURITY GUARD','GARDENER','SWEEPER','ELECTRICIAN','OTHER'];
const SUBJECTS=['ENGLISH','HINDI','PUNJABI','MATHS','EVS','SCIENCE','SOCIAL SCIENCE','COMPUTER','G.K.','SANSKRIT','PHYSICS','CHEMISTRY','BIOLOGY','ACCOUNTANCY','BUSINESS STUDIES','ECONOMICS','HISTORY','GEOGRAPHY','POLITICAL SCIENCE','SOCIOLOGY','PSYCHOLOGY','INFORMATICS PRACTICES','ARTIFICIAL INTELLIGENCE','PHYSICAL EDUCATION','ART / DRAWING','MUSIC','DANCE','MORAL EDUCATION','LIBRARY','OTHER'];
const REASONS=['NOT WELL','URGENT WORK','CHILD NOT WELL','FAMILY MEMBER NOT WELL','DOCTOR APPOINTMENT','FAMILY FUNCTION','MARRIAGE IN FAMILY','DEATH IN FAMILY','BANK / GOVT. WORK','EXAM','OUT OF STATION','OTHER'];
const MOTHER_BLOCKS=['KG BLOCK','1–2 BLOCK','3–4 BLOCK']; /* nursery to class 3 have mother teachers */
const opts=(list,first)=>`<option value="">${first}</option>`+list.map(v=>`<option>${v}</option>`).join('');
/* "Other" opens a box to type in */
function showOther(sel){const o=sel.parentElement.querySelector('.other');if(o){o.hidden=sel.value!=='OTHER';o.required=!o.hidden&&!sel.dataset.k;}}
const chosen=sel=>sel.value==='OTHER'?sel.parentElement.querySelector('.other').value.trim():sel.value;
$('subject').innerHTML=opts(SUBJECTS,'SELECT');$('reason').innerHTML=opts(REASONS,'SELECT');
form.addEventListener('change',e=>{if(e.target.matches('select'))showOther(e.target);});

/* dates */
from.value=to.value=iso(new Date());
function countDays(){
  to.min=from.value;
  if(from.value&&to.value&&to.value<from.value)to.value=from.value;
  if(from.value&&to.value)days.value=Math.round((Date.parse(to.value)-Date.parse(from.value))/864e5)+1;
}
from.addEventListener('change',countDays);to.addEventListener('change',countDays);countDays();

/* periods: one box to fill; added ones are remembered (without topic and homework) and ticked for each leave */
const PKEY='dps-leave-periods';
const entry=$('entry'),entryMsg=$('entryMsg'),cell=k=>entry.querySelector(`[data-k=${k}]`),FIELDS=['cls','per','sub','topic','hw'];
let work=[],editing=-1;
cell('per').innerHTML=opts(PERIODS,'SELECT');cell('sub').innerHTML=opts(SUBJECTS,'SELECT');
const readEntry=()=>Object.fromEntries(FIELDS.map(k=>[k,(k==='sub'?chosen(cell(k)):cell(k).value.trim()).toUpperCase()]));
/* the subject is pre-filled with the teacher's own, so on its own it does not count */
const entryFilled=()=>FIELDS.some(k=>k!=='sub'&&cell(k).value.trim());
const isMother=()=>MOTHER_BLOCKS.includes(block.value)&&$('kind').value==='MOTHER TEACHER';
const ownSubject=()=>isMother()?'':chosen($('subject'));
const say=t=>{entryMsg.textContent=t;entryMsg.hidden=!t;};
function setEntry(r={sub:ownSubject()}){
  FIELDS.forEach(k=>cell(k).value=r[k]||'');
  const other=entry.querySelector('.other');other.value='';
  if(r.sub&&!SUBJECTS.includes(r.sub)){cell('sub').value='OTHER';other.value=r.sub;}
  showOther(cell('sub'));showStreams();
}
/* class buttons: classes up to 10 have a section to type, XI and XII have streams to tap */
const buttons=list=>list.map(c=>`<button type="button">${c}</button>`).join('');
$('classes').innerHTML=buttons(CLASSES);$('streams').innerHTML=buttons(STREAMS);
const senior=v=>/^(XI|XII|11|12)(th)?(?=\s|$)/i.test(v.trim());
function splitClass(v){const m=v.trim().match(/^(\d+(?:st|nd|rd|th)?|XII|XI)(?=\s|$)\s*(.*)$/i);return m?[m[1],m[2]]:['',v.trim()];}
function showStreams(){
  const up=senior(cell('cls').value);
  $('streams').hidden=!up;$('clsHint').textContent=up?'Tap the stream.':'Tap the class, then type the section.';
}
$('classes').addEventListener('click',e=>{
  if(e.target.tagName!=='BUTTON')return;
  const box=cell('cls'),cls=e.target.textContent,old=box.value,keep=!splitClass(old)[0]||senior(old)===senior(cls);
  box.value=cls+' '+(keep?splitClass(old)[1]:'');showStreams();say('');
  if(!senior(cls))box.focus();
});
$('streams').addEventListener('click',e=>{
  if(e.target.tagName!=='BUTTON')return;
  cell('cls').value=splitClass(cell('cls').value)[0]+' '+e.target.textContent;say('');
});
cell('cls').addEventListener('input',showStreams);
/* returns false when the box cannot be added yet */
function addEntry(){
  const r=readEntry();
  if(!r.cls||!r.per){say('Please fill in the class and the period.');cell(r.cls?'per':'cls').focus();return false;}
  if(cell('sub').value==='OTHER'&&!r.sub){say('Please type the subject.');entry.querySelector('.other').focus();return false;}
  if(editing<0&&work.length>=MAX_PERIODS){say(`You can add up to ${MAX_PERIODS} periods.`);return false;}
  if(work.some((w,i)=>i!==editing&&['cls','per','sub'].every(k=>w[k].toLowerCase()===r[k].toLowerCase()))){say('This period is already in your list.');return false;}
  r.on=true;editing<0?work.push(r):work[editing]=r;
  work.sort((a,b)=>PERIODS.indexOf(a.per)-PERIODS.indexOf(b.per));
  editing=-1;say('');setEntry();showWork();return true;
}
function savePeriods(){
  try{$('remember').checked&&work.length?localStorage.setItem(PKEY,JSON.stringify(work.map(({cls,per,sub})=>({cls,per,sub})))):localStorage.removeItem(PKEY);}catch{}
}
function showWork(){
  savePeriods();
  $('mine').hidden=!work.length;$('firstTime').hidden=!!work.length;
  $('boxTitle').textContent=editing<0?(work.length?'Add another period':'Add a period'):'Edit this period';
  $('addPeriod').textContent=editing<0?'+ Add':'Save change';
  $('added').innerHTML=work.map((r,i)=>`<li class="${i===editing?'on':''}${r.on?'':' off'}"><label><input type="checkbox" data-tick="${i}"${r.on?' checked':''}><span><b>${esc(r.cls)} · ${esc(r.per)} PERIOD${r.sub?' · '+esc(r.sub):''}</b>${r.topic?`<small>Topic: ${esc(r.topic)}</small>`:''}${r.hw?`<small>H.W.: ${esc(r.hw)}</small>`:''}</span></label><button type="button" data-edit="${i}">Edit</button><button type="button" data-del="${i}" aria-label="Remove">✕</button></li>`).join('');
}
$('addPeriod').addEventListener('click',()=>{if(addEntry())stale();});
$('added').addEventListener('click',e=>{
  const b=e.target.closest('button');if(!b)return;
  stale();
  if(b.dataset.del){const i=+b.dataset.del;work.splice(i,1);if(editing===i){editing=-1;setEntry();}else if(editing>i)editing--;}
  else{const i=+b.dataset.edit;if(i===editing)return;const r=work[i];if(entryFilled()&&!addEntry())return;editing=work.indexOf(r);setEntry(r);say('');entry.scrollIntoView({behavior:'smooth',block:'center'});}
  showWork();
});

$('added').addEventListener('change',e=>{const i=e.target.dataset.tick;if(i!==undefined){work[i].on=e.target.checked;showWork();}});
$('remember').addEventListener('change',savePeriods);
try{
  const p=JSON.parse(localStorage.getItem(PKEY)||'[]');
  if(Array.isArray(p))work=p.filter(r=>r&&r.cls&&PERIODS.includes(r.per)).slice(0,MAX_PERIODS).map(r=>({cls:String(r.cls),per:r.per,sub:String(r.sub||''),topic:'',hw:'',on:true}));
}catch{}
showWork();

/* non-teaching staff use the shorter group performa: no subject, month count or periods */
const teaching=()=>block.value!=='NON-TEACHING';
/* teaching and non-teaching staff have their own designations */
function showJobs(){
  const d=$('designation'),old=d.value,list=teaching()?TEACHING_JOBS:OTHER_JOBS;
  d.innerHTML=opts(list,'SELECT');d.value=list.includes(old)?old:'';showOther(d);
}
function showTeach(){document.querySelectorAll('.teach').forEach(e=>e.hidden=!teaching());$('subject').required=teaching();
  $('kindBox').hidden=!MOTHER_BLOCKS.includes(block.value);$('subjectBox').hidden=isMother();
  showOther($('subject'));
  if(editing<0&&!entryFilled())setEntry();
}
$('kind').addEventListener('change',showTeach);$('subject').addEventListener('change',showTeach);$('subjectOther').addEventListener('input',showTeach);
block.addEventListener('change',()=>{showJobs();showTeach();if(!namesBox.hidden)findNames(nameBox.value.trim());});
showJobs();

/* remembered details */
try{const me=JSON.parse(localStorage.getItem(KEY)||'null');if(me)ME.forEach(k=>{if(me[k])$(k).value=me[k];if(k==='block')showJobs();});showOther($('designation'));}catch{}
showTeach();

/* names: the school's sheet gives the matching names while the teacher types */
const nameBox=$('name'),namesBox=$('names'),namesHint=$('namesHint'),HINT=namesHint.textContent;
let found=[],nameAt=-1,nameTimer,nameAsk=0;
function closeNames(){namesBox.hidden=true;nameBox.setAttribute('aria-expanded','false');nameBox.removeAttribute('aria-activedescendant');nameAt=-1;}
function showNames(){
  namesBox.innerHTML=found.map((p,i)=>`<button type="button" role="option" tabindex="-1" id="name${i}" data-i="${i}">${esc(p.name)}<small>${esc([p.designation,p.block].filter(Boolean).join(', '))}</small></button>`).join('');
  nameAt=-1;namesBox.hidden=!found.length;nameBox.setAttribute('aria-expanded',String(!!found.length));
}
function pickName(p){
  clearTimeout(nameTimer);nameAsk++;
  nameBox.value=p.name;if(p.title)$('title').value=p.title;
  if([...block.options].some(o=>o.value&&o.value===p.block)){block.value=p.block;showJobs();showTeach();}
  if(p.designation){
    const d=$('designation'),known=[...d.options].some(o=>o.value===p.designation);
    d.value=known?p.designation:'OTHER';if(!known)$('designationOther').value=p.designation;showOther(d);
  }
  closeNames();namesHint.textContent=HINT;stale();
}
async function findNames(q){
  const ask=++nameAsk;let res;namesHint.textContent='Looking for your name…';
  const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),15000);
  try{res=await (await fetch(`${SEND_URL}?q=${encodeURIComponent(q)}&block=${encodeURIComponent(block.value)}`,{signal:stop.signal})).json();}catch{}
  clearTimeout(timer);
  if(ask!==nameAsk)return;
  found=res&&res.ok&&Array.isArray(res.names)?res.names:[];
  namesHint.textContent=!res||!res.ok?'Names could not be loaded. You can type your full name.':found.length?'Tap your name in the list.':'Your name is not in the list yet. Type your full name and use the school code.';
  showNames();
}
nameBox.addEventListener('input',()=>{
  clearTimeout(nameTimer);nameAsk++;closeNames();namesHint.textContent=HINT;
  $('schoolCode').value=''; /* the code belongs to one name */
  const q=nameBox.value.trim();
  if(SEND_URL&&q.length>=3)nameTimer=setTimeout(()=>findNames(q),350);
});
nameBox.addEventListener('keydown',e=>{
  if(namesBox.hidden)return;
  if(e.key==='Escape')closeNames();
  else if(e.key==='Enter'){e.preventDefault();if(nameAt>=0)pickName(found[nameAt]);}
  else if(e.key==='ArrowDown'||e.key==='ArrowUp'){
    e.preventDefault();nameAt=(nameAt+(e.key==='ArrowDown'?1:nameAt<0?0:-1)+found.length)%found.length;
    [...namesBox.children].forEach((b,i)=>{b.classList.toggle('at',i===nameAt);b.setAttribute('aria-selected',String(i===nameAt));});
    nameBox.setAttribute('aria-activedescendant','name'+nameAt);
  }
});
namesBox.addEventListener('click',e=>{const b=e.target.closest('[data-i]');if(b)pickName(found[b.dataset.i]);});

/* signature */
const pad=$('sign'),ctx=pad.getContext('2d');let drawing=false,signed=false;
function sizePad(){
  if(signed||!pad.clientWidth)return;
  pad.width=pad.clientWidth*2;pad.height=pad.clientHeight*2;
  ctx.lineWidth=5;ctx.lineCap=ctx.lineJoin='round';ctx.strokeStyle='#12295c';
}
const at=e=>{const r=pad.getBoundingClientRect();return[(e.clientX-r.left)*pad.width/r.width,(e.clientY-r.top)*pad.height/r.height];};
pad.addEventListener('pointerdown',e=>{drawing=true;try{pad.setPointerCapture(e.pointerId)}catch{}ctx.beginPath();ctx.moveTo(...at(e));});
pad.addEventListener('pointermove',e=>{if(!drawing)return;ctx.lineTo(...at(e));ctx.stroke();signed=true;});
['pointerup','pointercancel'].forEach(n=>pad.addEventListener(n,()=>drawing=false));
$('clearSign').addEventListener('click',()=>{ctx.clearRect(0,0,pad.width,pad.height);signed=false;sizePad();});
addEventListener('resize',sizePad);sizePad();

/* performa */
function build(){
  const f=(v,c='')=>`<span class="fill ${c}">${esc(v)||'&nbsp;'}</span>`;
  const rows=work.filter(r=>r.on);
  const body=rows.map(r=>`<tr><td>${esc(r.cls)}</td><td>${esc(r.per)}</td><td>${esc(r.sub)}</td><td>${esc(r.topic)}</td><td>${esc(r.hw)}</td></tr>`).join('');
  const sign=signed?`<img src="${pad.toDataURL()}" alt="Signature">`:'',today=dmy(iso(new Date()));
  $('sheet').classList.toggle('group',!teaching());
  if(!teaching()){
    $('sheet').innerHTML=`
    <header><img src="crest-group.png?v=4" alt=""><div><h3>DASMESH GROUP OF SCHOOLS<br>FDK/KKP/BRG</h3><b class="box">Leave Performa</b></div></header>
    <p class="line it">Block ${f('NON-TEACHING')}</p>
    <p class="line">Sir/Ma'am</p>
    <p class="line">I ${esc($('title').value)} ${f(val('name'))}</p>
    <p class="line">Designation ${f(chosen($('designation')))}</p>
    <p class="line">Needs ${f(days.value)} day/days leave on ${f(dmy(from.value))}</p>
    <p class="line half">to ${f(dmy(to.value))}</p>
    <p class="line">Reason ${f(chosen($('reason')))}</p>
    <p class="line signline">Sig. of the teacher <span class="fill">${sign||'&nbsp;'}</span></p>
    <div class="signs it"><div><i>${today}</i>(Date)</div><div><i></i>(Co-ordinator)</div><div><i></i>(Principal)</div></div>`;
    return;
  }
  $('sheet').innerHTML=`
    <header><img src="crest.png?v=4" alt=""><div><h3>DASMESH PUBLIC SCHOOL<br>FARIDKOT</h3><b class="box">Leave Performa</b></div></header>
    <p class="line it">Block ${f(block.value)}</p>
    <p class="line">Sir/Ma'am</p>
    <p class="line">I ${esc($('title').value)} ${f(val('name'),'big')} Designation ${f(chosen($('designation')))}</p>
    <p class="line">Subject ${f(isMother()?'MOTHER TEACHER':chosen($('subject')),'big')} Needs ${f(days.value,'mid')} day/days leave</p>
    <p class="line">on ${f(dmy(from.value))} to ${f(dmy(to.value))} No. of leaves (in month) ${f($('monthLeaves').value,'mid')}</p>
    <p class="line">Reason ${f(chosen($('reason')))}</p>
    <p class="it work-title">The amount of work to be done in my absence is given period wise below:</p>
    <table><colgroup><col style="width:17%"><col style="width:11%"><col style="width:22%"><col style="width:25%"><col style="width:25%"></colgroup>
      <thead><tr><th>Class/ Sec</th><th>Period</th><th>Subject</th><th>Topic to be taught</th><th>H.W. to be given</th></tr></thead>
      <tbody>${body}<tr class="rest"><td style="height:calc(${Math.max(.5,18-3.9*rows.length)}*var(--u))"></td><td></td><td></td><td></td><td></td></tr></tbody></table>
    <div class="signs it"><div><i>${today}</i>(Date)</div><div><i>${sign}</i>(Sig. of the teacher)</div><div><i></i>(Co-ordinator)</div><div><i></i>(Principal)</div></div>
    <div class="rules"><b>Note: As per C.B.S.E. Rules</b><ol><li>Leave cannot be claimed as a matter of right.</li><li>Grant of any leave shall depend on exigencies of the institution and shall be at the discretion of the Principal.</li></ol></div>`;
}
form.addEventListener('submit',e=>{
  e.preventDefault();feedback.textContent='';
  /* a filled box that was not added yet is added, so nothing is lost */
  if(teaching()&&entryFilled()&&!addEntry()){feedback.textContent='Please finish or clear the period box above.';return;}
  const bad=[...form.elements].find(i=>i.willValidate&&i.offsetParent&&(!i.checkValidity()||(i.required&&!i.value.trim())));
  if(bad){
    const label=bad.closest('label').firstChild.textContent.replace('*','').trim();
    feedback.textContent=bad.value.trim()?`Please check "${label}".`:`Please fill in "${label}".`;
    bad.focus();return;
  }
  try{$('remember').checked?localStorage.setItem(KEY,JSON.stringify(Object.fromEntries(ME.map(k=>[k,val(k)])))):localStorage.removeItem(KEY);}catch{}
  build();newRequest();$('applicationPreview').hidden=false;
  $('applicationPreview').scrollIntoView({behavior:'smooth',block:'start'});
});
/* send to school */
const CKEY='dps-leave-own-code',sendBtn=$('sendBtn'),sendMsg=$('sendMsg');let request=null;
$('sendBox').hidden=!SEND_URL;$('notSending').hidden=!!SEND_URL;
try{$('schoolCode').value=localStorage.getItem(CKEY)||'';}catch{}
const tell=(t,ok)=>{sendMsg.textContent=t;sendMsg.classList.toggle('ok',!!ok);};
/* what was shown in the performa is what is sent; the id stops a repeat from being saved twice */
function newRequest(){
  request={id:[...crypto.getRandomValues(new Uint8Array(12))].map(b=>b.toString(16).padStart(2,'0')).join(''),
    block:block.value,title:$('title').value,name:val('name'),designation:chosen($('designation')),
    subject:teaching()?(isMother()?'MOTHER TEACHER':chosen($('subject'))):'',from:from.value,to:to.value,days:days.value,
    monthLeaves:teaching()?$('monthLeaves').value:'',reason:chosen($('reason')),date:iso(new Date()),
    periods:teaching()?work.filter(w=>w.on).map(({cls,per,sub,topic,hw})=>({cls,per,sub,topic,hw})):[],sign:signed?pad.toDataURL():''};
  sendBtn.disabled=false;sendBtn.textContent='Send to school';tell('');
}
const PROBLEMS={code:'The name or code is wrong. If your name is in the list, pick it and type your own code. If it is not, use the school code.',wait:'Too many wrong codes. Please try again after 1 hour.',setup:'Your name is not in the school list yet. Please tell the school office. Please print the performa for now.',bad:'The school could not read this request. Please make the performa again.'};
sendBtn.addEventListener('click',async()=>{
  const code=val('schoolCode'),mine=request;
  if(!code){tell('Please type your code.');$('schoolCode').focus();return;}
  sendBtn.disabled=true;sendBtn.textContent='Sending…';tell('');
  let res;
  const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),60000);
  /* text/plain, because Google's web apps do not answer the browser's extra check for JSON */
  try{res=await (await fetch(SEND_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({...mine,code}),signal:stop.signal})).json();}catch{}
  clearTimeout(timer);
  if(mine!==request)return;
  if(res&&res.ok){
    sendBtn.textContent='Sent ✓';
    tell(res.email===false?'Saved in the school sheet, but the email did not go. Please inform the school.':'Your leave request has reached the school.',res.email!==false);
    try{$('remember').checked?localStorage.setItem(CKEY,code):localStorage.removeItem(CKEY);}catch{}
    if($('remember').checked)dispatchEvent(new CustomEvent('leave-sent',{detail:mine}));
    return;
  }
  sendBtn.disabled=false;sendBtn.textContent='Send to school';
  if(res&&res.error==='code')try{localStorage.removeItem(CKEY);}catch{}
  tell(res?(PROBLEMS[res.error]||'Something went wrong at the school end. Please try again.'):'Could not confirm that it was sent. Check the internet and press Send again; it will not be sent twice.');
});

/* a changed form must not leave an old performa ready to print */
const stale=()=>{$('applicationPreview').hidden=true;};
form.addEventListener('input',stale);form.addEventListener('click',e=>{if(e.target.matches('#clearSign'))stale();});pad.addEventListener('pointerdown',stale);
$('printBtn').addEventListener('click',()=>window.print());

/* install */
/* always offered in the browser: the real prompt where the phone has one, else the steps for that phone */
let installPrompt;const installBtn=$('installBtn'),help=$('installHelp'),ua=navigator.userAgent;
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
function installWay(){
  const ios=/iPhone|iPad|iPod/.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1);
  if(/FBAN|FBAV|Instagram|WhatsApp|; wv\)/.test(ua))return ios
    ?['Open this page in Safari first (use the menu of this app).','Tap the Share button.','Tap "Add to Home Screen", then Add.']
    :['Tap the ⋮ menu at the top.','Tap "Open in Chrome".','Then tap "Install app" again.'];
  if(ios)return['Tap the Share button (square with an arrow) in the browser.','Scroll down and tap "Add to Home Screen".','Tap Add. The DPS LEAVE icon comes on your phone.'];
  if(/Android/.test(ua))return['Tap the ⋮ menu of the browser.','Tap "Install app" or "Add to Home screen".','Tap Install. The DPS LEAVE icon comes on your phone.','Already installed? Open it from the icon on your phone.'];
  return['In Chrome or Edge, click the install icon at the right end of the address bar.','Click Install.','Already installed? Open it from your desktop or Start menu.'];
}
installBtn.hidden=standalone();
addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e;});
addEventListener('appinstalled',()=>{installPrompt=null;installBtn.hidden=true;});
installBtn.addEventListener('click',async()=>{
  if(installPrompt){const p=installPrompt;installPrompt=null;await p.prompt();return;}
  $('installSteps').innerHTML=installWay().map(t=>`<li>${esc(t)}</li>`).join('');help.showModal();
});
$('installClose').addEventListener('click',()=>help.close());
if('serviceWorker'in navigator)addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
