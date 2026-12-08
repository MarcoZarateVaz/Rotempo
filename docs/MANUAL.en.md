# Short user manual: Rotempo

Rotempo tracks time and progress when rebuilding heads, spindles and chucks. It works offline and stores everything **only on your device**.

## 1. First use
1. Choose the language (español, English, italiano). You can change it at any time, top right.
2. Create a 4 to 8 digit PIN.
3. Read the notice: clearing the browser's data deletes your information. **Make backups.**
4. To explore, go to **Settings > Load demo data**. The data is fictitious: Cliente A, Modelo Demo 1, Serial DEMO-001.

## 2. Two views
- **Work:** large buttons for the shop floor (glove friendly). Only one timer at a time.
- **Admin:**
  - **Dashboard:** active timer, open jobs, hours this week, overdue jobs and trends.
  - **Jobs**, **Timesheet**, **Averages**, **Catalogs**, **Reports** and **Settings**.

## 3. Recording a job
1. **New job:** type, model, quantity, received date and due date (optional).
   - In Company mode you also enter customer, order and serial numbers or positions.
2. Choose how to time it: **by stages** (disassembly, cleaning, inspection…) or **total only**.
3. In **Work**, press **Start**. Time is computed from saved timestamps, so it keeps counting even if you close the app or it locks.
4. Job buttons:
   - **Pause:** pick a reason (missing parts, meal…).
   - **Next stage**.
   - **Clock out:** at the end of your shift.
   - **Finish job**.
   - **Undo:** fixes the last action, up to 10 minutes later.
5. Jobs last days or weeks: each clock-in and clock-out is a **session**. On the job page you can add or correct sessions with start and end date and time.

## 4. Timesheet and averages
- **Timesheet:** work, waiting and non-working hours per day and week, like a time clock. Exportable.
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
  - photos with arrows, circles and text;
  - history by serial number.

## 6. Management and reports
- **Checklists:** defined in **Catalogs > Checklists** by type, model and stage. You tick them in the Work view and on the job page.
- **Parts:** part number, quantity, whether the warehouse delivered it correctly, what was wrong and how long you waited.
- **Final approval:** name, date and a finger-drawn signature.
- **Order PDF report** in Spanish, English or Italian, with your logo (**Reports > Report header**). It includes sheets, annotated photos and the signature.
- Printable **QR labels**: scanning one opens the piece's sheet.
- **Excel:** **Reports > Export to Excel** exports jobs, stages, sessions, parts, sheets and averages.
- **Global change history** in Reports.

## 7. Security and backup
- The PIN is asked when opening the app and after inactivity. Change it in **Settings > PIN and lock**.
- **Backup:** **Settings > Backup > Create backup**. It is a password-encrypted file; keep it off the device. To move your data to another device, import it there.
- **Presentation mode:** read-only, to show the app without risk of changing anything. Leaving it asks for the PIN.
- **Personal / Company mode:** Personal mode hides company data (customers, orders, sheets).

Install guide and troubleshooting (Spanish): [INSTALL.md](INSTALL.md).
