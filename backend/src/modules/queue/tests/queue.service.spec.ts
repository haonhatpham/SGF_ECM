import * as queueService from '../queue.service';
import prisma from '../../../config/database';
import { Pageable } from '../../../shared/pagination';

jest.mock('../../../config/database', () => {
  const queueTicket = {
    findFirst: jest.fn(),
    create: jest.fn(),
    findMany: jest.fn(),
    count: jest.fn(),
    updateMany: jest.fn(),
    update: jest.fn(),
    findUnique: jest.fn(),
    findUniqueOrThrow: jest.fn(),
  };
  return {
    __esModule: true,
    default: {
      queueTicket,
      $transaction: jest.fn((cb: (tx: unknown) => unknown) =>
        cb({ queueTicket }),
      ),
    },
  };
});

jest.mock('../../../shared/utils/date.util', () => ({
  getStoreDate: () => '2026-06-18',
}));
jest.mock('../../../shared/utils/id.util', () => ({
  generateId: () => 'TICKET01',
}));
jest.mock('../../../shared/utils/hash.util', () => ({
  generateToken: () => 'a'.repeat(64),
}));

const mockPrisma = prisma as any;

function ticketRow(overrides: Record<string, unknown> = {}) {
  return {
    id: 'TICKET01',
    queueNumber: 1,
    queueDate: '2026-06-18',
    diningType: 'instore',
    partySize: 2,
    status: 'waiting',
    qrToken: 'a'.repeat(64),
    createdAt: new Date('2026-06-18T02:00:00.000Z'),
    updatedAt: new Date('2026-06-18T02:05:00.000Z'),
    ...overrides,
  };
}

describe('QueueService', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('issueTicket', () => {
    const input = { diningType: 'instore' as const, partySize: 2 };

    it('allocates the next number and creates an opaque QR token', async () => {
      mockPrisma.queueTicket.findFirst.mockResolvedValue({ queueNumber: 137 });
      mockPrisma.queueTicket.create.mockImplementation(({ data }: any) =>
        ticketRow({
          id: data.id,
          queueNumber: data.queueNumber,
          qrToken: data.qrToken,
        }),
      );

      const result = await queueService.issueTicket(input, 'CUST1');

      expect(result.id).toBe('TICKET01');
      expect(result.queueNumber).toBe(138);
      expect(result.qrToken).toBe('a'.repeat(64));
      expect(mockPrisma.$transaction).toHaveBeenCalled();
      expect(mockPrisma.queueTicket.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            id: 'TICKET01',
            queueNumber: 138,
            customerId: 'CUST1',
          }),
        }),
      );
    });

    it('starts at 1 with a null customer when none exists', async () => {
      mockPrisma.queueTicket.findFirst.mockResolvedValue(null);
      mockPrisma.queueTicket.create.mockImplementation(({ data }: any) =>
        ticketRow({ queueNumber: data.queueNumber, qrToken: data.qrToken }),
      );

      const result = await queueService.issueTicket(input, null);

      expect(result.queueNumber).toBe(1);
      expect(mockPrisma.queueTicket.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({ customerId: null }),
        }),
      );
    });

    it('retries on a unique-number conflict', async () => {
      mockPrisma.queueTicket.findFirst.mockResolvedValue(null);
      mockPrisma.queueTicket.create
        .mockRejectedValueOnce({ code: 'P2002' })
        .mockImplementationOnce(({ data }: any) =>
          ticketRow({ queueNumber: data.queueNumber }),
        );

      const result = await queueService.issueTicket(input, 'CUST1');

      expect(result.queueNumber).toBe(1);
      expect(mockPrisma.queueTicket.create).toHaveBeenCalledTimes(2);
    });
  });

  describe('getTicketByQrToken', () => {
    it('returns only the public status fields', async () => {
      mockPrisma.queueTicket.findUnique.mockResolvedValue({
        queueNumber: 138,
        queueDate: '2026-06-18',
        diningType: 'instore',
        partySize: 2,
        status: 'called',
        updatedAt: new Date('2026-06-18T02:05:00.000Z'),
      });

      const result = await queueService.getTicketByQrToken('a'.repeat(64));

      expect(mockPrisma.queueTicket.findUnique).toHaveBeenCalledWith({
        where: { qrToken: 'a'.repeat(64) },
        select: {
          queueNumber: true,
          queueDate: true,
          diningType: true,
          partySize: true,
          status: true,
          updatedAt: true,
        },
      });
      expect(result).toEqual({
        queueNumber: 138,
        queueDate: '2026-06-18',
        diningType: 'instore',
        partySize: 2,
        status: 'called',
        updatedAt: '2026-06-18T02:05:00.000Z',
      });
    });

    it('throws QUE_003 when the QR token is unknown', async () => {
      mockPrisma.queueTicket.findUnique.mockResolvedValue(null);

      await expect(
        queueService.getTicketByQrToken('unknown-token'),
      ).rejects.toMatchObject({ code: 'QUE_003', statusCode: 404 });
    });
  });

  describe('callNext', () => {
    it('atomically claims the lowest waiting ticket and returns it called', async () => {
      mockPrisma.queueTicket.findFirst.mockResolvedValue({ id: 'T5' });
      mockPrisma.queueTicket.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.queueTicket.findUniqueOrThrow.mockResolvedValue(
        ticketRow({ id: 'T5', status: 'called' }),
      );

      const result = await queueService.callNext();

      expect(result.status).toBe('called');
      expect(mockPrisma.queueTicket.updateMany).toHaveBeenCalledWith({
        where: { id: 'T5', status: 'waiting' },
        data: { status: 'called' },
      });
    });

    it('retries when it loses the claim race', async () => {
      mockPrisma.queueTicket.findFirst.mockResolvedValue({ id: 'T5' });
      mockPrisma.queueTicket.updateMany
        .mockResolvedValueOnce({ count: 0 })
        .mockResolvedValueOnce({ count: 1 });
      mockPrisma.queueTicket.findUniqueOrThrow.mockResolvedValue(
        ticketRow({ id: 'T5', status: 'called' }),
      );

      const result = await queueService.callNext();

      expect(result.status).toBe('called');
      expect(mockPrisma.queueTicket.findFirst).toHaveBeenCalledTimes(2);
    });

    it('throws QUE_001 when no waiting ticket exists', async () => {
      mockPrisma.queueTicket.findFirst.mockResolvedValue(null);

      await expect(queueService.callNext()).rejects.toMatchObject({
        code: 'QUE_001',
        statusCode: 404,
      });
    });
  });

  describe('getOperatorQueue', () => {
    it('returns today tickets with the lowest waiting ticket as nextTicket', async () => {
      mockPrisma.queueTicket.findMany
        .mockResolvedValueOnce([
          ticketRow({ id: 'T2', queueNumber: 2, status: 'called' }),
          ticketRow({ id: 'T1', queueNumber: 1, status: 'waiting' }),
        ])
        .mockResolvedValueOnce([
          { status: 'called' },
          { status: 'waiting' },
          { status: 'waiting' },
        ]);
      mockPrisma.queueTicket.count.mockResolvedValue(3);
      mockPrisma.queueTicket.findFirst.mockResolvedValue(
        ticketRow({ id: 'T1', queueNumber: 1, status: 'waiting' }),
      );

      const result = await queueService.getOperatorQueue();

      expect(mockPrisma.queueTicket.findMany).toHaveBeenCalledWith({
        where: { queueDate: '2026-06-18' },
        orderBy: [{ status: 'asc' }, { queueNumber: 'asc' }],
        skip: 0,
        take: 20,
      });
      expect(result.nextTicket?.id).toBe('T1');
      expect(result.counts.waiting).toBe(2);
      expect(result.counts.called).toBe(1);
      expect(result.tickets).toHaveLength(2);
      expect(result.pagination).toEqual({
        page: 1,
        limit: 20,
        total: 3,
        totalPages: 1,
      });
    });

    it('filters by dining type and applies pageable skip, take, and sort', async () => {
      mockPrisma.queueTicket.findMany
        .mockResolvedValueOnce([
          ticketRow({ id: 'T8', queueNumber: 8, diningType: 'instore' }),
        ])
        .mockResolvedValueOnce([{ status: 'waiting' }]);
      mockPrisma.queueTicket.count.mockResolvedValue(13);
      mockPrisma.queueTicket.findFirst.mockResolvedValue(
        ticketRow({ id: 'T1', queueNumber: 1, status: 'waiting' }),
      );

      const result = await queueService.getOperatorQueue({
        diningType: 'instore',
        pageable: Pageable.from(2, 8, '-createdAt'),
      });

      expect(mockPrisma.queueTicket.findMany).toHaveBeenCalledWith({
        where: { queueDate: '2026-06-18', diningType: 'instore' },
        orderBy: [{ createdAt: 'desc' }],
        skip: 8,
        take: 8,
      });
      expect(mockPrisma.queueTicket.count).toHaveBeenCalledWith({
        where: { queueDate: '2026-06-18', diningType: 'instore' },
      });
      expect(result.pagination).toEqual({
        page: 2,
        limit: 8,
        total: 13,
        totalPages: 2,
      });
    });
  });

  describe('updateTicketStatus', () => {
    it('updates a called ticket to seated', async () => {
      mockPrisma.queueTicket.findFirst.mockResolvedValue(
        ticketRow({ id: 'T2', status: 'called' }),
      );
      mockPrisma.queueTicket.updateMany.mockResolvedValue({ count: 1 });
      mockPrisma.queueTicket.findUniqueOrThrow.mockResolvedValue(
        ticketRow({ id: 'T2', status: 'seated' }),
      );

      const result = await queueService.updateTicketStatus('T2', {
        status: 'seated',
      });

      expect(result.status).toBe('seated');
      expect(mockPrisma.queueTicket.updateMany).toHaveBeenCalledWith({
        where: {
          id: 'T2',
          queueDate: '2026-06-18',
          status: 'called',
        },
        data: { status: 'seated' },
      });
    });

    it('throws QUE_002 when another operator changed the status first', async () => {
      mockPrisma.queueTicket.findFirst.mockResolvedValue(
        ticketRow({ id: 'T2', status: 'called' }),
      );
      mockPrisma.queueTicket.updateMany.mockResolvedValue({ count: 0 });

      await expect(
        queueService.updateTicketStatus('T2', { status: 'seated' }),
      ).rejects.toMatchObject({
        code: 'QUE_002',
        statusCode: 409,
      });
      expect(mockPrisma.queueTicket.findUniqueOrThrow).not.toHaveBeenCalled();
    });

    it('throws QUE_002 for an invalid transition', async () => {
      mockPrisma.queueTicket.findFirst.mockResolvedValue(
        ticketRow({ id: 'T2', status: 'waiting' }),
      );

      await expect(
        queueService.updateTicketStatus('T2', { status: 'seated' }),
      ).rejects.toMatchObject({
        code: 'QUE_002',
        statusCode: 409,
      });
    });
  });

  describe('getDisplay', () => {
    it('buckets waiting numbers with overflow and returns ISO currentTime', async () => {
      mockPrisma.queueTicket.findMany
        .mockResolvedValueOnce([
          { queueNumber: 1, diningType: 'instore', partySize: 2 },
          { queueNumber: 2, diningType: 'takeout', partySize: 1 },
          { queueNumber: 3, diningType: 'instore', partySize: 4 },
          { queueNumber: 4, diningType: 'instore', partySize: 2 },
          { queueNumber: 5, diningType: 'instore', partySize: 3 },
          { queueNumber: 6, diningType: 'instore', partySize: 1 },
          { queueNumber: 7, diningType: 'instore', partySize: 5 },
          { queueNumber: 8, diningType: 'instore', partySize: 2 },
          { queueNumber: 9, diningType: 'instore', partySize: 4 },
          { queueNumber: 10, diningType: 'instore', partySize: 2 },
          { queueNumber: 11, diningType: 'instore', partySize: 3 },
        ])
        .mockResolvedValueOnce([{ queueNumber: 9 }, { queueNumber: 8 }]);
      mockPrisma.queueTicket.count.mockResolvedValue(11);

      const result = await queueService.getDisplay();

      expect(result.waiting.instore).toEqual({
        tickets: [
          { queueNumber: 1, partySize: 2 },
          { queueNumber: 3, partySize: 4 },
          { queueNumber: 4, partySize: 2 },
          { queueNumber: 5, partySize: 3 },
          { queueNumber: 6, partySize: 1 },
          { queueNumber: 7, partySize: 5 },
          { queueNumber: 8, partySize: 2 },
          { queueNumber: 9, partySize: 4 },
          { queueNumber: 10, partySize: 2 },
        ],
        numbers: [1, 3, 4, 5, 6, 7, 8, 9, 10],
        overflowCount: 1,
      });
      expect(result.waiting.takeout).toEqual({
        tickets: [{ queueNumber: 2, partySize: 1 }],
        numbers: [2],
        overflowCount: 0,
      });
      expect(result.called.numbers).toEqual([9, 8]);
      expect(result.waitingGroupCount).toBe(11);
      expect(result.estimatedWaitMinutes).toBe(22);
      expect(typeof result.currentTime).toBe('string');
      expect(() => new Date(result.currentTime).toISOString()).not.toThrow();
    });
  });
});
