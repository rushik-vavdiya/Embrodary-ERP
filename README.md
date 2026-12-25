# Surat Embroidery ERP

Business software for an embroidery unit: design studio and stitch engine, machines, orders and job work,
production, quality, stock, billing with GST, accounts, staff and payroll, costing and profit.
English, Gujarati and Hindi. Built with MongoDB, Express, React and Vite.

## Run it

Needs Node.js 22.12 or later (built and tested on 24) and a MongoDB **replica set** (MongoDB Atlas is one). Transactions do not work
on a single stand-alone server.

```powershell
npm run install-all
```

`server/.env` holds the database, mail and image settings (names in `server/.env.example`).
`client/.env` holds the site name and ports. Then open two terminals:

```powershell
npm run server
```

```powershell
npm run client
```

Open http://localhost:5190. The API runs on http://localhost:5060.

**Signing up** creates a new business and its Owner, after an emailed code.
With `MAIL_LOG_ONLY=true` the code is printed in the server terminal instead of being emailed.
The Owner adds staff in Settings → Users; staff set their own password at first sign-in.

**Platform admin** (manages accounts, never sees business data):

```powershell
npm run create-admin -- "Admin Name" admin@example.com +919876543210 "A-Strong-Password1"
```

## Try it with demo data

The demo business is named "Demo Embroidery (sample data)" and is separate from every other business.

```powershell
npm run seed
```

```powershell
npm run seed -- --remove
```

Sign in as `owner@demo.test`, `manager@demo.test`, `operator@demo.test` or `accounts@demo.test`.
The password is in `server/scripts/demo.config.js` (override it with the `DEMO_PASSWORD` environment
variable before seeding a database other people can reach). Staff accounts ask for a new password first.

`npm run seed` writes to the database in `server/.env`. To try everything **without touching it**, start a
throwaway database (first run downloads MongoDB; all data is lost when it stops):

```powershell
npm run temp-db
```

Then, in each of two other terminals, point the app at it before `npm run server` and `npm run seed`:

```powershell
$env:MONGODB_URI = "mongodb://127.0.0.1:27999/?replicaSet=testset"; $env:MAIL_LOG_ONLY = "true"
```

To create your own Owner account filled with about three months of sample history (orders, production,
invoices, stock, staff and salaries), set the sign-in details and run:

```powershell
$env:SEED_EMAIL = "you@example.com"; $env:SEED_PASSWORD = "Choose-A-Password1"; npm run seed-account
```

## Check it

```powershell
npm test
```

```powershell
npm run build
```

Tests use their own temporary database.

## Going live

- Set `NODE_ENV=production`, the real `FRONTEND_URL`, and `MAIL_LOG_ONLY=false`.
- Serve `client/dist` and proxy `/api` (including WebSockets under `/api/socket`) to the API from one domain.
  For separate domains set `COOKIE_SAME_SITE=none` (needs HTTPS).
- With several API processes, leave `RUN_JOBS=true` on any of them; a database lock stops double alerts.
- Take backups from Settings → Backup. Restore replaces all of that business's data.

## More

- [docs/USER_GUIDE.md](docs/USER_GUIDE.md): how to use the system, step by step
- [PROJECT_STRUCTURE.md](PROJECT_STRUCTURE.md): folders, rules, generators
- [DECISIONS.md](DECISIONS.md): choices made while building
- [PROGRESS.md](PROGRESS.md): what is done, checked and limited
- [docs/EMBROIDERY_FORMATS.md](docs/EMBROIDERY_FORMATS.md): stitch files and how far they are tested
- [docs/INGESTION_API.md](docs/INGESTION_API.md): sending machine data
