// Centralized error codes — see 01-share-docs/API_SPEC.md → Error Codes.
// Semantic names map to the wire codes the API returns.
export const ERROR_CODES = {
  INVALID_CREDENTIALS: 'AUTH_001',
  TOKEN_EXPIRED: 'AUTH_002',
  TOKEN_INVALID: 'AUTH_003',
  INSUFFICIENT_PERMISSIONS: 'AUTH_004',
  INTERNAL: 'SYS_001',
  VALIDATION: 'SYS_002',
  TOO_MANY_REQUESTS: 'SYS_003',
} as const;

export type ErrorCode = (typeof ERROR_CODES)[keyof typeof ERROR_CODES];
