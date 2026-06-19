export type Direction = 'asc' | 'desc';

type PropertyOf<T> = T extends string
  ? string extends T
    ? never
    : T
  : T extends object
    ? Extract<keyof T, string>
    : never;

export interface Order<T = any> {
  readonly property: PropertyOf<T>;
  readonly direction: Direction;
}

export class Sort<T = any> {
  public static readonly UNSORTED = new Sort<unknown>([]);

  constructor(public readonly orders: Order<T>[]) {}

  public get isUnsorted(): boolean {
    return this.orders.length === 0;
  }

  get object(): Partial<Record<keyof T, Direction>> {
    return this.orders.reduce(
      (acc, order) => {
        acc[order.property as keyof T] = order.direction;
        return acc;
      },
      {} as Partial<Record<keyof T, Direction>>,
    );
  }

  static by<T>(property: PropertyOf<T>, direction: Direction = 'asc'): Sort<T> {
    return new Sort<T>([{ property, direction }]);
  }

  and(property: PropertyOf<T>, direction: Direction = 'asc'): Sort<T> {
    return new Sort<T>([...this.orders, { property, direction }]);
  }

  desc(): Sort<T> {
    const orders = this.orders.map((order) => ({
      ...order,
      direction: 'desc' as Direction,
    }));
    return new Sort<T>(orders);
  }

  asc(): Sort<T> {
    const orders = this.orders.map((order) => ({
      ...order,
      direction: 'asc' as Direction,
    }));
    return new Sort<T>(orders);
  }

  toString(): string {
    if (this.isUnsorted) return '';

    return this.orders
      .map((order) =>
        order.direction === 'desc'
          ? `-${String(order.property)}`
          : String(order.property),
      )
      .join(',');
  }

  static from<T = any>(sortString?: string): Sort<T> {
    if (!sortString?.trim()) return new Sort<T>([]);

    const orders = sortString
      .split(',')
      .map((token) => token.trim())
      .filter(Boolean)
      .map((token) => {
        const desc = token.startsWith('-');
        const property = (desc ? token.slice(1) : token).trim();

        return {
          property,
          direction: desc ? 'desc' : 'asc',
        } as Order<T>;
      });

    return new Sort<T>(orders);
  }
}
