import { RequestHandler } from 'express';

/**
 * Wraps an async route handler so a rejected promise is forwarded to Express's
 * error middleware. Express 4 does NOT do this automatically — without it, a
 * thrown error becomes an unhandled rejection and the request hangs forever.
 */
export const asyncHandler =
  (fn: RequestHandler): RequestHandler =>
  (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

/** An error carrying an HTTP status, surfaced verbatim by the error middleware. */
export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'HttpError';
  }
}

/** Parse a route :id param into a positive integer, or 400 if it isn't one. */
export function parseId(raw: string, label = 'id'): number {
  const id = Number(raw);
  if (!Number.isInteger(id) || id <= 0) {
    throw new HttpError(400, `Invalid ${label}: "${raw}" is not a positive integer`);
  }
  return id;
}
