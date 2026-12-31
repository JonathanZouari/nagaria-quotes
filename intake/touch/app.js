{
const $=i=>document.getElementById(i);
const QS=PARTS.flatMap(p=>p[2]).map((q,i)=>({...q,id:'q'+(i+1),n:i+1})),MORE={id:'more',k:'more',q:'הערות ותיקונים להנחות',o:[]},ALLQ=[...QS,MORE];
const picked=k=>k.o.find((_,j)=>$(k.id+'-'+j).checked);
/* The choices so far; an open question counts as its recommended option. */
const chosen=()=>Object.fromEntries(QS.map(k=>[k.k,picked(k)?.[0]??k.rec]));
let n=0;
$('questions').innerHTML=PARTS.map(([t,lead,qs])=>`<section><h2>${t}</h2><p class="lead">${lead}</p>`+qs.map(()=>{const k=QS[n++];return `
<fieldset id="${k.id}"><legend>${n}. ${k.q}</legend><p class="why">${k.w}</p>
<div class="cards">${k.o.map(([v,name,what,eg],j)=>`<div class="card"><label><span class="vis" id="${k.id}-v${j}"></span><span class="txt">
<span class="name"><input type="radio" name="${k.id}" id="${k.id}-${j}" data-q="${k.id}">${name}</span>${v===k.rec?'<span class="rec">ההמלצה שלי</span>':''}
<span>${what}</span><span class="eg">${eg}</span></span></label>${k.play?`<button type="button" class="playb" data-play="${k.k}:${v}" aria-label="השמעה: ${name}">▶ השמעה</button>`:''}</div>`).join('')}</div>
<textarea id="${k.id}-t" data-q="${k.id}" aria-label="תשובה חופשית לשאלה ${n}" placeholder="שילוב, רעיון אחר או פרטים"></textarea></fieldset>`}).join('')+'</section>').join('');
$('tape').innerHTML=QS.map(k=>`<a href="#${k.id}" id="${k.id}-m">${k.n}</a>`).join('');

/* ---------- the live wardrobe: it follows the answers ---------- */
const M={slide:false,night:false,sound:false,soft:true,sel:0,hot:'',tip:true,level:.5,doors:[1,1,0,0,0,0],drawers:{'0-1':1}};
let now={doors:[...M.doors],drawers:{...M.drawers}},raf=0,last=0;
const still=matchMedia('(prefers-reduced-motion:reduce)');
const isOpen=p=>p[0]==='d'?M.doors[+p.slice(1)]>0:(M.drawers[p.slice(1)]||0)>0;
const cellOf=p=>p[0]==='d'?(M.slide?(p==='d0'?0:2):Math.floor(+p.slice(1)/2)):+p[1];
const nameOf=p=>p[0]==='d'?(M.slide?`דלת הזזה ${p==='d0'?'ימנית':'שמאלית'}`:`דלת ${+p.slice(1)%2?'שמאלית':'ימנית'} בתא ${cellOf(p)+1}`):`מגירה ${+p.slice(3)+1} בתא ${+p[1]+1}`;
/* Doors that stand in front of a cell. A sliding pair covers the middle cell with both. */
const doorsOf=c=>M.slide?(c===0?[0]:c===2?[1]:[0,1]):[c*2,c*2+1];
const free=c=>seen({...M,a:chosen()},c)>(M.slide?.8:.95);
function draw(){const a=chosen(),box=$('model');box.innerHTML=wardrobe({...M,...now,a});box.classList.toggle('dark',M.night)}
function run(t=0){const pace=still.matches?1:1-Math.exp(-5.5*Math.min(.1,(t-last)/1000||.016));last=t;let busy=false;
 const step=(v,to)=>{const x=Math.abs(v-to)<.004?to:v+(to-v)*pace;if(x!==to)busy=true;return x};
 now.doors=M.doors.map((to,i)=>step(now.doors[i]??to,to));for(const k in M.drawers)now.drawers[k]=step(now.drawers[k]||0,M.drawers[k]);
 draw();raf=busy?requestAnimationFrame(run):0}
const go=()=>{if(!raf){last=performance.now();raf=requestAnimationFrame(run)}};
const say=t=>{$('info').textContent=t};
function setPart(p,open){if(p[0]==='d'){const i=+p.slice(1);M.doors[i]=+open;if(open&&M.slide&&chosen().slide==='slide')M.doors[1-i]=0}else M.drawers[p.slice(1)]=+open}
function clear(c){for(const k in M.drawers)if(+k[0]===c)M.drawers[k]=0}
/** One part opens or closes, with what has to move first: no drawer goes through a door. */
function toggle(p,byKey=false){
 const a=chosen(),c=cellOf(p),was=isOpen(p);
 if(p[0]==='d'&&M.slide&&a.slide==='none'){M.sel=c;say(`תא ${c+1} נבחר. דלתות הזזה לא מגיבות לפי הבחירה שלכם.`);controls();go();return}
 if(!byKey&&a.pick==='second'&&M.sel!==c){M.sel=c;say(`תא ${c+1} נבחר. עוד לחיצה תפתח.`);controls();go();return}
 let extra='';
 if(!was&&a.many==='one'){M.doors=M.doors.map(()=>0);if(p[0]==='d')M.drawers={}}
 if(!was&&a.many==='cell'){M.doors=M.doors.map((o,i)=>doorsOf(c).includes(i)?o:0);for(const k in M.drawers)if(+k[0]!==c)M.drawers[k]=0}
 if(p[0]==='w'&&!was&&!free(c)){for(const i of M.slide?doorsOf(c).slice(0,1):doorsOf(c))setPart('d'+i,true);extra=' הדלת נפתחה קודם.'}
 setPart(p,!was);
 if(p[0]==='d')for(const k in M.drawers)if(M.drawers[k]&&!free(+k[0])){clear(+k[0]);extra=' המגירה שמאחוריה נסגרה קודם.'}
 if(a.pick!=='apart')M.sel=c;
 M.tip=false;if(M.sound)Sound.play(p[0]==='d'?'door':'drawer',was,{...a,level:M.level},M.soft);
 say(`${nameOf(p)}: ${was?'נסגרה':'נפתחה'}.${extra}`);controls();go()}
const press=(id,on)=>$(id).setAttribute('aria-pressed',String(on));
function controls(){
 const a=chosen(),any=M.doors.some(Boolean)||Object.values(M.drawers).some(Boolean);
 $('all').textContent=(a.general==='all'?any:M.doors.some(Boolean))?'עם דלתות':'הצגת הפנים';$('all').hidden=a.general==='gone';
 press('sound',M.sound);$('sound').textContent=M.sound?'צליל: דולק':'צליל: כבוי';press('light',M.night);press('kind',M.slide);press('softc',M.soft);
 $('levelbox').hidden=a.volume!=='bar';$('level').value=M.level*100;
 $('tip').hidden=a.hint==='hover'||a.hint==='once'&&!M.tip;
 const parts=[...M.doors.map((_,i)=>'d'+i),...CELLS.flatMap((c,i)=>Array.from({length:c.drawers},(_,j)=>`w${i}-${j}`))];
 if($('keys').dataset.kind!==String(M.slide)){$('keys').dataset.kind=M.slide;$('keys').innerHTML=parts.map(p=>`<button type="button" id="k-${p}" data-key="${p}"></button>`).join('')}
 for(const p of parts){const b=$('k-'+p);b.textContent=nameOf(p);b.setAttribute('aria-pressed',String(isOpen(p)))}}
const partAt=e=>document.elementFromPoint(e.clientX,e.clientY)?.closest?.('#model [data-part]')?.dataset.part;
$('model').addEventListener('click',e=>{const p=partAt(e);if(!p)return;if(p[0]==='c'){M.sel=+p[1];say(`תא ${M.sel+1} נבחר.`);controls();go()}else toggle(p)});
$('model').addEventListener('pointermove',e=>{const p=e.pointerType==='mouse'&&chosen().hint!=='always'?partAt(e)||'':'';$('model').style.cursor=partAt(e)?'pointer':'';if(p!==M.hot){M.hot=p;go()}});
$('model').addEventListener('pointerleave',()=>{M.hot='';go()});
$('keys').addEventListener('click',e=>{const p=e.target.dataset.key;if(p)toggle(p,true)});
$('all').addEventListener('click',()=>{const a=chosen(),any=M.doors.some(Boolean)||a.general==='all'&&Object.values(M.drawers).some(Boolean);
 if(any){const kept=a.general==='doors'?CELLS.map((_,i)=>i).filter(i=>Object.keys(M.drawers).some(k=>+k[0]===i&&M.drawers[k])):[];M.doors=M.doors.map((o,i)=>kept.some(c=>doorsOf(c).includes(i))?o:0);if(a.general==='all')M.drawers=Object.fromEntries(Object.keys(M.drawers).map(k=>[k,0]));say(kept.length?'מגירה פתוחה חוסמת חלק מהדלתות.':'הארון נסגר.')}
 else{M.doors=M.slide&&a.slide!=='fade'?[1,0]:M.doors.map(()=>1);say('הדלתות נפתחו.')}
 if(M.sound)Sound.play('door',any,{...a,level:M.level},M.soft);controls();go()});
$('sound').addEventListener('click',()=>{M.sound=!M.sound;if(M.sound)Sound.play('drawer',false,{...chosen(),when:'two',level:M.level},M.soft);say(M.sound?'הצליל דולק.':'הצליל כבוי.');controls()});
$('light').addEventListener('click',()=>{M.night=!M.night;controls();go()});
$('softc').addEventListener('click',()=>{M.soft=!M.soft;controls()});
$('kind').addEventListener('click',()=>{M.slide=!M.slide;M.doors=M.slide?[1,0]:[1,1,0,0,0,0];M.drawers={};now={doors:[...M.doors],drawers:{}};controls();go()});
$('level').addEventListener('input',()=>{M.level=$('level').value/100});
$('questions').addEventListener('click',e=>{const d=e.target.dataset.play;if(!d)return;const[k,v]=d.split(':'),a={...chosen(),level:.5,[k]:v};
 if(k==='soft'){a.when='two';Sound.play('door',true,a,true);Sound.play('door',true,a,false,1.1)}
 else if(k==='when'){Sound.play('drawer',false,a);Sound.play('drawer',true,a,true,1)}
 else{a.when='two';Sound.play('drawer',false,a);Sound.play('door',true,a,true,1)}});

let look='';
const visuals=()=>{const c=chosen(),key=JSON.stringify(c),old=look&&JSON.parse(look);if(key===look)return;look=key;
 for(const k of QS)k.o.forEach((o,j)=>{$(`${k.id}-v${j}`).innerHTML=SCENES[k.k]({...c,[k.k]:o[0]},o[0])});
 if(old&&old.start!==c.start&&!M.slide){M.doors=c.start==='open'?[1,1,1,1,1,1]:c.start==='ajar'?[1,1,0,0,0,0]:[0,0,0,0,0,0];M.drawers=Object.fromEntries(Object.keys(M.drawers).map(d=>[d,0]))}
 controls();go()};

/* ---------- answers: a local copy survives reloads, db is the durable store ---------- */
const KEY='nagaria-touch-v1',dirty=new Set();
const read=k=>{const o=picked(k);return{choice:o?.[0]??'',label:o?.[1]??'',text:$(k.id+'-t').value}};
const write=(k,a)=>{k.o.forEach((o,j)=>{$(k.id+'-'+j).checked=o[0]===a.choice});$(k.id+'-t').value=a.text||''};
const pack=()=>({dirty:[...dirty],a:Object.fromEntries(ALLQ.map(k=>[k.id,read(k)]))});
const status=t=>{$('status').textContent=t};
const paint=()=>{let c=0;for(const k of QS){const a=read(k),on=!!(a.choice||a.text.trim());c+=on;const m=$(k.id+'-m');m.classList.toggle('on',on);m.setAttribute('aria-label',`שאלה ${k.n}${on?', נענתה':''}`)}
 $('count').textContent=`נענו ${c} מתוך ${QS.length}`;visuals()};
const local=()=>{try{localStorage.setItem(KEY,JSON.stringify(pack()));return true}catch{return false}};
const restore=s=>{if(!s?.a)return;for(const k of ALLQ)if(s.a[k.id])write(k,s.a[k.id]);(s.dirty||[]).forEach(i=>dirty.add(i))};
let db=null,loaded=false,busy=false,timer=0;
const later=ms=>{clearTimeout(timer);timer=setTimeout(sync,ms)};
async function sync(){
 if(!db||busy)return;busy=true;let wait=0;
 try{
  if(!loaded){
   const s=await db.collection('answers').get();
   if(s.metadata?.fromCache)throw new Error('cached');
   for(const d of s.docs){const k=ALLQ.find(x=>x.id===d.id);if(!k)continue;const r=d.data();
    if(!dirty.has(k.id)){write(k,r);continue}
    const a=read(k),old=r.text||'';write(k,{choice:a.choice||r.choice,text:a.text.includes(old)?a.text:old+'\n'+a.text})}
   loaded=true;paint();local();
  }
  if(dirty.size)status('שומר…');
  while(dirty.size){const id=[...dirty][0],k=ALLQ.find(x=>x.id===id);dirty.delete(id);if(!k)continue;
   try{await db.doc('answers/'+id).set({question:k.q,key:k.k,...read(k)})}catch(e){dirty.add(id);throw e}}
  local();status('הכול נשמר');
 }catch{status('השמירה בענן נכשלה, מנסה שוב');wait=8000}
 busy=false;if(wait||dirty.size)later(wait||600);
}
const changed=id=>{dirty.add(id);const ok=local();paint();
 status(db?'שומר…':ok?'נשמר בדפדפן הזה בלבד':'לא נשמר, העתיקו את התשובות בסוף הדף');later(700)};
document.addEventListener('input',e=>{const id=e.target.dataset.q;if(id)changed(id)});
$('rest').addEventListener('click',()=>{const open=QS.filter(k=>!picked(k)&&!read(k).text.trim());for(const k of open){$(`${k.id}-${k.o.findIndex(o=>o[0]===k.rec)}`).checked=true;changed(k.id)}$('copied').textContent=open.length?`סומנו ${open.length} המלצות.`:'כל השאלות כבר נענו.'});
$('copy').addEventListener('click',async()=>{
 const t=ALLQ.map(k=>{const a=read(k);return `${k.n?k.n+'. ':''}${k.q}\n${[a.label,a.text.trim()].filter(Boolean).join('\n')||'(לא נענתה)'}`}).join('\n\n');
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
