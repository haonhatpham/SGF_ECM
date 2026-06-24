// Ticket lifecycle. Only the transitions the product currently supports are
// implemented; see docs/QUEUE_DISPLAY_ADDITIONS.md for the full target set.
export const TicketStatus = {
  Waiting: 'waiting',
  Called: 'called',
  Seated: 'seated',
  Ordered: 'ordered',
  Completed: 'completed',
  Expired: 'expired',
  Cancelled: 'cancelled',
  NoShow: 'no_show',
} as const;
export type TicketStatus = (typeof TicketStatus)[keyof typeof TicketStatus];

export const OPERATOR_MANAGED_TICKET_STATUSES = [
  TicketStatus.Called,
  TicketStatus.Seated,
  TicketStatus.Completed,
  TicketStatus.Cancelled,
  TicketStatus.NoShow,
] as const;

export type OperatorManagedTicketStatus =
  (typeof OPERATOR_MANAGED_TICKET_STATUSES)[number];

export const DiningType = {
  InStore: 'instore',
  Takeout: 'takeout',
} as const;
export type DiningType = (typeof DiningType)[keyof typeof DiningType];

export const MAX_PARTY_SIZE = 10;

// How many waiting numbers per dining type are listed on the display before the
// rest are collapsed into `overflowCount`.
export const DISPLAY_WAITING_LIMIT = 9;

// How many of the most recently called numbers the display shows.
export const DISPLAY_CALLED_LIMIT = 2;

// Naive wait estimate: minutes attributed to each waiting group ahead.
export const MINUTES_PER_WAITING_GROUP = 2;

// Read-modify-write retries when two tickets race for the same daily number.
// The `[queueDate, queueNumber]` unique constraint is the real guard; this just
// re-derives the next number on conflict.
export const QUEUE_NUMBER_MAX_ATTEMPTS = 5;
