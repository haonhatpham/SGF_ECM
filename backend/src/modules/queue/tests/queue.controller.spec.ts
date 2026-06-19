import { Request, Response } from 'express';
import {
  issueTicketController,
  callNextController,
  operatorQueueController,
  updateTicketStatusController,
  displayController,
} from '../queue.controller';
import * as queueService from '../queue.service';

jest.mock('../queue.service', () => ({
  issueTicket: jest.fn(),
  callNext: jest.fn(),
  getOperatorQueue: jest.fn(),
  updateTicketStatus: jest.fn(),
  getDisplay: jest.fn(),
}));

const mockService = queueService as jest.Mocked<typeof queueService>;

function makeReq(overrides: Partial<Request> = {}): Partial<Request> {
  return { body: {}, ...overrides };
}

function makeRes() {
  const res = {} as any;
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res as jest.Mocked<Response>;
}

const sampleTicket = {
  id: 'TICKET01',
  queueNumber: 138,
  queueDate: '2026-06-18',
  diningType: 'instore' as const,
  partySize: 2,
  status: 'waiting' as const,
  qrToken: '20260618-0138',
  createdAt: new Date('2026-06-18T02:00:00.000Z').toISOString(),
};

describe('QueueController', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('issueTicketController', () => {
    it('returns 201 with { data } and forwards the customer id', async () => {
      const req = makeReq({
        body: { diningType: 'instore', partySize: 2 },
      }) as any;
      req.user = { sub: 'CUST1', roles: ['customer'], sid: 'root' };
      const res = makeRes();
      mockService.issueTicket.mockResolvedValue(sampleTicket);

      await issueTicketController(req as Request, res as Response);

      expect(mockService.issueTicket).toHaveBeenCalledWith(
        { diningType: 'instore', partySize: 2 },
        'CUST1',
      );
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({ data: sampleTicket });
    });

    it('passes null customer when unauthenticated context has no user', async () => {
      const req = makeReq({ body: { diningType: 'takeout' } });
      const res = makeRes();
      mockService.issueTicket.mockResolvedValue(sampleTicket);

      await issueTicketController(req as Request, res as Response);

      expect(mockService.issueTicket).toHaveBeenCalledWith(
        { diningType: 'takeout', partySize: 1 },
        null,
      );
    });

    it('throws SYS_002 when diningType is invalid', async () => {
      const req = makeReq({ body: { diningType: 'dinein', partySize: 2 } });
      const res = makeRes();

      await expect(
        issueTicketController(req as Request, res as Response),
      ).rejects.toMatchObject({
        code: 'SYS_002',
        statusCode: 400,
      });
    });

    it('throws SYS_002 when partySize exceeds the maximum', async () => {
      const req = makeReq({ body: { diningType: 'instore', partySize: 21 } });
      const res = makeRes();

      await expect(
        issueTicketController(req as Request, res as Response),
      ).rejects.toMatchObject({
        code: 'SYS_002',
        statusCode: 400,
      });
    });
  });

  describe('callNextController', () => {
    it('returns 200 with { data }', async () => {
      const res = makeRes();
      mockService.callNext.mockResolvedValue({
        ...sampleTicket,
        status: 'called',
      });

      await callNextController(makeReq() as Request, res as Response);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        data: { ...sampleTicket, status: 'called' },
      });
    });
  });

  describe('operatorQueueController', () => {
    it('returns 200 with { data }', async () => {
      const res = makeRes();
      const queue = {
        currentTime: new Date().toISOString(),
        queueDate: '2026-06-18',
        tickets: [sampleTicket],
        nextTicket: sampleTicket,
        counts: {
          waiting: 1,
          called: 0,
          seated: 0,
          ordered: 0,
          completed: 0,
          expired: 0,
          cancelled: 0,
          no_show: 0,
        },
      };
      mockService.getOperatorQueue.mockResolvedValue(queue);

      await operatorQueueController(makeReq() as Request, res as Response);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ data: queue });
    });
  });

  describe('updateTicketStatusController', () => {
    it('returns 200 with { data }', async () => {
      const req = makeReq({
        params: { id: 'TICKET01' },
        body: { status: 'seated' },
      });
      const res = makeRes();
      mockService.updateTicketStatus.mockResolvedValue({
        ...sampleTicket,
        status: 'seated',
      });

      await updateTicketStatusController(req as Request, res as Response);

      expect(mockService.updateTicketStatus).toHaveBeenCalledWith(
        'TICKET01',
        { status: 'seated' },
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        data: { ...sampleTicket, status: 'seated' },
      });
    });

    it('throws SYS_002 when status is invalid', async () => {
      const req = makeReq({
        params: { id: 'TICKET01' },
        body: { status: 'waiting' },
      });
      const res = makeRes();

      await expect(
        updateTicketStatusController(req as Request, res as Response),
      ).rejects.toMatchObject({
        code: 'SYS_002',
        statusCode: 400,
      });
    });
  });

  describe('displayController', () => {
    it('returns 200 with { data }', async () => {
      const res = makeRes();
      const display = {
        currentTime: new Date().toISOString(),
        queueDate: '2026-06-18',
        waiting: {
          instore: { tickets: [], numbers: [], overflowCount: 0 },
          takeout: { tickets: [], numbers: [], overflowCount: 0 },
        },
        called: { numbers: [] },
        waitingGroupCount: 0,
        estimatedWaitMinutes: 0,
      };
      mockService.getDisplay.mockResolvedValue(display);

      await displayController(makeReq() as Request, res as Response);

      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ data: display });
    });
  });
});
