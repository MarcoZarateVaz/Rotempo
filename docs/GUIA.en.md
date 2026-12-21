# Rotempo step-by-step guide

_For anyone opening the app for the first time. Every step has an animation recorded from the real app with demo data._ · Guide for version 1.33.0

**Rotempo** measures how long each rebuild of heads, spindles and chucks takes. The area lead uses it on a phone or tablet: they **punch in** and **punch out** each person on each **stage** of the job (disassembly, cleaning, inspection…), take photos, write down torque measurements and get a **PDF** of the job.

It works **offline** and keeps everything **only on that device**. There are no accounts and no cloud: that is why the **backup** (step 16) matters so much.

> How to read this guide: the **pink circle** in the animations shows where to tap, and the strip at the bottom says what is happening. The animations loop on their own.

**Language:** [Español](GUIA.es.md) · **English** · [Italiano](GUIA.it.md)

## Contents

0. [Before you start: install the app](#0-before-you-start-install-the-app)
1. [First use: language and PIN](#1-first-use-language-and-pin)
2. [Add your people](#2-add-your-people)
3. [Create a job](#3-create-a-job)
4. [Punch in](#4-punch-in)
5. [Punch out (pause)](#5-punch-out-pause)
6. [See and fix times](#6-see-and-fix-times)
7. [Finish a stage](#7-finish-a-stage)
8. [Put a job on hold](#8-put-a-job-on-hold)
9. [Take photos and mark them up](#9-take-photos-and-mark-them-up)
10. [Finish the job](#10-finish-the-job)
11. [Practice with demo data](#11-practice-with-demo-data)
12. [Measure spindles (test machine)](#12-measure-spindles-test-machine)
13. [Measure heads (torque wrench)](#13-measure-heads-torque-wrench)
14. [Get the job PDF](#14-get-the-job-pdf)
15. [Admin: overview and averages](#15-admin-overview-and-averages)
16. [Make a backup (important!)](#16-make-a-backup-important)
- [Frequently asked questions](#frequently-asked-questions)
- [Words the app uses](#words-the-app-uses)

## 0. Before you start: install the app

1. Open **https://marcozaratevaz.github.io/Rotempo/** in **Chrome** (Android or PC) or **Safari** (iPhone/iPad).
2. Android/PC: tap **Install app** when the app offers it, or Chrome menu ⋮ > **Install app**. iPhone: **Share** > **Add to Home Screen**.
3. Open Rotempo from the new icon. From then on it works with no internet.

Installation and troubleshooting: [INSTALL.md](INSTALL.md)

---

**Part 1 · Everyday basics**

## 1. First use: language and PIN

The first time you open the app it asks for three things, and that is it.

<img src="../public/guia/gifs/en/01-primer-uso.gif" alt="First use: language and PIN" width="320">

1. Pick your **language** (español, English or italiano) and tap **Next**.
2. Create a **PIN** of 4 to 8 digits. The app asks for it when it opens and after a while without use.
3. Type the same PIN again to confirm it.
4. Read the note on how to protect your data and tap **Start**.

> **Tip:** Write the PIN down somewhere safe. If you forget it, data can only come back from a backup.

## 2. Add your people

Before timing anything, the app needs to know who works.

<img src="../public/guia/gifs/en/02-personal.gif" alt="Add your people" width="320">

1. On the board, type the first person's **name** and tap **Add person**.
2. To add the others, tap **Manage staff**.
3. Type each name, pick the **role** (Technician, Area lead or Manager) and tap **Add person**.
4. Go back to the board with the **wrench** button (top). Now you can pick each person.

> **Tip:** Only technicians count for the averages, unless you tick **Counts toward averages** on someone else.

## 3. Create a job

A job is what arrives at the shop: an order with one or more pieces.

<img src="../public/guia/gifs/en/03-nuevo-trabajo.gif" alt="Create a job" width="320">

1. On the board, tap **New job**.
2. Type the **order number** and the **customer** (a new one goes in **New customer**).
3. Pick the **type** (Head, Spindle or Chuck) and the **model**, or type one in **New model**.
4. Set the **quantity** with **+** and **−**.
5. Keep **By stages** to time each step on its own.
6. Tap **Save**. The job shows on the board.

> **Tip:** Next time the customer and model are already in the list. On a job page, **Duplicate** makes a copy. Pieces of different models in the same order (for example 13 spindles and 13 heads)? Create one job per model with the same work order; **PDF of the whole order** prints them together.

## 4. Punch in

This is how a stage starts counting time.

<img src="../public/guia/gifs/en/04-entrada.gif" alt="Punch in" width="320">

1. Each job shows its stages. Tap **Punch in** on the stage they will work on.
2. Pick the people going in (you can pick several).
3. The **time** is filled in. If someone forgot to punch in, change it to the real time.
4. Tap **Punch in**. The stage turns green and time starts counting.

> **Tip:** If someone was already on another stage or job, the app punches them out there by itself. Time keeps counting even if you close the app.

## 5. Punch out (pause)

For lunch, another task or the end of the day.

<img src="../public/guia/gifs/en/05-salida.gif" alt="Punch out (pause)" width="320">

1. Tap **Punch out** on the stage.
2. Check who leaves and the time, then tap **Punch out**.
3. The stage is **Paused**. To go on, tap **Punch in** again: times add up.

> **Tip:** To punch out just one person, pick them at the top under **Staff** and tap **Punch out**. Only time inside the work schedule counts (Settings > Work schedule), without lunch.

## 6. See and fix times

Someone punched in late or forgot to punch out? It is fixed in seconds.

<img src="../public/guia/gifs/en/06-corregir-tiempos.gif" alt="See and fix times" width="320">

1. Under the stage it says how many times it has ("2 sessions · 4 h 20 min"). Tap it.
2. You see each time: who, from when and until when.
3. Tap **Edit**, fix the time and tap **Save**.
4. Done: the change stays in the job history.

> **Tip:** If you hit the wrong button, **Undo** (top of the board) reverts the last action for up to 10 minutes. **Delete** removes a time started by mistake.

## 7. Finish a stage

When a step is done, finish it and move to the next one.

<img src="../public/guia/gifs/en/07-terminar-etapa.gif" alt="Finish a stage" width="320">

1. Tap **Finish** on the stage.
2. The app offers to move the same people to the **next stage**. Check and tap **Punch in** (or **Cancel** to leave them free).
3. The job moves on: "Stage 2 of 8".
4. Finished stages are hidden. **See all stages** shows them all with their ✓.

> **Tip:** The **⋯** button on each stage lets you **Skip** a stage that does not apply, reopen one finished by mistake or add **overtime**.

## 8. Put a job on hold

If the job stops for a reason outside the shop, that time is kept apart.

<img src="../public/guia/gifs/en/08-espera.gif" alt="Put a job on hold" width="320">

1. Tap **On hold** at the bottom of the job card.
2. Pick the reason: **Missing parts**, **Wrong part**, **Urgent job** or **Other**.
3. The job is on hold: people leave and the wait is counted apart, not as work.
4. When work can go on, tap **Resume**.

> **Tip:** Reasons are edited in Admin > Catalogs > Pause reasons.

## 9. Take photos and mark them up

Evidence of how the part arrived and what was found. They print in the PDF.

<img src="../public/guia/gifs/en/09-foto.gif" alt="Take photos and mark them up" width="320">

1. Tap the stage **camera** (or the one at the top of the card for a general photo), then **Camera**.
2. The camera opens **inside the app**. Aim and tap **Take photo**.
3. Before saving, tap **Mark up or write on the photo**.
4. Pick **Circle** (or Arrow, Box, Pen) and a **color**, and drag your finger over what you want to point out.
5. With **Text** you tap the photo and type. Tap **Save**.
6. Add a **comment** if you like and tap **Confirm**.

> **Tip:** The original photo is never changed: marks sit on top and can be moved or deleted later with **Move**. If the camera does not open, the app offers **Use the phone's camera**.

## 10. Finish the job

When every piece is ready.

<img src="../public/guia/gifs/en/10-terminar-trabajo.gif" alt="Finish the job" width="320">

1. Tap **Finish job** at the bottom of the card.
2. Confirm by tapping **Finish job**.
3. The job leaves the board and stays in **Admin > Jobs**, where it counts for the averages.

> **Tip:** From the job page you can **Reopen job** if something was missing, or **Mark as delivered to warehouse** when you hand it to the warehouse.

---

**Part 2 · Measurements, reports and backup**

## 11. Practice with demo data

To learn without worry, the app comes with made-up jobs and people.

<img src="../public/guia/gifs/en/11-datos-de-prueba.gif" alt="Practice with demo data" width="320">

1. Go to **Admin** (gauge button, top) > **Settings**.
2. Scroll down to **Load demo data**.
3. Type **DEMO** to confirm and tap **Load demo data**.
4. The app restarts: type your PIN. Now you have data to practice with.

> **Tip:** ⚠️ Loading demo data **erases your data**. Use it only to learn, before using the app for real (or after a backup). To try the PDF without erasing anything: Settings > Sample PDFs > **View 5 samples**.

## 12. Measure spindles (test machine)

You copy the values the test machine shows, one row per spindle.

<img src="../public/guia/gifs/en/12-medir-spindles.gif" alt="Measure spindles (test machine)" width="320">

1. Tap the **job name** on the board: its page opens.
2. Scroll to **Torque measurements** and tap **Measure spindles**.
3. Type the spindle **SN** (the number engraved on it).
4. Copy **Min, Mean, Max, Oscil and Dev** as the machine shows them (dot or comma decimal).
5. **Correct** is ticked: it prints with a **green check** in the PDF. Tap **Add row**.
6. The app suggests the next SN. Type the values and add another row.
7. Tap **Done**.

> **Tip:** If a reading is not right, untick **Correct** and it prints a **red X**. The machine limits (Torque limit 0.550 and Dev limit 0.070 N·m) show above the table for reference. Many spindles? **Import from Excel** adds them all at once; **Excel template** downloads the file with the columns ready.

## 13. Measure heads (torque wrench)

One value in lb·ft for each test torque.

<img src="../public/guia/gifs/en/13-medir-cabezales.gif" alt="Measure heads (torque wrench)" width="320">

1. In **Torque measurements**, tap **Measure heads**.
2. Type the **head** or part.
3. Tap the **test torque**: **10, 16 or 25 lb·ft**, or type another.
4. Type what the wrench showed and tap **Add row**.
5. One head can have several rows, one per torque.
6. Tap **Done**. Spindles and heads go in separate tables, also in the PDF.

> **Tip:** The 10/16/25 quick buttons are changed in Settings > Quick head torques.

## 14. Get the job PDF

The report for the customer: times, photos, measurements and signature.

<img src="../public/guia/gifs/en/14-pdf.gif" alt="Get the job PDF" width="320">

1. On the job page tap **Download PDF** (in English), or **More PDF options** to pick a language.
2. Pick the **report language** and tap **Download PDF**. **Share** sends it by WhatsApp or email.
3. The PDF is built on the phone, offline, and lands in Downloads.

> **Tip:** You can also download the PDF from the board (download icon on the card). For your logo and shop name: Admin > Reports > Report header.

## 15. Admin: overview and averages

The view for reviewing, not for punching.

<img src="../public/guia/gifs/en/15-administracion.gif" alt="Admin: overview and averages" width="320">

1. Tap the **gauge** button (top). **Dashboard**: who is working, hours this week and overdue jobs.
2. **Jobs**: every job, open and finished, with search. The **Trash** is here.
3. **Timesheet**: hours per person and per day, like a time clock.
4. **Averages**: how long each model and stage takes, and an estimate for new jobs.

> **Tip:** There is also **Shop health**, **Staff**, **Catalogs** (stages, models, checklists), **Reports** (Excel) and **Settings**. To punch again, tap the **wrench**.

## 16. Make a backup (important!)

Your data lives only on this phone. If it is lost or the browser data is cleared, the backup is the only way back.

<img src="../public/guia/gifs/en/16-respaldo.gif" alt="Make a backup (important!)" width="320">

1. Go to **Admin > Settings > Backup** and tap **Create backup**.
2. Type a **password** twice. Without it the backup cannot be opened: do not forget it.
3. Tap **Create backup**: an encrypted file (.rtbk) downloads.
4. Keep the file **off the phone**: your email, a USB stick or the PC.

> **Tip:** Make one every week (the app reminds you). To move your data to another phone, tap **Import backup** on the new one.

---

## Frequently asked questions

**I forgot to punch in on time.**  
When you tap **Punch in**, change the **time** to the real one. If it is already past, use **See and fix times** (step 6) or **Manual entry** on the board for past days.

**Does it count night hours if someone stays punched in?**  
No. Only time inside the work schedule counts, without lunch or holidays (Settings > Work schedule). Overtime is added by hand: the stage **⋯** button > **Add overtime**.

**I tapped a button by mistake.**  
**Undo**, at the top of the board, reverts the last action for 10 minutes.

**I forgot my PIN.**  
It cannot be recovered. The only way out is to erase everything and restore a **backup**. That is why you should write it down and make backups.

**How do I move my data to another phone?**  
On the old one: **Create backup**. Copy the file to the new one, install the app and on the first screen tap **Restore from a backup**.

**What is Company mode for?**  
In Settings > Data, **Company mode** adds serial numbers, technical sheets per piece, spare parts, approval signature and QR labels. Personal mode hides them for a simpler app.

**Can I export everything to Excel?**  
Yes: Admin > Reports > **Export to Excel**.

**How do I pass a single job to a coworker?**  
On the job's page tap **Share job** and send it by WhatsApp or e-mail. They open **Jobs > Import job**, pick the file and tap **Add job**: it shows up as a new job, with stages, sessions, photos and readings.

## Words the app uses

- **Punch board:** The main screen (wrench button), where you punch in and out.
- **Stage:** Each step of the job: disassembly, cleaning, inspection, assembly, test…
- **Punch in / Punch out:** When a person starts or stops working on a stage.
- **Man-hours:** The sum of each person's time. Two people for 1 hour = 2 man-hours.
- **On hold:** Time stopped by something outside the shop (parts, approval). It does not count as work.
- **Backup:** An encrypted file with all your data, so you never lose it.

Full manual (every feature): [MANUAL.en.md](MANUAL.en.md) · Installation and troubleshooting: [INSTALL.md](INSTALL.md)
