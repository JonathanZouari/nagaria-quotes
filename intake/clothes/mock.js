/* Sizes are cm. Heights count up from the cell's inner floor, like rodAt and shelvesAt in backend/app/design.py. */
const PAL={brand:['#e9e4d6','#55663a','#8a9a86','#b0683f','#38424a','#cdbf9f'],bright:['#d9452b','#f2b51d','#2d7dd2','#3fa34d','#e86fa0','#6c4ab6'],clay:['#f3f1ec','#e6e2d8']};
const WOOD={c:'#d9b98a',g:'#8f6330',back:'#c9a77a'};
const CELL={h:200,rod:194,shelves:[94,47],b:1.8};
/* Outlines seen from the side: u across the depth, v down from the shoulders. */
const SHAPE={
 shirt:{w:45,len:75,t:3.5,p:[[-6,0],[-19,-3],[-22.5,-22],[-17,-25],[-17,-75],[17,-75],[17,-25],[22.5,-22],[19,-3],[6,0],[0,-4]]},
 trousers:{w:30,len:55,t:3,p:[[-15,0],[15,0],[14,-55],[2,-55],[0,-18],[-2,-55],[-14,-55]]},
 dress:{w:44,len:90,t:3.5,p:[[-6,0],[-15,-2],[-14,-25],[-22,-90],[22,-90],[14,-25],[15,-2],[6,0],[0,-6]]}};
SHAPE.coat={w:48,len:92,t:6,p:SHAPE.shirt.p.map(([u,v])=>[u*48/45,v*92/75])};
const MIX=['shirt','trousers','shirt','dress','shirt','trousers'];
const ITEM={towel:{h:5,w:32,d:30,max:4,r:2.2},sweater:{h:8,w:30,d:30,max:3,r:3},box:{h:25,w:30,d:30,max:1,r:.5}};

/* Everything that adapts to the cell: how many, where, and how big. The cards and the 3D model both draw this. */
function layout(c,w,d=60){
 const pal=PAL[c.color]||PAL.brand,inner=d-1,fit=inner-2,full=Math.max(1,Math.floor((w-8)/8)+1);
 const n=c.fit==='fixed'?6:c.fit==='half'?Math.max(1,Math.round(full*.6)):full;
 const at=i=>c.fit==='fixed'?4+i*(w-8)/(n-1):c.fit==='half'?w-4-i*8:(w-(n-1)*8)/2+i*8;
 const hang=Array.from({length:n},(_,i)=>{
  const type=c.hang==='coat'?(i===n-1&&n>1?'coat':'shirt'):c.hang==='mix'?MIX[i%MIX.length]:'shirt',s=SHAPE[type],k=Math.min(1,fit/s.w);
  const su=c.size==='real'?1:k,sv=c.size==='shrink'?k:1;
  return{type,x:at(i),su,sv,w:s.w*su,len:s.len*sv,t:s.t,color:pal[i%pal.length]}});
 const ns=Math.max(1,Math.floor((w-4)/36)),stacks=[];
 [[CELL.shelves[1]+CELL.b,CELL.shelves[0]],[0,CELL.shelves[1]]].forEach(([y,top],f)=>{
  for(let j=0;j<ns;j++){
   const kind=c.shelf==='towels'||(j+f)%2===0?'towel':c.shelf==='sweaters'?'sweater':'box',it=ITEM[kind];
   const count=Math.max(0,Math.min(it.max,Math.floor((top-y-6)/it.h)));
   stacks.push({y,x:w/ns*(j+.5),kind,h:it.h,r:it.r,w:Math.min(kind==='towel'&&w<36?22:it.w,w-3),d:Math.min(it.d,inner-4),
    items:Array.from({length:count},(_,k)=>kind==='box'?'#cdbf9f':pal[(j*2+k+f*3)%pal.length])})}});
 return{hang,stacks,inner,w,d};
}
console.assert([25,40,80,120,300].map(w=>layout({fit:'spaced'},w).hang.length).join()==='3,5,10,15,37','spaced counts');
console.assert(layout({fit:'fixed'},40).hang.length===6&&layout({fit:'half'},80).hang.length===6,'fixed and half counts');
console.assert(layout({size:'real'},80,35).hang[0].w===45&&Math.round(layout({size:'squeeze'},80,35).hang[0].w)===32,'depth fit');
console.assert(layout({shelf:'towels'},80).stacks.map(s=>s.items.length).join()==='4,4,4,4','towel stacks');

/* Front view of one cell. */
function cellSVG(c,w,show=true,d=60){
 const L=layout(c,w,d),Y=v=>CELL.h-v,R=Y(CELL.rod);
 const board=(y)=>`<rect x="0" y="${Y(y+CELL.b)}" width="${w}" height="${CELL.b}" fill="${WOOD.c}" stroke="${WOOD.g}"/>`;
 const clothes=show?L.hang.map(g=>`<path class="hk" d="M${g.x} ${R+3}V${R-1.4}a1.5 1.5 0 1 1 1.5 1.5"/><rect class="it" x="${g.x-g.t/2}" y="${R+3}" width="${g.t}" height="${g.len}" rx="1" fill="${g.color}"/>`).join('')
  +L.stacks.map(s=>s.items.map((col,k)=>`<rect class="it" x="${s.x-s.w/2}" y="${Y(s.y+(k+1)*s.h)}" width="${s.w}" height="${s.h}" rx="${s.r}" fill="${col}"/>`).join('')).join(''):'';
 return `<svg class="cl" viewBox="-4 -4 ${w+8} ${CELL.h+8}" aria-hidden="true"><rect x="-2" y="-2" width="${w+4}" height="${CELL.h+4}" fill="${WOOD.c}" stroke="${WOOD.g}"/><rect x="0" y="0" width="${w}" height="${CELL.h}" fill="${WOOD.back}"/>${CELL.shelves.map(board).join('')}${clothes}<line class="rod" x1="0" x2="${w}" y1="${R}" y2="${R}"/></svg>`;
}
/* Side view of the hanging space: the shirt's own outline against the depth. */
function sideSVG(c,d=35){
 const L=layout(c,80,d),g=L.hang[0],x0=L.inner/2,top=9,out=Math.max(0,(g.w-L.inner)/2);
 const pts=SHAPE.shirt.p.map(([u,v])=>`${(x0+u*g.su).toFixed(1)},${(top-v*g.sv).toFixed(1)}`).join(' ');
 const fl=top+75*g.sv+12;
 return `<figure class="side"><svg viewBox="-12 -4 ${L.inner+24} ${fl+6}" aria-hidden="true"><rect x="0" y="0" width="${L.inner}" height="${fl}" fill="${WOOD.back}"/><rect x="-2" y="-2" width="2" height="${fl+2}" fill="${WOOD.c}" stroke="${WOOD.g}"/><rect x="0" y="-2" width="${L.inner+2}" height="2" fill="${WOOD.c}" stroke="${WOOD.g}"/><rect x="${L.inner}" y="0" width="1.8" height="${fl}" class="door"/><polygon class="it" points="${pts}" fill="${g.color==='#e9e4d6'?'#55663a':g.color}"/><circle cx="${x0}" cy="6" r="1.4" fill="#2b2a26"/>${out>.4?`<rect class="bad" x="${L.inner}" y="${top+2}" width="${out}" height="${70*g.sv}"/><rect class="bad" x="${-out}" y="${top+2}" width="${out}" height="${70*g.sv}"/>`:''}</svg>
<figcaption>${out>.4?`בולטת ${Math.round(out*2)/2} ס״מ מכל צד`:'נכנסת לעומק'} · אורך ${Math.round(g.len)} · רוחב ${Math.round(g.w)} ס״מ</figcaption></figure>`;
}
/* Close-up of one shirt and one towel at each level of detail. */
function detailSVG(c){
 const col=(PAL[c.color]||PAL.brand)[1],T=x=>`translate(${x} 0)`;
 const poly=SHAPE.shirt.p.map(([u,v])=>`${u},${-v}`).join(' ');
 const shirt={box:`<rect class="it" x="-22.5" y="0" width="45" height="75" fill="${col}"/>`,
  low:`<polygon class="it" points="${poly}" fill="${col}"/>${SHAPE.shirt.p.map(([u,v])=>`<circle cx="${u}" cy="${-v}" r=".9" class="vx"/>`).join('')}<path class="hk" d="M-19 3L0 -4L19 3M0 -4V-7a2 2 0 1 1 2 2"/>`,
  rich:`<path class="it" fill="${col}" d="M-6 0Q-13 0 -19 3Q-22 11 -22.5 22L-17 25Q-18 50 -17 75Q0 77 17 75Q18 50 17 25L22.5 22Q22 11 19 3Q13 0 6 0Q0 5 -6 0Z"/><path class="fd" d="M-10 30q2 15 0 30M9 34q-2 12 0 26M-6 0L0 9L6 0"/><path class="hk" d="M-19 3Q0 -6 19 3M0 -2V-7a2 2 0 1 1 2 2"/>`}[c.detail];
 const towel={box:'<rect class="it" x="0" y="0" width="34" height="10" fill="#e9e4d6"/>',
  low:'<path class="it" fill="#e9e4d6" d="M0 0H29L34 5L29 10H0Z"/><path class="fd" d="M0 5H28"/>',
  rich:'<path class="it" fill="#e9e4d6" d="M0 0H29A5 5 0 0 1 29 10H0Z"/><path class="fd" d="M1 3.3H29M1 6.7H29"/>'}[c.detail];
 return `<svg class="det" viewBox="-26 -10 98 92" aria-hidden="true"><g>${shirt}</g><g transform="${T(34)} translate(0 60)">${towel}</g></svg>`;
}
const TB=extra=>`<div class="tb"><span>מלפנים</span><span>בזווית</span><span>עם דלתות</span>${extra}</div>`;
const SCR=['דף הפתיחה','תכנון','סיכום','הצעה','אצל הנגר'],ON={customer:[0,1,1,1,0],plan:[0,1,0,0,0],all:[0,1,1,1,1]};
/* The picture for one option. c already holds that option, and the other questions' choices so far. */
const SCENES={
 cell:c=>cellSVG(c,80),
 fit:c=>`<div class="fit">${[40,80,120].map(w=>`<figure>${cellSVG(c,w)}<figcaption>${w} ס״מ: ${layout(c,w).hang.length}</figcaption></figure>`).join('')}</div>`,
 size:c=>sideSVG(c),
 detail:c=>detailSVG(c),
 toggle:c=>c.toggle==='panel'?`<div class="duo"><div class="pnl"><b>חלוקה פנימית</b><span>תלייה</span><span>מדפים: 2</span><span class="sw">בגדים לדוגמה<i></i></span></div><div class="stg">${TB('')}${cellSVG(c,80)}</div></div>`
  :`<div class="stg">${TB(c.toggle==='swap'?'<span class="hot">הסתרת בגדים</span>':'<span class="hot pressed">בגדים לדוגמה</span>')}${cellSVG(c,80)}</div>`,
 start:c=>{const [a,b]={remember:[1,0],hidden:[0,0],always:[1,1]}[c.start];
  return `<div class="pair">${[['בכניסה הראשונה',a],['למחרת, אחרי שהסתירה',b]].map(([t,on])=>`<figure>${cellSVG(c,60,!!on)}<figcaption>${t}${on?'':': ריק'}</figcaption></figure>`).join('')}</div>`},
 where:c=>`<ul class="scr">${SCR.map((t,i)=>`<li class="${ON[c.where][i]?'on':''}"><b>${t}</b><span>${ON[c.where][i]?'בגדים ומתג':'בלי בגדים'}</span></li>`).join('')}</ul>`,
 done:c=>`<ul class="ck">${{tests:['כמה חולצות ומגבות בכל רוחב, מ־25 ס״מ ועד 3 מטר','בדפדפן: המתג מסתיר, מציג ונזכר','תמונה של תא ב־40, 80 ו־120 ס״מ'],eye:['מגדילים ומקטינים תא','בודקים בעיניים שלא נראה מוזר'],speed:['כמה חולצות ומגבות בכל רוחב','בדפדפן: המתג מסתיר, מציג ונזכר','ארון של 10 תאים מסתובב חלק']}[c.done].map(t=>`<li>${t}</li>`).join('')}</ul>`};
