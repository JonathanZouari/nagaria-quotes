/* A small copy of the real planning screen. Every size is in em, so one drawing serves the cards and the live model. */
const MAN='<svg class="man" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="4" r="2.4"/><path d="M4 8.5l8 1.6 8-1.6M12 10v5M12 15l-3.6 6.5M12 15l3.6 6.5"/></svg>';
const TOOLS=[['motion','עצירת תנועה'],['under','קו מתחת לקישורים'],['space','ריווח גדול'],['font','גופן פשוט'],['gray','גווני אפור'],['head','הדגשת כותרות'],['cursor','סמן גדול'],['guide','סרגל קריאה']];
const COUNT={few:1,some:4,many:8};
const wardrobe=open=>{const door=(x,d)=>`<g class="door" style="--d:${d}px"><rect x="${x}" y="10" width="36" height="130" fill="#d9b98a" stroke="#8f6330"/><path d="M${d<0?x+31:x+5} 65v20" stroke="#2b2a26" stroke-width="2.5"/></g>`;
 return `<svg class="ward${open?' open':''}" viewBox="0 0 230 150" aria-hidden="true"><rect x="43" y="10" width="144" height="130" fill="#b98f57" stroke="#8f6330"/><path d="M91 10v130M139 10v130M139 48h48M91 36h48M91 62h48M91 88h48M91 114h48M43 48h48" stroke="#8f6330" stroke-width="2"/><rect x="142" y="104" width="42" height="15" fill="#d9b98a" stroke="#8f6330"/><rect x="142" y="121" width="42" height="16" fill="#d9b98a" stroke="#8f6330"/>${door(43,-26)}${door(151,26)}</svg>`};
const entry=(c,live,open)=>`<button type="button" class="acc ${c.place} i-${c.icon}" ${live?`data-act="menu" aria-expanded="${!!open}"`:'tabindex="-1"'} ${c.icon==='icon'?'aria-label="נגישות"':''}>${c.icon==='text'?'':MAN}${c.icon==='icon'?'':'<span>נגישות</span>'}</button>`;
function menu(c,st,live){
 const b=(act,on,t)=>`<button type="button" ${live?`data-act="${act}"`:'tabindex="-1"'} aria-pressed="${!!on}">${t}</button>`;
 const size=c.size==='three'?[0,1,2].map(i=>b('size:'+i,st.size===i,['רגיל','גדול','גדול מאוד'][i])).join(''):c.size==='steps'?b('less',0,'א−')+b('more',0,'א+'):b('size:'+(st.size?0:1),st.size,'טקסט גדול');
 const hc=c.contrast==='two'?b('hc:dark',st.hc==='dark','כהה')+b('hc:light',st.hc==='light','בהירה'):b('hc:'+c.contrast,st.hc===c.contrast,'ניגודיות גבוהה');
 return `<div class="menu m-${c.menu} at-${c.place}" role="group" aria-label="התאמות נגישות"><b>התאמות נגישות</b><div class="r">${size}</div><div class="r">${hc}</div>${TOOLS.slice(0,COUNT[c.tools]).map(([k,t])=>b('x:'+k,st.x?.[k],t)).join('')}${c.link==='foot'?'':'<u>הצהרת נגישות</u>'}</div>`;
}
/* st: what the visitor turned on. foc: draws the keyboard frame without real focus, for the cards. */
function site(c,st={},live=false,foc=''){
 const tab=live?'':'tabindex="-1"',f=n=>foc===n?' foc':'',on=Object.keys(st.x??{}).filter(k=>st.x[k]).map(k=>' x-'+k).join('');
 const e=entry(c,live,st.open);
 return `<div class="s f-${c.focus} z${st.size??0}${st.hc?' hc-'+st.hc:''}${on}"${live?' id="live"':' aria-hidden="true"'}>
<div class="nv"><strong>הנגרייה</strong><u>רוצים שנתקשר?</u>${c.place==='top'?e:''}</div>
<div class="bd"><div class="pn"><h6>מידות</h6>${['רוחב','גובה'].map((t,i)=>`<p><span>${t}</span><button type="button" ${tab} class="q${i?'':f('plus')}" aria-label="${t}, יותר">+</button><i>240</i><button type="button" ${tab} class="q" aria-label="${t}, פחות">−</button></p>`).join('')}<h6>דלתות</h6><p><button type="button" ${tab} class="q w sel">פתיחה</button><button type="button" ${tab} class="q w">הזזה</button></p></div>
<div class="sg">${wardrobe(st.apart)}</div>${c.place==='top'?'':e}${st.open?menu(c,st,live):''}<div class="rule"></div></div>
<div class="pr"><b>13,000 עד 17,600 ₪</b><button type="button" ${tab} class="q${f('next')}">לסיכום</button></div>
${c.link==='menu'?'':'<div class="ft"><u>הצהרת נגישות</u></div>'}</div>`;
}
/* The picture for one option. c already holds that option. */
const SCENES={
 place:c=>site(c),
 icon:c=>`<div class="zoom s"><div class="nv"><strong>הנגרייה</strong>${entry({...c,place:'top'})}</div></div>`,
 menu:c=>site(c,{open:true}),
 tools:c=>`<div class="s only">${menu({...c,menu:'list',link:'foot'},{size:0})}</div>`,
 contrast:c=>c.contrast==='two'?`<div class="pair">${site(c,{hc:'dark'})}${site(c,{hc:'light'})}</div>`:site(c,{hc:c.contrast}),
 size:c=>`<div class="s only sz">${menu({...c,menu:'list',link:'foot',tools:'few'},{size:1})}<p class="ex"><span>רוחב</span> <span>רוחב</span> <span>רוחב</span></p></div>`,
 focus:c=>`<div class="fo"><div class="s f-${c.focus}"><button tabindex="-1" class="q foc">רוחב +</button></div><div class="s f-${c.focus} gr"><button tabindex="-1" class="q foc">לסיכום</button></div></div>`,
 motion:c=>`<div class="hero s"><div><h6>${c.motion==='still'?'26 חלקים. ארון אחד.':'מתכננים ארון, מקבלים מחיר'}</h6>${c.motion==='button'?'<button tabindex="-1" class="q">עצירת תנועה</button>':c.motion==='still'?'<span>דלתות, מגירות, מדפים וגוף</span>':'<span>בלי כפתור</span>'}</div><div class="${c.motion==='still'?'':'mv'}">${wardrobe(true)}</div></div>`,
 talk:(c,o)=>`<div class="talk"><b>קורא המסך:</b>${o[5].map(t=>`<p>${t}</p>`).join('')}</div>`,
 errors:c=>`<div class="s form">${c.errors==='both'?'<div class="er">צריך לתקן: <u>טלפון</u></div>':''}<span>שם</span><i>נועה</i><span>טלפון</span><i class="${c.errors==='browser'?'':'bad'}">${c.errors==='browser'?'&nbsp;':'050-12'}</i>${c.errors==='browser'?'<em>יש למלא שדה זה</em>':'<b class="er">חסרות ספרות. לדוגמה: 050-1234567</b>'}</div>`,
 help:c=>`<div class="s form"><h6>קשה לתכנן כאן?</h6>${{call:'<span>טלפון</span><i>050-1234567</i><button tabindex="-1" class="q go">חזרו אליי</button>',phone:'<span>אפשר להתקשר לנגרייה:</span><h6 class="tel">03-5550100</h6>',whatsapp:'<span>כותבים לנו, ואנחנו עוזרים לתכנן.</span><button tabindex="-1" class="q go">פתיחת וואטסאפ</button>'}[c.help]}</div>`,
 link:c=>site(c,{open:c.link!=='foot'}),
 who:c=>`<div class="s form"><h6>פנייה בנושא נגישות</h6><span>שם</span><i>${{owner:'הנגר',office:'מישהו מהצוות',later:'יושלם בהמשך'}[c.who]}</i><span>טלפון ומייל</span><i>${c.who==='later'?'יושלם בהמשך':'לפי מה שתכתבו'}</i></div>`,
 check:c=>`<ul class="ck">${{expert:['מעבר על כל המסכים','דוח עם מה לתקן','בדיקה חוזרת'],people:['תכנון ארון עם קורא מסך','תכנון ארון במקלדת בלבד','שיחה על מה היה קשה'],auto:['סריקה אוטומטית','מעבר במקלדת','הגדלת טקסט ל־200%']}[c.check].map(t=>`<li>${t}</li>`).join('')}</ul>`};
