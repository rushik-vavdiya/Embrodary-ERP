# User Guide: how to use the Embroidery system

Simple steps. Words in **bold** are buttons or menu names you click.
The names here are in English. You can change the screen to ગુજરાતી or हिन्दी from the language button at the top.

**Contents**

1. [Start the system](#1-start-the-system)
2. [Sign up and log in](#2-sign-up-and-log-in)
3. [Understand the screen](#3-understand-the-screen)
4. [First-time setup (do once)](#4-first-time-setup-do-once)
5. [Daily work: from order to money](#5-daily-work-from-order-to-money)
6. [Design studio](#6-design-studio)
7. [Machines and the operator screen](#7-machines-and-the-operator-screen)
8. [Stock](#8-stock)
9. [Money](#9-money)
10. [Staff, attendance and salary](#10-staff-attendance-and-salary)
11. [Reports and dashboard](#11-reports-and-dashboard)
12. [Settings](#12-settings)
13. [Who can do what](#13-who-can-do-what)
14. [Problems and answers](#14-problems-and-answers)

---

## 1. Start the system

Do this on the computer where the project is installed.

1. Open a terminal in the project folder. Run this and leave the window open:

```powershell
npm run server
```

2. Open a **second** terminal. Run this and leave it open:

```powershell
npm run client
```

3. Open a browser and go to **http://localhost:5190**

To stop, click a terminal and press `Ctrl + C`.

## 2. Sign up and log in

### New business (first time)

1. Click **Register your business**.
2. Fill **Business name**, **Your full name**, **Email**, **Phone**, **Password**, **Confirm password**.
3. Click **Create account**.
4. A 6-digit code is sent to your email. Type the code. You are now the **Owner**.

### Log in

1. Click **Log in**.
2. Type **Email or phone** and **Password**.
3. Click **Log in**.

### Forgot password

Click **Forgot password?**, type your email, then type the code from the email and a new password.

### Log out

Click your name circle at the top right, then **Log out**.

## 3. Understand the screen

There are two views. Change them with the button at the top.

- **Website view** (the usual one): after login you see big cards for every job, such as **Add machine** or **New order**. No side menu. **All pages** takes you back.
- **Dashboard view**: a side menu on the left, described below.

| Place | What it does |
| --- | --- |
| Left menu | Opens each part: Sales, Design, Production, Machines, Stock, Money, People, Office |
| Search box (top) | Finds orders, parties and designs |
| Language button (top) | English, Gujarati, Hindi |
| Bell (top) | Alerts: low stock, late order, payment due |
| Your circle (top right) | **Profile** and **Log out** |

On a phone, tap the menu button at the top left to open the menu.

### Most list screens work the same way

| To do this | Click |
| --- | --- |
| Add something new | The green button at the top right (**Add party**, **New order**, **Add machine** …) |
| Save it | **Save** at the bottom of the form. It appears only after you type or change something |
| Leave without saving | The system asks first: **Discard** loses the changes, **Cancel** keeps you on the form |
| Close without saving | **Cancel** |
| Open one record | Click its row |
| Edit or archive | The **Edit** and **Archive** buttons at the end of the row |
| Find something | The **Search** box and the filters above the list |
| Get an Excel or PDF file | **Export** |

Fields marked `*` must be filled.
**Archive** hides a record. It is not deleted.
Money entries that are **posted** cannot be edited. Use **Cancel** or **Reverse**, then enter again.

## 4. First-time setup (do once)

Do these in order. It makes daily work easy.

### Step 1: Business details
**Settings → Business**. Fill name, address, GSTIN, bank details, UPI ID. Click **Save**.
These are printed on your invoices.

### Step 2: GST and numbers
- **Settings → Finance and GST**: financial year, usual GST rate, days allowed to pay. **Save**.
- **Settings → Document numbers**: how invoice and order numbers look. **Save**.

### Step 3: Shifts and holidays
- **Settings → Shifts**: Day and Night are already there. Change the times if needed, or **Add shift**.
- **Settings → Holidays**: **Add holiday**.

### Step 4: Embroidery library
**Settings → Embroidery library**. Threads, fabrics, frames, defect types, stop reasons and more are already filled.
Choose a list, then **Add** to add your own (with price), or **Edit** in its row to change one.

### Step 5: Cost rates
**Settings → Cost rates**. Switch on the cost lines you use, type your rates, click **Save cost lines**.
Under **Usual figures** type your machine speed, power and shift length. Click **Save**.

### Step 6: Add machines
1. Menu **Machines** → **Add machine**.
2. Fill **Name**, **Heads**, **Needles per head**. Add price and purchase date if you want cost and depreciation.
3. Click **Save**.

### Step 7: Add staff (employees)
1. Menu **Employees** → **Add employee**.
2. Fill **Name**, **Wage type** (monthly, daily, per shift, per piece, per 1,000 stitches), **Wage rate**, **Shift**, **Usual machine**.
3. Click **Save**.

To attach ID proof: open the employee → **Documents** → **Add document** (photo or PDF).

### Step 8: Give logins to staff
1. **Settings → Users** → **Add user**.
2. Fill **Name**, **Phone**, **First password**, **Role**. Email is not needed.
3. For an operator, choose their **Employee record**.
4. Click **Save**. Tell them the phone number and first password.
   At first login they must set their own password.

### Step 9: Add customers and suppliers
1. Menu **Parties** → **Add party**.
2. Fill **Name**. Choose **Type**: Customer, Supplier, Job worker, Transporter and so on.
3. For GST, fill **GSTIN** and **State code** (Gujarat is 24).
4. **Opening balance** is money already due before you started using the system.
5. Click **Save**.

### Step 10: Add rates (optional)
Menu **Rate cards** → **Add rate card**: name, **Charged by** (per piece, per 1,000 stitches …), **Rate**.

### Step 11: Add stock
1. Menu **Inventory** → **Add item** (for example "Red rayon thread", unit "cone", minimum stock 20).
2. Menu **Stock movements** → **Move stock** → movement **Opening** → item, quantity, cost per unit → **Save**.

**Many records at once?** **Settings → Import data**: choose what to import, download the **Sample** file, fill it, upload it, check the preview, then import.

## 5. Daily work: from order to money

```
Design → Quotation → Order → Plan → Production → Quality → Challan → Invoice → Payment
```

You can skip Quotation and Plan. A design used in an order must be **approved** before production.

### 5.1 Make and approve a design
1. Menu **Design studio** → **New design** → type the name → **Save**.
2. Draw or add patterns (see [Design studio](#6-design-studio)).
3. Go back to the design page.
4. Approve it in one of two ways:
   - **You approve:** click **Approve**.
   - **Customer approves:** click **Customer link**, copy the link and send it on WhatsApp.
     The customer opens it, types their name and clicks **Approve**. No login is needed.
     The link works only if the customer can reach your site (on `localhost` it works only on your computer).

### 5.2 Quotation (price offer)
1. Menu **Enquiries and quotations** → **New quotation**.
2. Choose the **Customer** (or type a new customer's name and phone).
3. In **Work**, add a line: description, quantity, stitches per piece, rate. Click **Save**.
4. Open it → **PDF** to print → **Mark as sent**.
5. If the customer says yes: **Accepted** → **Make order**.

### 5.3 Order
1. Menu **Orders** → **New order**.
2. Choose **Customer**, **Order type**, **Date**, **Due date**, **Priority**.
3. Click **Add line**. Choose the design, type quantity and rate.
4. Click **Save**.

On the order page:
- **Job card** prints a sheet with a QR code for the floor.
- **Move to stage** moves it (digitizing, sample approval, material preparation …).
- **Hold** pauses it. **Cancel order** works only before work starts.
- Late order? **Edit** → **Reason for delay**.
- From production onwards the stage changes **by itself**.

### 5.4 Customer's fabric (only for job work)
Menu **Customer fabric** → **Receive fabric** → customer, order, metres → save.
**Return fabric** sends back what is left. **Balance by order** shows how much remains.

### 5.5 Plan the machine
1. Menu **Planning**.
2. Drag an order from **Not planned yet** onto a machine row. Or click **Plan a job**.
3. Fill machine, quantity and start time → **Save**.
4. Drag the bar to change the time or machine.

### 5.6 Enter production (every shift)
1. Menu **Production entries** → **New entry**.
2. Choose **Date**, **Shift**, **Order**, **Machine**, **Operator**.
3. Type **Pieces made** and **Rejects**.
4. If the machine stopped, type **Downtime (min)** and the reason.
5. **Add material** → item, warehouse, quantity used. Stock goes down by itself.
6. Click **Save**.

Wrong entry? Open it → **Cancel entry** → type the reason. Stock comes back. Then enter again.

### 5.7 Quality check
1. Menu **Quality** → **Waiting for a check** → **Check**.
2. Type how many **Passed**, **Rework** and **Rejected**.
3. For rework or rejected pieces, add the defect type (you can **Add a photo**).
4. Click **Save**.

Rework done? Make a **New entry** in Production entries with **Entry type** = Rework.

### 5.8 Delivery challan
1. Open the order → **Make challan**. (Or menu **Challans** → **New challan**.)
2. Type **Send now** quantity, vehicle number, transporter.
3. **Save**. Open it → **Print (PDF)**.

### 5.9 Invoice
1. Open the order or the challan → **Make invoice**.
2. Check the lines and GST → **Save**. It is now a **Draft**.
3. Open it → **Post**. Now it is final and counted in accounts.
4. Click **PDF** to print or send.

Mistake in a posted invoice? **Cancel invoice** (if no payment) or **Credit note**.

### 5.10 Payment received
1. Open the invoice → **Record payment**. (Or menu **Payments** → **Record payment**.)
2. Choose **Mode** (cash, UPI, bank, cheque, card) and **Account**, type the amount.
3. **Save**. Part payment is allowed. Balance updates by itself.

### 5.11 Remind a late customer
Menu **Dues and reminders** → **To receive** → **Remind** → **Write the reminder** → **Copy** → paste into WhatsApp.
The system does not send messages itself.

## 6. Design studio

Open a design → **Open studio**.

### Tools (left side)

| Tool | Key | Use |
| --- | --- | --- |
| Select and move | V | Pick, move, resize, rotate |
| Edit points | A | Change the shape of a line |
| Move the view | H | Move around the screen |
| Freehand | F | Draw by hand |
| Line / Connected lines | L / P | Straight lines |
| Curve pen | B | Smooth curves. Press **Enter** to finish |
| Rectangle / Circle and oval / Polygon | R / O / G | Drag to draw |
| Place single stitches | M | Stitch by stitch |

### Right side

| Tab | What you do there |
| --- | --- |
| **Object** | Choose **Stitch type** (tatami fill, satin, running …), density, angle and **Thread** colour. Also copy, flip, turn, group, align, repeat |
| **Layers** | Sewing order. **Sew earlier** / **Sew later**. The top is sewn first |
| **Add** | **Add pattern**, **Add border**, **Add lettering** (English, Gujarati, Hindi), **SVG file** import |
| **Design** | Frame size, stitch rules, grid and snap |

### Top buttons

| Button | Use |
| --- | --- |
| **Undo** / **Redo** | `Ctrl+Z` / `Ctrl+Y` |
| **Design** / **Stitches** / **3D** | Three ways to see it |
| **Simulate** | Watch the machine sew it, step by step |
| **Export** | Download the machine file: DST, EXP, DSB, JEF, PES, SVG, JSON |
| **Save version** | Keep a copy you can return to |

Your work saves by itself. An approved design is locked: click **Save new version** to change it.

**Import a machine file:** Design studio list → **Import DST or EXP**.

**Important:** test every exported file on your machine with a sample piece before production.

## 7. Machines and the operator screen

### Production floor
Menu **Production floor**: all machines with their status. Click **Change status** (running, idle, setup, thread change, design change, maintenance, breakdown, offline).
**QR labels** prints a label for each machine.

### Operator screen (tablet or phone near the machine)
1. Operator logs in with phone and password.
2. Taps the machine (or scans its QR label).
3. **Start job**.
4. **Change status** when the machine stops.
5. **Enter production**: use **+** and **−** for pieces and rejects, choose the shift, **Save**.

### Machine page
Open a machine to see its history. **Report a head** records a faulty head. **QR code** shows its label.

### Maintenance
1. Menu **Maintenance** → **Plan maintenance**: machine, work, due date, repeat.
2. When done, open it → **Mark as done**: date, time taken, cost, spare parts used.

## 8. Stock

| Job | Steps |
| --- | --- |
| New item | **Inventory** → **Add item** |
| Buy from supplier | **Purchase orders** → **New purchase order** → **Save** |
| Goods arrived | Open the purchase order → **Receive goods**. A bill appears in **Bills to pay** |
| Give material to an order | **Stock movements** → **Move stock** → Issue |
| Material returned | **Move stock** → Return |
| Between warehouses | **Move stock** → Transfer |
| Count is different | **Move stock** → Adjustment, with a reason |
| New store room | **Warehouses** → **Add warehouse** |

Items below minimum stock show **Low** and appear on the dashboard.

### Work given outside (subcontract)
1. **Subcontract work** → **Send work out**: subcontractor, order, process, quantity, rate.
2. When it comes back, open it → **Receive work**: good and rejected pieces.

## 9. Money

| Job | Where |
| --- | --- |
| Sales bill | **Invoices** |
| Supplier and job-work bills | **Bills to pay** |
| Money in or out | **Payments** → **Record payment** (choose direction) |
| Rent, power, repair, machine purchase | **Expenses** → **Add expense** |
| Loan | **Loans** → **Add loan**; pay with **Pay next EMI** |
| Cash and bank transfer, owner's money | **Accounts and profit** → **New entry** |
| Machine value going down | **Accounts and profit** → **Post depreciation** (once a month) |
| Statement, day book, profit and loss | Tabs on **Accounts and profit** |

### Know the cost of a job
Menu **Costing** → **New cost sheet**. Type quantity, stitches, heads and your sale rate.
The right side shows total cost, cost per piece, and profit. **Save**.
On an order, the **Cost and profit** tab compares the estimate with the real cost.

## 10. Staff, attendance and salary

### Every day: attendance
1. Menu **Attendance** → **Mark a day**.
2. Mark **Present**, **Half day**, **Absent**, **Leave** or **Holiday**. Add overtime hours.
3. Quick way: mark the absent ones first, then **Mark the rest present**.
4. Click **Save attendance**.

### Leave and advance
- **Leave** → **Add leave request**, then approve or reject it.
- **Staff advances** → **Give advance**.

### Every month: salary
1. Menu **Salaries** → **Run a month** → choose the month → **Work out salaries**.
2. Open each row and check it. Use **Bonus and deductions** if needed (advance recovery is here).
3. Click **Post salary**. After this, attendance of that month is locked.
4. Click **Pay** → date, account, amount.
5. **Payslip (PDF)** prints the slip.

## 11. Reports and dashboard

**Dashboard**: today's pieces, machines running, orders, profit, money to receive and pay.
Choose the period at the top (today, this month, last month, custom dates).

**Reports**: choose a report on the screen (production, utilisation, orders, profit by machine or customer, expenses, profit and loss, GST summary, stock value, loans and more), choose dates, then **Excel**, **PDF** or **CSV**.

**Activity log**: who changed what and when.

## 12. Settings

| Page | Use |
| --- | --- |
| Business | Name, address, GSTIN, bank, UPI |
| Branches | Your units |
| Users | Staff logins |
| Roles and permissions | What each role may see and do |
| Embroidery library | Threads, frames, fabrics, defects, reasons |
| Cost rates | How cost is calculated |
| Production | Efficiency, targets, alerts |
| Finance and GST | Year, tax, terms |
| Document numbers | Invoice and order numbers |
| Salary rules | Working days, overtime, pay day |
| Shifts, Holidays | Timings and closed days |
| My alerts | Which alerts you get |
| Import data | Excel or CSV upload |
| Machine data API | Keys for hardware ([details](INGESTION_API.md)) |
| Backup and restore | **Download backup**, or restore one |

**Take a backup every week.** Restore **replaces all your data** and cannot be undone.

## 13. Who can do what

| Role | Usual work |
| --- | --- |
| Business Owner | Everything |
| Manager | Almost everything; only views settings and users |
| Production Manager | Planning, production, quality, machines |
| Supervisor | Production, quality, attendance |
| Machine Operator | Operator screen and production entry |
| Designer | Design studio and library |
| Accountant | Invoices, payments, expenses, salaries |
| Inventory Manager | Stock and purchases |

The Owner can change this in **Settings → Roles and permissions**: tick View, Create, Edit, Delete, Approve, Export → **Save**.

## 14. Problems and answers

| Problem | What to do |
| --- | --- |
| Page does not open | Check both terminals are running |
| Login or sign-up fails with a network error | `npm run server` is not running |
| No email code | Check spam. For testing, set `MAIL_LOG_ONLY=true` in `server/.env`, restart, and read the code in the server terminal |
| "The design … is not approved yet" | Approve the design first |
| "This is more than the order needs" | The pieces entered are more than the order quantity |
| "Only … pieces are ready to deliver" | Make production entry and quality check first |
| "Enter the time worked or choose a shift" | Choose a shift in the production entry |
| Cannot edit a posted entry | Cancel or reverse it, then enter again |
| A menu item is missing | Your role has no permission. Ask the Owner |
| Staff forgot password | Owner: **Settings → Users** → **Set a new password** in the user's row |

### A good daily routine

1. Morning: open **Dashboard** and **Planning**. Mark **Attendance**.
2. During the shift: operators use the **Operator screen**.
3. Evening: check **Production entries** and **Quality**.
4. Dispatch: **Challan** → **Invoice** → **Post**.
5. Money: record **Payments** and **Expenses**.
6. Week end: check **Dues and reminders** and take a **Backup**.
