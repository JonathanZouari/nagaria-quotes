/* All sizes are cm, from the floor. shelvesOf follows geometry() in backend/app/design.py for the app's starting wardrobe. */
const X0=0,CW=77,B=1.8,WOODS={c:'#d9b98a',g:'#8f6330',back:'#c9a77a'},BAD='#b5411a';
const shelvesOf=(H=240)=>{const h=H-2-2*B,at=y=>y+2*B,rod=h-6+B;return[
 {rod,shelves:[at(40)],drawers:2},{rod:null,shelves:[1,2,3,4,5].map(i=>at(h/6*i))},{rod,shelves:[at(h-100)]}]};
/* The estimate the questionnaire proposes; the real one will get its own module and tests. */
const reachOf=(h,how='flat')=>1.2*h+({tip:6,stool:25}[how]||0);
/* How high the hand gets when it also stretches 30 cm into the shelf. */
const deepOf=(h,r)=>{const s=.82*h,a=r-s;return s+Math.sqrt(Math.max(0,a*a-900))};
const reached=(y,h,c)=>{const r=reachOf(h,c.reach);return c.grab==='touch'?y<=r:c.grab==='deep'?y<=deepOf(h,r):y+5<=r};
console.assert(Math.round(shelvesOf()[1].shelves[4])===199&&Math.round(shelvesOf()[0].rod)===230,'the heights quoted in questions.js');
console.assert(!reached(199,160,{})&&reached(199,175,{})&&!reached(199,167,{})&&reached(199,167,{grab:'touch'})&&!reached(199,167,{grab:'deep'}),'the examples quoted in questions.js');
console.assert(!reached(199,165,{})&&reached(shelvesOf()[1].shelves[4],165,{reach:'tip'})&&reached(shelvesOf(225)[1].shelves[4],160,{}),'the stretch and the lower wardrobe');
const T=(x,y,t,c='',a='middle')=>`<text x="${x}" y="${y}" text-anchor="${a}" direction="rtl" class="${c}">${t}</text>`;
function man(x,h,c,o={}){
 const y=v=>250-v,r=reachOf(h,c.reach),lift=c.reach==='stool'?25:c.reach==='tip'?6:0,d=o.dir||1,col=o.col||'#3f4d2a',p=v=>y(v*h+lift);
 const thin=c.look==='stick',W=k=>thin?2.5:k*h,ln=(a,b,k,cc=col)=>`<path d="M${a}L${b}" fill="none" stroke="${cc}" stroke-width="${W(k)}" stroke-linecap="round" style="vector-effect:none"/>`;
 const shirt=c.look==='full'?'#b0683f':col,pants=c.look==='full'?'#38424a':col,skin=c.look==='full'?'#d9a77e':col,s=.095*h*d;
 const body=thin?ln(`${x} ${p(.84)}`,`${x} ${p(.5)}`,.1):`<path d="M${x-.115*h} ${p(.83)}Q${x} ${p(.87)} ${x+.115*h} ${p(.83)}L${x+.085*h} ${p(.47)}H${x-.085*h}Z" fill="${shirt}"/>`;
 return `<g opacity="${o.fade||1}">${c.reach==='stool'?`<path d="M${x-24} ${y(25)}h48v5h-6l3 20h-6l-3-20h-24l-3 20h-6l3-20h-6z" fill="#7a4a2b"/>`:''}`
 +ln(`${x-(thin?0:.045*h)} ${p(.49)}`,`${x-.055*h} ${p(.03)}`,.072,pants)+ln(`${x+(thin?0:.045*h)} ${p(.49)}`,`${x+.055*h} ${p(.03)}`,.072,pants)+body
 +ln(`${x+s} ${p(.8)}`,`${x+s*1.5} ${p(.47)}`,.045,skin)+ln(`${x-s} ${p(.81)}`,`${x-s*1.35} ${y(r)+.022*h}`,.045,skin)
 +`<circle cx="${x}" cy="${p(.925)}" r="${.067*h}" fill="${thin?'none':skin}" stroke="${col}" stroke-width="${thin?2:0}"/>`
 +(c.look==='full'?`<path d="M${x-.067*h} ${p(.925)}a${.067*h} ${.067*h} 0 0 1 ${.134*h} 0q${-.067*h} ${-.05*h} ${-.134*h} 0z" fill="#4a2b1a"/>`:'')+'</g>';
}
/* The wardrobe with the figure beside it. o.h: heights; o.H: wardrobe height. */
function stage(c,o={}){
 const H=o.H||240,hs=o.h||[160],h=Math.min(...hs),r=reachOf(h,c.reach),y=v=>250-v,TW=3*CW+4*B,cells=shelvesOf(H),mark=c.mark||'stripes',none=o.nomark;
 const fx=c.side==='front'?X0+TW/2:c.side==='both'?-45:TW+45,top=Math.min(y(H),y(Math.max(...hs.map(v=>reachOf(v,c.reach)))))-14;
 let g=`<rect x="0" y="${y(H-2)}" width="${TW}" height="${H-2}" fill="${WOODS.c}" stroke="${WOODS.g}"/>`,m='';
 const flag=(x,v,label,kind)=>{const col=kind==='low'?'#38424a':kind==='mid'?'#8a5a00':BAD;
  m+=mark==='dash'?`<rect x="${x+1}" y="${y(H-4)}" width="${CW-2}" height="${H-4-v+2}" fill="${BAD}22" stroke="${BAD}" stroke-width="2" stroke-dasharray="6 4"/><rect x="${x}" y="${y(v)}" width="${CW}" height="4" fill="${col}"/>`
   :`<rect x="${x}" y="${y(v)-1.5}" width="${CW}" height="7" fill="${col}"/>${mark==='stripes'?`<rect x="${x}" y="${y(v)-1.5}" width="${CW}" height="7" fill="url(#hatch)"/>`:''}`;
  if(mark==='icon')m+=`<circle cx="${x+CW/2}" cy="${y(v)-13}" r="10" fill="${col}"/><text x="${x+CW/2}" y="${y(v)-8}" text-anchor="middle" style="fill:#fff;font-size:15px">!</text>`;
  else if(mark!=='dash'||o.words)m+=`<rect x="${x+5}" y="${y(v)-21}" width="${CW-10}" height="17" rx="3" fill="#fff"/>`+T(x+CW/2,y(v)-8,label,kind?'':'rt')};
 cells.forEach((s,i)=>{const x=TW-(i+1)*(CW+B),who=c.people==='cell'?hs[i%hs.length]:h;
  g+=`<rect x="${x}" y="${y(H-2-B)}" width="${CW}" height="${H-2-2*B}" fill="${WOODS.back}"/>`;
  for(let k=0;k<(s.drawers||0);k++)g+=`<rect x="${x+1}" y="${y(B+20*(k+1))}" width="${CW-2}" height="19" fill="${WOODS.c}" stroke="${WOODS.g}"/><path d="M${x+28} ${y(B+20*k+10)}h20" stroke="#2b2a26" stroke-width="2"/>`;
  for(const v of s.shelves){g+=`<rect x="${x}" y="${y(v)}" width="${CW}" height="${B*1.6}" fill="${WOODS.c}" stroke="${WOODS.g}"/>`;
   if(none)continue;const ok=reached(v,who,c),easy=!ok&&c.zones==='three'&&reached(v,who,{...c,reach:'tip'});
   if(!ok&&c.zones!=='num')flag(x,v,easy?'במאמץ':'גבוה מדי',easy?'mid':'');
   if(c.zones==='num'){const d=Math.round(reachOf(who,c.reach)-v-(c.grab==='touch'?0:5));if(d<0)flag(x,v,`חסרים ${-d}`);else m+=T(x+CW/2,y(v)-6,`נשארו ${d}`)}
   if(c.parts==='low'&&v<60&&!s.drawers)flag(x,v,'נמוך','low')}
  if(s.rod){g+=`<path d="M${x} ${y(s.rod)}h${CW}" stroke="#2b2a26" stroke-width="3"/>`;
   if(!none&&c.parts!=='shelves'&&o.rods&&s.rod>reachOf(who,c.reach))m+=`<rect x="${x}" y="${y(s.rod)-3}" width="${CW}" height="7" fill="${BAD}"/><rect x="${x}" y="${y(s.rod)-3}" width="${CW}" height="7" fill="url(#hatch)"/><rect x="${x+5}" y="${y(s.rod)+7}" width="${CW-10}" height="17" rx="3" fill="#fff"/>`+T(x+CW/2,y(s.rod)+20,'גבוה מדי','rt')}});
 if(o.doors)g+=[0,1,2,3,4,5].map(i=>`<rect x="${i*TW/6}" y="${y(H-2)}" width="${TW/6}" height="${H-2}" fill="${WOODS.c}" fill-opacity="${o.doors}" stroke="${WOODS.g}"/>`).join('');
 const line=none||o.nofig?'':`<path d="M0 ${y(r)}H${TW+80}" stroke="#23291c" stroke-width="1.5" stroke-dasharray="5 4"/>`;
 const figs=o.nofig?'':hs.map((v,i)=>man(fx+i*78,v,c,{fade:o.fade,col:i?'#7a4a2b':undefined,dir:c.side==='both'?-1:1})).join('');
 const x0=c.side==='both'?-90:-6,x1=(c.side==='front'||c.side==='both')?TW+6:TW+95+(hs.length-1)*78;
 return `<svg class="st" viewBox="${x0} ${top} ${x1-x0} ${256-top+(o.cap?20:0)}" aria-hidden="true">${g}${line}${m}${figs}<path d="M${x0} 250H${x1}" stroke="#23291c" stroke-width="1.5"/>${o.cap?T((x0+x1)/2,270,o.cap):''}</svg>`;
}
const ui=s=>`<div class="ui">${s}</div>`;
/* One drawing per question; v is the option of the card. */
const SCENES={
 entry:(c,v)=>ui('<b>הגובה שלך</b>'+{field:'<div class="r"><i>+</i><i>160</i><i>−</i> ס״מ</div>',slider:'<div class="sl"></div><div>160 ס״מ</div>',presets:'<div class="r"><i class="on">נמוך</i><i>בינוני</i><i>גבוה</i></div>'}[v]),
 place:(c,v)=>`<div class="mock"><span class="p">${v==='panel'?'<b class="hot" style="padding:4px;border-radius:4px;background:var(--main)">הגובה שלך</b>':'לוח מידות'}</span><span class="${v==='bar'?'hot':''}">${v==='bar'?'הישג יד: 160':'סרגל'}</span><span class="s">הארון</span><span class="s ${v==='under'?'hot':''}">${v==='under'?'מה הגובה שלך?':'סוכן קולי'}</span></div>`,
 start:(c,v)=>v==='empty'?stage(c,{nofig:1,nomark:1}):v==='typical'?stage(c,{h:[165]}):stage(c,{nomark:1,fade:.25,cap:'הזינו גובה'}),
 range:(c,v)=>v==='adult'?ui('<b>הגובה שלך</b><div class="r"><i>120</i> ס״מ</div><span style="color:var(--err)">אפשר להזין גובה בין 140 ל־210 ס״מ</span>'):stage(c,{h:[120],cap:v==='two'?'הערכה לילדים':'120 ס״מ'}),
 people:(c,v)=>stage(c,{h:v==='one'?[158]:[158,182]}),
 keep:(c,v)=>ui({tab:'<div class="r"><i>רענון</i> 160 נשאר</div><div class="r"><i>סגירה</i> נמחק</div>',none:'<div class="r"><i>רענון</i> נמחק</div><div class="r"><i>סגירה</i> נמחק</div>',device:'<div class="r"><i>סגירה</i> 160 נשאר</div><div class="r"><i>אחרי שבוע</i> 160 נשאר</div>'}[v]+'<small>בשרת: לא נשמר</small>'),
 look:c=>stage(c,{h:[170]}),side:c=>stage(c),
 doors:(c,v)=>stage(c,v==='open'?{}:v==='glass'?{doors:.35}:{doors:1,nomark:1,cap:'מדף אחד גבוה מדי'}),
 hide:(c,v)=>ui({button:'<div class="r"><i class="on">הישג יד</i> פועל</div><div class="r"><i>הישג יד</i> כבוי</div>',clear:'<div class="r"><i>160</i> יש דמות</div><div class="r"><i>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</i> אין דמות</div>',split:'<div class="r"><i>דמות</i><i class="on">סימון</i></div>'}[v]),
 reach:(c,v)=>stage(c,{cap:`היד מגיעה לכ־${reachOf(160,v)} ס״מ`}),
 grab:c=>stage(c,{h:[167]}),zones:c=>stage(c,{h:[165]}),
 parts:c=>stage(c,{h:[175],rods:1}),
 where:(c,v)=>ui(v==='browser'?'<div class="r"><i class="on">דפדפן</i> 160, חישוב וסימון</div><div class="r"><i>שרת</i> לא מקבל את הגובה</div>':'<div class="r"><i>דפדפן</i> שולח 160</div><div class="r"><i class="on">שרת</i> מחשב, מחזיר ושוכח</div>'),
 mark:c=>stage(c),
 advice:(c,v)=>ui('<b style="color:#8c2f12">המדף העליון גבוה מדי</b>'+{tip:'<span>מתאים לדברים שמשתמשים בהם לעיתים רחוקות.</span>',fix:'<div class="r"><i class="on">הנמכת הארון ל־225</i></div><small>המחיר יתעדכן</small>',none:''}[v]),
 est:(c,v)=>ui({line:'<b>הערכה: היד מגיעה עד כ־192 ס״מ</b>',small:'<b>היד מגיעה עד 192 ס״מ</b><small>החישוב הוא הערכה. בפועל זה משתנה מאדם לאדם.</small>',info:'<div class="r"><b>היד מגיעה עד 192 ס״מ</b><i>?</i></div>'}[v]),
 screens:(c,v)=>ui(['תכנון','סיכום','נגר'].map((t,i)=>`<div class="r"><i class="${i===0||(v==='sum'&&i===1)||(v==='note'&&i===2)?'on':''}">${t}</i>${i===0?'דמות וסימון':v==='sum'&&i===1?'משפט אחד':v==='note'&&i===2?'הערה, בלי הגובה':'כמו היום'}</div>`).join('')),
 done:(c,v)=>ui(({full:['הפונקציה מחשבת נכון','הסימון מופיע במסך','קורא מסך מקריא אותו','הגובה לא נשלח לשרת'],calc:['הפונקציה מחשבת נכון','הסימון מופיע במסך'],people:['הפונקציה מחשבת נכון','הסימון מופיע במסך','5 אנשים נמדדו']}[v]).map(t=>`<span>✓ ${t}</span>`).join(''))};
