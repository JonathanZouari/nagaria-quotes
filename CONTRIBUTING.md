# מדריך לסטודנטים: מפיתוח ועד PR

עובדים על עותק (fork) משלכם ועל מסד נתונים מקומי. אין צורך בגישה ל־Railway, ל־Supabase או לסיסמאות של הפרויקט, ואי אפשר לקלקל את האתר האמיתי.

## התקנה, פעם אחת

צריך: [Git](https://git-scm.com), [Docker Desktop](https://www.docker.com/products/docker-desktop/) (פתוח ורץ), [Python 3.12 ומעלה](https://www.python.org), [Node 24](https://nodejs.org), [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started), [GitHub CLI](https://cli.github.com) ו־Chrome.
ב־Windows מריצים את הפקודות ב־Git Bash.

```bash
gh auth login
gh repo fork JonathanZouari/nagaria-quotes --clone && cd nagaria-quotes
git checkout dev
supabase db start                       # מסד נתונים מקומי, רץ ב־Docker

cd backend
python -m venv .venv
.venv/Scripts/python -m pip install -r requirements-dev.txt     # ב־Mac וב־Linux: .venv/bin/python
cp .env.example .env
```

ב־`backend/.env` ממלאים `OWNER_PASSWORD` ו־`SESSION_SECRET` בערכים שתמציאו, ו־`INSECURE_COOKIE=1`. את `OPENAI_API_KEY` אפשר להשאיר ריק: הסוכנת הקולית לא תוצג, וכל השאר יעבוד.

```bash
cd ../frontend && npm install
```

## הרצה

בשני חלונות:

```bash
cd backend && .venv/Scripts/python -m uvicorn app.main:app --port 8010 --env-file .env
cd frontend && BACKEND_URL=http://localhost:8010 npm run dev -- --port 5180
```

האתר: http://localhost:5180. אזור הנגר: http://localhost:5180/admin, עם הסיסמה שבחרתם.

## פיצ'ר חדש

1. ענף חדש מ־`dev` מעודכן:
   ```bash
   gh repo sync --source JonathanZouari/nagaria-quotes --branch dev
   git checkout dev && git checkout -b feat/<short-name>
   ```
2. קוראים את `CLAUDE.md` (הכללים, גם לסוכני AI), את `PRD.md` ואת `DESIGN.md`. ב־`agent-log/` כתוב מה כבר נוסה.
3. כותבים את הקוד ובדיקה שמכסה אותו.
4. מריצים את הבדיקות:
   ```bash
   cd backend && .venv/Scripts/python -m pytest -q          # מוחק את הנתונים המקומיים
   cd frontend && npm run build && npm test
   export BASE_URL=http://localhost:5180 OWNER_PASSWORD=<הסיסמה שלכם>
   npm run e2e -- voice clothes board
   npm run e2e -- access catalog flow light                 # לפני כל חלק נוסף מפעילים מחדש את ה־backend
   npm run e2e -- phone
   ```
   השרת מקבל 10 פניות חדשות בשעה, ולכן בדיקות הדפדפן רצות בשלושה חלקים.
5. commit עם רשומה ב־`agent-log/`, ואז push ו־PR **אל `dev`**:
   ```bash
   git push -u origin HEAD
   gh pr create --repo JonathanZouari/nagaria-quotes --base dev
   ```
   GitHub מריץ את כל הבדיקות על ה־PR. אחרי שהן ירוקות, בעל הפרויקט עובר עליו וממזג.

לפני שמתחילים, בודקים ב־[PRs הפתוחים](https://github.com/JonathanZouari/nagaria-quotes/pulls) שאף אחד לא עובד על אותו פיצ'ר.

## שינוי במסד הנתונים

`supabase migration new <name> </dev/null`, כותבים SQL לסכמה `dev` בלבד, ומריצים `supabase migration up --local`. את הדחיפה לענן עושה בעל הפרויקט. כותבים ב־PR שיש migration.

## אסור

- להעלות ל־git סיסמאות, מפתחות או את `backend/.env`. ה־repo ציבורי.
- לחשב מידות, כללי נגרות או מחירים ב־frontend. זה נקבע רק ב־`backend/app`.
- לשנות migration שכבר מוזגה. כותבים חדשה.
