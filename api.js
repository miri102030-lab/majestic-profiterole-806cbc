/* הכלי המשותף – שכבת הנתונים.
   SupabaseApi: אחסון משותף והרשאות בצד השרת (ראו schema.sql).
   DemoApi: אותן פעולות בדפדפן אחד בלבד, להדגמה לפני שמחברים Supabase. */
'use strict';

function errText(e){return (e&&(e.message||e.error_description||e.msg))||String(e)}

class SupabaseApi{
  constructor(url,key){
    this.mode='supabase';
    this.sb=window.supabase.createClient(url,key,{auth:{persistSession:true,autoRefreshToken:true,storageKey:'kli-auth'}});
  }
  async _r(p){const {data,error}=await p;if(error)throw new Error(errText(error));return data}
  async init(){
    let {data:{session}}=await this.sb.auth.getSession();
    if(!session){
      const {data,error}=await this.sb.auth.signInAnonymously();
      if(error)throw new Error('הכניסה האנונימית נכשלה: '+errText(error));
      session=data.session;
    }
    return this.status();
  }
  async status(){return this._r(this.sb.rpc('my_status'))}
  async join(code){return this._r(this.sb.rpc('join_group',{p_code:code}))}
  async claimAdmin(code){return this._r(this.sb.rpc('claim_admin',{p_code:code}))}
  async loadAll(){
    const [settings,weeks,days,words]=await Promise.all([
      this._r(this.sb.from('settings').select('*').eq('id',1).maybeSingle()),
      this._r(this.sb.from('weeks').select('*').order('n')),
      this._r(this.sb.from('days').select('*').order('day_index')),
      this._r(this.sb.from('words').select('*').order('id'))]);
    return {settings:settings||{next_guidance:[]},weeks,days,words};
  }
  async myPrayer(dayId){const d=await this._r(this.sb.from('prayers').select('text').eq('day_id',dayId).maybeSingle());return d?d.text:null}
  async submitPrayer(dayId,text){return this._r(this.sb.rpc('submit_prayer',{p_day:dayId,p_text:text}))}
  async dayPrayers(dayId){return this._r(this.sb.rpc('day_prayers',{p_day:dayId}))}
  async prayerCounts(weekId){const r=await this._r(this.sb.rpc('prayer_counts',{p_week:weekId}));const m={};for(const x of r)m[x.day_id]=Number(x.n);return m}
  async updateDay(id,patch){return this._r(this.sb.from('days').update(patch).eq('id',id))}
  async updateWeek(id,patch){return this._r(this.sb.from('weeks').update(patch).eq('id',id))}
  async setNextGuidance(arr){return this._r(this.sb.from('settings').update({next_guidance:arr}).eq('id',1))}
  async addWords(rows){if(!rows.length)return [];return this._r(this.sb.from('words').insert(rows).select())}
  async deleteWord(id){return this._r(this.sb.from('words').delete().eq('id',id))}
  async resetWords(){return this._r(this.sb.rpc('reset_words'))}
  async savePuzzle(weekId,puzzle,prayer,done){return this._r(this.sb.rpc('save_puzzle',{p_week:weekId,p_puzzle:puzzle,p_prayer:prayer,p_done:done}))}
  async startNewWeek(){return this._r(this.sb.rpc('start_new_week'))}
  async createCode(kind){return this._r(this.sb.rpc('create_admin_code',{p_kind:kind}))}
  async rotateJoinCode(){return this._r(this.sb.rpc('rotate_join_code'))}
  async memberStats(){return this._r(this.sb.rpc('member_stats'))}
  async stepDown(){return this._r(this.sb.rpc('step_down'))}
  async insertArchivedWeek(w){
    const wk=await this._r(this.sb.from('weeks').insert({n:w.n,status:'archived',started_at:w.started_at||new Date().toISOString(),ended_at:w.ended_at||new Date().toISOString(),final_prayer:w.final_prayer||'',puzzle:{},done:!!w.final_prayer}).select().single());
    const days=await this._r(this.sb.from('days').insert([0,1,2,3,4].map(i=>({week_id:wk.id,day_index:i,status:'closed'}))).select());
    return {week:wk,days};
  }
  subscribe(cb){
    const ch=this.sb.channel('kli-changes');
    for(const t of ['words','days','weeks','settings'])ch.on('postgres_changes',{event:'*',schema:'public',table:t},()=>cb(t));
    ch.subscribe();
    setInterval(()=>cb('poll'),45000);   // safety net if realtime is off
  }
}

/* ---------- demo: one browser, everyone is the admin ---------- */
class DemoApi{
  constructor(){
    this.mode='demo';
    try{this.d=JSON.parse(localStorage.getItem('kli-demo'))}catch{this.d=null}
    if(!this.d){
      this.d={seq:1,settings:{id:1,join_code:'DEMO',next_guidance:[]},weeks:[],days:[],words:[],prayers:[],me:'me',role:'admin'};
      this._newWeek();
    }
  }
  _id(){return this.d.seq++}
  _save(){try{localStorage.setItem('kli-demo',JSON.stringify(this.d))}catch{}this._cb&&setTimeout(()=>this._cb('local'),0)}
  _newWeek(){
    const old=this.d.weeks.find(w=>w.status==='active');
    if(old){old.status='archived';old.ended_at=new Date().toISOString();this.d.days.filter(x=>x.week_id===old.id&&x.status==='open').forEach(x=>x.status='closed')}
    const w={id:this._id(),n:(old?.n||0)+1,status:'active',started_at:new Date().toISOString(),ended_at:null,final_prayer:'',puzzle:{},done:false};
    this.d.weeks.push(w);
    const g=this.d.settings.next_guidance||[];
    for(let i=0;i<5;i++)this.d.days.push({id:this._id(),week_id:w.id,day_index:i,status:'pending',guidance:g[i]||'',opened_at:null,closed_at:null,detected_at:null});
    this.d.settings.next_guidance=[];
    return w.id;
  }
  _admin(){if(this.d.role!=='admin')throw new Error('רק מנהלת')}
  async init(){return this.status()}
  async status(){return {member:true,role:this.d.role,next_admin:false}}
  async join(){return 'member'}
  async claimAdmin(){this.d.role='admin';this._save();return 'admin'}
  async loadAll(){const c=x=>JSON.parse(JSON.stringify(x));return {settings:c(this.d.settings),weeks:c(this.d.weeks),days:c(this.d.days),words:c(this.d.words)}}
  async myPrayer(dayId){return this.d.prayers.find(p=>p.day_id===dayId&&p.user===this.d.me)?.text??null}
  async submitPrayer(dayId,text){
    const day=this.d.days.find(x=>x.id===dayId);if(!day||day.status!=='open')throw new Error('היום הזה סגור לתפילות');
    const p=this.d.prayers.find(p=>p.day_id===dayId&&p.user===this.d.me);
    if(p)p.text=text.trim();else this.d.prayers.push({id:this._id(),day_id:dayId,user:this.d.me,text:text.trim(),created_at:new Date().toISOString()});
    this._save();
  }
  async dayPrayers(dayId){this._admin();return this.d.prayers.filter(p=>p.day_id===dayId).map(p=>({text:p.text,created_at:p.created_at})).sort(()=>Math.random()-.5)}
  async prayerCounts(weekId){const m={};for(const d of this.d.days.filter(x=>x.week_id===weekId))m[d.id]=this.d.prayers.filter(p=>p.day_id===d.id).length;return m}
  async updateDay(id,patch){this._admin();Object.assign(this.d.days.find(x=>x.id===id),patch);this._save()}
  async updateWeek(id,patch){this._admin();Object.assign(this.d.weeks.find(x=>x.id===id),patch);this._save()}
  async setNextGuidance(arr){this._admin();this.d.settings.next_guidance=arr;this._save()}
  async addWords(rows){this._admin();const out=rows.map(r=>({id:this._id(),created_at:new Date().toISOString(),...r}));this.d.words.push(...out);this._save();return out}
  async deleteWord(id){this._admin();this.d.words=this.d.words.filter(w=>w.id!==id);this._save()}
  async resetWords(){this._admin();const wk=this.d.weeks.find(w=>w.status==='active').id;const n=this.d.words.filter(w=>w.week_id===wk).length;this.d.words=this.d.words.filter(w=>w.week_id!==wk);this.d.days.filter(x=>x.week_id===wk).forEach(x=>x.detected_at=null);this._save();return n}
  async savePuzzle(weekId,puzzle,prayer,done){const w=this.d.weeks.find(x=>x.id===weekId);if(!w||(w.status!=='active'&&this.d.role!=='admin'))throw new Error('השבוע הזה כבר בארכיון');if(puzzle)w.puzzle=puzzle;if(prayer!=null)w.final_prayer=prayer;if(done!=null)w.done=done;this._save()}
  async startNewWeek(){this._admin();const id=this._newWeek();this._save();return id}
  async createCode(){this._admin();return 'DEMO-'+Math.random().toString(36).slice(2,6).toUpperCase()+'-0000'}
  async rotateJoinCode(){this._admin();this.d.settings.join_code='DEMO'+Math.random().toString(36).slice(2,6).toUpperCase();this._save();return this.d.settings.join_code}
  async memberStats(){return {members:1,admins:1,next_admin_set:false,join_code:this.d.settings.join_code,pending_codes:0}}
  async stepDown(){throw new Error('אין מנהלת אחרת. קודם מעבירים את הניהול.')}
  async insertArchivedWeek(w){this._admin();const wk={id:this._id(),n:w.n,status:'archived',started_at:w.started_at||new Date().toISOString(),ended_at:w.ended_at||new Date().toISOString(),final_prayer:w.final_prayer||'',puzzle:{},done:!!w.final_prayer};this.d.weeks.push(wk);const days=[0,1,2,3,4].map(i=>({id:this._id(),week_id:wk.id,day_index:i,status:'closed',guidance:''}));this.d.days.push(...days);this._save();return {week:wk,days}}
  subscribe(cb){this._cb=cb;addEventListener('storage',e=>{if(e.key==='kli-demo'){try{this.d=JSON.parse(e.newValue)}catch{}cb('storage')}})}
  demoPrayers(){
    const day=this.d.days.find(x=>x.status==='open'&&this.d.weeks.find(w=>w.id===x.week_id&&w.status==='active'));
    if(!day)throw new Error('קודם פותחים יום');
    const S=['אני מבקשת שנהיה בלב אחד ושהאהבה בינינו תגדל','שנזכה לחיבור אמיתי ולאהבה שמאירה לכולן','בורא עולם, תן לנו כוח להתחבר בלב אחד','שהשמחה והאהבה ימלאו את העשירייה שלנו','אני מתפללת על אחדות ועל נתינה בלי גבולות','שנרגיש שאנחנו לב אחד ושהחיבור שלנו יאיר','תן לנו אמונה ושמחה, ושנאהב זו את זו'];
    S.forEach((t,i)=>this.d.prayers.push({id:this._id(),day_id:day.id,user:'demo'+i+'-'+day.id,text:t,created_at:new Date().toISOString()}));
    this._save();return S.length;
  }
}

function makeApi(){
  const c=window.KLI_CONFIG||{};
  if(c.SUPABASE_URL&&c.SUPABASE_ANON_KEY&&window.supabase)return new SupabaseApi(c.SUPABASE_URL,c.SUPABASE_ANON_KEY);
  return new DemoApi();
}
