import { Request, Response } from 'express';
import { Page } from '../../../shared/pagination';
import {
  createUserController,
  deleteUserController,
  getUserController,
  listUsersController,
  updateUserController,
} from '../user.controller';
import * as userService from '../user.service';

jest.mock('../user.service', () => ({
  listUsers: jest.fn(),
  createUser: jest.fn(),
  getUser: jest.fn(),
  updateUser: jest.fn(),
  deactivateUser: jest.fn(),
}));

const mockService = userService as jest.Mocked<typeof userService>;

function makeReq(overrides: Partial<Request> = {}): Partial<Request> {
  return { body: {}, params: {}, query: {}, ...overrides };
}

function makeRes() {
  const res = {} as any;
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  res.send = jest.fn().mockReturnValue(res);
  return res as jest.Mocked<Response>;
}

const sampleUser = {
  id: 'USER01',
  email: 'admin@example.com',
  fullName: 'Admin User',
  phone: '0123456789',
  roles: ['admin' as const],
  isActive: true,
  createdAt: '2026-06-18T02:00:00.000Z',
  updatedAt: '2026-06-18T02:00:00.000Z',
};

describe('UserController', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('listUsersController', () => {
    it('returns 200 with paginated { data, pagination }', async () => {
      const res = makeRes();
      mockService.listUsers.mockResolvedValue(new Page([sampleUser], 1, 1, 20));

      await listUsersController(makeReq() as Request, res as Response);

      expect(mockService.listUsers).toHaveBeenCalledWith({
        search: undefined,
        role: undefined,
        isActive: undefined,
        pageable: expect.objectContaining({
          page: 1,
          limit: 20,
          offset: 0,
        }),
      });
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        data: [sampleUser],
        pagination: {
          page: 1,
          limit: 20,
          total: 1,
          totalPages: 1,
        },
      });
    });

    it('passes filters and pagination to the service', async () => {
      const res = makeRes();
      mockService.listUsers.mockResolvedValue(new Page([sampleUser], 13, 2, 8));

      await listUsersController(
        makeReq({
          query: {
            page: '2',
            limit: '8',
            sort: '-createdAt',
            search: 'admin',
            role: 'admin',
            isActive: 'true',
          },
        }) as Request,
        res as Response,
      );

      expect(mockService.listUsers).toHaveBeenCalledWith({
        search: 'admin',
        role: 'admin',
        isActive: true,
        pageable: expect.objectContaining({
          page: 2,
          limit: 8,
          offset: 8,
        }),
      });
    });

    it('throws SYS_002 when sort field is not allowed', async () => {
      await expect(
        listUsersController(
          makeReq({ query: { sort: 'passwordHash' } }) as Request,
          makeRes() as Response,
        ),
      ).rejects.toMatchObject({
        code: 'SYS_002',
        statusCode: 400,
      });
    });
  });

  describe('createUserController', () => {
    it('returns 201 with { data }', async () => {
      const req = makeReq({
        body: {
          email: 'admin@example.com',
          password: 'Admin123456!',
          fullName: 'Admin User',
          phone: '0123456789',
          roles: ['admin'],
        },
      });
      const res = makeRes();
      mockService.createUser.mockResolvedValue(sampleUser);

      await createUserController(req as Request, res as Response);

      expect(mockService.createUser).toHaveBeenCalledWith({
        email: 'admin@example.com',
        password: 'Admin123456!',
        fullName: 'Admin User',
        phone: '0123456789',
        roles: ['admin'],
      });
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({ data: sampleUser });
    });

    it('throws SYS_002 when body is invalid', async () => {
      await expect(
        createUserController(
          makeReq({ body: { email: 'bad', roles: [] } }) as Request,
          makeRes() as Response,
        ),
      ).rejects.toMatchObject({
        code: 'SYS_002',
        statusCode: 400,
      });
    });
  });

  describe('getUserController', () => {
    it('returns 200 with { data }', async () => {
      const res = makeRes();
      mockService.getUser.mockResolvedValue(sampleUser);

      await getUserController(
        makeReq({ params: { id: 'USER01' } }) as Request,
        res as Response,
      );

      expect(mockService.getUser).toHaveBeenCalledWith('USER01');
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({ data: sampleUser });
    });
  });

  describe('updateUserController', () => {
    it('returns 200 with { data }', async () => {
      const res = makeRes();
      mockService.updateUser.mockResolvedValue({
        ...sampleUser,
        fullName: 'Updated User',
      });

      await updateUserController(
        makeReq({
          params: { id: 'USER01' },
          body: { fullName: 'Updated User', isActive: false },
          user: { sub: 'ACTOR01', roles: ['admin'], sid: 'SID01' },
        }) as Request,
        res as Response,
      );

      expect(mockService.updateUser).toHaveBeenCalledWith(
        'USER01',
        {
          fullName: 'Updated User',
          isActive: false,
        },
        'ACTOR01',
      );
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        data: { ...sampleUser, fullName: 'Updated User' },
      });
    });

    it('throws SYS_002 when body is empty', async () => {
      await expect(
        updateUserController(
          makeReq({ params: { id: 'USER01' }, body: {} }) as Request,
          makeRes() as Response,
        ),
      ).rejects.toMatchObject({
        code: 'SYS_002',
        statusCode: 400,
      });
    });
  });

  describe('deleteUserController', () => {
    it('deactivates the user and returns 204', async () => {
      const res = makeRes();
      mockService.deactivateUser.mockResolvedValue(undefined);

      await deleteUserController(
        makeReq({
          params: { id: 'USER01' },
          user: { sub: 'ACTOR01', roles: ['admin'], sid: 'SID01' },
        }) as Request,
        res as Response,
      );

      expect(mockService.deactivateUser).toHaveBeenCalledWith(
        'USER01',
        'ACTOR01',
      );
      expect(res.status).toHaveBeenCalledWith(204);
      expect(res.send).toHaveBeenCalled();
      expect(res.json).not.toHaveBeenCalled();
    });
  });

});
