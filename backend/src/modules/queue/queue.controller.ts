import { Request, Response } from 'express';
import { ValidationError } from '../../shared/errors/commonErrors';
import { extractPageable } from '../../shared/pagination';
import { serialize } from '../../shared/utils/response.util';
import * as queueService from './queue.service';
import {
  IssueTicketSchema,
  OperatorQueueQuerySchema,
  QrTokenParamSchema,
  TicketIdParamSchema,
  UpdateTicketStatusSchema,
} from './queue.request';
const OPERATOR_QUEUE_SORT_FIELDS = [
  'queueNumber',
  'createdAt',
  'status',
] as const;

export async function issueTicketController(
  req: Request,
  res: Response,
): Promise<void> {
  const body = IssueTicketSchema.safeParse(req.body);
  if (!body.success) {
    throw new ValidationError(body.error.flatten());
  }

  const ticket = await queueService.issueTicket(
    body.data,
    req.user?.sub ?? null,
  );

  res.status(201).json(serialize(ticket));
}

export async function callNextController(
  _req: Request,
  res: Response,
): Promise<void> {
  const ticket = await queueService.callNext();

  res.status(200).json(serialize(ticket));
}

export async function ticketLookupController(
  req: Request,
  res: Response,
): Promise<void> {
  const params = QrTokenParamSchema.safeParse(req.params);
  if (!params.success) {
    throw new ValidationError(params.error.flatten());
  }

  const ticket = await queueService.getTicketByQrToken(params.data.qrToken);
  res.status(200).json(serialize(ticket));
}

export async function operatorQueueController(  
  req: Request,
  res: Response,
): Promise<void> {
  const query = OperatorQueueQuerySchema.safeParse(req.query);
  if (!query.success) {
    throw new ValidationError(query.error.flatten());
  }

  const pageable = extractPageable(req, OPERATOR_QUEUE_SORT_FIELDS);
  const queue = await queueService.getOperatorQueue({
    diningType: query.data.diningType,
    pageable,
  });

  res.status(200).json(serialize(queue));
}

export async function updateTicketStatusController(
  req: Request,
  res: Response,
): Promise<void> {
  const params = TicketIdParamSchema.safeParse(req.params);
  if (!params.success) {
    throw new ValidationError(params.error.flatten());
  }

  const body = UpdateTicketStatusSchema.safeParse(req.body);
  if (!body.success) {
    throw new ValidationError(body.error.flatten());
  }

  const ticket = await queueService.updateTicketStatus(
    params.data.id,
    body.data,
  );

  res.status(200).json(serialize(ticket));
}

export async function displayController(
  _req: Request,
  res: Response,
): Promise<void> {
  const display = await queueService.getDisplay();

  res.status(200).json(serialize(display));
}
