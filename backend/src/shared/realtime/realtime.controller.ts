import type { Request, Response } from 'express';
import { realtimeBus } from './realtime.bus';
import type { PublicRealtimeEvent } from './realtime.types';

const SSE_HEARTBEAT_INTERVAL_MS = 15_000;

function writeEvent(res: Response, event: PublicRealtimeEvent): void {
  res.write(`event: ${event.type}\n`);
  res.write(`data: ${JSON.stringify(event)}\n\n`);
}

export function publicEventsController(req: Request, res: Response): void {
  res.status(200);
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  res.write(': connected\n\n');

  const unsubscribe = realtimeBus.subscribePublic((event) => {
    writeEvent(res, event);
  });
  const heartbeat = setInterval(() => {
    res.write(': heartbeat\n\n');
  }, SSE_HEARTBEAT_INTERVAL_MS);

  req.on('close', () => {
    clearInterval(heartbeat);
    unsubscribe();
    res.end();
  });
}
