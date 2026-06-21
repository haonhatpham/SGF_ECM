import { Request, Response } from 'express';
import { Page } from '../../../shared/pagination';
import {
  listPermissionsController,
  permissionLookupController,
} from '../permission.controller';
import * as permissionService from '../permission.service';

jest.mock('../permission.service', () => ({
  listPermissions: jest.fn(),
  getPermissionLookup: jest.fn(),
}));

const mockService = permissionService as jest.Mocked<typeof permissionService>;

function makeReq(overrides: Partial<Request> = {}): Partial<Request> {
  return { query: {}, ...overrides };
}

function makeRes() {
  const res = {} as any;
  res.status = jest.fn().mockReturnValue(res);
  res.json = jest.fn().mockReturnValue(res);
  return res as jest.Mocked<Response>;
}

const samplePermission = {
  id: 'PERM01',
  name: 'user:read',
  description: 'View users',
  createdAt: '2026-06-18T02:00:00.000Z',
};

describe('PermissionController', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('listPermissionsController', () => {
    it('returns paginated permissions', async () => {
      const res = makeRes();
      mockService.listPermissions.mockResolvedValue(
        new Page([samplePermission], 1, 1, 20),
      );

      await listPermissionsController(makeReq() as Request, res as Response);

      expect(mockService.listPermissions).toHaveBeenCalledWith({
        search: undefined,
        pageable: expect.objectContaining({ page: 1, limit: 20 }),
      });
      expect(res.json).toHaveBeenCalledWith({
        data: [samplePermission],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      });
    });
  });

  describe('permissionLookupController', () => {
    it('returns permission lookups', async () => {
      const res = makeRes();
      mockService.getPermissionLookup.mockResolvedValue([
        { id: 'user:read', label: 'user:read' },
      ]);

      await permissionLookupController({} as Request, res as Response);

      expect(mockService.getPermissionLookup).toHaveBeenCalled();
      expect(res.json).toHaveBeenCalledWith({
        data: [{ id: 'user:read', label: 'user:read' }],
      });
    });
  });
});
