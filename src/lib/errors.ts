export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "برای ادامه باید وارد حساب شوید.") {
    super(401, "UNAUTHORIZED", message);
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "به این بخش دسترسی ندارید.") {
    super(403, "FORBIDDEN", message);
  }
}

export class NotFoundError extends AppError {
  constructor(message = "مورد درخواستی پیدا نشد.") {
    super(404, "NOT_FOUND", message);
  }
}

export class ValidationError extends AppError {
  constructor(message = "اطلاعات واردشده معتبر نیست.") {
    super(400, "VALIDATION", message);
  }
}

export class ConflictError extends AppError {
  constructor(message = "این عملیات با وضعیت فعلی در تعارض است.") {
    super(409, "CONFLICT", message);
  }
}

export class LimitError extends AppError {
  constructor(message: string) {
    super(402, "LIMIT", message);
  }
}

export class RateLimitError extends AppError {
  constructor(message = "تعداد درخواست‌ها بیش از حد مجاز است. کمی بعد دوباره تلاش کنید.") {
    super(429, "RATE_LIMIT", message);
  }
}

export function toErrorMessage(error: unknown) {
  if (error instanceof AppError) return error.message;
  if (error instanceof Error && error.message) return "خطای غیرمنتظره رخ داد.";
  return "خطای غیرمنتظره رخ داد.";
}
