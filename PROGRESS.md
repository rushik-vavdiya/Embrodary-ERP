# Progress

All features in the brief are built. This file says how they were checked and what the limits are.

## Checked
- 77 server and 10 client automated tests (`npm test`): order to profit report, the brief's costing values,
  stock deduction and reversal, invoice and payment balances, permissions, business isolation, file encoding,
  every report export, every PDF type in three languages, import, backup and restore, ingestion API.
- `npm run build` succeeds. The API starts against the configured MongoDB and answers its health check.
- In a real Chrome browser against a temporary database: all screens open for the Owner without errors;
  sample screens in Gujarati (desktop) and Hindi (390 px phone); Operator access and first-password change.
- Used in the browser: sign-up with email code, adding a party and form errors, studio drawing, undo,
  patterns, borders, lettering in three scripts, SVG import, autosave, simulator, 3D preview, export of
  all seven formats, saving a version, customer approval by link, operator production entry, planning drag
  and drop, staff documents, delay reason, demo seed and removal.
- Invoice, job card, colour sheet and payslip PDFs looked at by eye.

## Not checked
- Stitch files on a physical machine.
- Real email delivery (checks printed codes in the terminal).
- Many forms were not filled in by hand in the browser (invoices, payments, purchases, payroll run, import,
  backup and restore, settings). Their APIs are covered by tests.
- Other browsers, real phones and tablets, a production deployment, load with many users.

## Limits
- Gujarati and Hindi text was written during the build and has not been reviewed by a native speaker.
  The test finds missing `t("…")` strings, not every possible piece of English.
- Amounts in words on PDFs are in English.
- DSB, JEF and PES are export only. See docs/EMBROIDERY_FORMATS.md.
- Machine data is entered by people; the ingestion API is ready for hardware but none is connected.
- Payment reminders are prepared for a person to send.

## Good to know
- `MAIL_LOG_ONLY=false` in `server/.env`: real emails are sent. Set it to `true` while trying things out.
- Ports: API 5060, site 5190.
