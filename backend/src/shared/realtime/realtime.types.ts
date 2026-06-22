export interface PublicRealtimeEvent {
  type: string;
  entityId?: string;
  occurredAt: string;
}

export type PublicRealtimeEventInput = Omit<PublicRealtimeEvent, 'occurredAt'>;

export type PublicRealtimeSubscriber = (event: PublicRealtimeEvent) => void;
