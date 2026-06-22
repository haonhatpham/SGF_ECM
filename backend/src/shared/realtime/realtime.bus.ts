import type {
  PublicRealtimeEvent,
  PublicRealtimeEventInput,
  PublicRealtimeSubscriber,
} from './realtime.types';

export class InMemoryRealtimeBus {
  private readonly publicSubscribers = new Set<PublicRealtimeSubscriber>();

  publishPublic(input: PublicRealtimeEventInput): void {
    const event: PublicRealtimeEvent = {
      ...input,
      occurredAt: new Date().toISOString(),
    };

    for (const subscriber of this.publicSubscribers) {
      try {
        subscriber(event);
      } catch {
        // A response may close just before Express emits its close event.
        this.publicSubscribers.delete(subscriber);
      }
    }
  }

  subscribePublic(subscriber: PublicRealtimeSubscriber): () => void {
    this.publicSubscribers.add(subscriber);
    return () => this.publicSubscribers.delete(subscriber);
  }
}

export const realtimeBus = new InMemoryRealtimeBus();
