import { Router } from 'express';
import { publicEventsController } from './realtime.controller';

export const REALTIME_ROUTES = {
  PUBLIC: '/public',
} as const;

export const realtimeRouter = Router();

realtimeRouter.get(REALTIME_ROUTES.PUBLIC, publicEventsController);
