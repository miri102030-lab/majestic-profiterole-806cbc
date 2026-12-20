/* הכלי המשותף – ציור הכלי, סידור המילים בתוכו, ניצוצות, וזיהוי מילים זהות */
'use strict';
let VW=[];            // the words shown in the vessel right now
const fresh=new Set(); // ids of words that just arrived (animate them)
const FULL=40;
/* ---------- vessel ---------- */
function hash(s){let h=2166136261;for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619);return h>>>0}
/* Ornate golden flask on a carved stone pedestal, viewBox 300x420.
   Glass window: ellipse (150,262) rx76 ry70. Back layer holds the gold body,
   pedestal and the dark glass with its rising light; words sit above it,
   clipped to the window; the front layer adds glass sheen, frame and ornament. */
const VASE='M116 112Q150 100 184 112L180 124Q168 128 166 140L166 170C166 182 250 196 250 266C250 326 206 346 182 350L190 360L110 360L118 350C94 346 50 326 50 266C50 196 134 182 134 170L134 140Q132 128 120 124Z';
const WIN={cx:150,cy:262,rx:76,ry:70};
const STREAMS=[
 ['M150 106C136 76 80 74 66 40C52 6 86 -26 126 -20C164 -14 174 18 150 30','#b48cff','#58d0ff',7,'#efe4ff'],
 ['M150 106C166 76 222 72 236 40C250 8 218 -24 178 -16C144 -9 142 20 166 26','#ffd77a','#c49bff',6,'#fff4cf'],
 ['M150 106C146 80 112 56 124 22C136 -12 190 -18 212 6C230 26 214 50 192 46','#7fd8ff','#ffffff',4,'#e4f8ff'],
 ['M150 106C156 86 190 76 186 50C182 26 150 20 134 34','#e6d0ff','#ffd77a',3,'#fffaf0'],
 ['M150 106C142 90 108 92 100 70C94 52 112 40 124 50','#ff9fe0','#b48cff',3,'#ffe8f7']];
function vesselSVG(k){return `<svg class="back" viewBox="0 0 300 420" aria-hidden="true"><defs>
<linearGradient id="gd${k}" x1="0" x2="1"><stop offset="0" stop-color="#5a3608"/><stop offset=".14" stop-color="#a8721f"/><stop offset=".34" stop-color="#f3cf6e"/><stop offset=".46" stop-color="#fff2bf"/><stop offset=".6" stop-color="#e6b24a"/><stop offset=".84" stop-color="#8c5a14"/><stop offset="1" stop-color="#4a2c05"/></linearGradient>
<linearGradient id="gv${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".18"/><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#1a0d00" stop-opacity=".5"/></linearGradient>
<radialGradient id="gl${k}" cx=".5" cy=".62" r=".6"><stop offset="0" stop-color="#8f6cff"/><stop offset=".45" stop-color="#3b23a0"/><stop offset="1" stop-color="#120a3a"/></radialGradient>
<linearGradient id="lt${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b9a0ff" stop-opacity="0"/><stop offset=".15" stop-color="#c8b2ff" stop-opacity=".55"/><stop offset=".6" stop-color="#ffe3a0" stop-opacity=".75"/><stop offset="1" stop-color="#fff6d8"/></linearGradient>
<linearGradient id="sf${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4e6e"/><stop offset="1" stop-color="#262940"/></linearGradient>
<linearGradient id="sd${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c2f48"/><stop offset="1" stop-color="#14152a"/></linearGradient>
<clipPath id="wc${k}"><ellipse cx="150" cy="262" rx="76" ry="70"/></clipPath>
${STREAMS.map((d,i)=>`<linearGradient id="st${k}${i}" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${d[1]}"/><stop offset=".6" stop-color="${d[2]}" stop-opacity=".95"/><stop offset="1" stop-color="${d[2]}" stop-opacity=".45"/></linearGradient>`).join('')}
<filter id="bl${k}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="5"/></filter><filter id="bb${k}" x="-80%" y="-80%" width="260%" height="260%"><feGaussianBlur stdDeviation="11"/></filter>
<filter id="bs${k}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation=".8"/></filter></defs>
<g class="streams">${STREAMS.map((d,i)=>`<path class="sbloom" d="${d[0]}" fill="none" stroke="${d[1]}" stroke-linecap="round" filter="url(#bb${k})"/><path class="sglow" d="${d[0]}" fill="none" stroke="url(#st${k}${i})" stroke-width="${d[3]*3.4}" stroke-linecap="round" filter="url(#bl${k})"/><path class="score" d="${d[0]}" fill="none" stroke="url(#st${k}${i})" stroke-width="${d[3]}" stroke-linecap="round"/><path class="shot" d="${d[0]}" fill="none" stroke="${d[4]}" stroke-width="${d[3]*.8}" stroke-linecap="round"/><path class="flow" d="${d[0]}" fill="none" stroke="#fff" stroke-width="${Math.max(1.4,d[3]*.4)}" stroke-linecap="round" filter="url(#bs${k})" style="--t:${4+i*1.2}s"/>`).join('')}</g>
<path d="M20 372Q150 346 280 372L276 392Q150 414 24 392Z" fill="url(#sf${k})"/>
<path d="M24 392Q150 414 276 392L286 420L14 420Z" fill="url(#sd${k})"/>
<path d="M20 372Q150 346 280 372" fill="none" stroke="#7d84b0" stroke-opacity=".5" stroke-width="1.2"/>
<path d="M70 366l8 6l-4 6M214 362l-6 7l7 5M120 380l10 3" fill="none" stroke="#14152a" stroke-opacity=".7" stroke-width="1.2"/>
<g fill="none" stroke="#0b0c1c" stroke-width="2.2" stroke-linecap="round" opacity=".8"><path d="M46 400v12M46 404l6-4M46 408l6 4"/><path d="M84 402l5 10l5-10M84 407h10"/><path d="M200 401v11M200 401h7v5h-7M212 412"/><path d="M240 400l6 6l-6 6M252 400v12"/><path d="M128 404h10M133 404v9"/></g>
<g fill="none" stroke="#8a90c8" stroke-width="1" opacity=".25"><path d="M46 399v12M84 401l5 10l5-10M200 400v11M240 399l6 6l-6 6"/></g>
<ellipse class="glowin" cx="150" cy="360" rx="90" ry="12" fill="#9b7bff" opacity=".45" filter="url(#bl${k})"/>
<g class="vbody"><path d="${VASE}" fill="url(#gd${k})"/>
<path d="${VASE}" fill="url(#gv${k})"/>
<ellipse cx="150" cy="262" rx="86" ry="80" fill="#4a2c05" opacity=".55"/></g>
<g clip-path="url(#wc${k})">
<ellipse cx="150" cy="262" rx="76" ry="70" fill="url(#gl${k})"/>
<ellipse class="glowin" cx="150" cy="292" rx="52" ry="34" fill="#a98bff" opacity=".55" filter="url(#bl${k})"/>
<rect class="lvl" x="60" y="332" width="180" height="200" fill="url(#lt${k})" opacity=".7"/>
<ellipse class="flash" cx="150" cy="262" rx="76" ry="70" fill="#f1e6ff"/>
</g></svg>
<svg class="front" viewBox="0 0 300 420" aria-hidden="true"><defs>
<linearGradient id="fr${k}" x1="0" x2="1"><stop offset="0" stop-color="#7a4d10"/><stop offset=".3" stop-color="#ffe49a"/><stop offset=".5" stop-color="#fff8dc"/><stop offset=".7" stop-color="#e2ad48"/><stop offset="1" stop-color="#6e450c"/></linearGradient>
<linearGradient id="gs${k}" x1="0" y1="0" x2=".6" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".38"/><stop offset=".35" stop-color="#fff" stop-opacity=".06"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<radialGradient id="gm${k}" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#f4ecff"/><stop offset=".3" stop-color="#a780ff"/><stop offset="1" stop-color="#3a1d8a"/></radialGradient>
<filter id="ff${k}" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="3"/></filter></defs>
<ellipse cx="150" cy="262" rx="76" ry="70" fill="url(#gs${k})"/>
<path d="M92 230C100 206 120 196 140 194" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="5" stroke-linecap="round" filter="url(#ff${k})"/>
<ellipse cx="150" cy="262" rx="78" ry="72" fill="none" stroke="url(#fr${k})" stroke-width="7"/>
<ellipse cx="150" cy="262" rx="84" ry="78" fill="none" stroke="#f6d27a" stroke-opacity=".7" stroke-width="1.4" stroke-dasharray="2 5"/>
${Array.from({length:12},(_,i)=>{const a=i/12*Math.PI*2;return `<circle cx="${(150+Math.cos(a)*82).toFixed(1)}" cy="${(262+Math.sin(a)*76).toFixed(1)}" r="2.6" fill="#fff0b8" stroke="#8a5a14" stroke-width=".8"/>`}).join('')}
<g fill="none" stroke="#ffe6a0" stroke-width="2" stroke-linecap="round" opacity=".9">
<path d="M104 202c-14 4-20 18-10 26c8 6 18-2 12-9c-4-4-9 0-7 3"/><path d="M196 202c14 4 20 18 10 26c-8 6-18-2-12-9c4-4 9 0 7 3"/>
<path d="M78 318c4 14 20 24 36 22c10-2 10-14 2-15c-6 0-7 7-3 8"/><path d="M222 318c-4 14-20 24-36 22c-10-2-10-14-2-15c6 0 7 7 3 8"/>
<path d="M66 246c-8 10-8 24 0 32"/><path d="M234 246c8 10 8 24 0 32"/></g>
<path d="M120 348Q150 356 180 348" fill="none" stroke="url(#fr${k})" stroke-width="5"/>
<path d="M134 140H166M134 168H166" stroke="url(#fr${k})" stroke-width="5"/>
<path d="M118 114Q150 104 182 114" fill="none" stroke="#fff6d8" stroke-width="2.5" stroke-linecap="round"/>
<path d="M140 130Q138 150 140 168" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/>
<g class="gem"><path d="M150 143L160 154L150 165L140 154Z" fill="url(#gm${k})" stroke="#ffe6a0" stroke-width="1.6"/><path d="M146 149L150 145L152 151Z" fill="#fff" opacity=".8"/></g>
<circle cx="150" cy="190" r="5" fill="url(#gm${k})" stroke="#ffe6a0" stroke-width="1.2"/>
<circle cx="150" cy="334" r="5" fill="url(#gm${k})" stroke="#ffe6a0" stroke-width="1.2"/>
<circle cx="72" cy="262" r="4.5" fill="url(#gm${k})" stroke="#ffe6a0" stroke-width="1.2"/>
<circle cx="228" cy="262" r="4.5" fill="url(#gm${k})" stroke="#ffe6a0" stroke-width="1.2"/>
<path d="M64 250C60 290 84 330 120 344" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="4" stroke-linecap="round" filter="url(#ff${k})"/>
<ellipse class="burst" cx="150" cy="108" rx="34" ry="9" fill="none" stroke="#f1e6ff" stroke-width="4" filter="url(#ff${k})"/>
</svg>`}
const vessels=[];
function mountVessel(host,k){
  const tw=Array.from({length:34},(_,i)=>{const h=hash('s'+i+k),st=i%6===0;return `<i class="tw${st?' st':''}" style="left:${h%97}%;top:${(h>>>8)%92}%;--s:${st?1.6:1+(h%3)*.6}px;--t:${2+(h%40)/10}s;--d:-${(h>>>4)%30/10}s;--c:${['#cdbbff','#9fd8ff','#ffe6a0','#ffffff'][h%4]}"></i>`}).join('');
  host.innerHTML=`<div class="stage">${tw}<div class="vessel"><div class="aura"></div><div class="crown"></div><div class="vglow"></div>${vesselSVG(k)}<div class="words"></div><div class="wsparks"></div>${Array.from({length:6},(_,i)=>`<i class="spark" style="left:${44+((i*7)%12)}%;top:${24+((i*5)%4)}%;--x:${((i*29)%90)-45}px;--d:${(i*0.5).toFixed(2)}s;--t:${3.5+i%4}s"></i>`).join('')}</div></div>`;
  vessels.push(host.querySelector('.vessel'));
}
let lastCount=-1;
function drawVessels(){
  const n=VW.length,f=Math.min(n/FULL,1);
  const y=338-f*150;           // light rises inside the glass window
  const pinged=lastCount>=0&&fresh.size>0;lastCount=n;
  for(const v of vessels){
    v.style.setProperty('--f',f.toFixed(3));
    v.style.setProperty('--g',Math.sqrt(f).toFixed(3));   // brightness grows quickly with the first words
    v.querySelectorAll('.lvl').forEach(r=>r.setAttribute('y',y));
    if(pinged){v.classList.remove('ping');void v.offsetWidth;v.classList.add('ping')}
    if(!v.clientWidth)continue;          // hidden view: laid out when it is shown
    const W=v.clientWidth,H=W*420/300,k=W/300;
    const box=v.querySelector('.words');
    const keep=new Set(VW.map(w=>w.id));
    box.querySelectorAll('.w').forEach(e=>{if(!keep.has(e.dataset.id))e.remove()});
    const pos=layout(W,H,k);
    syncSparks(v,pos,W,H,k);
    VW.forEach((w,i)=>{
      let e=box.querySelector(`.w[data-id="${CSS.escape(w.id)}"]`);
      const h=hash(w.id),p=pos.at[i];
      if(!e){e=document.createElement('span');e.className='w';e.dataset.id=w.id;box.appendChild(e);
        e.style.setProperty('--r',((h%15)-7)+'deg');e.style.setProperty('--d',-(h%70)/10+'s');
        if(fresh.has(w.id)){e.classList.add('new');e.style.setProperty('--dy',Math.round(190*k-p.y)+'px')}}
      if(e.textContent!==w.text)e.textContent=w.text;
      e.style.right=(100-p.x/W*100)+'%';e.style.top=(p.y/H*100)+'%';
      e.style.fontSize=pos.fs+'px';
    });
  }
}
/* Each word sends up its own light: a main spark (star, glowing orb, halo ring)
   plus a speck of glitter. Both are born on the word itself and drift up
   through the glass and out of the flask's mouth. */
const SPARKC=['#ffd36b','#ffc04a','#ffe9a8','#fff3cf','#ffb648','#d9c6ff'];
const KINDS=['star','bokeh','ring','bokeh','star','dot'];
function syncSparks(v,pos,W,H,k){
  const box=v.querySelector('.wsparks'),list=VW.slice(-60),off=VW.length-list.length,keep=new Set();
  list.forEach((w,j)=>{
    const p=pos.at[j+off];if(!p)return;
    for(const part of [0,1]){
      const key=w.id+':'+part;keep.add(key);
      let e=box.querySelector(`.ws[data-k="${CSS.escape(key)}"]`);
      const h=hash(part+'sp'+w.id);
      if(!e){
        e=document.createElement('i');e.dataset.k=key;
        const kind=part?'dot':KINDS[h%KINDS.length], isNew=fresh.has(w.id)&&!part;
        e.className='ws '+(isNew?'star nova':kind);
        const sz=isNew?14:kind==='star'?7+(h>>>4)%6:kind==='bokeh'?6+(h>>>4)%9:kind==='ring'?8+(h>>>4)%7:2+(h>>>4)%2;
        e.style.setProperty('--s',sz+'px');
        e.style.setProperty('--c',SPARKC[(h>>>7)%SPARKC.length]);
        e.style.setProperty('--o',(kind==='bokeh'?.55+((h>>>9)%40)/100:kind==='ring'?.7:1).toFixed(2));
        e.style.setProperty('--t',(isNew?11:9+((h>>>11)%70)/10).toFixed(1)+'s');
        e.style.setProperty('--w',(((h>>>14)%2?1:-1)*(8+(h>>>15)%14))+'px');
        e.style.setProperty('--d',isNew?'0s':(-((h>>>13)%150)/10-part*5).toFixed(1)+'s');
        e.style.setProperty('--rot',((h>>>5)%90-45)+'deg');
        box.appendChild(e);
      }
      // rise from the word, drifting toward the mouth and out above it
      const jx=((h>>>2)%40-20)*k*(part?1.6:1);
      const sx=p.x+((h>>>3)%Math.max(1,Math.round(pos.fs*2)))-pos.fs;
      e.style.left=sx+'px';e.style.top=(p.y-pos.fs*.2)+'px';
      e.style.setProperty('--x',Math.round(W/2-sx+jx)+'px');
      e.style.setProperty('--rise',-Math.round(p.y-(40+(h>>>8)%60)*k)+'px');
    }
  });
  box.querySelectorAll('.ws').forEach(e=>{if(!keep.has(e.dataset.k))e.remove()});
}
/* Pack the words in rows inside the glass window, settling from the bottom up. */
/* Measure with the page's own font (cached per text at 100px, scaled). */
const mw=new Map();let mspan=null;
function measure(t){
  if(mw.has(t))return mw.get(t);
  if(!mspan){mspan=document.createElement('span');mspan.style.cssText='position:fixed;visibility:hidden;pointer-events:none;white-space:nowrap;font:500 100px "Frank Ruhl Libre",serif;left:0;top:0';document.body.appendChild(mspan)}
  mspan.textContent=t;const w=mspan.getBoundingClientRect().width;mw.set(t,w);return w;
}
document.fonts?.ready.then(()=>{mw.clear();drawVessels()});
function layout(W,H,k){
  const n=VW.length;
  // font shrinks steadily as the flask fills: ~19px for the first words, ~8px near 40
  let fs=Math.max(10,Math.max(7,19-Math.max(0,n-4)*.32)*k);
  for(;;fs-=.5){
    const gap=fs*.42,rows=[];
    for(let yv=WIN.cy+WIN.ry-12;yv>WIN.cy-WIN.ry+8;yv-=fs*1.1/k){      // rows may touch a little
      const half=WIN.rx*Math.sqrt(Math.max(0,1-((yv-WIN.cy)/WIN.ry)**2))*.92;
      if(half>10)rows.push({y:yv*k,w:2*half*k,items:[],used:0});
    }
    let r=0,ok=true;const at=[];
    for(const w of VW){
      const ww=measure(w.text)*fs/100*.95;                          // allow slight overlap
      while(r<rows.length&&rows[r].used+(rows[r].items.length?gap:0)+ww>rows[r].w){if(!rows[r].items.length&&ww>rows[r].w)break;r++}
      if(r>=rows.length){ok=false;break}
      const row=rows[r];row.used+=(row.items.length?gap:0)+ww;row.items.push({ww,i:at.length});at.push(null);
    }
    if(ok||fs<=8){
      for(const row of rows){let x=W/2+row.used/2;
        row.items.forEach((it,j)=>{const h=hash(VW[it.i]?.id||'');x-=(j?gap:0);
          at[it.i]={x:x-it.ww/2+(((h>>>4)%11)-5)*fs*.05,y:row.y+(((h>>>9)%11)-5)*fs*.05};x-=it.ww});}
      for(let i=0;i<VW.length;i++)if(!at[i])at[i]={x:W/2,y:WIN.cy*k};
      return {fs:+fs.toFixed(1),at};
    }
  }
}
const vro=new ResizeObserver(()=>{clearTimeout(drawVessels.t);drawVessels.t=setTimeout(drawVessels,120)});
const observeVessels=()=>vessels.forEach(v=>vro.observe(v));
document.fonts?.ready.then(()=>drawVessels());


/* ---------- duplicate check (Hebrew-aware) ----------
   The same word may enter the vessel only once, in any form: with or without
   ו/ה/ב/ל/כ/מ/ש in front, plural or feminine endings, possessive endings,
   niqqud, final letters. A word already inside a phrase counts too. */
const STOP=new Set(['של','את','עם','על','אל','כי','גם','כל','זה','זו','אשר','או','לא','יש','הוא','היא','אנו']);
const FINAL={'ך':'כ','ם':'מ','ן':'נ','ף':'פ','ץ':'צ'};
const PRE=['ו','ה','ב','ל','כ','מ','ש'];
const SUF=['ייכ','יות','ימ','ות','תי','נו','כמ','כנ','המ','הנ','יכ','יו','ה','ת','י','כ'];   // written with regular (non-final) letters
function clean(t){return t.replace(/[\u0591-\u05C7]/g,'').replace(/[ךםןףץ]/g,c=>FINAL[c]).replace(/[^\u05D0-\u05EAa-zA-Z0-9]+/g,' ').trim().toLowerCase()}
function variants(w){
  const bases=new Set([w]);
  // prefixes: conjunction/article/prepositions (up to two), and verb prefixes (infinitive, hitpael)
  for(let i=0,b=w;i<2&&b.length>2&&PRE.includes(b[0]);i++){b=b.slice(1);bases.add(b)}
  for(const b of [...bases])for(const p of ['להת','הת','מת','נת','ית','תת','את','לה','ל'])if(b.startsWith(p)&&b.length-p.length>=2)bases.add(b.slice(p.length));
  for(const b of [...bases])if(b.length>=4&&'אינת'.includes(b[0]))bases.add(b.slice(1));   // future tense: נאהב, יאהב
  const out=new Set();
  for(const b of bases){out.add(b);for(const x of SUF)if(b.endsWith(x)&&b.length-x.length>=2){const c=b.slice(0,-x.length);out.add(c);for(const y of SUF)if(c.endsWith(y)&&c.length-y.length>=2)out.add(c.slice(0,-y.length))}}
  // skeleton without the vowel letters ו/י inside the word: לאהוב → אהב, אוהבת → אהב
  for(const c of [...out]){const k=c[0]+c.slice(1).replace(/[וי]/g,'');if(k.length>=2)out.add(k)}
  return out;
}
function tokens(t){return clean(t).split(' ').filter(x=>x&&!STOP.has(x))}
function sameWord(a,b){
  if(a===b)return true;
  const va=variants(a),vb=variants(b);
  for(const x of va)if(vb.has(x)&&(x===a||x===b||(x.length>=3&&!'וי'.includes(x[0]))||(x.length===2&&a.length<=3&&b.length<=3&&a.endsWith(x)&&b.endsWith(x))))return true;
  return false;
}
function findDup(text,list,exceptId){
  const mine=tokens(text);if(!mine.length)return null;
  for(const w of list){
    if(w.id===exceptId)continue;
    const theirs=tokens(w.text);
    for(const a of mine)for(const b of theirs)if(sameWord(a,b))return w;
  }
  return null;
}
