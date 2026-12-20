# Flux 💰

<div dir="rtl">

**Flux** היא אפליקציית ווב לניהול תקציב אישי, בעברית ומימין לשמאל. מייבאים קובץ מהבנק או מחברת האשראי, ו-Flux מזהה את העמודות, מזהה עסקאות בתשלומים ומתזמנת את התשלומים העתידיים, מסווגת הוצאות בעזרת AI ומציגה כמה כסף נשאר להוציא השבוע והיום. כל הנתונים נשמרים בדפדפן שלך בלבד.

</div>

---

## What is Flux?

Flux is a personal budgeting web app built for Israeli users (Hebrew UI, RTL layout). It is written in plain HTML, CSS and JavaScript, with no framework and no build step. All data lives in your browser's `localStorage`.

The app answers one question: **"How much can I still spend this month, this week, and today?"** It tracks income, one-off expenses and fixed monthly costs, subtracts a savings target, and turns what is left into a weekly and daily budget.

## Key features

- **Smart bank / credit-card import.** Drop in a CSV or Excel export from any Israeli bank or credit-card company. Flux skips the metadata lines at the top, finds the header row, and detects the date, merchant, amount, billing amount, transaction type and notes columns by name. CSV files are decoded as UTF-8, with a fallback to windows-1255 (the encoding many Israeli banks still use).
- **Installment detection.** Rows such as `תשלום 2 מתוך 6` are recognized. The monthly charge is used instead of the full price, and the remaining payments are scheduled as future fixed expenses, each tied to its own month. Every month is charged only with its own installment.
- **AI categorization that learns.** Unknown merchants are sent in one batch to Google Gemini, which may only choose from the categories you created. Any manual correction is remembered locally, so the same merchant is categorized automatically next time without an AI call.
- **5 AI insights.** Burn rate (will the current pace run out the budget before month-end?), committed vs. flexible spending, progress toward a named savings goal, monthly investment potential, and lifestyle-creep detection across the last 3 months.
- **Weekly and daily budget tracking.** The money left this month is split into a weekly allowance (minus what you spent since Sunday) and a daily allowance until Saturday.
- **Three ways to add expenses.** A single entry form, a spreadsheet-style bulk grid with automatic categorization, or a smart file import.
- **JSON backup.** Export everything to a JSON file and import it back on any device.
- **One-click demo.** Load realistic fake data, dated relative to today, to explore every screen without entering anything.

## Screenshots

> Screenshots will be added soon.

| Dashboard | Smart import | AI insights |
|---|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Smart import](docs/screenshots/import.png) | ![AI insights](docs/screenshots/insights.png) |

## Tech stack

- **HTML / CSS / vanilla JavaScript.** No framework, no bundler, no build step.
- **[PapaParse](https://www.papaparse.com/)** for CSV parsing and **[SheetJS](https://sheetjs.com/)** for Excel files, both loaded from a CDN.
- **Google Gemini API** (`gemini-2.5-flash`), called directly from the browser.
- **localStorage** for all persistence.
- Rubik font from Google Fonts. Dark glassmorphism UI, built RTL-first.

## How to run

**Option 1: open it locally.** Clone or download the repo and open `index.html` in a modern browser. That's all.

**Option 2: GitHub Pages.** In the repo, go to *Settings → Pages*, choose *Deploy from a branch*, and select the `main` branch and the `/ (root)` folder. The app will be served at `https://<your-username>.github.io/<repo-name>/`.

**Getting a Gemini API key (optional, free).** The AI features need a Gemini key. Create one for free at [Google AI Studio](https://aistudio.google.com/apikey), then paste it in **הגדרות (Settings) → Gemini API Key** and click **שמור מפתח**. Everything except AI categorization and AI insights works without a key.

## Try it with sample data

**The fastest way is one click.** When the app has no data, the dashboard shows a **🧪 טען נתוני דמו** (Load demo data) button. The same button is always available under **הגדרות (Settings) → 🧪 נתוני דמו**. It loads 3 months of fake data (categories, incomes, expenses, recurring fixed costs, installment plans and a savings goal) and **shifts every date so the latest demo month is the current month**:

- Future installments and the goal date move by the same number of months.
- Days are clamped where needed (for example, Oct 31 becomes Feb 28).
- Demo expenses that would fall later than today in the current month are skipped.

You land on a full dashboard for this month right away. If you already have data, Flux asks before overwriting it.

The `sample-data/` folder contains fake data only:

- **`demo-data.js`** holds the data behind the demo button. It is loaded with a regular `<script>` tag, because browsers block `fetch()` of local JSON files when `index.html` is opened from disk. Its content is identical to `demo-backup.json`, so keep the two in sync if you edit them.
- **`demo-backup.json`** is the same data as a regular backup file for **September–November 2026**, with the original dates (nothing is shifted). Import it with **⬆️ ייבא JSON** in the sidebar to try the backup/restore flow, then pick **November 2026** on the dashboard month picker.
- **`sample-transactions.csv`** is a fake credit-card statement in UTF-8 with Israeli-style headers (`תאריך עסקה, שם בית עסק, סכום עסקה, סכום חיוב, סוג עסקה, הערות`), metadata lines above the header, and two installment purchases. Go to **הוצאות → 🤖 ייבוא חכם** and drop the file in to see column detection and installment scheduling. Create a few categories first so the AI has something to choose from.

> ⚠️ Loading demo data or importing a JSON backup **replaces** all your current data. Export your own data first if you have any.

## Privacy

- **All your data stays in your browser.** Incomes, expenses, categories and settings are stored in `localStorage` (key `budgetApp_v2`). Nothing is sent to any server owned by this project, because there isn't one.
- **BYOK (Bring Your Own Key).** The app ships **without** any API key. You enter your own Gemini key in Settings. It is stored only in your browser's `localStorage`, and it is sent only from your browser **directly to Google's Gemini API** (in the `x-goog-api-key` request header). It is never sent anywhere else.
- **What reaches Google.** When you run an insight or AI categorization, the relevant figures go to Google's API: monthly totals, a category breakdown, and merchant names for categorization. If you never add a key, nothing leaves your device.
- Use a key that is limited to the Generative Language API, and don't use Flux on a shared computer you don't trust. Anything in `localStorage` can be read by anyone with access to that browser profile.

## Known limitations / roadmap

- **No sync between devices.** Data is per browser. JSON export/import is the only way to move it.
- **Monthly incomes.** Income is recorded per month, not per day.
- **Installment dates follow the transaction date** in the file. If your bank's "transaction date" is the original purchase date, future installments are scheduled from that month.
- **The AI output is advisory.** The investment insight is not professional financial advice.
- Roadmap ideas: charts per category, budget limits per category with alerts, recurring-expense detection from imports, PWA/offline install, and optional encrypted cloud sync.

## Built with AI-assisted development

This project was built with AI-assisted development tools. AI coding assistants were used for parts of the code, refactoring and documentation.
