# Surat Embroidery Manufacturing ERP: Master Build Prompt (MERN)

## 0. Your role and how to work

Act as a senior MERN architect, textile ERP specialist, embroidery production and digitizing engineer, and product designer.

Build a complete embroidery business operating system for machine owners, job workers, contractors and textile manufacturers in Surat, Gujarat. It must be configurable enough for embroidery businesses anywhere in the world. This is not a CRUD demo or a generic dashboard.

**Working rules**

1. This is one single task: build the complete application, every section of this prompt, together. Do not split it into phases, milestones or an MVP.
2. Never stop to ask my permission to continue. Do not ask "should I start the next part?". After finishing one module, go straight to the next until everything is built.
3. Make sensible decisions yourself and write them in `DECISIONS.md`. Stop only if something truly cannot be done without me (a missing secret or login, or an action that would delete data or cost money). Even then, finish all other work first.
4. Do not end your reply with a plan, a summary of remaining work or a half-built app while you can still work.
5. Keep `PROGRESS.md` up to date: done, not done, known problems. If the session is cut off, read it and carry on without asking.
6. Never mark a feature done until you have run it.
7. Run `git init` and commit as modules start working. Never commit `.env`.

## 1. Project setup: use my Auth starter

- Project folder: `New NODEJS/Embrodary` (empty except for this prompt).
- Auth starter: `New NODEJS/Auth`. Read its `README.md` and `PROJECT_STRUCTURE.md` first.
- Copy `Auth` into `Embrodary` without `node_modules` and `dist`. **Do not change the original `Auth` folder.**
- In the copied `server/.env`, reuse the MongoDB, Cloudinary and email values, but set a new `DB_NAME=surat_embroidery_erp`, a new `JWT_ACCESS_SECRET` and a new `APP_NAME`. Never print or commit secrets. Keep `.env.example` with names only.
- Follow the starter's rules: one feature per folder in `server/src/modules/` (model, validation, service, controller, routes), `protect` and `allowRoles`, `validate(zodSchema)`, `ApiError`, `sendResponse`, role names only from `config/roles.js`, client requests through `api/client.js`, and the `new-module` / `new-page` generators.

**Extend the auth, do not rewrite it**

- Keep login, email OTP, forgot password, rotating refresh tokens and device sessions.
- Replace the roles `user / provider / admin` with: Super Admin, Business Owner, Manager, Production Manager, Supervisor, Machine Operator, Designer, Accountant, Inventory Manager.
- Add a permission matrix (module × view / create / edit / delete / approve / export), editable by the owner and enforced in the API.
- Turn off public role sign-up. A new sign-up creates a new Business and its Owner; the Owner invites staff.
- Operators may have no email: let the Owner create staff accounts with phone number and password, with a forced password change at first login. State any change this needs in the User model.
- Every business record carries `businessId` (and `branchId` where relevant). One business must never read another's data; write tests that prove it.

## 2. Stack

The starter is JavaScript (ES modules), React 19, Vite, Tailwind 4, React Router 7, Express 5, Mongoose 9, Zod 4. Keep these.

Add: Redux Toolkit with RTK Query (auth stays in the existing `AuthProvider`), Socket.IO (authenticated, one room per business), Konva or Fabric.js (design editor), Three.js (3D preview), Recharts, i18next, a PDF library that renders Gujarati and Hindi correctly, ExcelJS, a job queue or worker threads for heavy work, and a test runner for server and client.

Money is stored as integer paise. Dates are stored in UTC and shown in the business time zone. Use MongoDB transactions for money and stock.

## 3. Embroidery master settings (manage every setting from the UI)

Build a **Settings → Embroidery Library** where the owner can add, edit, disable and import or export every item below. Ship sensible presets as editable seed data, never as hardcoded lists.

- **Machine types:** single head, multi-head flat, cap, tubular, long-table (saree / dress material), schiffli, chain stitch, chenille, sequin, cording / coiling, beading, rhinestone, laser cut, quilting, custom.
- **Attachments:** single and multi sequin devices, cording, boring, taping, beads, laser.
- **Heads, needles and speed:** head count, head spacing, needles per head, max and safe RPM.
- **Frames and hoops:** name, size, shape, usable area.
- **Needles:** brand, system, size, point type, expected life in stitches.
- **Threads:** viscose / rayon, polyester, cotton, silk, zari, metallic, nylon; brand, shade code, hex colour, weight, cone length, cone price.
- **Bobbin, backing and topping:** type, weight, cost, recommended fabrics.
- **Sequins, beads, cord and dori:** shape, size, colour, pack quantity, cost.
- **Fabrics:** georgette, chiffon, net, silk, satin, velvet, cotton, crepe, organza, denim and others, each with recommended density, underlay, pull compensation, speed, needle and backing.
- **Stitch presets:** type, length, density, angle, underlay, compensation, tie-in and tie-off, saved per fabric.
- **Product types:** saree (body, pallu, border, blouse), dress material, lehenga, dupatta, kurti, suit, patch, badge, cap, T-shirt, home textile, lace.
- **Work types:** thread, zari, sequin, cording, appliqué, mirror, stone, multi-process.
- **Defect types** (thread break, needle mark, puckering, misalignment, missed sequin, oil stain, fabric damage) and **downtime reasons** (thread break, design change, power cut, breakdown, operator absent, no material).
- **Units:** mm / inch, metre / yard, piece / taka / than, currency, tax rates.

A change to a preset must never alter the figures on past orders: each order saves a snapshot of the values and rates used.

## 4. Machines

- Unlimited machines: ID number, manufacturer, model, type, heads, needles, embroidery area, max speed, attachments, price, purchase and installation dates, power draw, branch and location, operator per shift.
- Statuses: running, idle, setup, thread change, design change, maintenance, breakdown, offline. Keep a timestamped status history.
- Head-wise production and head fault tracking.
- Downtime with reasons, working hours, utilisation, efficiency (actual against rated stitches), operating cost, profit contribution.
- Maintenance schedules by date, running hours or stitch count; needle and spare-part replacement; breakdown history.
- Live floor screen with large status tiles, and a simple operator screen for tablet or phone (start, stop, reason, pieces, stitches) with QR codes on machines and job cards.
- Do not claim the software reads machine telemetry. Production is entered manually. Provide a documented, authenticated ingestion API for future hardware.

## 5. Production and job work

Flow: enquiry → quotation → order → design approval → digitizing → sample approval → material preparation → machine assignment → production → quality check → rework → packing → delivery challan → invoice → payment.

- Order types: direct, job work, contractor, wholesale, customer-supplied fabric, own fabric, subcontracted.
- Billing: per piece, per metre, per 1,000 stitches, per head, per frame or repeat, negotiated rate, with extras for sequin, cording and design charges.
- Customer fabric register: received, used, damaged, returned and balance, with inward and outward challans.
- Production entry per shift (day and night, shift may cross midnight): order, machine, operator, design, pieces, stitches, rejects, rework, fabric damage, thread used, time, downtime.
- Planned against actual, delay reasons, job priority, drag-and-drop machine scheduler with conflict warnings, delivery estimate from real capacity (labelled as an estimate), bottleneck view.
- Quality inspection with defect type, photo, responsibility and rework cost.
- Contractor and subcontractor issue and receive tracking with their rates and balances.

## 6. Design studio and stitch engine

A real editor, not an image upload page. **No AI and no external AI APIs**: all stitches come from geometry algorithms.

**Editor:** large canvas, zoom, pan, grid, rulers, snapping, undo and redo, layers, select, move, resize, rotate, mirror, duplicate, group, align, repeat and array tools, frame boundary, thread palette from the library, autosave, design versions, approval with customer comments.

**Drawing:** freehand, lines, Bézier paths, circles, rectangles, polygons, geometric and floral pattern generators, borders, repeating motifs, lettering (Latin, Gujarati, Devanagari from licensed fonts), SVG import.

**Stitch types:** running, triple running, satin (with split for wide columns), tatami fill with holes, zigzag, motif fill, contour fill, radial fill, underlay (centre run, edge run, zigzag, fill), appliqué (placement, tack-down, cover), sequin placement, cording path, manual stitch.

**Controls:** density, length, angle, direction, pull compensation, short-stitch handling on tight curves, tie-in and tie-off, jumps, trims, colour changes, stitch order editing, max stitch length and frame limits, warnings for too-dense, too-short or out-of-frame stitches.

**Simulator:** play, pause, step, scrub, speed, needle position, sequence, colour changes, total stitches, estimated run time, top thread, bobbin and sequin consumption. A 3D-style preview built from the same stitch data.

**Engine rule:** the stitch engine is a pure, separately tested module that runs in a Web Worker. It must stay usable at 200,000 stitches.

**Files**

- Export Tajima DST and EXP, plus an internal editable format and SVG. Then DSB (Barudan), JEF and PES, each only if it passes validation.
- Implement real binary encoding with per-record movement limits (DST ±12.1 mm), jumps, stops, trims and file headers.
- DST stores colour stops but not thread colours: also export a colour sequence sheet.
- Import DST and EXP for preview, stitch count, costing and resizing warnings (stitches only, not editable objects).
- Prove each format with encode → decode → compare tests and reference files. Do not claim a file works on a real machine until it has been tested on one. Wilcom EMB is proprietary: do not claim support.

## 7. Costing engine

Configurable formulas and rates; no single pricing model assumed. Estimate before the order and calculate actual after production.

- **Materials:** fabric, top thread, bobbin, backing, topping, needles, sequins, cord, consumables, wastage.
- **Machine:** electricity, run hours, depreciation, maintenance share, setup.
- **Labour:** salary share, per-piece, per-shift or per-stitch wages, helpers, supervision.
- **Other:** rent, packing, transport, subcontracting, overhead, rejection and rework.
- **Results:** total cost, per piece, per 1,000 stitches, per machine hour, revenue, gross and net profit, margin, break-even quantity, required selling price, estimate against actual.

Show a breakdown for every figure so the owner can see how it was reached.

## 8. Finance, billing and GST

- Quotations, orders, delivery challans, invoices, receipts, credit notes (PDF), with configurable numbering and financial year (April to March by default).
- Advance, partial payment, credit limit, payment terms, ageing of receivables and payables, payment reminders.
- Income and expenses, salaries, electricity, rent, maintenance, machine purchases, loans and EMIs; cash, bank and UPI accounts.
- Reports: profit and loss, cash flow, day book, party ledger, revenue, expense, and profit by machine, customer and order; monthly and yearly.
- Keep revenue, gross profit, operating profit and net profit distinct. Machine purchases and loan principal are not operating expenses.
- GST-ready: GSTIN, HSN / SAC, CGST / SGST / IGST, configurable rates. Never hardcode tax assumptions.
- INR with Indian number grouping.
- Posted records are reversed with an entry, never silently edited or deleted.

## 9. People

- Employees: ID, contact, designation, joining date, salary or wage type, shift, skills, assigned machine, documents.
- Attendance, shifts, leave, holidays, overtime, advances, deductions, production incentives, payslips, salary payment history, productivity and labour cost per employee.
- Parties: customers, traders, garment manufacturers, contractors, job workers, subcontractors, suppliers, transporters, each with history, rate agreements, terms and balances.

## 10. Inventory

Threads by shade, needles, fabric, bobbins, backing, sequins, cord, packaging, spare parts. Multiple warehouses, purchase orders, goods receipt, issue to job, return, transfer, adjustment with reason, minimum stock and reorder alerts, wastage, valuation (weighted average), supplier payments. Production entry deducts stock once, transactionally; editing or cancelling the entry reverses it correctly.

## 11. Dashboard, reports and alerts

- Dashboard from real database aggregation only: machines by status, staff, today's and monthly production, stitches, orders (done, pending, delayed), revenue, cost, gross and net profit, receivables, payables, utilisation, efficiency, productivity; day, week, month and year filters; charts, rankings, target against actual. Each role sees only its own figures.
- Reports with date and branch filters, PDF and Excel: production, utilisation, downtime, stitches, employee, material, orders, job-work profit, revenue, expenses, profit and loss, pending payments, inventory, rejection, efficiency.
- Real-time and in-app alerts: breakdown, long idle, delay, low stock, maintenance due, payment due, salary due, order complete, quality reject, target reached. Each user sets preferences.

## 12. Languages and UI

- English, Gujarati and Hindi for every screen, validation message, status, notification and PDF. Switch without reload; save per user. No hardcoded UI text.
- Clean industrial SaaS design, light theme first, consistent design system, strong tables (search, filters, sort, pagination, bulk actions, export), global search, activity timeline, skeletons, empty states, confirm dialogs, toasts.
- Desktop, tablet and mobile. Large touch targets and plain words for operators. The design studio uses a full-width workspace.

## 13. Security and reliability

Central error handling, Zod on every input, rate limits, Helmet, strict CORS, upload type and size checks, SVG sanitising, injection protection, request and audit logs (who, what, before, after), indexes, pagination, consistent responses, idempotency keys to stop double submission, backup and restore, CSV / Excel import and export with a preview and error report.

## 14. Data models

Business, Branch, User, Role, Permission, Employee, Attendance, Shift, Leave, Salary, Party (customer, supplier, contractor, transporter), Machine, MachineStatusLog, MachineMaintenance, LibraryItem (section 3), RateCard, Design, DesignVersion, StitchFile, Quotation, ProductionOrder, ProductionAssignment, ProductionRecord, QualityInspection, FabricLedger, Challan, InventoryItem, Warehouse, InventoryTransaction, PurchaseOrder, Invoice, Payment, Expense, Loan, FinancialTransaction, Notification, AuditLog, BusinessSettings.

## 15. Complete delivery

Sections 1 to 14 are all required in this build. Order the work by dependency as you see fit, connect every screen to its API, then add a seed script (demo business, clearly separate and removable), run all tests, fix the errors, verify the production build and write the documentation.

## 16. Done means

- No dead buttons, placeholder pages, fake numbers or mock workflows.
- Tests pass for costing, stock deduction and reversal, invoice and payment balances, permissions, business isolation and file encoding.
- One end-to-end run works: order → design → export → production → quality → challan → invoice → payment → profit report.
- Check with test values: 20,000 stitches × 200 pieces = 4,000,000 stitches; at ₹2.50 per 1,000 the stitch charge is ₹10,000; on 20 heads at 750 RPM it is 10 runs, about 267 minutes of stitching before stops.
- `npm run build` succeeds and the app runs from the README commands.

**Final report:** what works, what was tested and how, export formats and their test level, what is incomplete or limited, and the exact commands to run the project.
