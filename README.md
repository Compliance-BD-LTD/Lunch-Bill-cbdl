# 🍱 Lunch Bill — Compliance BD Ltd.

Mobile-friendly web app to track office workers' daily lunch meals, exactly like the old Excel sheet — plus automatic monthly emails, PDF export and full month history.

## Features

- **Monthly sheet** — Excel-style grid: every worker × every day of the month. Tap a cell to mark a meal, double-tap / long-press to enter more than 1.
- **Day Entry** — the fast way on mobile: pick a date, tap **＋** next to each person who ate.
- **Guest bill** — separate counter, not linked to any worker. Just tracks how many guest meals per day (own rate, default 30 Tk).
- **Per-worker rate** — 30 Tk / 40 Tk / custom, set per employee.
- **Close month → start fresh** — closing makes the sheet read-only; then start the next month with one click. Old months stay in **History** forever.
- **PDF** — one click generates the signed landscape sheet (same layout as the Excel template, with signature blocks).
- **Email** — one click sends every worker their own bill (dates, meals, total) to their email address.
- **Login protected** — internal use, single admin account.

## Setup (first time)

1. **Configure `.env`** (already created; `.env.example` is the reference):
   - `MONGODB_URI` — your MongoDB Atlas connection string ✅ already set
   - `ADMIN_USERNAME` / `ADMIN_PASSWORD` — login credentials
   - `SMTP_PASS` — ⚠️ still needs your **Gmail App Password** before emails will send:
     1. Go to <https://myaccount.google.com/apppasswords> (2-Step Verification must be on)
     2. Create an app password, paste the 16-character code as `SMTP_PASS`

2. **Install & seed** (seed = load the 42 employees from the Excel template; already done once):

   ```
   npm install
   npm run seed
   ```

3. **Run**:

   ```
   npm start
   ```

   Open <http://localhost:3000> — login and go.

**Stop**
Get-NetTCPConnection -LocalPort 3000 -State Listen | ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }

## Monthly routine

1. Every day: mark meals in **Day Entry** (or directly on the **Sheet**).
2. Month end: emails go out **automatically** on the last day of the month at `AUTO_EMAIL_TIME` (set to 23:50). You can still press **Send Emails** manually anytime. **PDF** for the signed paper copy.
3. From the **1st of the next month** the old sheet **closes automatically** and a **fresh sheet for the new month is created** — nothing to press. (If the server was off at that moment it catches up on next start; emails are sent first if they weren't yet.) Manual **Close Month** / **Start New Month** still work as before.
5. Old months: **History** tab → View / PDF / re-send emails. Closed month can be **Reopened** for corrections (only while no other month is open).

## Employees

- Add / edit / deactivate in the **Employees** tab. Add each person's **email address** there so they receive their bill.
- Deactivated workers stay in old sheets but are excluded from new months.
- Someone joined mid-month? Add them, then press **"Add new employees to current sheet"**.

## Notes

- `USE_MEMORY_DB=1` in `.env` runs without Atlas for testing — **all data is lost on restart**, keep it `0`.
- `MAIL_DRY_RUN=1` simulates email sending (nothing is actually sent) — for testing only.
- Employees seeded without a rate in the Excel (Tawhid, Md Sabbir, Shakil, Anik, Mostakim, Naim, Nazim, Md Rakib) defaulted to **30 Tk** — fix any in the Employees tab if wrong.

## Tech

Node.js + Express, MongoDB Atlas (Mongoose), express-session, PDFKit, Nodemailer. Frontend: vanilla HTML/CSS/JS, fully responsive.
