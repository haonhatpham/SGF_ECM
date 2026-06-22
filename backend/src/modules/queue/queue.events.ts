import { realtimeBus } from '../../shared/realtime';

export const QUEUE_EVENTS = {
  UPDATED: 'queue.updated',
} as const;

export function publishQueueUpdated(entityId: string): void {
  realtimeBus.publishPublic({
    type: QUEUE_EVENTS.UPDATED,
    entityId,
  });
}
