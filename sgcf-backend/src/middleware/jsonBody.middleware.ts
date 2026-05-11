import type { NextFunction, Request, Response } from "express";

const isJsonParseError = (err: unknown): boolean => {
  if (err instanceof SyntaxError) {
    return true;
  }
  if (typeof err === "object" && err !== null && "type" in err) {
    return (err as { type: string }).type === "entity.parse.failed";
  }
  return false;
};

const isPayloadTooLarge = (err: unknown): boolean => {
  if (typeof err === "object" && err !== null) {
    const e = err as { type?: string; status?: number; statusCode?: number };
    return e.type === "entity.too.large" || e.status === 413 || e.statusCode === 413;
  }
  return false;
};

/** Must be registered immediately after `express.json()` / `express.urlencoded()`. */
export const jsonBodyErrorHandler = (
  err: unknown,
  _req: Request,
  res: Response,
  next: NextFunction
): void => {
  if (isJsonParseError(err)) {
    res.status(400).json({
      success: false,
      message: "Invalid JSON body",
      statusCode: 400
    });
    return;
  }
  if (isPayloadTooLarge(err)) {
    res.status(413).json({
      success: false,
      message: "Payload Too Large",
      statusCode: 413
    });
    return;
  }
  next(err);
};
