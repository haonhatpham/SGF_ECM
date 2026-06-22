import { z } from 'zod';
import {
  DiningType,
  MAX_PARTY_SIZE,
  OPERATOR_MANAGED_TICKET_STATUSES,
} from './queue.types';

export const IssueTicketSchema = z.object({
  diningType: z.enum([DiningType.InStore, DiningType.Takeout]),
  partySize: z.number().int().min(1).max(MAX_PARTY_SIZE).default(1),
});

export type IssueTicketInput = z.infer<typeof IssueTicketSchema>;

export const TicketIdParamSchema = z.object({
  id: z.string().min(1),
});

export const QrTokenParamSchema = z.object({
  qrToken: z.string().trim().min(1).max(100),
});

export const UpdateTicketStatusSchema = z.object({
  status: z.enum(OPERATOR_MANAGED_TICKET_STATUSES),
});

export type UpdateTicketStatusInput = z.infer<typeof UpdateTicketStatusSchema>;

export const OperatorQueueQuerySchema = z.object({
  diningType: z.enum([DiningType.InStore, DiningType.Takeout]).optional(),
});

export type OperatorQueueQueryInput = z.infer<typeof OperatorQueueQuerySchema>;
