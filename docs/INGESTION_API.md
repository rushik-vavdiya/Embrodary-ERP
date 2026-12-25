# Machine data API

For future hardware or a gateway to report machine status and counts. The app does **not** read machines by
itself, and counts received here are kept apart from the production entries people make.

Create a key in Settings → Machine data API. It is shown once. Limit it to some machines if you like, and allow it
to change machine status only if it should.

```
POST /api/v1/ingest/v1/events
X-Api-Key: emb_…
Content-Type: application/json
```

```json
{
  "events": [
    { "eventId": "g1-000123", "machine": "M-001", "type": "status", "status": "running", "at": "2026-12-25T09:30:00+05:30" },
    { "eventId": "g1-000124", "machine": "M-001", "type": "count", "stitches": 12500, "pieces": 4, "rpm": 750, "at": "2026-12-25T09:35:00+05:30" }
  ]
}
```

- 1 to 500 events in a call. `machine` is the machine's code. `at` is ISO 8601 with a time zone.
- `status` is one of: running, idle, setup, thread_change, design_change, maintenance, breakdown, offline.
- `eventId` must be unique for your key; sending it again is safe and counted as a duplicate.
- Unknown machines and times more than 5 minutes ahead are rejected one by one.
- Limit: 1,200 calls a minute.

The reply's `data` is `{ "accepted": 2, "duplicates": 0, "rejected": [] }`.
A wrong or revoked key gives `401` with code `INVALID_KEY`.
