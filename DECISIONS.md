# Decisions

Choices made where the brief left room.

## Accounts and access
- Sign-in by email or phone. Staff made by the Owner may have no email: `User.email` is optional, phone is
  unique, and `mustChangePassword` forces a new password at first sign-in.
- Users carry `businessId`, `branchId` and a role. The Super Admin belongs to no business.
- The permission matrix starts from role defaults; the Owner's changes are enforced by the API.
- Ports 5060 (API) and 5190 (site), so the Auth starter can run at the same time.

## Data
- Double-entry journal behind invoices, payments, expenses, salaries and loans. Posted records are reversed.
- One Invoice model with a `kind` (sale, purchase bill, job-work bill, credit note) instead of several.
- Perpetual stock at weighted average cost. Records are archived, not deleted.
- An order stores a snapshot of the presets and rates it was priced with.
- Private files (defect photos, staff documents) are stored in MongoDB and served after a permission check.
  Profile pictures use Cloudinary.

## Designs
- A design must be approved before it can go into production; approved designs are locked.
- Autosave sends a revision number, so two editors cannot silently overwrite each other.
- Customer approval links are random tokens; only a hash is stored, and links expire.
- Heavy stitch work runs in worker threads on the server and a Web Worker in the browser.
- Lettering is shaped with HarfBuzz from bundled Noto fonts, so Gujarati and Hindi join correctly.
- An export is read back and compared before it is offered; a design outside the frame is not exported.

## Other
- English text is the translation key.
- Payment reminders prepare the message; a person sends it. No SMS or WhatsApp service is called.
- Delivery dates from planned capacity are labelled estimates.
- Alerts run every five minutes, with a database lock.
- Backups leave out the activity log, API keys, notifications and double-submit keys.
- The demo data is created through the API, so it follows the same rules as typed data.
