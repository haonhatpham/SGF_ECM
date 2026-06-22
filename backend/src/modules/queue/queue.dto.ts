import type { DiningType, TicketStatus } from './queue.types';
import type { Pagination } from '../../shared/types/response.type';

// Public shape of a single queue ticket. Ids are ULID strings (DATABASE.md §4).
export interface QueueTicketResponse {
  id: string;
  queueNumber: number;
  queueDate: string;
  diningType: DiningType;
  partySize: number;
  status: TicketStatus;
  qrToken: string;
  createdAt: string;
}

// Public status view returned after scanning a printed QR code.
export interface QueueTicketLookupResponse {
  queueNumber: number;
  queueDate: string;
  diningType: DiningType;
  partySize: number;
  status: TicketStatus;
  updatedAt: string;
}

export interface QueueDisplayBucket {
  tickets: QueueDisplayTicket[];
  numbers: number[];
  overflowCount: number;
}

export interface QueueDisplayTicket {
  queueNumber: number;
  partySize: number;
}

export interface QueueDisplayResponse {
  currentTime: string;
  queueDate: string;
  waiting: {
    instore: QueueDisplayBucket;
    takeout: QueueDisplayBucket;
  };
  called: {
    numbers: number[];
  };
  waitingGroupCount: number;
  estimatedWaitMinutes: number;
}

export type QueueOperatorTicket = QueueTicketResponse;

export interface QueueOperatorResponse {
  currentTime: string;
  queueDate: string;
  tickets: QueueOperatorTicket[];
  pagination: Pagination;
  nextTicket: QueueOperatorTicket | null;
  counts: Record<TicketStatus, number>;
}
