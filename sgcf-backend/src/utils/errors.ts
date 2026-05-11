export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;

  public constructor(message: string, statusCode = 500, isOperational = true) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.isOperational = isOperational;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class NotFoundError extends AppError {
  public constructor(message = "Resource not found") {
    super(message, 404);
  }
}

export class UnauthorizedError extends AppError {
  public constructor(message = "Unauthorized") {
    super(message, 401);
  }
}

export class ForbiddenError extends AppError {
  public constructor(message = "Forbidden") {
    super(message, 403);
  }
}

export class ValidationError extends AppError {
  public constructor(message = "Validation failed") {
    super(message, 422);
  }
}

export class ConflictError extends AppError {
  public constructor(message = "Conflict") {
    super(message, 409);
  }
}

export class BadRequestError extends AppError {
  public constructor(message = "Bad request") {
    super(message, 400);
  }
}
