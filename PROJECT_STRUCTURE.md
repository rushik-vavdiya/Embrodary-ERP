# Folder structure

```
package.json        run everything from here
shared/             code used by both sides
  stitch-engine/    pure geometry → stitches → machine files (no DOM, no Node)
  i18n/             strings.txt: English|Gujarati|Hindi
  billing.js, costing.js, format.js
server/
  fonts/            Noto fonts for PDFs
  scripts/          new-module, create-admin, seed-demo, temp-db, rename-role
  src/core/         business isolation, CRUD, audit, numbering, idempotency, realtime, worker pool
  src/modules/      one folder per feature
  src/pdf/          printed documents and reports
  src/workers/      stitch worker
  test/
client/
  scripts/new-page.js
  src/studio/       design editor, simulator, 3D preview, lettering
  src/pages/        screens
  src/resources/    list-and-form screens described as data
  src/components/   shared UI
  src/layouts/      app shell and public layout
  src/config/       menu, roles, enums
  test/
docs/
```

## Rules

1. One feature = one folder in `server/src/modules/` (model, validation, service, controller, routes).
2. Every business record is defined with `defineModel` and queried with `ctx.where(...)`; a query without
   `businessId` throws.
3. Check permission with `can(module, action)`; role names come only from `config/roles.js`.
4. Every body is checked with `validate(zodSchema)`. Throw `ApiError`; answer with `sendResponse`.
5. Money is integer paise. Business days are `YYYY-MM-DD`; times are UTC.
6. Money and stock change inside `inTransaction` (run steps one after another, not with `Promise.all`).
7. Posted money and stock entries are reversed, never edited or deleted.
8. Client requests go through `api/client.js` (`useApi`, `send`).
9. Screen text is written in English inside `t("…")` and added to `shared/i18n/strings.txt`; a test fails
   if one is missing.

## Add a feature

```powershell
npm run new-module -- yarn-lot
```

```powershell
npm run new-page -- yarn-lot
```

Then edit the fields in the model, the zod schema and `client/src/resources/yarn-lot.jsx`, and add the
new text to `strings.txt`.
