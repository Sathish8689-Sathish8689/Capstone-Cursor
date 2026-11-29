import { HttpException, HttpStatus } from '@nestjs/common';

export type ErrorField = {
  field: string;
  code: string;
  message: string;
};

export type ErrorCode =
  | 'VALIDATION_FAILED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'VERSION_CONFLICT'
  | 'RATE_LIMITED'
  | 'CSRF_INVALID'
  | 'BUSINESS_RULE'
  | 'DATABASE_UNAVAILABLE'
  | 'SERVICE_UNAVAILABLE';

export class AppException extends HttpException {
  readonly errorCode: ErrorCode;
  readonly fields?: ErrorField[];
  readonly latest?: unknown;

  constructor(
    code: ErrorCode,
    message: string,
    status: HttpStatus,
    options?: { fields?: ErrorField[]; latest?: unknown },
  ) {
    super(
      {
        code,
        message,
        ...(options?.fields ? { fields: options.fields } : {}),
        ...(options?.latest !== undefined ? { latest: options.latest } : {}),
      },
      status,
    );
    this.errorCode = code;
    this.fields = options?.fields;
    this.latest = options?.latest;
  }

  static databaseUnavailable(): AppException {
    return new AppException(
      'DATABASE_UNAVAILABLE',
      'Database is not configured. Set DATABASE_URL to enable this route.',
      HttpStatus.SERVICE_UNAVAILABLE,
    );
  }

  static unauthorized(message = 'Authentication required'): AppException {
    return new AppException('UNAUTHORIZED', message, HttpStatus.UNAUTHORIZED);
  }

  static forbidden(message = 'Forbidden'): AppException {
    return new AppException('FORBIDDEN', message, HttpStatus.FORBIDDEN);
  }

  static notFound(message = 'Resource not found'): AppException {
    return new AppException('NOT_FOUND', message, HttpStatus.NOT_FOUND);
  }

  static csrfInvalid(): AppException {
    return new AppException(
      'CSRF_INVALID',
      'Invalid or missing CSRF token',
      HttpStatus.FORBIDDEN,
    );
  }

  static versionConflict(latest: unknown): AppException {
    return new AppException(
      'VERSION_CONFLICT',
      'This record changed. Review the latest version and retry.',
      HttpStatus.CONFLICT,
      { latest },
    );
  }

  static validation(
    message: string,
    fields?: ErrorField[],
  ): AppException {
    return new AppException(
      'VALIDATION_FAILED',
      message,
      HttpStatus.UNPROCESSABLE_ENTITY,
      { fields },
    );
  }

  static businessRule(message: string, fields?: ErrorField[]): AppException {
    return new AppException(
      'BUSINESS_RULE',
      message,
      HttpStatus.UNPROCESSABLE_ENTITY,
      { fields },
    );
  }
}
