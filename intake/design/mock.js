/* Small desktop browser windows drawn from the choices so far. Everything here is fixed text, never user input. */
const PAL={
 tape:{b:'#ffffff',i:'#24150d',m:'#ffd21f',o:'#24150d',s:'#f3ebe3',w:'#d9a566',d:'#b57d42'},
 walnut:{b:'#2b1a12',i:'#fbf1e6',m:'#e0a25c',o:'#24150d',s:'#432c20',w:'#a8693a',d:'#7d4a26'},
 white:{b:'#ffffff',i:'#14213a',m:'#1f4fd8',o:'#ffffff',s:'#e9eef8',w:'#dcc29b',d:'#c4a477'},
 olive:{b:'#f4f1e6',i:'#23291c',m:'#55663a',o:'#ffffff',s:'#e2e1cd',w:'#c79a63',d:'#a67b48'}};
const MIC='<div class="ci"><svg viewBox="0 0 24 24"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4"/></svg></div>';
const ward=(c,{glow,mark,mat,grab}={})=>{
 const p=PAL[c.pal],L=c.draw==='line',body=L?'none':mat||p.w,front=L?'none':p.d,st=L?p.i:'#3a2417',x0=18,W=124,y0=16,H=100;
 const r=(x,y,w,h,f)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${f}" stroke="${st}" stroke-width="1.4"/>`;
 const s=W/3;let g='';
 if(c.draw==='deep')g+=`<path d="M${x0} ${y0}l14-9h${W}v${H}l-14 9z" fill="${p.d}" stroke="${st}" stroke-width="1.4"/>`;
 g+=r(x0,y0,W,H,body)+(L?'':`<rect x="${x0+3}" y="${y0+3}" width="${W-6}" height="${H-6}" fill="#0002"/>`);
 g+=r(x0+s,y0,s,H,'none');
 for(const i of[1,2,3,4])g+=`<path d="M${x0+s} ${y0+i*20}h${s}" stroke="${st}" stroke-width="2"/>`;
 for(const i of[0,2])g+=`<path d="M${x0+i*s+4} ${y0+12}h${s-8}" stroke="${st}" stroke-width="2.5"/>`+r(x0+i*s,y0+64,s,18,front)+r(x0+i*s,y0+82,s,18,front);
 if(!L)for(const i of[0,2])for(const j of[0,1,2,3])g+=`<path d="M${x0+i*s+9+j*7} ${y0+13}l-3 6v${22+j*3}h7v-${22+j*3}z" fill="${['#f2efe9','#8fa3b5','#c9534a','#5c6b73'][j]}"/>`;
 g+=`<path d="M${x0} 124h${W}M${x0} 121v6M${x0+W} 121v6" stroke="${mark?'#c9211a':p.i}" stroke-width="${mark?2.5:1}"/>`+
  `<text x="80" y="138" text-anchor="middle" font-size="11" font-weight="700" fill="${mark?'#c9211a':p.i}">240 ס״מ</text>`;
 if(glow)g=`<rect x="${x0-6}" y="${y0-6}" width="${W+12}" height="${H+12}" rx="4" fill="none" stroke="${p.m}" stroke-width="7" opacity=".55"/>`+g;
 if(grab)g+=`<circle cx="${x0}" cy="66" r="9" fill="${p.m}" stroke="${p.i}"/><path d="M${x0-4} 66h8m-8 0l3-3m-3 3l3 3m5-3l-3-3m3 3l-3 3" stroke="${p.o}" fill="none"/>`;
 return `<svg viewBox="0 0 160 144" aria-hidden="true">${g}</svg>`};
const wave=()=>`<div class="wv">${[10,20,30,16,34,24,12,28,18,8].map(h=>`<i style="height:${h}px"></i>`).join('')}</div>`;
const rows=a=>a.map(([x,y])=>`<div class="s row"><span>${x}</span><b class="n">${y}</b></div>`).join('');
const pane=(html,w=112)=>`<div class="col" style="flex:0 0 ${w}px">${html}</div>`;
const stage=(c,o)=>`<div class="stg">${ward(c,o)}</div>`;
const FIELDS=[['רוחב','240'],['גובה','240'],['דלתות','פתיחה'],['תאים','3']];
const SCREENS={
 home:c=>pane(`<h6 style="font-size:21px;margin-top:14px">מתכננים ארון, מקבלים מחיר</h6><span>ספרו מה צריך, והארון נבנה מולכם.</span><div class="b" style="align-self:flex-start;padding-inline:14px">מתחילים לתכנן</div>`,140)+stage(c),
 plan:c=>c.flow==='wizard'?pane(`<div class="dots"><i class="x"></i><i class="x"></i><i></i><i></i><i></i></div><h6>מה רוחב הקיר?</h6><div class="s big" style="text-align:center">240</div><div class="row"><div class="s" style="text-align:center">חזרה</div><div class="b">הבא</div></div>`,130)+stage(c)
  :c.flow==='chat'?pane(`<div class="it">מה הרוחב?</div><div class="me">שניים ארבעים</div><div class="it">רשמתי 240. דלתות הזזה?</div>${MIC}`,128)+stage(c)
  :pane(`${rows(FIELDS)}<div class="b">המשך</div>`)+stage(c),
 pos:c=>c.pos==='center'?pane(rows([['רוחב','240'],['גובה','240'],['עומק','60']]),70)+stage(c)+pane(rows([['תאים','3'],['מדפים','5'],['מגירות','4']]),70)
  :c.pos==='full'?`<div class="stg" style="margin:-8px -10px;transform:scale(1.08)">${ward(c)}</div><div class="ab s col" style="top:12px;right:10px;width:92px;border:2px solid var(--m);background:var(--b)"><b>חלוקה פנימית</b>${rows([['תאים','3'],['מדפים','5']])}</div>`
  :pane(rows([['רוחב','240'],['גובה','240'],['תאים','3'],['מדפים','5'],['מגירות','4']]))+stage(c),
 voice:c=>{const a={mic:MIC,wave:wave(),glow:'<b style="text-align:center;margin-top:auto">דברו אל הארון</b>',
   face:`<div class="row" style="justify-content:center;margin-top:auto"><svg class="n" viewBox="0 0 48 48" style="width:44px;height:44px;flex:none"><circle cx="24" cy="24" r="23" fill="var(--m)"/><path d="M8 44c2-10 30-10 32 0" fill="#3a5a78"/><circle cx="24" cy="23" r="10" fill="#e9b98f"/><path d="M12 18c2-13 22-13 24 0z" fill="#c9211a"/><path d="M10 18h28" stroke="#24150d" stroke-width="2"/><path d="M17 26c3 8 11 8 14 0-4 2-10 2-14 0z" fill="#5b3a22"/></svg><b class="n">יוסי הנגר</b></div>`}[c.agent];
  const t={cap:'<b style="font-size:17px;line-height:1.2">"רוחב 240, רשמתי"</b>',bub:'<div class="me">שניים ארבעים</div><div class="it">רשמתי 240. מה הגובה?</div>',mark:''}[c.talk];
  return pane(t+a,124)+stage(c,{glow:c.agent==='glow',mark:c.talk==='mark'})},
 dims:c=>pane('<h6>רוחב הארון</h6>'+{step:'<div class="row"><div class="b n big">+</div><div class="s big" style="text-align:center">240</div><div class="b n big">−</div></div><span>אפשר גם להקליד</span>',
  slide:'<div class="big" style="text-align:center">240</div><div style="height:42px;background:repeating-linear-gradient(90deg,#24150d 0 2px,transparent 2px 12px) bottom/100% 14px no-repeat,#ffd21f;position:relative"><i class="ab" style="left:50%;top:0;bottom:0;width:3px;background:#c9211a"></i></div><span>גוררים את הסרט</span>',
  drag:'<div class="big">240</div><span>תפסו את הקצה בעכבר ומשכו כדי להרחיב</span>'}[c.dim],130)+stage(c,{grab:c.dim==='drag'}),
 material:c=>{const M=[['#d9b98a','אלון','₪'],['#7a4a2b','אגוז','₪₪'],['#efece6','לבן','₪'],['#5f6b66','ירוק עשן','₪₪₪']];
  return c.mat==='tiles'?pane(`<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px">${M.map(([h,n],i)=>`<div><div class="sw" style="height:52px;background:repeating-linear-gradient(92deg,#0000 0 6px,#0001 6px 8px),${h};${i===1?'outline:3px solid var(--m)':''}"></div>${n}</div>`).join('')}</div>`,140)+stage(c,{mat:'#7a4a2b'})
  :c.mat==='list'?pane(M.map(([h,n,k])=>`<div class="s row" style="padding:3px 6px"><i class="n" style="width:24px;height:24px;background:${h};border-radius:var(--r)"></i><span><b>${n}</b><br>קל לניקוי</span><b class="n">${k}</b></div>`).join(''),150)+stage(c,{mat:'#7a4a2b'})
  :`<div class="col" style="flex:1">${stage(c,{mat:'#7a4a2b'})}<div class="row">${M.map(([h],i)=>`<i style="height:26px;border-radius:var(--r);background:${h};border:${i===1?'3px solid var(--m)':'1px solid #0003'}"></i>`).join('')}</div></div>`},
 price:c=>c.price==='bar'?pane(rows(FIELDS))+`<div class="stg" style="margin-bottom:26px">${ward(c)}</div>`+`<div class="b ab row" style="inset:auto 0 0;border-radius:0;padding:7px 12px"><span style="text-align:start">טווח מחיר</span><b class="n" style="font-size:14px">11,000 עד 14,900 ₪</b></div>`
  :c.price==='end'?pane(`<h6>הארון מוכן</h6><div class="s">טווח המחיר<div class="big" style="font-size:18px;margin-top:4px">11,000 עד 14,900 ₪</div></div><div class="b">שליחה לנגרייה</div>`,130)+stage(c)
  :pane(`<h6 style="font-size:14px">11,000 עד 14,900 ₪</h6><span>מה הכי משפיע:</span>${[['עבודה',90],['לוחות',80],['התקנה',38],['מגירות',28]].map(([n,w])=>`<div>${n}<div style="height:8px;width:${w}%;background:var(--m);border-radius:var(--r)"></div></div>`).join('')}`,140)+stage(c),
 quote:c=>c.quote==='doc'?`<div class="col" style="flex:0 0 220px;margin:auto;height:100%;border:1px solid var(--s);padding:8px 12px;box-shadow:0 2px 8px #0002"><div class="row" style="border-bottom:2px solid var(--i);padding-bottom:4px"><h6>הצעת מחיר</h6><span class="n">מס׳ 128</span></div>${['ארון 240 על 240','6 דלתות פתיחה','4 מגירות','הובלה והתקנה'].map(x=>`<div style="border-bottom:1px solid var(--s);padding-bottom:3px">${x}</div>`).join('')}<div class="row"><b>סה״כ כולל מע״מ</b><b class="n">12,900 ₪</b></div></div>`
  :c.quote==='show'?`<div style="flex:1;display:flex;background:var(--s);margin:-10px 0 -10px -10px">${ward(c)}</div>`.replace(/^/,pane(`<h6 style="margin-top:22px">הארון של דנה</h6><div class="big">12,900 ₪</div><div class="b">מאשרים ומתחילים</div>`,120))
  :`<div style="flex:1;display:grid;grid-template:minmax(0,1fr) minmax(0,1fr)/1fr 1fr;gap:8px;min-height:0"><div class="s" style="display:flex;min-height:0">${ward(c)}</div><div class="s"><b>מידות</b><br>רוחב 240, גובה 240, עומק 60</div><div class="s"><b>חומר</b><br>אגוז, 6 דלתות, 4 מגירות</div><div class="s col" style="gap:3px"><b style="font-size:16px">12,900 ₪</b><div class="b" style="padding:4px">אישור</div></div></div>`,
 owner:c=>c.owner==='next'?pane(`<b>אחר כך (5)</b>${rows([['משה, 180','יום'],['רונית, 310','יום'],['אבי, 120','יום']])}`)+`<div class="col" style="flex:1"><span>הבא בתור, מחכה 5 שעות</span><h6>דנה, ארון 240</h6><div class="row" style="flex:1;min-height:0">${stage(c)}<div class="col" style="flex:0 0 76px"><b style="font-size:14px">12,900 ₪</b><div class="b">אישור</div></div></div></div>`
  :c.owner==='list'?`<div class="col" style="flex:1;gap:4px"><div class="row" style="font-weight:700"><span>לקוח</span><span>ארון</span><span>מחיר</span><span>מצב</span></div>${[['דנה','240','12,900 ₪','ממתין 5 שעות'],['משה','180','9,400 ₪','ממתין יום'],['רונית','310','17,200 ₪','ממתין יום'],['אבי','120','6,800 ₪','נשלח'],['גיל','200','10,300 ₪','אושר']].map(r=>`<div class="s row" style="padding:4px 6px">${r.map(x=>`<span>${x}</span>`).join('')}</div>`).join('')}</div>`
  :`<div class="row" style="align-items:stretch;flex:1;gap:7px">${[['ממתין',['דנה, 240','משה, 180','רונית, 310']],['נשלח',['אבי, 120','נועה, 260']],['אושר',['גיל, 200']]].map(([t,n])=>`<div class="s col" style="gap:5px"><b>${t} (${n.length})</b>${n.map(x=>`<div style="background:var(--b);padding:6px;border-radius:var(--r);border:1px solid var(--m)">${x}</div>`).join('')}</div>`).join('')}</div>`,
};
const PIPE={
 live:['Claude 3D: דגם מדויק של כל חלק','Blender: חומרים ואור, קובץ מודל אחד','Three.js: מודל חי בדפדפן'],
 split:['Claude 3D: דגם מדויק של כל חלק','Blender: חומרים ואור, מודל וגם תמונות','Three.js: מודל חי, ותמונות למחשב חלש'],
 frames:['Claude 3D: דגם מדויק של כל חלק','Blender: כ־100 תמונות של הפירוק','Three.js: מחליף תמונה לפי הגלילה']};
function mock(screen,c){
 if(screen==='pipe')return `<div class="pipe">${PIPE[c.pipe].map(x=>`<div>${x}</div>`).join('')}</div>`;
 const p=PAL[c.pal],nav=screen==='owner'?['פניות','מחירון','כללי נגרות']:['תכנון ארון','עבודות','צור קשר'];
 return `<div class="win" aria-hidden="true" style="--b:${p.b};--i:${p.i};--m:${p.m};--o:${p.o};--s:${p.s};--r:${c.rad};--f:'${c.font}'"><div class="tb"><i></i><i></i><i></i><u></u></div><div class="nv"><b>הנגרייה</b>${nav.map(x=>`<span>${x}</span>`).join('')}</div><div class="bd">${SCREENS[screen](c)}</div></div>`}
