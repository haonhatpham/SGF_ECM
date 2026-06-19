# Queue Display Notes

The backend queue module is implemented (see `BE-ARCHITECTURE.md` → Queue Flow
and `API_SPEC.md` §9.6). This file keeps the design rationale and the decisions
still open.

Last checked against code: 2026-06-18.

---

## Current Status

Implemented (ULID ids, `{ data }` envelope, `requirePermission` guards):

- `QueueTicket` model + migration `20260618090000_target_ulid_auth_queue`
- `queue:read`, `queue:create`, `queue:call` permissions + role mappings
- `GET /api/v1/queue/display` (`queue:read`)
- `POST /api/v1/queue/tickets` (`queue:create`, transactional issue)
- `POST /api/v1/queue/tickets/call-next` (`queue:call`, atomic claim)

Still open:

- Queue frontend polling contract.
- `QueueTicket → Order` link (deferred until the order module exists).
- Ticket statuses beyond `waiting`/`called` (ordered/completed/expired/cancelled
  transitions are not wired yet).

---

## Implemented Decisions

The current queue behavior is:

- Queue numbers are one shared daily sequence across `instore` and `takeout`.
- `queueNumber` starts at `1` for each `queueDate`.
- Operators only call the next waiting ticket in ascending `queueNumber` order.
- The system does not support calling an old number again or calling out of order.
- `CALLED` display can show the two highest called numbers for the current
  `queueDate`.
- No `calledAt` column is required if call order is strictly derived from
  `queueNumber`.
- Calling a new number does not auto-complete older called tickets.

---

## Seeded Queue Permissions

| Role | Queue permissions |
| --- | --- |
| `admin` | `queue:create`, `queue:read`, `queue:call` |
| `operator` | `queue:read`, `queue:call` |
| `customer` | `queue:create`, `queue:read` |

Use the same naming style as the current seed (`resource:action`) unless the
project intentionally migrates all permissions to another naming format.

---

## Suggested Future Ticket Statuses

```typescript
export const TicketStatus = {
  Waiting: 'waiting',
  Called: 'called',
  Ordered: 'ordered',
  Completed: 'completed',
  Expired: 'expired',
  Cancelled: 'cancelled',
} as const;
```

Suggested transitions:

```text
waiting -> called
waiting -> ordered
waiting -> cancelled
waiting -> expired
called  -> completed
called  -> cancelled
```

Do not expose a general `waiting -> called` status update endpoint if the product
decision remains "call next only". Use a constrained `call-next` endpoint.

---

## Implemented API

Use `/api/v1` if the current API versioning remains in place.

### GET `/api/v1/queue/display`

Authenticated endpoint for a kiosk/customer display.

Example response shape follows the target `{ data }` envelope:

```json
{
  "data": {
    "currentTime": "2026-06-17T09:20:00+07:00",
    "queueDate": "2026-06-17",
    "waiting": {
      "instore": { "numbers": [125, 126, 129], "overflowCount": 0 },
      "takeout": { "numbers": [127, 128, 132], "overflowCount": 20 }
    },
    "called": { "numbers": [124, 123] },
    "waitingGroupCount": 33,
    "estimatedWaitMinutes": 60
  }
}
```

### POST `/api/v1/queue/tickets`

Issues a new queue ticket after dining type and party size are selected.

```json
{
  "diningType": "instore",
  "partySize": 2
}
```

### POST `/api/v1/queue/tickets/call-next`

Calls the lowest current-day waiting ticket.

Behavior:

1. Compute the current store-local `queueDate`.
2. Find the waiting ticket with the lowest `queueNumber`.
3. Change it to `called`.
4. Return the updated ticket.

If no waiting ticket exists, return `QUE_001`.

---

## Extension Checklist

When extending queue beyond the current implementation:

1. Add schema changes and migrations.
2. Add or update permissions in `prisma/seed.ts`.
3. Guard routes with `requirePermission`.
4. Add queue schemas, service/controller/router changes, and tests.
5. Update `API_SPEC.md`, `DATABASE.md`, and `BE-ARCHITECTURE.md`.
