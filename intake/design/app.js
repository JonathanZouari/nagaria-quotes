{
const $=i=>document.getElementById(i);
const QS=PARTS.flatMap(p=>p[2]).map((q,i)=>({...q,id:'q'+(i+1),n:i+1}));
const picked=k=>k.o.find((_,j)=>$(k.id+'-'+j).checked);
/* The choices so far; an open question shows its recommended option. */
const chosen=()=>Object.fromEntries(QS.map(k=>[k.k,picked(k)?.[0]??k.rec]));
let n=0;
$('main').innerHTML=PARTS.map(([t,lead,qs],pi)=>`<section class="in${pi===3?' three':''}"><h2>${t}</h2><p class="lead">${lead}</p>
${pi===3?`<div id="stage"><span id="cap" hidden></span><label>גלילה <input type="range" id="scrub" min="0" max="1000" value="500"></label></div>`:''}`+qs.map(()=>{const k=QS[n++];return `
<fieldset id="${k.id}"><legend>${n}. ${k.q}</legend><p class="why">${k.w}</p>
<div class="cards${k.o.length===4?' four':''}">${k.o.map(([v,name,what,pro,con],j)=>`<label class="card"><span class="vis" id="${k.id}-v${j}"></span><span class="txt">
<span class="name"><input type="radio" name="${k.id}" id="${k.id}-${j}" data-q="${k.id}">${name}</span>${v===k.rec?'<span class="rec">ההמלצה שלי</span>':''}
<p>${what}</p><p><b>יתרון:</b> ${pro}</p><p><b>חיסרון:</b> ${con}</p></span></label>`).join('')}</div>
<div class="say"><textarea id="${k.id}-t" data-q="${k.id}" aria-label="תשובה חופשית לשאלה ${n}" placeholder="שילוב בין אפשרויות? רעיון אחר?"></textarea>
<button class="mic" type="button" data-mic="${k.id}" aria-pressed="false" aria-label="הקלטת תשובה לשאלה ${n}"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/></svg><span>דברו</span></button></div>
<p class="live" id="${k.id}-l" aria-live="polite"></p></fieldset>`}).join('')+'</section>').join('');
$('tape').innerHTML=QS.map(k=>`<a href="#${k.id}" id="${k.id}-m">${k.n}</a>`).join('');

/* Visuals */
let look='',job=0;
const TAGS={scrub:'↕ גלגלת העכבר',stops:'מגירות על מסילות',auto:'▶ מתנגן לבד'};
const CAPS=[[.12,'ארון שלם'],[.3,'דלתות עם טריקה שקטה'],[.42,'מגירות על מסילות'],[.6,'מדפים שלא שוקעים'],[.88,'גוף מלוח 18 מ״מ'],[1.01,'הכול חוזר למקום']];
const live=()=>{if(!View3D)return;const c=chosen(),s=$('scrub').value/1000;View3D.live($('stage'),c,s);
 $('cap').hidden=c.d3scroll!=='stops';$('cap').textContent=CAPS.find(x=>s<x[0])[1]};
const visuals=()=>{const c=chosen(),now=JSON.stringify(c);if(now===look)return;look=now;const my=++job,slow=[];
 for(const k of QS)k.o.forEach(([v],j)=>{const box=$(`${k.id}-v${j}`),cfg={...c,[k.k]:v};
  if(!k.d3)box.innerHTML=mock(k.screen,cfg);
  else if(View3D)slow.push(()=>{const key=k.d3.map(s=>`<img alt="" width="400" height="270" src="${View3D.thumb(cfg,s)}">`).join('');box.innerHTML=(k.d3.length>1?`<span class="frames">${key}</span>`:key)+(k.k==='d3scroll'?`<span class="tag ${v}">${TAGS[v]}</span>`:'')});
  else box.textContent='הדפדפן הזה לא מציג תלת־ממד'});
 live();
 const step=()=>{if(my!==job)return;slow.splice(0,2).forEach(f=>f());if(slow.length)requestAnimationFrame(step)};step()};
if(!View3D)$('stage').hidden=true;
let playing=!matchMedia('(prefers-reduced-motion:reduce)').matches,seen=false;
$('scrub').addEventListener('input',()=>{playing=false;live()});
new IntersectionObserver(e=>{seen=e.at(-1).isIntersecting}).observe($('stage'));
new ResizeObserver(live).observe($('stage'));
const tick=t=>{if(playing&&seen){$('scrub').value=(t/9)%1000;live()}requestAnimationFrame(tick)};
if(View3D&&playing)requestAnimationFrame(tick);

/* Answers live in the fields; a local copy survives reloads, db is the durable store. */
const KEY='nagaria-design-v1',dirty=new Set();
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
$('main').addEventListener('input',e=>{const id=e.target.dataset.q;if(id)changed(id)});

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
$('main').addEventListener('click',e=>{const id=e.target.closest('[data-mic]')?.dataset.mic;if(!id)return;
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
