# Short user manual: Rotempo

Rotempo tracks time and progress when rebuilding heads, spindles and chucks. It works offline and stores everything **only on your device**.

> **First time?** Start with the [step-by-step guide with animations](GUIA.en.md) ([web page](https://marcozaratevaz.github.io/Rotempo/guia/en.html)). In the app it is under **Settings > Step-by-step guide** and on the board while there are no people yet. This manual covers every feature briefly.

## 1. First use
1. Choose the language (español, English, italiano). Change it later in **Settings > Language** or on the PIN screen.
2. Create a 4 to 8 digit PIN.
3. Read the notice: clearing the browser's data deletes your information. **Make backups.** When you tap **Start**, the app asks the browser not to clear its data even when space runs low.
4. To explore, go to **Settings > Load demo data**. The data is fictitious: Cliente A, Modelo Demo 1, Serial DEMO-001.
5. To try **Download PDF** and **Share** without touching your data: **Settings > Sample PDFs > View 5 samples**. They are five fictitious jobs kept apart.

## 2. Two views
- **Work:** the area lead's **punch board**, with large buttons for the shop floor (glove friendly). Several jobs can be open at once.
- **Admin:**
  - **Dashboard:** open jobs, hours this week, overdue jobs and trends.
  - **Jobs**, **Timesheet**, **Averages**, **Shop health**, **Staff**, **Catalogs**, **Reports** and **Settings**.
- When you change screens, the new one comes in with a short animation: from the right when you go forward (open a job or a section further down), from the left when you go back, and with a soft zoom when you switch between Work and Admin. If the phone or computer has **Reduce motion** turned on, the app does not animate.

## 3. Recording a job
1. **New job** (from the board or from Admin): type, model, quantity, work order, customer, received date and due date (optional). **Duplicate**, on a job's page, starts a new one with the same type, model, quantity, customer and notes. On a job's page, **Save and back to jobs** (at the top, next to Punch in, and at the end of the page) saves what you were typing and takes you back to the **Jobs** list. Everything else on that page already saves as you change it. **Pieces of different models in the same order** (for example 13 spindles and 13 heads): create **one job per model** with the **same work order number**, so each one counts in the average of its type and model. On the page of any of them, **PDF of the whole order (N jobs)** makes one PDF with a cover listing the order's jobs (type, model, quantity, status and man-hours, with the total pieces) and then each job's full report.
   - In Company mode you also enter serial numbers or positions.
   - In the **Jobs** list, each card shows the **customer** and **work order number** first (in full, never cut off), then type and model, received date, hours and status. A missing one reads **No customer** or **No order number**. The received date is required.
2. Choose how to time it: **by stages** (disassembly, cleaning, inspection…) or **total only**.
3. Add your people under **Admin > Staff** (technicians, area leads, managers). By default only technicians count toward averages.
4. In **Work**, each open job shows only **its current stages**: the current one, the next one, any with people on them and any left paused. **See all N stages** shows every stage, finished ones included. Time is punched **per stage**:
   - **Punch in** to a stage: pick the people and the time (it starts at now and can be moved back if someone forgot to punch). Under every date and time field the app shows the day of the week, e.g. **Friday · Dec 11, 2026 · 02:00 PM**, because the phone's picker doesn't. Anyone already on another stage or job is punched out of it automatically.
   - **Punch out** of a stage: this is how a stage is **paused**. You can punch in and out of the same stage as many times as needed; every session adds up. A stage that was worked and has nobody on it shows as **Paused**.
   - **A stage's times**: tap the "N times · hours" line under the stage (or **⋯ > View and correct times**). It lists each time with who and when, and you can **Punch out** at the time the person actually left, **Edit** the start and end, **Delete** a time started by mistake (it asks to confirm) or **Add time**. Everything is kept in the job's change history.
   - **Finish stage** is separate: it punches out whoever is still on it and offers to punch them into the next stage. A finished stage reopens if someone punches into it.
   - Each stage's **⋯** button offers **Skip stage** (marked finished without working it; it does not count toward averages), **Cancel finish / Cancel skip** (reopens a stage finished or skipped by mistake, keeping its times) and **Delete stage** (for one added by mistake; its times stay on the job without a stage). Everything can be undone for 10 minutes.
   - People can work different stages of the same job at the same time.
   - **Photo** on each stage, plus a general job photo.
   - Each card shows its man-hours so far against the **estimate** from its model's history: green within the usual range, amber above the estimate, red above the usual range.
   - Anyone still punched in since an earlier day shows in amber with **punched in N days ago**, so it does not inflate the hours unnoticed.
5. Other buttons:
   - At the top, the **Person** menu shows where each person is, with **Punch in**, **Switch** and **Punch out**.
   - **On hold** (with a reason: parts, customer approval, stoppage): waiting time is kept separately. **Resume** takes it off hold.
   - **Finish job**.
   - **Undo:** fixes the last action, up to 10 minutes later.
   - **Manual entry:** time from past days, with start and end or just the duration.
   - **Scan QR** (Company mode): reads a piece's QR label with the camera and takes you to its job's card on the board.
   - When a backup is due, or the browser could clear the data, the board says so at the top with a button to fix it.
6. Time is computed from saved timestamps, so it keeps counting even if you close the app. Only time inside the work schedule counts (**Settings**, without the meal break), even if someone stays punched in for days: for example, Monday 14:00 to Wednesday 9:00 is 12 hours. **Holidays and closures** (**Settings > Work schedule**) do not count as work days. The app measures how long each job takes; it is not for payroll, but if a punch in has been open since another day, opening the app asks **Did you leave at 4:00 PM?** (the end of the shift), with one row per day: **Confirm all**, or **No** to enter the real time or say you didn't work that day. The first time a technician opens the app each day it also asks **Still working on this?** with their last job and stage: **Yes** punches in at 7:00 (it can be changed). Punching in or out outside the shift asks **Is this overtime?**; if you say no, that time is not counted. **Overtime** can also be added by hand on each stage (**⋯ > Add overtime**): who, which day and how many hours. The job page (Admin) has the same punch buttons as the board: Punch in, Punch out, Finish and ⋯ per stage, On hold, Finish job and Undo; there you can also add or correct sessions. The job's status follows those buttons; by hand you only mark it **Shipped** or use **Reopen job**.
7. Deleting a job also removes its time from the timesheet, averages and reports.

## 4. Timesheet and averages
- **Timesheet:** hours per day, person and job, with overtime and waiting, like a time clock. Filter by person and export.
- **Shop health:** each job is a dot placed by how far it is from its model's average, with a watchlist (overdue, on hold or well above average).
- **Averages:**
  - time per piece by type, model and stage (mean, median, min, max);
  - an estimate for a new job.
- Rework and special cases are excluded when you flag them.

## 5. Technical sheets and evidence (Company mode)
- Each piece has a sheet with **On arrival** and **On departure** columns. You enter every value; the app never invents specs or torques.
- Use **Copy arrival settings**. Measured torque is never copied, because it is measured again.
- When a value differs between arrival and departure, it is highlighted and the app asks for the reason.
- Other sheet features:
  - laser marking log;
  - photos with marks and an optional **comment** on each photo. **Mark up or write on the photo** (before confirming it, or later with **Mark up photo** when it is open) opens a small editor: **Pen** (freehand), **Arrow**, **Circle**, **Box** and **Text** (tap the photo where it goes and type it), in six colors and three thicknesses, with undo, redo and clear all. With **Move**, tap a mark to pick it and drag it; once picked, its color or thickness can be changed, the red corner button deletes it and a text can be edited. A mark can't be dragged off the photo: it stops at the edge. While you edit a text, the photo stays still until you save or cancel the text. **Camera** opens the camera inside the app (so Android does not close the app while you take the photo); if it cannot, it offers **Use the phone's camera**. If a photo could not be taken, the camera stays open with **Try again**; if you cancel while it is being taken, nothing is saved. The original photo is never changed: the marks are stored on top and drawn into the PDF. A photo just taken, or one or more picked from the gallery, is shown first: **Confirm**, **Retake** (or **Pick others**) or **Cancel**, with a comment for each photo right there; a photo can be dropped from a gallery selection before saving. It can be added, edited or deleted later by opening the photo, printed under the photo in the PDF;
  - history by serial number.

## 6. Management and reports
- **Checklists:** defined in **Catalogs > Checklists** by type, model and stage. You tick them on the job page.
- **Torque measurements:** the job detail has two buttons: **Measure spindles** (test machine) and **Measure heads** (torque wrench). Each opens its form with the steps written above it; **Done** closes it. Spindles get one row per spindle: its **SN** (any number, it doesn't have to be consecutive), **Min, Mean, Max, Oscil and Dev** in N·m as the test machine shows them, and a note. Below the tables go the **test conditions** (optional) (program, speed, load…). After each row the app suggests the next SN (2706 → 2707); if the next spindle is not consecutive, type its own. Rows saved before version 1.27 with a separate SN keep it and show it as **Controller SN**. Decimal point or comma both work. If Min is above Mean or Mean above Max the app warns you (it does not block). Every row can be **edited** or **deleted** and stays in the change history. The table is printed in the job PDF and gets its own Excel sheet. **Import from Excel:** with the **Measure spindles** form open, **Import from Excel** reads an .xlsx or .csv with one row per spindle (SN, Min, Mean, Max, Oscil, Dev and, optionally, OK and Note) and shows a preview before adding. **Excel template** downloads the file with the columns ready. Titles can be in any order and in English, Spanish or Italian; rows without values are skipped and SNs already in the table are not added again (unless you untick it). Type **NO** in the OK column to print the row with a red X. With **Measure heads** there is one row per head or piece with its value in **lb·ft**, and its **test torque**: buttons **10, 16 and 25 lb·ft** (changed in **Settings > Quick head torques**) or any other value typed by hand. The same head can have several rows, one per torque. The chosen torque stays for the next row. A job can **mix** heads, spindles and chucks: each button adds rows to its own table, in the app and in the PDF. Above the spindle table and in the PDF, the **test machine limits** (Heads parameters screen) are shown for reference: **Torque limit 0.550 N·m** and **Torque dev limit 0.070 N·m**. Every row (spindle or head) comes with **Correct** ticked and the PDF shows a **green check** in the OK column; if a reading is not right, untick it and it shows a **red X**. The limits do not flag any row. They are changed in **Settings > Test machine limits (spindles)**; leaving a field empty hides it. Each row keeps the limits it was measured with, and they are in the Excel too. If the limits changed between rows, the table and the PDF show each row's own in two columns instead of one line above.
- **Torque measurements** opens and closes like **Stages** and **Sessions**: it starts closed, and when closed it shows how many spindles and heads it has. The device remembers if you left it open.
- **Grease:** under the torque measurements, answer **Were they filled with grease or shipped empty?** with **Yes, filled with grease** or **No, shipped empty**. Tapping the chosen answer again (or **Clear answer**) leaves it unanswered. The PDF shows it in its own **Grease** section only when answered; unanswered, it is left out. It is also in the Excel jobs sheet.
- **Grease filling stage:** new **spindle** jobs have a **Grease filling** stage right after **Assembly**, so the time spent filling with grease is measured apart. Punch in, out and finish it like any stage; it shows in the PDF, Averages and Shop health. Heads and chucks don't have it, but it can be switched on in **Catalogs > Stages per type/model**. Spindle jobs that were open when updating to 1.39 (received, in progress or waiting for parts) get it too, pending, after Assembly; skip it if it doesn't apply.
- **Share a job:** on the job's page, **Share job** prepares a **.rtjob** file with that job only (stages, sessions, waits, photos, sheets, parts, checklists, signature and readings) and opens the menu to send it by WhatsApp or e-mail; where sharing isn't available it is downloaded. On the other device, **Jobs > Import job** shows what it holds and **Add job** adds it as a new job, without touching the others. Types, models, customer, stages and staff are looked up by name and only created when missing; new people start **inactive** (off the board). A session still open is closed at the file's time. The file has no password: share it only with whoever should see it. To move **everything** to another device, keep using the **backup**.
- **Parts:** part number, quantity, whether the warehouse delivered it correctly, what was wrong and how long you waited.
- **Final approval:** name, date and a finger-drawn signature.
- **Job PDF report**, at any stage, in English by default (Spanish or Italian from the report page), with your logo (**Reports > Report header**). It includes time by stage and by person, sheets, photos by stage with their comments and the signature. In the **Time log** each person has **their own table** with their total, and **one row per day**: if someone punched in on Monday at 8:00 and out on Wednesday at 11:00 with a single punch in and out, there are three rows (Monday 8:00 to shift end, Tuesday full shift, Wednesday shift start to 11:00). Days off and holidays are left out, and an overtime session is cut at midnight. Saved sessions do not change. Skipped stages are left out, and photos and comments lay themselves out without running off the page, however many there are. **Download PDF** or **Share** (on a phone it opens the share menu: WhatsApp, email…) from the board or the job page. **More PDF options**, on the job page, gives another language, no photos and the QR labels to print. All times (in the PDF and in the app) are shown in **hours and minutes**, for example **1 h 56 min**, and the PDF no longer compares the job against the average. When adding a session by duration, hours and minutes are typed separately. The Excel export keeps decimal hours so they can be added up.
- Printable **QR labels**: scanning one with the phone opens the piece's sheet; **Scan QR** on the board takes you to its job.
- **Excel:** **Reports > Export to Excel** exports jobs, stages, sessions, parts, sheets and averages.
- **Deleting a job and the trash:** **Delete**, on the job detail, asks for the PIN. The job goes to **Jobs > Trash** with its sessions: it leaves the board, timesheet, reports and averages. From the trash, **Restore** brings it back with its stages, pieces, photos and the sessions deleted with it (anyone punched in stays punched out at the time of deletion). **Delete forever** and **Empty trash** ask for the PIN and cannot be undone; only an earlier backup brings it back.
- **Change history** on each job's page.
- **Collapsible sections**: on the job page, **Stages**, **Sessions** and **Change history** start closed; tap the title to open or close them. Closed, they show a summary (stages done and the current stage, or the number of sessions and waits), and **Add session** works without opening the section. The app remembers on this device which ones you left open.

## 7. Security and backup
- The PIN is asked when opening the app and after inactivity. Change it in **Settings > PIN and lock**.
- Deleting a job, and deleting it forever from the trash, also ask for the PIN.
- **Backup:** **Settings > Backup > Create backup**. It is a password-encrypted file; keep it off the device. To move your data to another device, import it there.
- **Presentation mode:** read-only, to show the app without risk of changing anything. Leaving it asks for the PIN.
- **Personal / Company mode:** Personal mode hides company data (customers, orders, sheets).

Install guide and troubleshooting (Spanish): [INSTALL.md](INSTALL.md).
