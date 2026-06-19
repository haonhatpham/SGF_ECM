import { Sort } from './sort';

export const DEFAULT_PAGE = 1;
export const DEFAULT_LIMIT = 20;
export const MAX_LIMIT = 100;

export class Pageable {
  private constructor(
    public readonly page: number,
    public readonly limit: number,
    public readonly sort: Sort,
  ) {}

  get offset(): number {
    return (this.page - 1) * this.limit;
  }

  static from(page = DEFAULT_PAGE, limit = DEFAULT_LIMIT, sort = ''): Pageable {
    return new Pageable(page, limit, Sort.from(sort));
  }
}
