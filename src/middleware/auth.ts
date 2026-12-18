import { NextFunction, Request, Response } from 'express';
import jwt, { JwtPayload } from 'jsonwebtoken';
import { config } from '../config';

declare global {
  namespace Express { interface Request { userId?: number } }
}

export function requireAuth(req: Request, res: Response, next: NextFunction): void {
  const token = /^Bearer (.+)$/i.exec(req.header('Authorization') || '')?.[1];
  if (!token) { res.status(401).json({ error: 'Iniciá sesión para continuar' }); return; }
  try {
    const payload = jwt.verify(token, config.jwtSecret) as JwtPayload;
    const id = Number(payload.sub);
    if (!Number.isInteger(id) || id < 1) throw new Error('Token inválido');
    req.userId = id;
    next();
  } catch {
    res.status(401).json({ error: 'Sesión inválida o vencida' });
  }
}
