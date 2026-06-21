import { Request, Response } from 'express';
import { Page } from '../../../shared/pagination';
import {
  createRoleController,
  deleteRoleController,
  getRoleController,
  listRolesController,
  roleLookupController,
  updateRoleController,
} from '../role.controller';
import * as roleService from '../role.service';

jest.mock('../role.service', () => ({
  listRoles: jest.fn(),
  createRole: jest.fn(),
  getRole: jest.fn(),
  updateRole: jest.fn(),
  deleteRole: jest.fn(),
  getRoleLookup: jest.fn(),
}));

const mockService = roleService as jest.Mocked<typeof roleService>;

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

const sampleRole = {
  id: 'ROLE01',
  name: 'admin',
  permissions: ['user:read', 'role:read'],
};

describe('RoleController', () => {
  beforeEach(() => jest.clearAllMocks());

  describe('listRolesController', () => {
    it('returns paginated roles', async () => {
      const res = makeRes();
      mockService.listRoles.mockResolvedValue(new Page([sampleRole], 1, 1, 20));

      await listRolesController(makeReq() as Request, res as Response);

      expect(mockService.listRoles).toHaveBeenCalledWith({
        search: undefined,
        pageable: expect.objectContaining({ page: 1, limit: 20 }),
      });
      expect(res.json).toHaveBeenCalledWith({
        data: [sampleRole],
        pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
      });
    });
  });

  describe('createRoleController', () => {
    it('returns 201 with { data }', async () => {
      const res = makeRes();
      mockService.createRole.mockResolvedValue(sampleRole);

      await createRoleController(
        makeReq({
          body: { name: 'admin', permissions: ['user:read'] },
        }) as Request,
        res as Response,
      );

      expect(mockService.createRole).toHaveBeenCalledWith({
        name: 'admin',
        permissions: ['user:read'],
      });
      expect(res.status).toHaveBeenCalledWith(201);
      expect(res.json).toHaveBeenCalledWith({ data: sampleRole });
    });
  });

  describe('getRoleController', () => {
    it('returns role detail', async () => {
      const res = makeRes();
      mockService.getRole.mockResolvedValue(sampleRole);

      await getRoleController(
        makeReq({ params: { id: 'ROLE01' } }) as Request,
        res as Response,
      );

      expect(mockService.getRole).toHaveBeenCalledWith('ROLE01');
      expect(res.json).toHaveBeenCalledWith({ data: sampleRole });
    });
  });

  describe('updateRoleController', () => {
    it('returns updated role', async () => {
      const res = makeRes();
      mockService.updateRole.mockResolvedValue({
        ...sampleRole,
        name: 'operator',
      });

      await updateRoleController(
        makeReq({
          params: { id: 'ROLE01' },
          body: { name: 'operator' },
        }) as Request,
        res as Response,
      );

      expect(mockService.updateRole).toHaveBeenCalledWith('ROLE01', {
        name: 'operator',
      });
      expect(res.json).toHaveBeenCalledWith({
        data: { ...sampleRole, name: 'operator' },
      });
    });
  });

  describe('deleteRoleController', () => {
    it('returns 204', async () => {
      const res = makeRes();
      mockService.deleteRole.mockResolvedValue(undefined);

      await deleteRoleController(
        makeReq({ params: { id: 'ROLE01' } }) as Request,
        res as Response,
      );

      expect(mockService.deleteRole).toHaveBeenCalledWith('ROLE01');
      expect(res.status).toHaveBeenCalledWith(204);
      expect(res.send).toHaveBeenCalled();
    });
  });

  describe('roleLookupController', () => {
    it('returns role lookups with { data } envelope', async () => {
      const res = makeRes();
      mockService.getRoleLookup.mockResolvedValue([
        { id: 'admin', label: 'admin' },
        { id: 'customer', label: 'customer' },
      ]);

      await roleLookupController({} as Request, res as Response);

      expect(mockService.getRoleLookup).toHaveBeenCalled();
      expect(res.status).toHaveBeenCalledWith(200);
      expect(res.json).toHaveBeenCalledWith({
        data: [
          { id: 'admin', label: 'admin' },
          { id: 'customer', label: 'customer' },
        ],
      });
    });
  });
});
