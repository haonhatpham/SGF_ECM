import prisma from '../../config/database';
import type { QueueTicketWhereInput } from '../../generated/prisma/models/QueueTicket';
import { QueueTicketStatus } from '../../generated/prisma/client';
import { AppError } from '../../shared/errors/AppError';
import { ERROR_CODES } from '../../shared/constants/error-codes';
import { generateId } from '../../shared/utils/id.util';
import { generateToken } from '../../shared/utils/hash.util';
import { getStoreDate } from '../../shared/utils/date.util';
import { Pageable, type Direction } from '../../shared/pagination';
import type {
  QueueDisplayResponse,
  QueueDisplayTicket,
  QueueOperatorResponse,
  QueueTicketLookupResponse,
  QueueTicketResponse,
} from './queue.dto';
import {
  DISPLAY_CALLED_LIMIT,
  DISPLAY_WAITING_LIMIT,
  DiningType,
  MINUTES_PER_WAITING_GROUP,
  OperatorManagedTicketStatus,
  QUEUE_NUMBER_MAX_ATTEMPTS,
  TicketStatus,
} from './queue.types';
import type {
  IssueTicketInput,
  UpdateTicketStatusInput,
} from './queue.request';
import { publishQueueUpdated } from './queue.events';

interface GetOperatorQueueInput {
  diningType?: DiningType;
  pageable?: Pageable;
}

interface TicketRow {
  id: string;
  queueNumber: number;
  queueDate: string;
  diningType: string;
  partySize: number;
  status: QueueTicketStatus;
  qrToken: string;
  createdAt: Date;
}

function toTicketResponse(row: TicketRow): QueueTicketResponse {
  return {
    id: row.id,
    queueNumber: row.queueNumber,
    queueDate: row.queueDate,
    diningType: row.diningType as QueueTicketResponse['diningType'],
    partySize: row.partySize,
    status: row.status as TicketStatus,
    qrToken: row.qrToken,
    createdAt: row.createdAt.toISOString(),
  };
}

// Prisma raises a known-request error with code P2002 on a unique violation.
function isUniqueConflict(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === 'P2002'
  );
}

const STATUS_ORDER: TicketStatus[] = [
  TicketStatus.Waiting,
  TicketStatus.Called,
  TicketStatus.Seated,
  TicketStatus.Ordered,
  TicketStatus.Completed,
  TicketStatus.Expired,
  TicketStatus.Cancelled,
  TicketStatus.NoShow,
];

// Operator screen ordering. Default (unsorted) is status priority then queue
// number — status is a PG enum so `status ASC` follows the declared lifecycle
// order (waiting → … → no_show), and the lowest number within a status comes
// first to match callNext. An explicit pageable sort overrides this.
function buildOperatorOrderBy(
  pageable: Pageable,
): Array<Record<string, Direction>> {
  if (pageable.sort.isUnsorted) {
    return [{ status: 'asc' }, { queueNumber: 'asc' }];
  }

  return pageable.sort.orders.map((order) => ({
    [String(order.property)]: order.direction,
  }));
}

const VALID_OPERATOR_TRANSITIONS: Record<
  TicketStatus,
  OperatorManagedTicketStatus[]
> = {
  [TicketStatus.Waiting]: [TicketStatus.Cancelled],
  [TicketStatus.Called]: [
    TicketStatus.Seated,
    TicketStatus.Completed,
    TicketStatus.Cancelled,
    TicketStatus.NoShow,
  ],
  [TicketStatus.Seated]: [
    TicketStatus.Completed,
    TicketStatus.Cancelled,
    TicketStatus.NoShow,
  ],
  [TicketStatus.Ordered]: [
    TicketStatus.Completed,
    TicketStatus.Cancelled,
    TicketStatus.NoShow,
  ],
  [TicketStatus.Completed]: [],
  [TicketStatus.Expired]: [],
  [TicketStatus.Cancelled]: [],
  [TicketStatus.NoShow]: [],
};

function buildStatusCounts(
  tickets: Array<{ status: string }>,
): Record<TicketStatus, number> {
  return STATUS_ORDER.reduce(
    (acc, status) => {
      acc[status] = tickets.filter((ticket) => ticket.status === status).length;
      return acc;
    },
    {} as Record<TicketStatus, number>,
  );
}

function isValidOperatorTransition(
  fromStatus: TicketStatus,
  toStatus: OperatorManagedTicketStatus,
): boolean {
  return VALID_OPERATOR_TRANSITIONS[fromStatus]?.includes(toStatus) ?? false;
}

// Issue a new daily queue ticket ("lấy số").
// queueNumber is a single shared daily sequence across instore/takeout and
// resets per store-local queueDate. Each attempt allocates max + 1 inside a
// transaction; the `[queueDate, queueNumber]` unique constraint serializes
// concurrent issuers, and we re-derive the next number and retry on conflict.
export async function issueTicket(
  input: IssueTicketInput,
  customerId: string | null,
): Promise<QueueTicketResponse> {
  const queueDate = getStoreDate();

  for (let attempt = 0; attempt < QUEUE_NUMBER_MAX_ATTEMPTS; attempt += 1) {
    try {
      const ticket = await prisma.$transaction(async (tx) => {
        const last = await tx.queueTicket.findFirst({
          where: { queueDate },
          orderBy: { queueNumber: 'desc' },
          select: { queueNumber: true },
        });
        const queueNumber = (last?.queueNumber ?? 0) + 1;

        return tx.queueTicket.create({
          data: {
            id: generateId(),
            queueNumber,
            queueDate,
            diningType: input.diningType,
            partySize: input.partySize,
            status: TicketStatus.Waiting,
            // Opaque 256-bit token prevents enumeration through the public
            // QR lookup endpoint.
            qrToken: generateToken(32),
            customerId,
          },
        });
      });
      const response = toTicketResponse(ticket);
      publishQueueUpdated(response.id);
      return response;
    } catch (error) {
      if (isUniqueConflict(error)) continue;
      throw error;
    }
  }

  throw new AppError(
    ERROR_CODES.INTERNAL,
    'Could not allocate a queue number, please retry',
    500,
  );
}

// Operator action: call the lowest-numbered waiting ticket for today.
// Calls are strictly ascending by queueNumber; there is no call-again or
// out-of-order call. The claim is an atomic conditional update so two operators
// cannot call the same ticket.
export async function callNext(): Promise<QueueTicketResponse> {
  const queueDate = getStoreDate();

  for (let attempt = 0; attempt < QUEUE_NUMBER_MAX_ATTEMPTS; attempt += 1) {
    const ticket = await prisma.$transaction(async (tx) => {
      const next = await tx.queueTicket.findFirst({
        where: { queueDate, status: TicketStatus.Waiting },
        orderBy: { queueNumber: 'asc' },
        select: { id: true },
      });

      if (!next) {
        throw new AppError(
          ERROR_CODES.QUEUE_NO_WAITING_TICKET,
          'No waiting queue ticket found',
          404,
        );
      }

      const claim = await tx.queueTicket.updateMany({
        where: { id: next.id, status: TicketStatus.Waiting },
        data: { status: TicketStatus.Called },
      });
      if (claim.count === 0) return null;

      return tx.queueTicket.findUniqueOrThrow({
        where: { id: next.id },
      });
    });

    if (!ticket) continue;
    const response = toTicketResponse(ticket);
    publishQueueUpdated(response.id);
    return response;
  }

  throw new AppError(
    ERROR_CODES.INTERNAL,
    'Could not call the next ticket, please retry',
    500,
  );
}

export async function getTicketByQrToken(
  qrToken: string,
): Promise<QueueTicketLookupResponse> {
  const ticket = await prisma.queueTicket.findUnique({
    where: { qrToken },
    select: {
      queueNumber: true,
      queueDate: true,
      diningType: true,
      partySize: true,
      status: true,
      updatedAt: true,
    },
  });

  if (!ticket) {
    throw new AppError(
      ERROR_CODES.QUEUE_TICKET_NOT_FOUND,
      'Queue ticket not found',
      404,
    );
  }

  return {
    queueNumber: ticket.queueNumber,
    queueDate: ticket.queueDate,
    diningType: ticket.diningType as DiningType,
    partySize: ticket.partySize,
    status: ticket.status,
    updatedAt: ticket.updatedAt.toISOString(),
  };
}

// Operator read model for today's queue management screen.
export async function getOperatorQueue(
  input: GetOperatorQueueInput = {},
): Promise<QueueOperatorResponse> {
  const queueDate = getStoreDate();
  const pageable = input.pageable ?? Pageable.from();
  const ticketWhere: QueueTicketWhereInput = { queueDate };
  if (input.diningType) {
    ticketWhere.diningType = input.diningType;
  }

  const [pageTickets, total, countTickets, next] = await Promise.all([
    prisma.queueTicket.findMany({
      where: ticketWhere,
      orderBy: buildOperatorOrderBy(pageable),
      skip: pageable.offset,
      take: pageable.limit,
    }),
    prisma.queueTicket.count({
      where: ticketWhere,
    }),
    prisma.queueTicket.findMany({
      where: ticketWhere,
      select: { status: true },
    }),
    prisma.queueTicket.findFirst({
      where: { queueDate, status: TicketStatus.Waiting },
      orderBy: { queueNumber: 'asc' },
    }),
  ]);

  return {
    currentTime: new Date().toISOString(),
    queueDate,
    tickets: pageTickets.map(toTicketResponse),
    pagination: {
      page: pageable.page,
      limit: pageable.limit,
      total,
      totalPages: Math.ceil(total / pageable.limit),
    },
    nextTicket: next ? toTicketResponse(next) : null,
    counts: buildStatusCounts(countTickets),
  };
}

export async function updateTicketStatus(
  ticketId: string,
  input: UpdateTicketStatusInput,
): Promise<QueueTicketResponse> {
  const queueDate = getStoreDate();
  const ticket = await prisma.queueTicket.findFirst({
    where: { id: ticketId, queueDate },
  });

  if (!ticket) {
    throw new AppError(
      ERROR_CODES.QUEUE_TICKET_NOT_FOUND,
      'Queue ticket not found',
      404,
    );
  }

  const currentStatus = ticket.status;
  if (!isValidOperatorTransition(currentStatus, input.status)) {
    throw new AppError(
      ERROR_CODES.QUEUE_INVALID_STATUS_TRANSITION,
      'Invalid ticket status transition',
      409,
    );
  }

  const update = await prisma.queueTicket.updateMany({
    where: {
      id: ticketId,
      queueDate,
      status: currentStatus,
    },
    data: { status: input.status },
  });

  if (update.count !== 1) {
    throw new AppError(
      ERROR_CODES.QUEUE_INVALID_STATUS_TRANSITION,
      'Ticket status changed concurrently, please refresh and retry',
      409,
    );
  }

  const updated = await prisma.queueTicket.findUniqueOrThrow({
    where: { id: ticketId },
  });

  const response = toTicketResponse(updated);
  publishQueueUpdated(response.id);
  return response;
}

// Read model for the customer-facing queue display.
export async function getDisplay(): Promise<QueueDisplayResponse> {
  const queueDate = getStoreDate();

  const [waiting, called, waitingGroupCount] = await Promise.all([
    prisma.queueTicket.findMany({
      where: { queueDate, status: TicketStatus.Waiting },
      orderBy: { queueNumber: 'asc' },
      select: { queueNumber: true, diningType: true, partySize: true },
    }),
    prisma.queueTicket.findMany({
      where: { queueDate, status: TicketStatus.Called },
      orderBy: { queueNumber: 'desc' },
      take: DISPLAY_CALLED_LIMIT,
      select: { queueNumber: true },
    }),
    prisma.queueTicket.count({
      where: { queueDate, status: TicketStatus.Waiting },
    }),
  ]);

  const instore = waiting
    .filter((t) => t.diningType === DiningType.InStore)
    .map((t) => ({ queueNumber: t.queueNumber, partySize: t.partySize }));
  const takeout = waiting
    .filter((t) => t.diningType === DiningType.Takeout)
    .map((t) => ({ queueNumber: t.queueNumber, partySize: t.partySize }));

  return {
    currentTime: new Date().toISOString(),
    queueDate,
    waiting: {
      instore: buildBucket(instore),
      takeout: buildBucket(takeout),
    },
    called: { numbers: called.map((t) => t.queueNumber) },
    waitingGroupCount,
    estimatedWaitMinutes: waitingGroupCount * MINUTES_PER_WAITING_GROUP,
  };
}

function buildBucket(tickets: QueueDisplayTicket[]): {
  tickets: QueueDisplayTicket[];
  numbers: number[];
  overflowCount: number;
} {
  const visibleTickets = tickets.slice(0, DISPLAY_WAITING_LIMIT);

  return {
    tickets: visibleTickets,
    numbers: visibleTickets.map((ticket) => ticket.queueNumber),
    overflowCount: Math.max(0, tickets.length - DISPLAY_WAITING_LIMIT),
  };
}
