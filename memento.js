/* מזכרת: אנימציה של הכלי – מתחיל ריק, המילים נכנסות בהדרגה, הכלי מתמלא באור,
   ובסוף מופיעה התפילה המשותפת. מייצאת GIF (gifenc) ווידאו (MP4 או WebM, לפי הדפדפן). */
import {GIFEncoder,quantize,applyPalette} from './vendor/gifenc.esm.js';

const S=720;                         // canvas size
const VH=590,VWd=VH*300/420,VX=(S-VWd)/2,VY=112,K=VWd/300;   // vessel box on the canvas
const LEVELS=11;

/* resolve the page's CSS variables so the SVG can be drawn as a standalone image */
function svgAt(f){
  const g=Math.sqrt(f);
  const both=vesselSVG('m');
  const i=both.indexOf('<svg class="front"');
  const fix=(s,extra)=>s.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="'+Math.round(VWd*2)+'" height="'+Math.round(VH*2)+'" ')
    .replaceAll('var(--g)',g.toFixed(3)).replaceAll('var(--f)',f.toFixed(3))
    .replace('</defs>','</defs><style>'+extra+'</style>');
  const back=fix(both.slice(0,i),
    `.sglow{opacity:${.2+g*.8}}.score{opacity:${.5+g*.5}}.flow{opacity:${.3+g*.7};stroke-dasharray:30 42}`+
    `.sbloom{stroke-width:${5+g*13}px;opacity:${g*.55}}.shot{opacity:${g*.75}}.streams{opacity:${.45+g*.55}}`+
    `.vbody{filter:brightness(${.78+g*.75}) saturate(${.95+g*.35})}.flash,.burst{opacity:0}`)
    .replace(/class="lvl" x="60" y="332"/,`class="lvl" x="60" y="${(338-f*150).toFixed(1)}"`);
  const front=fix(both.slice(i),`.burst{opacity:0}`);
  return [back,front];
}
function loadImg(svg){return new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(im);im.onerror=()=>rej(new Error('ציור הכלי נכשל'));im.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)})}

function rnd(seed){let s=seed>>>0;return()=>((s=Math.imul(s^s>>>15,2246822507)+0x9e3779b9>>>0)/4294967296)}
function wrap(ctx,text,maxW){
  const out=[];for(const para of text.split('\n')){let line='';for(const w of para.split(/\s+/)){const t=line?line+' '+w:w;if(ctx.measureText(t).width>maxW&&line){out.push(line);line=w}else line=t}out.push(line)}
  return out;
}

async function build({words,prayer,title}){
  await document.fonts?.load('500 30px "Frank Ruhl Libre"').catch(()=>{});
  const imgs=[];
  for(let l=0;l<LEVELS;l++)imgs.push(await Promise.all(svgAt(l/(LEVELS-1)).map(loadImg)));
  const n=words.length,step=Math.min(.45,9/n),tIn=1.2,tFull=tIn+n*step,tHold=tFull+1.6,tEnd=tHold+(prayer?5.5:3.2);
  // word positions at every count (layout depends on how many words are inside)
  const prevVW=VW;
  const pos=[];for(let c=0;c<=n;c++){VW=words.slice(0,c);pos.push(layout(VWd,VH,K))}
  VW=prevVW;
  const r=rnd(7);const stars=Array.from({length:70},()=>[r()*S,r()*S*.85,r()*1.4+.3,r()*6]);
  const sparks=words.map((w,i)=>{const h=hash(w.id);return{h,c:['#ffd36b','#ffe9a8','#fff3cf','#d9c6ff','#ffb648'][h%5],s:2+h%4,p:3+(h>>>4)%30/10,ph:(h>>>8)%100/100}});
  function draw(ctx,t){
    const c=Math.max(0,Math.min(n,Math.floor((t-tIn)/step)+1));
    const f=Math.min(c/FULL,1),g=Math.sqrt(f);
    // background
    let gr=ctx.createRadialGradient(S/2,S*.42,0,S/2,S*.42,S*.75);gr.addColorStop(0,'#090720');gr.addColorStop(.6,'#03020a');gr.addColorStop(1,'#000');
    ctx.fillStyle=gr;ctx.fillRect(0,0,S,S);
    for(const [x,y,s,p] of stars){ctx.globalAlpha=.25+.6*(.5+.5*Math.sin(t*1.7+p));ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(x,y,s,0,7);ctx.fill()}
    ctx.globalAlpha=1;
    ctx.fillStyle='#14152a';ctx.fillRect(0,S-44,S,44);
    // glows
    const glow=(x,y,rad,col,a)=>{const q=ctx.createRadialGradient(x,y,0,x,y,rad);q.addColorStop(0,col.replace('A',a));q.addColorStop(1,col.replace('A',0));ctx.fillStyle=q;ctx.fillRect(x-rad,y-rad,rad*2,rad*2)};
    glow(S/2,VY+VH*.56,VWd*.62,'rgba(150,110,255,A)',.16+g*.4);
    glow(S/2,VY+VH*.6,VWd*.5,'rgba(255,210,120,A)',.08+g*.6);
    glow(S/2,VY+VH*.13,VWd*.55,'rgba(255,248,230,A)',.05+g*.55);
    // vessel back
    const im=imgs[Math.round(f*(LEVELS-1))];
    ctx.drawImage(im[0],VX,VY,VWd,VH);
    // words, clipped to the glass window
    const P=pos[c];
    ctx.save();ctx.beginPath();ctx.ellipse(VX+150*K,VY+262*K,76*K,70*K,0,0,7);ctx.clip();
    ctx.direction='rtl';ctx.textAlign='center';ctx.textBaseline='middle';
    for(let i=0;i<c;i++){
      const p=P.at[i];if(!p)continue;const h=hash(words[i].id);
      const born=tIn+i*step,a=Math.min(1,(t-born)/.7),e=1-Math.pow(1-a,3);
      const y=VY+(120*K)*(1-e)+p.y*e,x=VX+p.x;
      ctx.save();ctx.translate(x,y);ctx.rotate(((h%15)-7)*Math.PI/180);ctx.globalAlpha=Math.min(1,a*1.4);
      ctx.font=`500 ${P.fs}px "Frank Ruhl Libre", serif`;
      ctx.shadowColor='rgba(190,160,255,.95)';ctx.shadowBlur=12;ctx.fillStyle='#fffaf0';ctx.fillText(words[i].text,0,0);
      ctx.shadowColor='rgba(255,200,110,.6)';ctx.shadowBlur=22;ctx.fillText(words[i].text,0,0);
      ctx.restore();
    }
    ctx.restore();
    // vessel front (brightens with the light)
    ctx.filter=`brightness(${.85+g*.5})`;ctx.drawImage(im[1],VX,VY,VWd,VH);ctx.filter='none';
    // sparks rising from each word that is inside
    for(let i=0;i<c;i++){
      const p=P.at[i];if(!p)continue;const sp=sparks[i];const life=((t-tIn-i*step)/sp.p+sp.ph)%1;if(t-tIn-i*step<0)continue;
      const sx=VX+p.x+Math.sin(life*6+sp.h)*10,sy=VY+p.y-life*(p.y+30);
      ctx.globalAlpha=Math.sin(Math.PI*life)*.95;
      const q=ctx.createRadialGradient(sx,sy,0,sx,sy,sp.s*3);q.addColorStop(0,'#fff');q.addColorStop(.35,sp.c);q.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=q;ctx.beginPath();ctx.arc(sx,sy,sp.s*3,0,7);ctx.fill();
    }
    ctx.globalAlpha=1;
    // title
    ctx.direction='rtl';ctx.textAlign='center';ctx.textBaseline='alphabetic';
    ctx.font='500 30px "Frank Ruhl Libre", serif';ctx.fillStyle='rgba(233,215,255,.9)';ctx.fillText('הכלי המשותף · '+title,S/2,50);
    // final prayer
    if(t>tHold){
      const a=Math.min(1,(t-tHold)/1.2);
      ctx.fillStyle=`rgba(5,3,16,${.72*a})`;ctx.fillRect(0,0,S,S);
      ctx.globalAlpha=a;ctx.fillStyle='#ffe7a6';ctx.font='500 36px "Frank Ruhl Libre", serif';
      ctx.fillText(prayer?'התפילה המשותפת שלנו':'הכלי שלנו',S/2,S*.2);
      if(prayer){
        let fs=30,lines;
        for(;fs>=16;fs-=2){ctx.font=`500 ${fs}px "Frank Ruhl Libre", serif`;lines=wrap(ctx,prayer,S*.8);if(lines.length*fs*1.55<S*.62)break}
        ctx.fillStyle='#fffaf0';ctx.shadowColor='rgba(255,200,110,.6)';ctx.shadowBlur=14;
        const y0=S*.52-(lines.length-1)*fs*1.55/2;
        lines.forEach((l,j)=>ctx.fillText(l,S/2,y0+j*fs*1.55));
        ctx.shadowBlur=0;
      }else{ctx.font='500 26px "Frank Ruhl Libre", serif';ctx.fillStyle='#fffaf0';ctx.fillText(`${n} מילים של רצון משותף`,S/2,S*.5)}
      ctx.globalAlpha=1;
    }
  }
  return {draw,duration:tEnd};
}

function pickVideoType(){
  if(!window.MediaRecorder)return null;
  for(const [t,ext] of [['video/mp4;codecs=avc1','mp4'],['video/mp4','mp4'],['video/webm;codecs=vp9','webm'],['video/webm','webm']])
    if(MediaRecorder.isTypeSupported(t))return {type:t,ext};
  return null;
}

async function recordVideo(canvas,anim,note){
  const vt=pickVideoType();const ctx=canvas.getContext('2d');
  if(!vt||!canvas.captureStream){note('מנגנון הווידאו לא זמין בדפדפן הזה. ה-GIF עדיין נוצר.');return null}
  const stream=canvas.captureStream(30),rec=new MediaRecorder(stream,{mimeType:vt.type,videoBitsPerSecond:5e6}),chunks=[];
  rec.ondataavailable=e=>e.data.size&&chunks.push(e.data);
  const done=new Promise(r=>rec.onstop=r);
  rec.start(250);
  const t0=performance.now();
  await new Promise(res=>{const tick=()=>{const t=(performance.now()-t0)/1000;anim.draw(ctx,Math.min(t,anim.duration));note(`מקליטה וידאו… ${Math.round(Math.min(t/anim.duration,1)*100)}%`);t<anim.duration+.3?requestAnimationFrame(tick):res()};tick()});
  rec.stop();await done;
  return {blob:new Blob(chunks,{type:vt.type.split(';')[0]}),ext:vt.ext};
}

async function makeGif(anim,note){
  const G=480,fps=15,c=document.createElement('canvas');c.width=c.height=S;const ctx=c.getContext('2d');
  const small=document.createElement('canvas');small.width=small.height=G;const sctx=small.getContext('2d',{willReadFrequently:true});
  const gif=GIFEncoder();const total=Math.ceil(anim.duration*fps);
  for(let i=0;i<=total;i++){
    anim.draw(ctx,i/fps);sctx.drawImage(c,0,0,G,G);
    const {data}=sctx.getImageData(0,0,G,G);
    const pal=quantize(data,256,{format:'rgb565'});const idx=applyPalette(data,pal,'rgb565');
    gif.writeFrame(idx,G,G,{palette:pal,delay:i===total?4000:Math.round(1000/fps)});
    if(i%10===0){note(`יוצרת GIF… ${Math.round(i/total*100)}%`);await new Promise(r=>setTimeout(r,0))}
  }
  gif.finish();
  return new Blob([gif.bytes()],{type:'image/gif'});
}

window.kliMemento={
  async make({canvas,words,prayer,title,note,out}){
    note('מכינה את הכלי…');
    const anim=await build({words,prayer,title});
    const vid=await recordVideo(canvas,anim,note);
    const gif=await makeGif(anim,note);
    const name='הכלי המשותף '+title;
    const btn=(label,blob,file)=>{const b=document.createElement('button');b.className='gold';b.textContent=label+` (${(blob.size/1048576).toFixed(1)}MB)`;b.onclick=()=>window.kliDownload(file,blob);out.appendChild(b)};
    btn('הורדת GIF',gif,name+'.gif');
    if(vid)btn(vid.ext==='mp4'?'הורדת MP4':'הורדת וידאו WebM',vid.blob,name+'.'+vid.ext);
    note(vid?(vid.ext==='mp4'?'מוכן! אפשר להוריד GIF ו-MP4.':'מוכן! הדפדפן הזה יוצר וידאו בפורמט WebM (נפתח בכל דפדפן ובוואטסאפ דסקטופ). ב-Safari או ב-Chrome חדש נוצר MP4.'):'מוכן! אפשר להוריד GIF.');
    window.kliMemento.last={gif,vid};
    anim.draw(canvas.getContext('2d'),anim.duration);
  }
};
