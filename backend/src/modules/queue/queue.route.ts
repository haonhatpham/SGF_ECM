import { Router } from 'express';
import { authenticate } from '../../shared/middleware/authenticate';
import { requirePermission } from '../../shared/middleware/requirePermission';
import { PERMISSIONS } from '../../shared/constants/permissions';
import {
  issueTicketController,
  callNextController,
  displayController,
  operatorQueueController,
  ticketLookupController,
  updateTicketStatusController,
} from './queue.controller';

// Route sub-paths under QUEUE_BASE_PATH (/api/v1/queue).
export const QUEUE_ROUTES = {
  TICKETS: '/tickets',
  TICKET_LOOKUP: '/tickets/qr/:qrToken',
  TICKET_STATUS: '/tickets/:id/status',
  CALL_NEXT: '/tickets/call-next',
  DISPLAY: '/display',
} as const;

export const queueRouter = Router();

// Public status lookup for the opaque token printed in the ticket QR code.
queueRouter.get(QUEUE_ROUTES.TICKET_LOOKUP, ticketLookupController);

// Customer "lấy số": issue a daily queue ticket.
queueRouter.post(
  QUEUE_ROUTES.TICKETS,
  authenticate,
  requirePermission(PERMISSIONS.QUEUE_CREATE),
  issueTicketController,
);

// Operator: list today's queue tickets with status/type/party data.
queueRouter.get(
  QUEUE_ROUTES.TICKETS,
  authenticate,
  requirePermission(PERMISSIONS.QUEUE_READ),
  operatorQueueController,
);

// Operator: call the next waiting ticket.
queueRouter.post(
  QUEUE_ROUTES.CALL_NEXT,
  authenticate,
  requirePermission(PERMISSIONS.QUEUE_CALL),
  callNextController,
);

// Operator: advance a called/seated ticket. `waiting -> called` remains
// restricted to call-next so queue order stays strict.
queueRouter.patch(
  QUEUE_ROUTES.TICKET_STATUS,
  authenticate,
  requirePermission(PERMISSIONS.QUEUE_CALL),
  updateTicketStatusController,
);

// Shared display for kiosk / customer / operator screens.
queueRouter.get(
  QUEUE_ROUTES.DISPLAY,
  authenticate,
  requirePermission(PERMISSIONS.QUEUE_READ),
  displayController,
);
