import { ErrorRequestHandler } from 'express';
import multer from 'multer';

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export const errorHandler: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
  if (error instanceof multer.MulterError) {
    res.status(400).json({ error: error.code === 'LIMIT_FILE_SIZE' ? 'La foto supera los 5 MB' : error.message });
    return;
  }
  if (error instanceof HttpError) { res.status(error.status).json({ error: error.message }); return; }
  console.error(error);
  res.status(500).json({ error: 'Ocurrió un error en el servidor' });
};
