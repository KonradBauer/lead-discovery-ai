export type ErrorCode =
  | 'CONFIG_ERROR'
  | 'AUTH_ERROR'
  | 'NOT_FOUND'
  | 'VALIDATION_ERROR'
  | 'GOOGLE_API_ERROR'
  | 'PAGESPEED_API_ERROR'
  | 'CLAUDE_API_ERROR'
  | 'SMTP_ERROR'
  | 'DATABASE_ERROR'

export class AppError extends Error {
  readonly code: ErrorCode

  constructor(message: string, code: ErrorCode) {
    super(message)
    this.name = 'AppError'
    this.code = code
  }
}

export function isAppError(error: unknown): error is AppError {
  return error instanceof AppError
}
