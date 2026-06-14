import { Request, Response, NextFunction } from 'express';
import { requireRole } from '../requireRole';
import { AppError } from '../../errors/AppError';

function makeReq(roles?: string[]): Partial<Request> {
  return roles ? { user: { sub: '1', roles } } : {};
}

const res = {} as Response;

describe('requireRole', () => {
  it('calls next() when user has an allowed role', () => {
    const next = jest.fn() as NextFunction;
    requireRole('admin')(makeReq(['admin']) as Request, res, next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('calls next() when user has one of several allowed roles', () => {
    const next = jest.fn() as NextFunction;
    requireRole('admin', 'operator')(makeReq(['operator']) as Request, res, next);
    expect(next).toHaveBeenCalledTimes(1);
  });

  it('throws AUTH_004 (403) when user lacks the role', () => {
    const next = jest.fn() as NextFunction;
    const call = () => requireRole('admin')(makeReq(['customer']) as Request, res, next);
    expect(call).toThrow(AppError);
    expect(call).toThrow(expect.objectContaining({ code: 'AUTH_004', statusCode: 403 }));
    expect(next).not.toHaveBeenCalled();
  });

  it('throws AUTH_004 when req.user is missing', () => {
    const next = jest.fn() as NextFunction;
    const call = () => requireRole('admin')(makeReq() as Request, res, next);
    expect(call).toThrow(expect.objectContaining({ code: 'AUTH_004', statusCode: 403 }));
    expect(next).not.toHaveBeenCalled();
  });
});
