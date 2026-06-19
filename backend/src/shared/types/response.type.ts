export interface ApiSuccess<T> {
  data: T;
}

export interface Pagination {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  data: T[];
  pagination: Pagination;
}

export interface Page<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiError {
  error: {
    status: number;
    code: string;
    message: string;
    details?: object;
  };
}

export type ApiResponse<T> = ApiSuccess<T> | PaginatedResponse<T> | ApiError;
