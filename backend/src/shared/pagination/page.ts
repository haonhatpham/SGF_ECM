import type { Pageable } from './pageable';

export class Page<T> {
  readonly items: T[];
  readonly total: number;
  readonly page: number;
  readonly limit: number;

  constructor(items: T[], total: number, page = 1, limit = 20) {
    this.items = items;
    this.total = total;
    this.page = page;
    this.limit = limit;
  }

  get totalPages(): number {
    return Math.ceil(this.total / this.limit);
  }

  map<U>(callback: (item: T) => U): Page<U> {
    return new Page<U>(
      this.items.map(callback),
      this.total,
      this.page,
      this.limit,
    );
  }

  static empty<T>(): Page<T> {
    return new Page<T>([], 0, 1, 20);
  }

  static of<T>(data: T[], total: number, pageable: Pageable): Page<T> {
    return new Page<T>(data, total, pageable.page, pageable.limit);
  }
}
