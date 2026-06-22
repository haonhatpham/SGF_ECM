// Public surface of the queue module (see CLAUDE.md §6). Cross-module and app
// wiring code imports only from here.
export { queueRouter } from './queue.route';
export * as QueueService from './queue.service';
export type {
  QueueTicketResponse,
  QueueTicketLookupResponse,
  QueueDisplayResponse,
  QueueDisplayBucket,
  QueueDisplayTicket,
  QueueOperatorResponse,
  QueueOperatorTicket,
} from './queue.dto';
export { TicketStatus, DiningType } from './queue.types';
