import { InMemoryRealtimeBus } from '../realtime.bus';

describe('InMemoryRealtimeBus', () => {
  it('broadcasts a public event with its generated timestamp', () => {
    const bus = new InMemoryRealtimeBus();
    const subscriber = jest.fn();
    bus.subscribePublic(subscriber);

    bus.publishPublic({ type: 'queue.updated', entityId: 'TICKET01' });

    expect(subscriber).toHaveBeenCalledWith({
      type: 'queue.updated',
      entityId: 'TICKET01',
      occurredAt: expect.any(String),
    });
  });

  it('stops delivering events after unsubscribe', () => {
    const bus = new InMemoryRealtimeBus();
    const subscriber = jest.fn();
    const unsubscribe = bus.subscribePublic(subscriber);

    unsubscribe();
    bus.publishPublic({ type: 'menu.updated' });

    expect(subscriber).not.toHaveBeenCalled();
  });

  it('removes a subscriber that throws while receiving an event', () => {
    const bus = new InMemoryRealtimeBus();
    const brokenSubscriber = jest.fn(() => {
      throw new Error('connection closed');
    });
    bus.subscribePublic(brokenSubscriber);

    bus.publishPublic({ type: 'queue.updated' });
    bus.publishPublic({ type: 'queue.updated' });

    expect(brokenSubscriber).toHaveBeenCalledTimes(1);
  });
});
