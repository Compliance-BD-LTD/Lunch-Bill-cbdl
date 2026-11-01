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
- **Role-based login** — existing admin plus manually created users, built-in Admin / Staff / Viewer roles and custom roles with selectable permissions.
- **Activity reports** — who created, edited, cleared or removed data, with before/after details, username/action/date filters and Dhaka timestamps.
- **Login options** — password visibility toggle and optional 30-day Remember me.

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
- Deactivated workers disappear from the open sheet, Day Entry, PDF and bill emails. Their meal records are kept and restored if reactivated in that month. Closed sheets keep their saved history; new months include only active employees.
- Someone joined mid-month? Add them, then press **"Add new employees to current sheet"**.

## Users, roles and activity reports

- Log in using the existing `.env` admin credentials, then open **Users & Roles**. No additional accounts are created automatically.
- Create each person's login with their name, username, password and role. Any non-empty password is accepted, with no length or complexity rules; passwords are stored as salted scrypt hashes.
- **Staff** can enter, edit and clear meals and add/edit/delete bazar entries. **Viewer** has read-only access. **Admin** can manage everything, including users and roles.
- Add custom roles by choosing permissions. Built-in roles are fixed; custom roles can be edited or deleted after their assigned users are moved to another role.
- Edit users to reset passwords, change roles or disable access. Disabling, deleting or resetting a password invalidates existing sessions; role permission changes apply to the next request.
- **Log Report** shows activity recorded after this update, including automatic month changes and emails under the system actor. Filter by username, record type, action or date, and expand **Changes** for the saved before/after values. Passwords and password hashes are never included.
- Log reports and sheet meal history are **admin-only**, including when an older custom role contains the former audit permission. Meal changes show readable before/after counts, the employee and meal date. Other records show changed fields instead of raw JSON.
- On the **Sheet**, the name under a meal count identifies the latest editor. Click that name for the cell's history. **Meal activity** below the sheet lists changes and staff names; **Refresh** reloads staff changes and current meal counts. Older logs remain visible, and new entries keep row IDs so attribution survives employee renames.
- **Remember me** keeps the login for 30 days. Leaving it unchecked uses a browser-session cookie. Passwords are never saved in browser storage by the app.
- Run `npm test` for integration checks against a temporary MongoDB instance. Tests never connect to the configured production database.

## Notes

- `USE_MEMORY_DB=1` in `.env` runs without Atlas for testing — **all data is lost on restart**, keep it `0`.
- `MAIL_DRY_RUN=1` simulates email sending (nothing is actually sent) — for testing only.
- Employees seeded without a rate in the Excel (Tawhid, Md Sabbir, Shakil, Anik, Mostakim, Naim, Nazim, Md Rakib) defaulted to **30 Tk** — fix any in the Employees tab if wrong.

## Tech

Node.js + Express, MongoDB Atlas (Mongoose), express-session, PDFKit, Nodemailer. Frontend: vanilla HTML/CSS/JS, fully responsive.
