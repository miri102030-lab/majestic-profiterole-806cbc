/* הכלי המשותף – ממשק החברות ואזור הניהול */
'use strict';
const DAYS=['ראשון','שני','שלישי','רביעי','חמישי'];
const QUICK=['ו','של','את','כדי','אשר','ש','ב','ל','אל','עם','כמו','יחד','אנחנו'];
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const toast=m=>{const t=$('toast');t.textContent=m;t.classList.add('on');clearTimeout(toast.h);toast.h=setTimeout(()=>t.classList.remove('on'),2800)};
const fmtDate=s=>s?new Date(s).toLocaleDateString('he-IL'):'';

const api=makeApi();
let me={member:false,role:null};
let D={settings:{next_guidance:[]},weeks:[],days:[],words:[]};
let AW=null,WD=[],WW=[];      // active week, its 5 days, its words
let selDay=0,view='today';
const known=new Set();let firstData=true;
const isAdmin=()=>me.role==='admin';
const todayIdx=(()=>{const g=new Date().getDay();return g<=4?g:null})();

/* ---------- routing ---------- */
const VIEWS=['today','vessel','puzzle','admin'];
function route(){
  let v=location.hash.slice(1);
  if(!VIEWS.includes(v)||(v==='admin'&&!isAdmin()))v='today';
  view=v;
  VIEWS.forEach(x=>$('v-'+x).classList.toggle('hide',x!==v));
  $('v-gate').classList.add('hide');
  document.querySelectorAll('#nav a').forEach(a=>a.toggleAttribute('aria-current',a.dataset.v===v));
  refreshVessel();
  if(v==='admin')renderAdmin();
  if(v==='puzzle')renderPuzzle();
}
addEventListener('hashchange',()=>{route();scrollTo({top:0})});
document.addEventListener('click',e=>{const g=e.target.closest('[data-go]');if(g)location.hash=g.dataset.go});

/* ---------- data ---------- */
function derive(){
  AW=D.weeks.find(w=>w.status==='active')||D.weeks[D.weeks.length-1]||null;
  WD=AW?DAYS.map((_,i)=>D.days.find(d=>d.week_id===AW.id&&d.day_index===i)||{id:null,day_index:i,status:'pending',guidance:''}):[];
  const dayIdx=new Map(WD.map(d=>[d.id,d.day_index]));
  WW=AW?D.words.filter(w=>w.week_id===AW.id).map(w=>({...w,id:String(w.id),day:dayIdx.has(w.day_id)?dayIdx.get(w.day_id):0})):[];
  for(const w of WW){if(!known.has(w.id)){if(!firstData)fresh.add(w.id);known.add(w.id)}}
  firstData=false;
}
async function reload(){
  D=await api.loadAll();
  derive();
  renderAll();
}
let chT=null;
function onChange(){clearTimeout(chT);chT=setTimeout(()=>reload().catch(e=>console.warn(e)),400)}

/* ---------- vessel per view ---------- */
function refreshVessel(){
  VW=view==='today'?WW.filter(w=>w.day<=selDay):WW;
  drawVessels();fresh.clear();
}

/* ---------- day tabs & day view ---------- */
const ST={pending:'טרם נפתח',open:'פתוח לתפילות',closed:'נסגר'};
function renderTabs(){
  $('dayTabs').innerHTML=WD.map((d,i)=>{const n=WW.filter(w=>w.day===i).length;
    const tip=d.status==='open'?'פתוח לתפילות':n?n+' מילים':ST[d.status];
    return `<button role="tab" data-day="${i}" aria-selected="${i===selDay}" class="${i===todayIdx?'today':''} ${n?'done':''}" title="${tip}">${DAYS[i]}</button>`}).join('');
}
$('dayTabs').addEventListener('click',e=>{const b=e.target.closest('[data-day]');if(!b)return;selDay=+b.dataset.day;renderTabs();renderDay();refreshVessel()});
let prayerFor=null;
async function renderDay(){
  const d=WD[selDay];if(!d)return;

  const b=$('dayBadge');b.textContent=ST[d.status];b.className='badge '+d.status;
  $('dayGuidance').textContent=d.guidance||'';
  const canPray=d.status==='open'&&AW?.status==='active'&&d.id;
  $('dayTitle').textContent=canPray?'מה התפילה שלך להיום?':`יום ${DAYS[selDay]}`;
  $('dayTitle').classList.toggle('big',!!canPray);
  $('prayerForm').classList.toggle('hide',!canPray);
  const cm=$('dayClosedMsg');cm.classList.toggle('hide',!!canPray);
  cm.textContent=d.status==='pending'?'היום הזה עוד לא נפתח לתפילות.':'היום הזה נסגר. כאן רואים את התוצאה המשותפת שלו.';
  const words=WW.filter(w=>w.day===selDay);
  $('dayWords').innerHTML=words.length?words.map(w=>`<li>${esc(w.text)}</li>`).join(''):`<li class="empty" style="background:none;border:0">${d.status==='open'?'המילים המשותפות נכנסות לכלי ברגע שהן מופיעות אצל יותר מחברה אחת.':'עדיין אין מילים ליום הזה.'}</li>`;
  $('toggleWords').textContent=`המילים המשותפות${words.length?` (${words.length})`:''}`;
  $('toPuzzle').classList.toggle('hide',!(P.opened||selDay===4||todayIdx===null||todayIdx===4));
  if(canPray&&prayerFor!==d.id){
    prayerFor=d.id;$('myPrayer').value='';$('sendPrayer').textContent='לחצי כאן לשליחת התפילה לכלי';
    try{const t=await api.myPrayer(d.id);if(prayerFor===d.id&&t!=null&&document.activeElement!==$('myPrayer')){$('myPrayer').value=t;$('sendPrayer').textContent='לחצי כאן לעדכון התפילה';$('prayerNote').textContent='התפילה שלך נשלחה ✓ אפשר לעדכן אותה עד שהיום נסגר.'}}catch(e){console.warn(e)}
  }
}
$('prayerForm').addEventListener('submit',async e=>{
  e.preventDefault();const d=WD[selDay];const t=$('myPrayer').value.trim();
  if(!t){$('myPrayer').focus();return}
  $('sendPrayer').disabled=true;
  try{await api.submitPrayer(d.id,t);$('sendPrayer').textContent='לחצי כאן לעדכון התפילה';$('prayerNote').textContent='התפילה שלך נשלחה ✓ אפשר לעדכן אותה עד שהיום נסגר.';toast('התפילה נשלחה ✦');setTimeout(()=>reload().catch(()=>{}),600)}
  catch(err){toast(errText(err))}
  $('sendPrayer').disabled=false;
});
$('resetWords2').onclick=()=>$('resetWords').click();
$('toggleWords').onclick=()=>{const u=$('dayWords');const open=u.classList.toggle('hide');$('toggleWords').setAttribute('aria-expanded',String(!open))};
$('resetWords').onclick=()=>confirmBox({title:'איפוס המילים בכלי',text:'האם את בטוחה שברצונך למחוק את כל המילים מהכלי? פעולה זו לא תמחק את התפילות המקוריות או את ארכיון השבועות',ok:'מוחקות את המילים',run:async()=>{const n=await api.resetWords();toast(`${n} מילים נמחקו מהכלי`);await reload()}});

function renderVesselPage(){
  const done=WD.filter((d,i)=>WW.some(w=>w.day===i)).length;
  $('sWords').textContent=WW.length;$('sDays').textContent=done+'/5';$('sLight').textContent=Math.round(Math.min(WW.length/FULL,1)*100)+'%';
  $('vBigSub').textContent=AW?`שבוע ${AW.n} · ככל שמצטברות מילים, הכלי מתמלא באור.`:'';
  $('allWords').innerHTML=WW.length?WW.map(w=>`<span>${esc(w.text)}</span>`).join('<i style="color:var(--gold)">·</i>'):'<span class="empty">הכלי עוד ריק.</span>';
}
function renderAll(){
  $('navAdmin').classList.toggle('hide',!isAdmin());
  document.querySelectorAll('.adminonly').forEach(x=>x.classList.toggle('hide',!isAdmin()));
  if(view==='admin'&&!isAdmin())location.hash='today';
  renderTabs();renderDay();renderVesselPage();renderPuzzle();refreshVessel();
  if(view==='admin')renderAdmin();
}

/* ---------- puzzle (shared composition) ---------- */
let P={line:[],extra:[],opened:false},PR='',dragging=false;
function syncP(){if(!AW)return;const p=AW.puzzle||{};if(!(pending||saving)){P={line:Array.isArray(p.line)?p.line:[],extra:Array.isArray(p.extra)?p.extra:[],opened:!!p.opened};PR=AW.final_prayer||''}}
function tileHTML(t,i){
  return `<div class="tile ${t.k==='c'?'c':''}" data-id="${esc(t.id)}" data-k="${t.k}" tabindex="0" role="button" style="--d:${(i*0.04).toFixed(2)}s;--fx:${((hash(t.id)%400)-200)}px;--fy:${((hash(t.id+'y')%300)+60)}px">${esc(t.text)}${t.k==='c'?`<button class="x" data-rmc="${esc(t.id)}" aria-label="הסרת מילת חיבור">✕</button>`:''}</div>`;
}
function puzzleLists(){
  const wm=new Map(WW.map(w=>[w.id,w]));
  const line=P.line.map(t=>t.k==='w'?(wm.has(String(t.id))?{...t,id:String(t.id),text:wm.get(String(t.id)).text}:null):t).filter(Boolean);
  const inLine=new Set(line.map(t=>t.id));
  return {line,pool:[...WW.filter(w=>!inLine.has(w.id)).map(w=>({id:w.id,k:'w',text:w.text})),...P.extra]};
}
function renderPuzzle(scatter){
  syncP();
  $('pClosed').classList.toggle('hide',!!P.opened);$('pOpen').classList.toggle('hide',!P.opened);
  $('pClosedTxt').textContent=WW.length?`בכלי ${WW.length} מילים שנאספו השבוע. כשכולן מוכנות, פותחות אותו יחד.`:'הכלי עוד ריק. המילים המשותפות מצטברות בו לאורך השבוע.';
  $('openBtn').disabled=!WW.length;
  if(!P.opened||dragging)return;
  const {line,pool}=puzzleLists();
  $('pool').classList.toggle('scatter',!!scatter);
  $('pool').innerHTML=pool.map(tileHTML).join('');$('line').innerHTML=line.map(tileHTML).join('');
  if(document.activeElement!==$('prayer')&&$('prayer').value!==PR)$('prayer').value=PR;
}
function readBoard(){
  const get=el=>[...el.querySelectorAll('.tile')].map(t=>({id:t.dataset.id,k:t.dataset.k,text:t.dataset.k==='c'?t.firstChild.textContent:undefined}));
  return {line:get($('line')).map(t=>t.k==='w'?{id:t.id,k:'w'}:t),extra:get($('pool')).filter(t=>t.k==='c')};
}
let saveT=null,saving=false,pending=null;
function savePuzzle(patch,delay=0,prayer,done){
  if(patch)Object.assign(P,patch);
  pending={puzzle:{...P},prayer:prayer??null,done:done??null};
  clearTimeout(saveT);saveT=setTimeout(flush,delay);
}
async function flush(){
  if(saving){saveT=setTimeout(flush,300);return}
  if(!pending||!AW)return;
  const b=pending;pending=null;saving=true;
  try{await api.savePuzzle(AW.id,b.puzzle,b.prayer,b.done);$('prSaved').textContent='נשמר לכולן ✓'}
  catch(e){$('prSaved').textContent=errText(e)}
  saving=false;
}
function moveTile(el){(el.parentElement.id==='pool'?$('line'):$('pool')).appendChild(el);savePuzzle(readBoard())}
for(const id of ['pool','line']){
  $(id).addEventListener('click',e=>{const x=e.target.closest('[data-rmc]');if(x){x.closest('.tile').remove();savePuzzle(readBoard());return}const t=e.target.closest('.tile');if(t)moveTile(t)});
  $(id).addEventListener('keydown',e=>{if((e.key==='Enter'||e.key===' ')&&e.target.classList.contains('tile')){e.preventDefault();moveTile(e.target)}});
}
if(window.Sortable){const opt={group:'p',animation:180,ghostClass:'ghosting',chosenClass:'chosen',delay:120,delayOnTouchOnly:true,filter:'.x',preventOnFilter:false,onStart:()=>{dragging=true},onEnd:()=>{dragging=false;savePuzzle(readBoard())}};Sortable.create($('pool'),opt);Sortable.create($('line'),opt)}
function addConn(text){text=text.trim();if(!text)return;const el=document.createElement('div');el.innerHTML=tileHTML({id:'c'+uid(),k:'c',text},0);$('line').appendChild(el.firstElementChild);savePuzzle(readBoard())}
$('connAdd').onclick=()=>{addConn($('connIn').value);$('connIn').value=''};
$('connIn').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();$('connAdd').click()}});
$('quick').innerHTML=QUICK.map(q=>`<button data-q="${q}">+ ${q}</button>`).join('');
$('quick').addEventListener('click',e=>{const b=e.target.closest('[data-q]');if(b)addConn(b.dataset.q)});
$('openBtn').onclick=()=>{P.opened=true;savePuzzle({opened:true});renderPuzzle(true)};
$('clearLine').onclick=()=>{$('line').querySelectorAll('.tile').forEach(t=>$('pool').appendChild(t));savePuzzle(readBoard());renderPuzzle()};
function lineText(){return puzzleLists().line.map(t=>t.text).join(' ').replace(/\s+([,.!?:;])/g,'$1').replace(/(^|\s)(ו|ש|ב|ל|כ|מ|ה)\s+/g,'$1$2')}
$('toText').onclick=()=>{const t=lineText();if(!t){toast('שורת התפילה עדיין ריקה');return}const cur=$('prayer').value.trim();$('prayer').value=cur?cur+'\n'+t:t;PR=$('prayer').value;savePuzzle(null,0,PR);toast('הסידור הועבר לאזור הכתיבה')};
$('prayer').addEventListener('input',()=>{$('prSaved').textContent='שומרת…';PR=$('prayer').value;savePuzzle(null,800,PR)});
$('finishBtn').onclick=()=>{let t=$('prayer').value.trim()||lineText();if(!t){toast('כתבו קודם את התפילה באזור הכתיבה');return}$('prayer').value=t;PR=t;savePuzzle(null,0,t,true);celebrate(t)};
function celebrate(t){$('ceText').textContent=t;$('celebrate').classList.remove('hide');$('ceClose').focus()}
$('ceClose').onclick=()=>$('celebrate').classList.add('hide');
$('ceCopy').onclick=()=>copy($('ceText').textContent,'התפילה הועתקה');
$('ceSave').onclick=()=>download('התפילה המשותפת שלנו.txt','התפילה המשותפת שלנו\n\n'+$('ceText').textContent+'\n');

/* ---------- helpers ---------- */
async function copy(t,msg){try{await navigator.clipboard.writeText(t);toast(msg||'הועתק')}catch{toast('ההעתקה לא התאפשרה בדפדפן הזה')}}
function download(name,data,type='text/plain;charset=utf-8'){
  const blob=data instanceof Blob?data:new Blob([data],{type});const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},4000);
}
window.kliDownload=download;
function confirmBox({title,text,word,ok='אישור',run}){
  $('mcT').textContent=title;$('mcText').textContent=text;$('mcOk').textContent=ok;
  $('mcTypeWrap').classList.toggle('hide',!word);$('mcWord').textContent=word||'';$('mcType').value='';
  $('mcOk').disabled=!!word;$('mConfirm').classList.remove('hide');(word?$('mcType'):$('mcOk')).focus();
  $('mcType').oninput=()=>{$('mcOk').disabled=$('mcType').value.trim()!==word};
  $('mcOk').onclick=async()=>{$('mcOk').disabled=true;try{await run();$('mConfirm').classList.add('hide')}catch(e){toast(errText(e))}$('mcOk').disabled=false};
}
$('mcCancel').onclick=()=>$('mConfirm').classList.add('hide');
function showCode(title,text,code){$('mkT').textContent=title;$('mkText').textContent=text;$('mkCode').textContent=code;$('mCode').classList.remove('hide');$('mkCopy').onclick=()=>copy(code,'הקוד הועתק')}
$('mkClose').onclick=()=>$('mCode').classList.add('hide');
document.addEventListener('keydown',e=>{if(e.key==='Escape')document.querySelectorAll('.modal').forEach(m=>m.classList.add('hide'))});

/* ---------- admin login ---------- */
$('adminLogin').onclick=()=>{$('maCode').value='';$('maErr').textContent='';$('mAdmin').classList.remove('hide');$('maCode').focus()};
$('maCancel').onclick=()=>$('mAdmin').classList.add('hide');
$('maForm').addEventListener('submit',async e=>{
  e.preventDefault();const c=$('maCode').value.trim();if(!c)return;
  try{const r=await api.claimAdmin(c);me=await api.status();$('mAdmin').classList.add('hide');
    if(r==='next_admin')showCode('נבחרת למנהלת בשבוע הבא','הניהול יעבור אלייך אוטומטית כשהמנהלת הנוכחית תתחיל שבוע חדש. אין צורך לעשות שום דבר נוסף.','✦');
    else{toast('נכנסת כשומרת התפילות ✦');renderAll();location.hash='today';setTimeout(()=>document.querySelector('.acard')?.scrollIntoView({behavior:'smooth'}),300)}}
  catch(err){$('maErr').textContent=errText(err)}
});

/* ---------- admin area ---------- */
let aTab='days';
const ATITLE={days:'ניהול ימים',prayers:'התפילות שלנו להיום',guid:'הכוונה יומית',archive:'ארכיון שבועות',people:'ניהול חברות',settings:'הגדרות'};
document.addEventListener('click',e=>{const b=e.target.closest('[data-open]');if(!b)return;aTab=b.dataset.open;if(location.hash==='#admin')renderAdmin();else location.hash='admin'});
function renderAdmin(){
  if(!isAdmin())return;
  $('aTitle').textContent=ATITLE[aTab];
  document.querySelectorAll('.apanel').forEach(p=>p.classList.toggle('hide',p.id!=='a-'+aTab));
  ({days:renderADays,prayers:renderAPrayers,guid:renderAGuid,archive:renderArchive,people:renderPeople,settings:renderMemento})[aTab]();
}
async function renderADays(){
  $('weekTitle').textContent=AW?`שבוע ${AW.n} · התחיל ${fmtDate(AW.started_at)}`:'';
  let counts={};try{counts=AW?await api.prayerCounts(AW.id):{}}catch(e){console.warn(e)}
  $('dayRows').innerHTML=WD.map((d,i)=>{
    const n=counts[d.id]||0,w=WW.filter(x=>x.day===i).length;
    const acts=d.status==='pending'?`<button class="btn" data-act="open" data-i="${i}">פתיחת יום</button>`
      :d.status==='open'?`<button data-act="close" data-i="${i}">סגירת יום</button><button class="gold" data-act="detect" data-i="${i}">הפעלת זיהוי המילים</button>`
      :`<button data-act="reopen" data-i="${i}">פתיחה מחדש</button><button class="gold" data-act="detect" data-i="${i}">הפעלת זיהוי המילים</button>`;
    return `<div class="dayrow"><div><div class="nm">${DAYS[i]}${i===todayIdx?' · היום':''}</div><span class="badge ${d.status}">${ST[d.status]}</span></div>
      <div class="meta">${n} תפילות התקבלו · ${w} מילים בכלי${d.detected_at?' · זיהוי בוצע':''}${d.guidance?'<br>הכוונה: '+esc(d.guidance):''}</div><div class="acts">${acts}</div></div>`}).join('');
}
$('dayRows').addEventListener('click',async e=>{
  const b=e.target.closest('[data-act]');if(!b)return;const d=WD[+b.dataset.i];const now=new Date().toISOString();
  try{
    if(b.dataset.act==='open'){await api.updateDay(d.id,{status:'open',opened_at:now});toast(`יום ${DAYS[d.day_index]} נפתח`)}
    if(b.dataset.act==='close'){await api.updateDay(d.id,{status:'closed',closed_at:now});toast(`יום ${DAYS[d.day_index]} נסגר`)}
    if(b.dataset.act==='reopen'){await api.updateDay(d.id,{status:'open'});toast(`יום ${DAYS[d.day_index]} נפתח מחדש לתיקונים`)}
    if(b.dataset.act==='detect'){await startDetect(d);return}
    await reload();
  }catch(err){toast(errText(err))}
});
$('newWeekBtn').onclick=()=>confirmBox({title:'מתחילות שבוע חדש?',word:'שבוע חדש',ok:'מתחילות שבוע חדש',
  text:`שבוע ${AW?.n||''} ייסגר ויישמר בארכיון, כולל המילים והתפילה הסופית. ייווצר שבוע חדש עם כלי ריק וחמישה ימים, ההכוונות שהוכנו מראש ייכנסו, ואם נבחרה מנהלת לשבוע הבא – הניהול יעבור אליה. שום נתון של שבוע קודם לא נמחק.`,
  run:async()=>{await api.startNewWeek();me=await api.status();known.clear();firstData=true;await reload();toast('שבוע חדש התחיל ✦');if(!isAdmin())location.hash='today'}});

/* detection of shared words */
const DSTOP=new Set([...STOP,'אני','אנחנו','שלי','שלנו','אותי','אותנו','לנו','לי','שנהיה','יהיה','תהיה','רוצה','מבקשת','מבקשות','מתפללת','מתפללות','היום','רק','עוד','יותר','מאוד','כמו','איך','מה','אמ','כנ','אז','בה','בו','להמ','לכמ','כולנ','כולנו','זאת','אותה','אותו','שלה','שלו','תנ','שנזכה','נזכה','בינינו','מתוכ','ממש','הרבה','קצת','אפשר','צריכה','צריכות']);
let DET=null;
function surface(raw){return raw.replace(/[\u0591-\u05C7]/g,'').replace(/^[^\u05D0-\u05EAa-zA-Z0-9]+|[^\u05D0-\u05EAa-zA-Z0-9]+$/g,'')}
function detect(texts){
  const groups=[],seqs=[];
  texts.forEach((t,pi)=>{
    const seq=[];
    for(const raw of t.split(/\s+/)){
      const s=surface(raw),c=clean(s);
      if(!c||c.length<2||DSTOP.has(c)||(c.length>2&&'וה'.includes(c[0])&&DSTOP.has(c.slice(1)))){seq.push(null);continue}
      let g=groups.find(g=>[...g.keys].some(k=>sameWord(k,c)));
      if(!g){g={key:c,keys:new Set(),forms:new Map(),prayers:new Set()};groups.push(g)}
      g.keys.add(c);
      g.forms.set(s,(g.forms.get(s)||0)+1);g.prayers.add(pi);seq.push({g,s});
    }
    seqs.push(seq);
  });
  // display form: the form the others are built on (אהבה inside באהבה, ושהאהבה), without a leading ו
  const core=(s,forms)=>{let c=s;if(c.length>3&&c[0]==='ו')c=c.slice(1);if(c.length>2&&'הבל'.includes(c[0])&&(forms.has(c.slice(1))||c.length>=5))c=c.slice(1);return c};
  const best=g=>{
    const fs=[...g.forms.entries()];let top=null,ts=0;
    for(const [f] of fs)for(let a=0;a<=f.length-2;a++){const suf=f.slice(a);if(suf.length<3&&!g.forms.has(suf))continue;
      let sc=0,n=0;for(const [o,k] of fs)if(o.endsWith(suf)){sc+=k;n++}
      if(n>=2&&(sc>ts||(sc===ts&&suf.length>top.length))){top=suf;ts=sc}}
    if(top)return top;
    return core(fs.sort((x,y)=>y[1]-x[1]||x[0].length-y[0].length)[0][0],g.forms);
  };
  // phrases: two neighbouring words that come together in 2+ prayers
  const bi=new Map();
  seqs.forEach((seq,pi)=>{for(let i=0;i+1<seq.length;i++){const a=seq[i],b=seq[i+1];if(!a||!b||a.g===b.g)continue;const k=groups.indexOf(a.g)+'|'+groups.indexOf(b.g);if(!bi.has(k))bi.set(k,{a:a.g,b:b.g,text:core(a.s,a.g.forms)+' '+b.s,prayers:new Set()});bi.get(k).prayers.add(pi)}});
  const need=texts.length>=2?2:1;
  const phrases=[...bi.values()].filter(x=>x.prayers.size>=2);
  // a word inside a common phrase is left for the phrase, unless the word alone is more widespread
  const covered=new Set();
  for(const p of phrases){
    p.on=p.a.prayers.size<=p.prayers.size+1&&p.b.prayers.size<=p.prayers.size+1;   // a much more common word wins over the phrase
    if(p.on){covered.add(p.a);covered.add(p.b)}
  }
  for(const p of phrases)if(!p.on){covered.delete(p.a);covered.delete(p.b)}
  const out=phrases.map(p=>({text:p.text,n:p.prayers.size,phrase:true,on:p.on}))
       .concat(groups.map(g=>({text:best(g),n:g.prayers.size,on:g.prayers.size>=need&&!covered.has(g),inPhrase:covered.has(g)})));
  return out.sort((a,b)=>b.n-a.n||(b.phrase?1:0)-(a.phrase?1:0));
}
async function startDetect(d){
  const pr=await api.dayPrayers(d.id);
  if(!pr.length){toast('עוד לא התקבלו תפילות ליום הזה');return}
  DET={day:d,items:detect(pr.map(p=>p.text))};
  $('detectTitle').textContent=`זיהוי המילים המשותפות · יום ${DAYS[d.day_index]} · ${pr.length} תפילות`;
  renderDetect();$('detectCard').classList.remove('hide');$('detectCard').scrollIntoView({behavior:'smooth',block:'start'});
}
function renderDetect(){
  $('detectList').innerHTML=DET.items.map((it,i)=>{const dup=findDup(it.text,WW);
    return `<label class="${dup?'dup':''}"><input type="checkbox" data-i="${i}" ${it.on&&!dup?'checked':''} ${dup?'disabled':''}><input type="text" data-t="${i}" value="${esc(it.text)}" aria-label="ניסוח המילה"><span class="cnt">${dup?'כבר בכלי':it.phrase?`צירוף · ${it.n} תפילות`:`${it.n} ${it.n===1?'תפילה':'תפילות'}${it.inPhrase?' · בתוך צירוף':''}`}</span></label>`}).join('')||'<p class="empty">לא נמצאו מילים.</p>';
}
$('detectList').addEventListener('change',e=>{const i=e.target.dataset.i;if(i!=null)DET.items[i].on=e.target.checked});
$('detectList').addEventListener('input',e=>{const i=e.target.dataset.t;if(i!=null)DET.items[i].text=e.target.value});
$('detectAdd').addEventListener('submit',e=>{e.preventDefault();const t=$('detectAddIn').value.trim();if(!t)return;DET.items.unshift({text:t,n:0,on:true,phrase:t.includes(' ')});$('detectAddIn').value='';renderDetect()});
$('detectCancel').onclick=()=>{$('detectCard').classList.add('hide');DET=null};
$('detectApprove').onclick=async()=>{
  if(!DET)return;const chosen=[],skipped=[];const list=[...WW];
  for(const it of DET.items){if(!it.on)continue;const t=it.text.trim().replace(/\s+/g,' ');if(!t)continue;
    const dup=findDup(t,list);if(dup){skipped.push(t);continue}
    list.push({id:'new'+chosen.length,text:t});chosen.push({week_id:AW.id,day_id:DET.day.id,text:t})}
  try{
    await api.addWords(chosen);await api.updateDay(DET.day.id,{detected_at:new Date().toISOString()});
    toast(`${chosen.length} מילים נכנסו לכלי ✦`+(skipped.length?` · ${skipped.length} דולגו כי כבר יש כמותן`:''));
    $('detectCard').classList.add('hide');DET=null;selDay=WD.findIndex(x=>x.id===chosen[0]?.day_id);if(selDay<0)selDay=0;await reload();
  }catch(e){toast(errText(e))}
};

async function renderAPrayers(){
  const opts=WD.filter(d=>d.status!=='pending'&&d.id);
  const cur=$('prDay').value;
  $('prDay').innerHTML=opts.map(d=>`<option value="${d.id}">יום ${DAYS[d.day_index]}</option>`).join('')||'<option value="">אין ימים פתוחים</option>';
  const want=opts.find(d=>String(d.id)===cur)||opts.find(d=>d.day_index===todayIdx)||opts[opts.length-1];
  if(want)$('prDay').value=want.id;
  await loadPrayers();
}
async function loadPrayers(){
  const id=+$('prDay').value;if(!id){$('prList').innerHTML='<li class="empty">עוד לא נפתח אף יום.</li>';return}
  try{const pr=await api.dayPrayers(id);$('prList').innerHTML=pr.length?pr.map(p=>`<li>${esc(p.text)}</li>`).join(''):'<li class="empty">עוד לא התקבלו תפילות.</li>'}catch(e){toast(errText(e))}
}
$('prDay').addEventListener('change',loadPrayers);

function renderAGuid(){
  if(document.activeElement?.closest?.('#a-guid'))return;
  $('guidNow').innerHTML=WD.map((d,i)=>`<label>יום ${DAYS[i]}<input type="text" data-g="${i}" value="${esc(d.guidance)}" maxlength="300"></label>`).join('');
  const ng=D.settings.next_guidance||[];
  $('guidNext').innerHTML=DAYS.map((n,i)=>`<label>יום ${n}<input type="text" data-n="${i}" value="${esc(ng[i]||'')}" maxlength="300"></label>`).join('');
}
$('saveGuidNow').onclick=async()=>{try{let c=0;for(const inp of $('guidNow').querySelectorAll('[data-g]')){const d=WD[+inp.dataset.g];if(d.id&&inp.value.trim()!==(d.guidance||'')){await api.updateDay(d.id,{guidance:inp.value.trim()});c++}}toast(c?'ההכוונות נשמרו ✦':'אין שינויים');await reload()}catch(e){toast(errText(e))}};
$('saveGuidNext').onclick=async()=>{try{await api.setNextGuidance([...$('guidNext').querySelectorAll('[data-n]')].map(i=>i.value.trim()));toast('נשמר לשבוע הבא ✦');await reload()}catch(e){toast(errText(e))}};

function weekWords(w){const di=new Map(D.days.filter(d=>d.week_id===w.id).map(d=>[d.id,d.day_index]));return D.words.filter(x=>x.week_id===w.id).map(x=>({text:x.text,day:di.get(x.day_id)??0}))}
function weekText(w){
  const ws=weekWords(w);const g=new Map(D.days.filter(d=>d.week_id===w.id).map(d=>[d.day_index,d.guidance]));
  return `הכלי המשותף – שבוע ${w.n}\n${fmtDate(w.started_at)}${w.ended_at?' – '+fmtDate(w.ended_at):''}\n\n`+
    DAYS.map((d,i)=>`יום ${d}${g.get(i)?` (הכוונה: ${g.get(i)})`:''}:\n${ws.filter(x=>x.day===i).map(x=>'  • '+x.text).join('\n')||'  —'}`).join('\n\n')+
    `\n\nהתפילה המשותפת:\n${w.final_prayer||'(לא נכתבה)'}\n`;
}
function renderArchive(){
  const arch=D.weeks.filter(w=>w.status==='archived').sort((a,b)=>b.n-a.n);
  $('archList').innerHTML=arch.length?arch.map(w=>`<li><span><strong>שבוע ${w.n}</strong> · ${fmtDate(w.started_at)}–${fmtDate(w.ended_at)} · ${weekWords(w).length} מילים${w.final_prayer?' · יש תפילה':''}</span><span class="row"><button data-view="${w.id}">צפייה</button><button data-txt="${w.id}">ייצוא</button></span></li>`).join(''):'<li class="empty">עדיין אין שבועות בארכיון.</li>';
}
$('archList').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const w=D.weeks.find(x=>String(x.id)===(b.dataset.view||b.dataset.txt));if(!w)return;if(b.dataset.txt)download(`הכלי המשותף שבוע ${w.n}.txt`,weekText(w));else openWeek(w)});
function openWeek(w){
  const ws=weekWords(w);
  $('mwT').textContent=`שבוע ${w.n}`;
  $('mwBody').innerHTML=`<p class="hint">${fmtDate(w.started_at)} – ${fmtDate(w.ended_at)}</p><div class="wkwords">${DAYS.map((d,i)=>`<div><b>${d}:</b> ${ws.filter(x=>x.day===i).map(x=>esc(x.text)).join(' · ')||'—'}</div>`).join('')}</div><h4>התפילה המשותפת</h4><div class="wkprayer">${esc(w.final_prayer||'לא נכתבה תפילה')}</div>`;
  $('mwTxt').onclick=()=>download(`הכלי המשותף שבוע ${w.n}.txt`,weekText(w));
  $('mwJson').onclick=()=>download(`הכלי המשותף שבוע ${w.n}.json`,JSON.stringify({week:w,days:D.days.filter(d=>d.week_id===w.id),words:D.words.filter(x=>x.week_id===w.id)},null,2),'application/json');
  $('mWeek').classList.remove('hide');
}
$('mwClose').onclick=()=>$('mWeek').classList.add('hide');

async function renderPeople(){
  try{
    const s=await api.memberStats();
    $('pplStats').innerHTML=`<div><b>${s.members}</b><span>חברות</span></div><div><b>${s.admins}</b><span>מנהלות</span></div><div><b>${s.next_admin_set?'כן':'לא'}</b><span>מנהלת לשבוע הבא</span></div>`;
    $('inviteLink').value=location.origin+location.pathname+'?g='+encodeURIComponent(s.join_code);
    $('nextAdminNote').textContent=s.next_admin_set?'נבחרה מנהלת לשבוע הבא. הניהול יעבור אליה כשמתחילות שבוע חדש.':'';
  }catch(e){toast(errText(e))}
}
$('copyInvite').onclick=()=>copy($('inviteLink').value,'קישור ההצטרפות הועתק');
$('rotateJoin').onclick=()=>confirmBox({title:'החלפת קוד ההצטרפות',text:'הקישור הנוכחי יפסיק לעבוד למצטרפות חדשות. חברות שכבר הצטרפו לא יושפעו.',ok:'מחליפות',run:async()=>{await api.rotateJoinCode();await renderPeople();toast('נוצר קישור חדש')}});
$('codeNow').onclick=()=>confirmBox({title:'העברת הניהול עכשיו',text:'ייווצר קוד חד-פעמי. ברגע שהחברה שנבחרה תקליד אותו, היא תהיה המנהלת ואת תחזרי להיות משתתפת רגילה.',ok:'יצירת קוד',run:async()=>{const c=await api.createCode('transfer_now');showCode('קוד העברת ניהול','שלחי את הקוד לחברה שנבחרה. היא לוחצת "כניסת שומרת התפילות" בתחתית המסך ומקלידה אותו. הקוד מוצג פעם אחת בלבד ובתוקף 14 יום.',c)}});
$('codeNext').onclick=()=>confirmBox({title:'מנהלת חדשה לשבוע הבא',text:'ייווצר קוד חד-פעמי. החברה שתקליד אותו תקבל את הניהול אוטומטית כשתתחילו שבוע חדש. עד אז את נשארת המנהלת.',ok:'יצירת קוד',run:async()=>{const c=await api.createCode('transfer_next');showCode('קוד למנהלת של השבוע הבא','שלחי את הקוד לחברה שנבחרה. היא לוחצת "כניסת שומרת התפילות" בתחתית המסך ומקלידה אותו. הקוד מוצג פעם אחת בלבד ובתוקף 14 יום.',c)}});
$('codeRecovery').onclick=()=>confirmBox({title:'קוד שחזור חדש',text:'הקוד הקודם יפסיק לעבוד. שמרי את החדש במקום בטוח – בעזרתו חוזרים לניהול מכל מכשיר.',ok:'יצירת קוד',run:async()=>{const c=await api.createCode('recovery');showCode('קוד שחזור מנהלת','שמרי את הקוד במקום בטוח. הוא מוצג פעם אחת בלבד. מי שמחזיקה בו יכולה להיכנס כמנהלת.',c)}});
$('stepDown').onclick=()=>confirmBox({title:'לחזור להיות משתתפת?',text:'תאבדי את הרשאות הניהול. אפשרי רק כשיש מנהלת אחרת.',ok:'חוזרת להיות משתתפת',run:async()=>{await api.stepDown();me=await api.status();renderAll();location.hash='today'}});

function renderMemento(){
  const ws=D.weeks.slice().sort((a,b)=>b.n-a.n);const cur=$('memWeek').value;
  $('memWeek').innerHTML=ws.map(w=>`<option value="${w.id}">שבוע ${w.n}${w.status==='active'?' (נוכחי)':''}</option>`).join('');
  if(cur&&ws.some(w=>String(w.id)===cur))$('memWeek').value=cur;
}
$('memMake').onclick=async()=>{
  const w=D.weeks.find(x=>String(x.id)===$('memWeek').value);if(!w)return;
  if(!window.kliMemento){toast('מודול האנימציה עדיין נטען');return}
  const ws=weekWords(w);if(!ws.length){toast('אין מילים בשבוע הזה');return}
  $('memMake').disabled=true;$('memOut').innerHTML='';$('memWrap').classList.remove('hide');
  try{await window.kliMemento.make({canvas:$('memCanvas'),words:ws.map((x,i)=>({id:String(i)+x.text,text:x.text,day:x.day})),prayer:w.final_prayer||'',title:`שבוע ${w.n}`,note:t=>$('memNote').textContent=t,out:$('memOut')})}
  catch(e){console.error(e);$('memNote').textContent='יצירת האנימציה נכשלה: '+errText(e)}
  $('memMake').disabled=false;
};

/* backup & import */
$('bkJson').onclick=()=>download(`הכלי המשותף גיבוי ${new Date().toISOString().slice(0,10)}.json`,JSON.stringify({app:'kli',version:2,exported_at:new Date().toISOString(),next_guidance:D.settings.next_guidance,weeks:D.weeks,days:D.days,words:D.words},null,2),'application/json');
$('bkTxt').onclick=()=>download(`הכלי המשותף סיכום ${new Date().toISOString().slice(0,10)}.txt`,D.weeks.slice().sort((a,b)=>a.n-b.n).map(weekText).join('\n\n==========\n\n'));
$('bkFile').addEventListener('change',async e=>{
  const f=e.target.files[0];if(!f)return;e.target.value='';
  try{
    const j=JSON.parse(await f.text());const dayOf=x=>typeof x==='number'?x:Math.max(0,DAYS.indexOf(x));
    let cur=null,hist=[];
    if(j.app==='kli-claude'){cur=j.current;hist=j.history||[]}
    else if(j.week&&Array.isArray(j.words)){cur={words:j.words,prayer:j.puzzle?.prayer||''}}
    else throw new Error('הקובץ לא נראה כמו ייצוא מהכלי');
    let added=0,skipped=0,weeks=0;const list=[...WW];
    const rows=[];
    for(const w of cur?.words||[]){const t=String(w.text||'').trim();if(!t)continue;if(findDup(t,list)){skipped++;continue}list.push({id:'i'+rows.length,text:t});rows.push({week_id:AW.id,day_id:WD[dayOf(w.day)]?.id??null,text:t})}
    await api.addWords(rows);added+=rows.length;
    if(cur?.prayer&&!AW.final_prayer)await api.savePuzzle(AW.id,null,cur.prayer,null);
    for(const h of hist){const r=await api.insertArchivedWeek({n:h.n||0,started_at:h.started?new Date(h.started).toISOString():null,ended_at:h.ended?new Date(h.ended).toISOString():null,final_prayer:h.prayer||''});
      const di=new Map(r.days.map(d=>[d.day_index,d.id]));
      await api.addWords((h.words||[]).filter(x=>x.text).map(x=>({week_id:r.week.id,day_id:di.get(dayOf(x.day))??null,text:String(x.text)})));weeks++}
    const maxN=Math.max(cur?.n||0,...hist.map(h=>(h.n||0)+1));if(maxN>AW.n)await api.updateWeek(AW.id,{n:maxN});
    $('bkNote').textContent=`יובאו ${added} מילים לשבוע הנוכחי${skipped?` (${skipped} דולגו כי כבר קיימות)`:''}${weeks?` ו-${weeks} שבועות לארכיון`:''}.`;
    await reload();
  }catch(err){$('bkNote').textContent='הייבוא נכשל: '+errText(err)}
});
$('demoPrayers').onclick=async()=>{try{const n=api.demoPrayers();toast(`נוספו ${n} תפילות לדוגמה ליום הפתוח`);if(aTab==='days')renderADays()}catch(e){toast(errText(e))}};

/* ---------- gate & boot ---------- */
function showGate(msg){
  VIEWS.forEach(x=>$('v-'+x).classList.add('hide'));
  $('v-gate').classList.remove('hide');$('gateErr').textContent=msg||'';$('sync').textContent='';
}
$('gateForm').addEventListener('submit',async e=>{
  e.preventDefault();const c=$('gateCode').value.trim();if(!c)return;
  try{await api.join(c);localStorage.setItem('kli-join',c);await enter()}catch(err){$('gateErr').textContent=errText(err)}
});
async function enter(){
  me=await api.status();
  await reload();
  selDay=todayIdx??Math.max(0,WD.map(d=>d.status).lastIndexOf('open'));
  if(selDay<0)selDay=0;
  renderAll();
  api.subscribe(onChange);
  $('sync').textContent=api.mode==='demo'?'מצב הדגמה':'✦ משותף לכל העשירייה';
  route();
}
async function boot(){
  mountVessel($('vDay'),'a');mountVessel($('vBig'),'b');mountVessel($('vPuzzle'),'c');observeVessels();
  if(api.mode==='demo'){$('demoBar').classList.remove('hide');$('demoTools').classList.remove('hide')}
  try{
    me=await api.init();
    if(!me.member){
      const qs=new URLSearchParams(location.search).get('g');
      const code=qs||localStorage.getItem('kli-join');
      if(!code){showGate();return}
      try{await api.join(code);localStorage.setItem('kli-join',code)}catch(e){showGate(errText(e));return}
    }
    if(location.search)history.replaceState(null,'',location.pathname+location.hash);
    await enter();
  }catch(e){console.error(e);showGate('לא הצלחנו להתחבר: '+errText(e))}
}
boot();
