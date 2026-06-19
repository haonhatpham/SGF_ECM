import { Request, Response, NextFunction } from 'express';
import { RouteNotFoundError } from '../errors/commonErrors';

export function notFound(
  _req: Request,
  _res: Response,
  next: NextFunction,
): void {
  next(new RouteNotFoundError());
}
