import type {
  ApiSuccess,
  Page,
  PaginatedResponse,
} from '../types/response.type';

function isPage<T>(value: T | Page<T>): value is Page<T> {
  return (
    typeof value === 'object' &&
    value !== null &&
    'items' in value &&
    'page' in value &&
    'limit' in value &&
    'total' in value &&
    'totalPages' in value
  );
}

export function serialize<T>(value: Page<T>): PaginatedResponse<T>;
export function serialize<T>(value: T): ApiSuccess<T>;
export function serialize<T>(
  value: T | Page<T>,
): ApiSuccess<T> | PaginatedResponse<T> {
  if (isPage(value)) {
    return {
      data: value.items,
      pagination: {
        page: value.page,
        limit: value.limit,
        total: value.total,
        totalPages: value.totalPages,
      },
    };
  }

  return { data: value };
}
