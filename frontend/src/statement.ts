import { $, esc, nav, type Handlers } from './ui';

/* The carpenter's details for accessibility enquiries. Empty ones are not shown; the statement is not complete without them. */
const CONTACT = { name: '', phone: '', email: '' };
const UPDATED = '24 בדצמבר 2026';

export function statement(): Handlers {
  nav('');
  const how = [CONTACT.name && esc(CONTACT.name), CONTACT.phone && `טלפון: <a href="tel:${esc(CONTACT.phone)}">${esc(CONTACT.phone)}</a>`, CONTACT.email && `מייל: <a href="mailto:${esc(CONTACT.email)}">${esc(CONTACT.email)}</a>`].filter(Boolean);
  $('#app').innerHTML = `<article class="text"><h1>הצהרת נגישות</h1>
<p>אנחנו רוצים שכל אחד ואחת יוכלו לתכנן כאן ארון ולקבל הצעת מחיר. האתר נבנה לפי הנחיות WCAG ברמה AA, שעליהן מבוסס תקן ישראלי 5568. הוא עוד לא נבדק בידי מומחה או מומחית לנגישות.</p>
<h2>איך משתמשים</h2><ul>
<li>הכפתור "נגישות" בראש כל דף פותח שלוש התאמות: גודל טקסט, ניגודיות גבוהה ועצירת תנועה. הבחירה נשמרת בדפדפן שלכם.</li>
<li>אפשר לעבוד במקלדת בלבד: Tab עובר בין הכפתורים, Enter לוחץ, והחצים מסובבים את הארון כשהוא מסומן.</li>
<li>בתחילת כל דף יש קישור שמדלג ישר לתוכן.</li></ul>
<h2>מה עשינו</h2><ul>
<li>לארון התלת־ממדי יש תיאור בטקסט: המידות ומה יש בכל תא.</li>
<li>אחרי כל שינוי בתכנון קורא המסך מקריא מה השתנה ומה טווח המחיר.</li>
<li>טעות בטופס מוסברת ליד השדה וגם ברשימה בראש הטופס.</li>
<li>מי שכיבה תנועה בהגדרות המחשב רואה ארון עומד בדף הפתיחה.</li></ul>
<h2>מה עוד לא נגיש, ומה אפשר לעשות במקום</h2><ul>
<li>את הארון עצמו אי אפשר לבחון במגע או בקול, רק דרך התיאור בטקסט.</li>
<li>האתר מיועד למסך מחשב. בטלפון הוא עובד, אבל עוד לא הותאם במיוחד.</li>
<li>קשה לתכנן כאן? <a href="/#start">השאירו שם וטלפון</a>, והנגר יתכנן איתכם בשיחה.</li></ul>
<h2>נתקלתם בבעיה?</h2>${how.length ? `<p>${how.join('<br>')}</p>` : ''}<p>${how.length ? 'אפשר גם למלא' : 'אפשר למלא'} שם וטלפון <a href="/#start">בדף הפתיחה</a> וללחוץ על "תתקשרו אליי ונתכנן יחד". כשנחזור אליכם, ספרו לנו באיזה דף זה קרה ומה ניסיתם לעשות.</p>
<p class="muted">עודכן ב־${UPDATED}</p></article>`;
  return {};
}
