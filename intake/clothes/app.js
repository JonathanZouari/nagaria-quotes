{
const $=i=>document.getElementById(i);
const QS=PARTS.flatMap(p=>p[2]).map((q,i)=>({...q,id:'q'+(i+1),n:i+1}));
const picked=k=>k.o.find((_,j)=>$(k.id+'-'+j).checked);
/* The choices so far; an open question counts as its recommended option. */
const chosen=()=>Object.fromEntries(QS.map(k=>[k.k,picked(k)?.[0]??k.rec]));
let n=0;
$('questions').innerHTML=PARTS.map(([t,lead,qs])=>`<section><h2>${t}</h2><p class="lead">${lead}</p>`+qs.map(()=>{const k=QS[n++];return `
<fieldset id="${k.id}"><legend>${n}. ${k.q}</legend><p class="why">${k.w}</p><p class="ex"><b>הדוגמה בשאלה:</b> ${k.ex}</p>
<div class="cards">${k.o.map(([v,name,what,eg],j)=>`<label class="card"><span class="vis" id="${k.id}-v${j}"></span><span class="txt">
<span class="name"><input type="radio" name="${k.id}" id="${k.id}-${j}" data-q="${k.id}">${name}</span>${v===k.rec?'<span class="rec">ההמלצה שלי</span>':''}
<span>${what}</span><span class="eg">${eg}</span></span></label>`).join('')}</div>
<textarea id="${k.id}-t" data-q="${k.id}" aria-label="תשובה חופשית לשאלה ${n}" placeholder="שילוב, רעיון אחר או פרטים"></textarea></fieldset>`}).join('')+'</section>').join('');
$('tape').innerHTML=QS.map(k=>`<a href="#${k.id}" id="${k.id}-m">${k.n}</a>`).join('');

/* The live model: width, depth and the switch are the visitor's; everything else follows the answers. */
const M={w:80,d:60,show:true};
const live=Live&&Live.mount($('model'))?Live:null;
if(!live)$('hint').textContent='התלת־ממד לא נטען בדפדפן הזה, ולכן מוצג שרטוט חזית.';
function model(){
 const c=chosen(),b=$('show'),L=layout(c,M.w,M.d);
 $('w').value=M.w;$('d').value=M.d;$('wv').textContent=M.w+' ס״מ';$('dv').textContent=M.d+' ס״מ';
 b.textContent=c.toggle==='swap'?(M.show?'הסתרת בגדים':'הצגת בגדים'):'בגדים לדוגמה';
 if(c.toggle==='swap')b.removeAttribute('aria-pressed');else b.setAttribute('aria-pressed',M.show);
 const what=M.show?`על המוט: ${L.hang.length}. על המדפים: ${L.stacks.length} ערימות.`:'הבגדים מוסתרים.';
 let tris=null;
 if(live)tris=live.update(c,M.w,M.d,M.show,`תא ברוחב ${M.w} ועומק ${M.d} ס״מ. ${what}`);else $('model').innerHTML=cellSVG(c,M.w,M.show,M.d);
 $('info').textContent=what+(M.show&&tris!==null?` בבגדים: ${tris.toLocaleString('he-IL')} משולשים.`:'');
}
let look='';
const visuals=()=>{const c=chosen(),now=JSON.stringify(c);if(now===look)return;look=now;
 for(const k of QS)k.o.forEach((o,j)=>{$(`${k.id}-v${j}`).innerHTML=SCENES[k.scene]({...c,[k.k]:o[0]},o)});
 model()};
$('w').addEventListener('input',()=>{M.w=+$('w').value;model()});
$('d').addEventListener('input',()=>{M.d=+$('d').value;model()});
$('show').addEventListener('click',()=>{M.show=!M.show;model()});

/* Answers live in the fields; a local copy survives reloads, db is the durable store. */
const KEY='nagaria-clothes-v1',dirty=new Set();
const read=k=>{const o=picked(k);return{choice:o?.[0]??'',label:o?.[1]??'',text:$(k.id+'-t').value}};
const write=(k,a)=>{k.o.forEach((o,j)=>{$(k.id+'-'+j).checked=o[0]===a.choice});$(k.id+'-t').value=a.text||''};
const pack=()=>({dirty:[...dirty],m:M,a:Object.fromEntries(QS.map(k=>[k.id,read(k)]))});
const status=t=>{$('status').textContent=t};
const paint=()=>{let c=0;for(const k of QS){const a=read(k),on=!!(a.choice||a.text.trim());c+=on;const m=$(k.id+'-m');m.classList.toggle('on',on);m.setAttribute('aria-label',`שאלה ${k.n}${on?', נענתה':''}`)}
 $('count').textContent=`נענו ${c} מתוך ${QS.length}`;visuals()};
const local=()=>{try{localStorage.setItem(KEY,JSON.stringify(pack()));return true}catch{return false}};
const restore=s=>{if(!s?.a)return;for(const k of QS)if(s.a[k.id])write(k,s.a[k.id]);(s.dirty||[]).forEach(i=>dirty.add(i));
 const m=s.m||{};if(m.w>=25&&m.w<=150)M.w=Math.round(m.w);if(m.d>=30&&m.d<=70)M.d=Math.round(m.d);if(typeof m.show==='boolean')M.show=m.show;look=''};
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
