import { ErrorRequestHandler, RequestHandler } from 'express';
import { AppError } from '../errors';

/** Turns thrown errors into a consistent JSON shape: { error: { code, message } }. */
export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: { code: err.code, message: err.message } });
    return;
  }
  // Bad JSON in the request body (thrown by express.json()).
  if (err?.type === 'entity.parse.failed') {
    res.status(400).json({ error: { code: 'INVALID_JSON', message: 'Malformed JSON body' } });
    return;
  }
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } });
};

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: `No route ${req.method} ${req.path}` } });
};

/**
 * Basic admin guard. If ADMIN_API_KEY is set, admin routes need a matching
 * `x-admin-key` header. If it isn't set, admin routes are open (easy local demo).
 * A real system would use proper authentication and roles.
 */
export function adminGuard(apiKey: string | undefined): RequestHandler {
  return (req, res, next) => {
    if (apiKey && req.header('x-admin-key') !== apiKey) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid admin key' } });
      return;
    }
    next();
  };
}
