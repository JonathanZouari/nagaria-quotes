{
const $=i=>document.getElementById(i);
const QS=PARTS.flatMap(p=>p[2]).map((q,i)=>({...q,id:'q'+(i+1),n:i+1}));
const picked=k=>k.o.find((_,j)=>$(k.id+'-'+j).checked);
/* The choices so far; an open question shows its recommended option. */
const chosen=()=>Object.fromEntries(QS.map(k=>[k.k,picked(k)?.[0]??k.rec]));
let n=0;
$('questions').innerHTML=PARTS.map(([t,lead,qs])=>`<section><h2>${t}</h2><p class="lead">${lead}</p>`+qs.map(()=>{const k=QS[n++];return `
<fieldset id="${k.id}"><legend>${n}. ${k.q}</legend><p class="why">${k.w}</p>
<div class="cards">${k.o.map(([v,name,what,pro,con],j)=>`<label class="card"><span class="vis" id="${k.id}-v${j}"></span><span class="txt">
<span class="name"><input type="radio" name="${k.id}" id="${k.id}-${j}" data-q="${k.id}">${name}</span>${v===k.rec?'<span class="rec">ההמלצה שלי</span>':''}
<span>${what}</span><span><b>יתרון:</b> ${pro}</span><span><b>חיסרון:</b> ${con}</span></span></label>`).join('')}</div>
<div class="say"><textarea id="${k.id}-t" data-q="${k.id}" aria-label="תשובה חופשית לשאלה ${n}" placeholder="שילוב, רעיון אחר או פרטים"></textarea>
<button class="mic" type="button" data-mic="${k.id}" aria-pressed="false" aria-label="הקלטת תשובה לשאלה ${n}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/></svg><span>דברו</span></button></div>
<p class="line" id="${k.id}-l" aria-live="polite"></p></fieldset>`}).join('')+'</section>').join('');
$('tape').innerHTML=QS.map(k=>`<a href="#${k.id}" id="${k.id}-m">${k.n}</a>`).join('');

/* Pictures follow the choices so far. The live model also has its own menu, which really works. */
let look='',st={size:0,hc:'',x:{},open:true};
const model=()=>{const c=chosen(),x=document.activeElement?.closest?.('#model')?document.activeElement.dataset.act:'';
 if(st.hc&&c.contrast!=='two'&&st.hc!==c.contrast)st={...st,hc:c.contrast};
 $('model').innerHTML=site(c,{...st,apart:!st.x.motion},true);
 if(x)($('model').querySelector(`[data-act="${x}"]`)??$('model').querySelector('[data-act="menu"]'))?.focus()};
const visuals=()=>{const c=chosen(),now=JSON.stringify(c);if(now===look)return;look=now;
 for(const k of QS)k.o.forEach((o,j)=>{$(`${k.id}-v${j}`).innerHTML=SCENES[k.scene]({...c,[k.k]:o[0]},o)});
 model()};
$('model').addEventListener('click',e=>{const act=e.target.closest('[data-act]')?.dataset.act;if(!act)return;const [k,v]=act.split(':');
 st=k==='menu'?{...st,open:!st.open}:k==='size'?{...st,size:+v}:k==='more'||k==='less'?{...st,size:Math.max(0,Math.min(2,st.size+(k==='more'?1:-1)))}:k==='hc'?{...st,hc:st.hc===v?'':v}:{...st,x:{...st.x,[v]:!st.x[v]}};
 model()});
$('model').addEventListener('pointermove',e=>{const r=$('model').querySelector('.rule'),b=r?.parentElement.getBoundingClientRect();if(b)r.style.top=e.clientY-b.top+'px'});
$('reset').addEventListener('click',()=>{st={size:0,hc:'',x:{},open:true};model()});

/* Answers live in the fields; a local copy survives reloads, db is the durable store. */
const KEY='nagaria-access-v1',dirty=new Set();
const read=k=>{const o=picked(k);return{choice:o?.[0]??'',label:o?.[1]??'',text:$(k.id+'-t').value}};
const write=(k,a)=>{k.o.forEach((o,j)=>{$(k.id+'-'+j).checked=o[0]===a.choice});$(k.id+'-t').value=a.text||''};
const pack=()=>({dirty:[...dirty],a:Object.fromEntries(QS.map(k=>[k.id,read(k)]))});
const status=t=>{$('status').textContent=t};
const paint=()=>{let c=0;for(const k of QS){const a=read(k),on=!!(a.choice||a.text.trim());c+=on;const m=$(k.id+'-m');m.classList.toggle('on',on);m.setAttribute('aria-label',`שאלה ${k.n}${on?', נענתה':''}`)}
 $('count').textContent=`נענו ${c} מתוך ${QS.length}`;visuals()};
const local=()=>{try{localStorage.setItem(KEY,JSON.stringify(pack()));return true}catch{return false}};
const restore=s=>{if(!s?.a)return;for(const k of QS)if(s.a[k.id])write(k,s.a[k.id]);(s.dirty||[]).forEach(i=>dirty.add(i))};
let db=null,loaded=false,busy=false,timer=0;
const later=ms=>{clearTimeout(timer);timer=setTimeout(sync,ms)};
async function sync(){
 if(!db||busy)return;busy=true;let wait=0;
 try{
  if(!loaded){
   const s=await db.collection('answers').get();
   if(s.metadata?.fromCache)throw new Error('cached');
   for(const d of s.docs){const k=QS.find(x=>x.id===d.id);if(!k)continue;const r=d.data();
    if(!dirty.has(k.id)){write(k,r);continue}
    const a=read(k),old=r.text||'';write(k,{choice:a.choice||r.choice,text:a.text.includes(old)?a.text:old+'\n'+a.text})}
   loaded=true;paint();local();
  }
  if(dirty.size)status('שומר…');
  while(dirty.size){const id=[...dirty][0],k=QS.find(x=>x.id===id);dirty.delete(id);if(!k)continue;
   try{await db.doc('answers/'+id).set({question:k.q,key:k.k,...read(k)})}catch(e){dirty.add(id);throw e}}
  local();status('הכול נשמר');
 }catch{status('השמירה בענן נכשלה, מנסה שוב');wait=8000}
 busy=false;if(wait||dirty.size)later(wait||600);
}
const changed=id=>{dirty.add(id);const ok=local();paint();
 status(db?'שומר…':ok?'נשמר בדפדפן הזה בלבד':'לא נשמר, העתיקו את התשובות בסוף הדף');later(700)};
$('questions').addEventListener('input',e=>{const id=e.target.dataset.q;if(id)changed(id)});

/* Voice: Chrome's own speech recognition, in Hebrew. */
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;
let rec=null,next=null;
if(!SR){document.body.classList.add('nomic');$('nomicnote').hidden=false}
const ERR={'not-allowed':'אין גישה למיקרופון. אשרו אותו ולחצו שוב, או הקלידו.','service-not-allowed':'זיהוי דיבור לא זמין כאן. פתחו את הדף ב־Chrome או הקלידו.','audio-capture':'לא נמצא מיקרופון.','no-speech':'לא נשמע דיבור. לחצו ונסו שוב.','network':'אין חיבור לשירות זיהוי הדיבור.','language-not-supported':'הדפדפן לא מזהה דיבור בעברית.'};
function listen(id){
 const btn=document.querySelector(`[data-mic=${id}]`),box=$(id+'-t'),line=$(id+'-l');
 const show=(t,bad)=>{line.textContent=t;line.classList.toggle('bad',!!bad)};
 const face=on=>{btn.setAttribute('aria-pressed',on);btn.lastElementChild.textContent=on?'עצירה':'דברו'};
 const r=new SR();let bad='';
 r.lang='he-IL';r.continuous=true;r.interimResults=true;
 r.onresult=e=>{let guess='';
  for(let i=e.resultIndex;i<e.results.length;i++){const t=e.results[i][0].transcript.trim();
   if(!e.results[i].isFinal)guess+=t+' ';
   else if(t){box.value+=(box.value&&!/\s$/.test(box.value)?' ':'')+t;changed(id)}}
  show(guess||'מקשיב…')};
 r.onerror=e=>{if(e.error!=='aborted')bad=ERR[e.error]||'ההקלטה נכשלה. נסו שוב או הקלידו.'};
 r.onend=()=>{rec=null;face(false);show(bad,bad);if(next){const x=next;next=null;listen(x)}};
 rec={r,id};face(true);show('מקשיב…');
 try{r.start()}catch{bad='ההקלטה נכשלה. נסו שוב או הקלידו.';r.onend()}
}
$('questions').addEventListener('click',e=>{const id=e.target.closest('[data-mic]')?.dataset.mic;if(!id)return;
 if(!rec)return listen(id);next=rec.id===id?null:id;rec.r.stop()});

$('copy').addEventListener('click',async()=>{
 const t=QS.map(k=>{const a=read(k);return `${k.n}. ${k.q}\n${[a.label,a.text.trim()].filter(Boolean).join('\n')||'(לא נענתה)'}`}).join('\n\n');
 try{await navigator.clipboard.writeText(t);$('copied').textContent='הועתק'}
 catch{$('out').hidden=false;$('out').value=t;$('out').select();$('copied').textContent='סמנו והעתיקו מכאן:'}});

try{restore(JSON.parse(localStorage.getItem(KEY)))}catch{}
paint();
const hot=window.claude?.hot;
hot?.snapshot?.(pack);hot?.ready?.(s=>{restore(s);paint()});
(async()=>{
 const slow=setTimeout(()=>{if(!loaded)status('הענן עוד לא זמין, נשמר בדפדפן הזה')},10000);
 try{db=await window.claude?.use?.('db')||null}catch{}
 if(!db){clearTimeout(slow);status('נשמר בדפדפן הזה בלבד');return}
 await sync();clearTimeout(slow);
})();
}
