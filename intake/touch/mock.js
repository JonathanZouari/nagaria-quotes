/* A small wardrobe drawn from the same facts as the planner: 240 x 240 x 60 cm, three cells, doors hinged on the outer edge of each pair. x grows to the right, cells count from the right. */
const B=1.8,W=240,H=240,D=60,CELLS=[{rod:1,shelves:[42],drawers:2},{shelves:[40,79,118,157,196],drawers:0},{rod:1,shelves:[42],drawers:2}],SW=(W-4*B)/3,DEEP=54;
const OAK={f:'#d9b98a',s:'#c9a473',i:'#cfae7c',d:'#a9834f',l:'#8f6330'},CLOTH=['#e9e4d6','#55663a','#8a9a86','#b0683f','#38424a','#cdbf9f'];
const cx=i=>W/2-B-SW/2-i*(SW+B);
let clip=0;
/* s: {doors:[0..1], drawers:{'cell-n':0..1}, slide, a:answers, night, sel, hot, clothes} */
const doorCount=s=>s.slide?2:6,off=s=>({doors:Array(doorCount(s)).fill(0),drawers:{},...s});
const slot=(s,i)=>{const w=W/doorCount(s);return[W/2-w*(i+1),W/2-w*i]};
/* The share of a cell that no door covers. */
function seen(s,i){const l=cx(i)-SW/2,r=l+SW;let hid=0;s.doors.forEach((o,j)=>{let[a,b]=slot(s,j);if(s.slide&&s.a.slide!=='fade'){const m=(j?1:-1)*o*(b-a)*.94;a+=m;b+=m;o=0}hid+=Math.max(0,Math.min(r,b)-Math.max(l,a))*(1-o)});return Math.max(0,1-hid/SW)}
function wardrobe(s,cls=''){
 s=off(s);const a=s.a={angle:'today',pull:'most',slide:'slide',inside:'empty',light:'cell',...s.a},A=-.46,P=.13,dist=690,id='tc'+clip++;
 const at=(x,y,z)=>{const u=x*Math.cos(A)-z*Math.sin(A),v=x*Math.sin(A)+z*Math.cos(A),yy=y*Math.cos(P)-v*Math.sin(P),q=y*Math.sin(P)+v*Math.cos(P),k=600/(dist-q);return[u*k,-yy*k]};
 const far=(x,z)=>x*Math.sin(A)+z*Math.cos(A);
 const poly=(pts,fill,extra='')=>`<polygon points="${pts.map(p=>at(...p).map(n=>n.toFixed(1)).join()).join(' ')}" fill="${fill}" ${extra}/>`;
 const fz=D/2,y0=-H/2+B,top=H/2-B,mean=s.doors.reduce((x,o)=>x+o,0)/s.doors.length;
 const front=(x1,x2,y1,y2,z=fz)=>[[x1,y1,z],[x2,y1,z],[x2,y2,z],[x1,y2,z]],flat=(x1,x2,y,z1,z2)=>[[x1,y,z1],[x2,y,z1],[x2,y,z2],[x1,y,z2]],wall=(x,y1,y2,z1,z2)=>[[x,y1,z1],[x,y1,z2],[x,y2,z2],[x,y2,z1]];
 let g=poly(wall(-W/2,-H/2,H/2,-fz,fz),OAK.d)+poly(front(-W/2,W/2,-H/2,H/2),OAK.f),defs='';const late=[];
 CELLS.forEach((c,i)=>{
  const l=cx(i)-SW/2,r=l+SW,open=seen(s,i),power=s.night?(a.light==='cell'?open:a.light==='all'?+(mean>.03):mean):0;
  defs+=`<clipPath id="${id}-${i}">${poly(front(l,r,y0,top),'#000')}</clipPath>`;
  let q=poly(front(l,r,y0,top,-fz),OAK.i)+poly(wall(r,y0,top,-fz,fz),OAK.s)+poly(flat(l,r,y0,-fz,fz),OAK.f)+poly(flat(l,r,top,-fz,fz),OAK.d);
  for(const y of c.shelves){const Y=y0+y;q+=poly(flat(l,r,Y+(Y<20?B:0),-fz,fz-3),Y<20?OAK.f:OAK.d)+poly(front(l,r,Y,Y+B,fz-3),OAK.f)}
  if(s.clothes!==false){
   if(c.rod)for(let n=0;n<9;n++){const x=l+7+n*(SW-14)/8,y=top-10;q+=poly([[x,y,-20],[x,y,20],[x,y-72,16],[x,y-72,-16]],CLOTH[n%6])+poly(front(x-1.7,x+1.7,y-72,y,18),CLOTH[n%6])}
   for(const [n,y] of (c.rod?[42+B]:[0,...c.shelves.map(y=>y+B)]).entries())for(const h of [-1,1])for(let k=0;k<(c.rod?3:4);k++)q+=poly(front(cx(i)+h*18-14,cx(i)+h*18+14,y0+y+k*5,y0+y+k*5+4.6,fz-12),CLOTH[(n*2+k+h+1)%6])}
  if(c.rod){const[p1,p2]=[at(l,top-6,0),at(r,top-6,0)];q+=`<line x1="${p1[0]}" y1="${p1[1]}" x2="${p2[0]}" y2="${p2[1]}" stroke="#2b2a26" stroke-width="3"/>`}
  if(s.night)q+=poly(front(l,r,y0,top),'#1b1f17',`opacity="${(.72*(1-power)).toFixed(2)}"`)+(power>.02?poly(front(l,r,y0,top),'#ffb765',`opacity="${(.3*power).toFixed(2)}"`):'');
  g+=`<g clip-path="url(#${id}-${i})" data-part="c${i}">${q}</g>`+(s.sel===i?poly(front(l,r,y0,top),'none','class="sel"'):'');
  for(let n=0;n<c.drawers;n++){const o=s.drawers[i+'-'+n]||0,out=o*DEEP*{half:.5,most:.75,full:1}[a.pull],x1=l+.8,x2=r-.8,y1=y0+n*20+.6,y2=y1+18.6,z0=fz-3,z=z0+out,hot=s.hot==='w'+i+'-'+n;
   let w='';if(out>1){w=poly(flat(x1+1.5,x2-1.5,y1+2,z0,z),OAK.i)+poly(wall(x2-1.5,y1+2,y2-2,z0,z),OAK.s);
    if(a.inside==='clothes'&&s.clothes!==false)for(const h of [1,-1])for(let k=0;k<2;k++){const m=(x1+x2)/2+h*17;w+=poly(flat(m-14,m+14,y1+6+k*5,z0,z-3),CLOTH[(k+h+2)%6])}
    if(a.inside==='split')for(const f of [.33,.66])w+=poly(wall(x1+(x2-x1)*f,y1+2,y2-3,z0,z),OAK.d);
    w+=poly(wall(x1,y1,y2-2,z0,z),OAK.d)}
   w+=poly(front(x1,x2,y1,y2,z),hot?'#efd5ab':OAK.f)+poly(front(cx(i)-10,cx(i)+10,y1+9,y1+10.8,z+1),'#2b2a26','stroke="none"');
   if(s.night)w+=poly(front(x1,x2,y1,y2,z),'#1b1f17',`opacity="${(.6*(1-power)).toFixed(2)}" stroke="none"`);
   const tag=`<g data-part="w${i}-${n}">${w}</g>`;if(out>1)late.push([far(cx(i),fz+out/2)+n*.1,tag]);else g+=tag}
 });
 s.doors.forEach((o,i)=>{
  const[x1,x2]=slot(s,i),w=x2-x1,hot=s.hot==='d'+i;let q,depth,see=1,fill=hot?'#efd5ab':OAK.f;
  if(s.slide){const m=a.slide==='fade'?0:(i?1:-1)*o*w*.94,z=fz+2+(i?4:0);if(a.slide==='fade')see=1-o*.95;q=poly(front(x1+m,x2+m,-H/2,H/2,z),fill)+poly(front(...(i?[x2+m-9,x2+m-7]:[x1+m+7,x1+m+9]),-16,16,z+.5),'#2b2a26','stroke="none"');depth=100+i}
  else{const h=i%2?-1:1,end=i===0||i===5,t=o*Math.PI/180*(a.angle==='ninety'?90:a.angle==='wide'?160:end?115:90),X=h>0?x2:x1,p=(d,y)=>[X-h*d*Math.cos(t),y,fz+1+d*Math.sin(t)];
   if(h<0&&!end)see=1-.72*Math.min(1,o*1.4);
   const quad=(d1,d2,y1,y2)=>[p(d1,y1),p(d2,y1),p(d2,y2),p(d1,y2)];q=poly(quad(.4,w-.4,-H/2,H/2),o>.5?OAK.i:fill)+poly(quad(w-6,w-4.4,-17,17),'#2b2a26','stroke="none"');depth=far(X-h*w/2*Math.cos(t),fz+w/2*Math.sin(t))+(o<.02?-500:0)}
  if(s.night)q+=q.replace(/fill="[^"]+"/g,'fill="#1b1f17"').replace(/<polygon/g,'<polygon opacity=".6" stroke="none"');
  if(see>.06)late.push([depth,`<g data-part="d${i}" opacity="${see.toFixed(2)}">${q}</g>`])});
 // Light leaks between closed neighbours: strongly when one open door lights every strip.
 if(s.night&&!s.slide)for(let i=1;i<6;i++)if(s.doors[i]<.05&&s.doors[i-1]<.05){const x=slot(s,i)[1],k=a.light==='all'&&mean>.03?1:.25;late.push([200,poly(front(x-3,x+3,-H/2+2,H/2-2,fz+2),'#ffb765',`opacity="${.35*k}" stroke="none" pointer-events="none"`)+poly(front(x-.7,x+.7,-H/2+2,H/2-2,fz+2),'#ffd9a0',`opacity="${k}" stroke="none" pointer-events="none"`)])}
 g+=late.sort((x,y)=>x[0]-y[0]).map(x=>x[1]).join('');
 return `<svg class="ward ${s.night?'night':''} ${cls}" viewBox="-165 -128 318 262" aria-hidden="true"><defs>${defs}</defs>${g}</svg>`;
}
const fig=(svg,t)=>`<figure>${svg}<figcaption>${t}</figcaption></figure>`,duo=(...x)=>`<div class="duo2">${x.join('')}</div>`;
const chips=(list)=>`<div class="tb">${list.map(([t,c=''])=>`<span class="${c}">${t}</span>`).join('')}</div>`;
const doors=(...on)=>Array.from({length:6},(_,i)=>+on.includes(i)),ALL=[1,1,1,1,1,1];
/* From above: the body, two neighbouring doors and the angle. */
function above(v){const d=(x,h,t,c)=>{const r=t*Math.PI/180;return `<line x1="${x}" y1="60" x2="${(x-h*38*Math.cos(r)).toFixed(1)}" y2="${(60+38*Math.sin(r)).toFixed(1)}" stroke="${c}" stroke-width="4" stroke-linecap="round"/>`},end=v==='today'?115:v==='wide'?160:90,mid=v==='wide'?160:90;
 return `<svg class="top2" viewBox="0 0 250 128" aria-hidden="true"><rect x="45" y="12" width="160" height="46" fill="${OAK.i}" stroke="${OAK.l}"/><path d="M125 12v46M165 12v46M85 12v46" stroke="${OAK.l}"/>${d(205,1,end,'#55663a')}${d(125,-1,mid,'#b0683f')}<text x="203" y="122">${end}° בקצה</text><text x="97" y="122">${mid}° באמצע</text></svg>`}
const wave=(h,c='')=>`<div class="wave ${c}">${h.map(x=>`<i style="height:${x}%"></i>`).join('')}</div>`;
const WAVES={wood:[8,14,20,24,26,24,20,15,90,60,34,16,8,4],creak:[22,40,28,52,34,60,30,48,36,20,80,46,20,8],knock:[4,4,4,4,96,64,36,18,8,4,4,4,4,4]},LOW=x=>x.map(v=>v*.4);
const panel=(rows)=>`<div class="pnl">${rows.map(r=>`<span>${r}</span>`).join("")}</div>`,on=(t,c="")=>`<span class="btnx ${c}">${t}</span>`;
const SCENES={
 many:(c,v)=>wardrobe({a:c,...{free:{doors:doors(0,3),drawers:{'0-1':1}},one:{doors:doors(3)},cell:{doors:doors(0,1),drawers:{'0-1':1}}}[v]}),
 angle:(c,v)=>above(v),
 pull:(c,v)=>wardrobe({a:{...c,inside:'empty'},doors:doors(0,1),drawers:{'0-1':1}}),
 slide:(c,v)=>wardrobe({a:c,slide:true,doors:v==='none'?[0,0]:[1,0]}),
 pick:(c,v)=>duo(wardrobe({a:c,doors:doors(0,1),drawers:v==='second'?{}:{'0-1':1},sel:v==='apart'?1:0}),panel(v==='apart'?['תא 1',on('תא 2 ✓','hot')]:[on('תא 1 ✓','hot'),v==='second'?'עוד לחיצה תפתח':'תא 2'])),
 start:(c,v)=>wardrobe({a:c,doors:v==='open'?ALL:v==='ajar'?doors(0,1):doors()}),
 general:(c,v)=>`<div class="stk">${chips([['בזווית'],v==='gone'?['עם דלתות','cut']:['עם דלתות','hot'],['תאורה']])}${duo(fig(wardrobe({a:c,doors:doors(0,1),drawers:{'0-1':1}}),'לפני'),fig(wardrobe({a:c,doors:v==='all'?doors():doors(0,1),drawers:v==='all'?{}:{'0-1':1}}),v==='all'?'אחרי':v==='doors'?'המגירה חוסמת':'לחיצה על כל חלק'))}</div>`,
 hint:(c,v)=>`<div class="stk">${wardrobe({a:c,doors:doors(0),hot:v==='always'?'':'d3'})}${v==='hover'?'':`<span class="tipx">לחצו על דלת או מגירה כדי לפתוח${v==='once'?' ✕':''}</span>`}</div>`,
 inside:(c,v)=>wardrobe({a:{...c,pull:'full'},doors:doors(0,1),drawers:{'0-1':1}},'zoom'),
 light:(c,v)=>wardrobe({a:c,night:true,doors:doors(0,1)}),
 change:(c,v)=>duo(fig(wardrobe({a:c,doors:doors(0,1),drawers:{'0-1':1}}),'לפני השינוי'),fig(wardrobe({a:c,...{keep:{doors:doors(0,1),drawers:{'0-1':1}},close:{},reset:{doors:c.start==='closed'?doors():c.start==='ajar'?doors(0,1):ALL}}[v]}),'אחרי השינוי')),
 char:(c,v)=>wave(WAVES[v]),
 when:(c,v)=>duo(fig(wave(v==='close'?Array(14).fill(3):LOW(WAVES[c.char]),'s'),'פתיחה'),fig(wave(v==='open'?Array(14).fill(3):WAVES[c.char],'s'),'סגירה')),
 soft:(c,v)=>duo(fig(wave(v==='no'?WAVES[c.char]:LOW(WAVES[c.char]),'s'),'עם טריקה שקטה'),fig(wave(WAVES[c.char],'s'),'בלי')),
 volume:(c,v)=>v==='bar'?`<div class="stk">${wave(WAVES[c.char].map(x=>x*.7),'s')}<div class="slid"><i></i></div></div>`:wave(WAVES[c.char].map(x=>x*(v==='low'?.35:.85))),
 where:(c,v)=>`<div class="stk">${chips([['עם דלתות'],['הסתרת בגדים'],['תאורה'],...(v==='tools'?[['צליל','hot']]:[])])}${v==='access'?panel(['<b>התאמות נגישות</b>','ניגודיות גבוהה','עצירת תנועה',on('צליל בארון','hot')]):wardrobe({a:c,doors:doors(0)},'small')}${v==='ask'?`<span class="tipx">להפעיל צליל? ${on('כן','hot')} ${on('לא')}</span>`:''}</div>`,
 keep:(c,v)=>panel(['<b>היום</b>',on('צליל: דולק','hot'),'<b>מחר, בביקור הבא</b>',v==='yes'?on('צליל: דולק','hot'):on('צליל: כבוי')]),
 call:(c,v)=>duo(panel(['<b>סוכנת אוטומטית</b>','„רשמתי רוחב 240 סנטימטר"',on('מדברת','hot')]),fig(wave({mute:Array(14).fill(3),quiet:WAVES[c.char].map(x=>x*.2),same:WAVES[c.char]}[v],'s'),'צליל הארון')),
 keys:(c,v)=>v==='panel'?duo(wardrobe({a:c,doors:doors(0,1),drawers:{'0-1':1}}),panel(['<b>תא 1 (מימין)</b>',on('סגירת דלת ימנית'),on('סגירת מגירה 2','focus'),on('פתיחת מגירה 1')])):v==='walk'?`<div class="stk">${wardrobe({a:c,doors:doors(0),hot:'d3'})}<div class="tb"><span>→</span><span>←</span><span class="hot">רווח</span></div></div>`:`<div class="stk">${wardrobe({a:c,doors:doors(0)})}<div class="tb">${[1,2,3,4,5,6].map(n=>`<span class="${n===1?'hot':''}">${n}</span>`).join('')}</div></div>`,
 screens:(c,v)=>`<ul class="scr">${['תכנון','סיכום והמתנה','הצעת המחיר','מסך הנגר'].map((t,i)=>`<li class="${i<{plan:1,client:3,every:4}[v]?'on':''}">${t}<span>${i<{plan:1,client:3,every:4}[v]?'נפתח בלחיצה':'כמו היום'}</span></li>`).join('')}</ul>`};
