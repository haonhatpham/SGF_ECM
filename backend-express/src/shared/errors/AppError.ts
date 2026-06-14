export class AppError extends Error {
  constructor(
    public readonly code: string,
    public readonly message: string,
    public readonly statusCode: number,
    public readonly details?: object,
  ) {
    super(message);
    this.name = 'AppError';
  }
}
