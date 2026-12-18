import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import { HttpError } from '../middleware/errors';
import { User, publicUser } from '../models';

function credentials(body: unknown) {
  const data = (body || {}) as Record<string, unknown>;
  const email = String(data.email || '').trim().toLowerCase();
  const password = String(data.password || '');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) throw new HttpError(400, 'Email inválido');
  if (password.length < 8 || password.length > 128) throw new HttpError(400, 'La contraseña debe tener entre 8 y 128 caracteres');
  return { email, password };
}

function session(user: User) {
  return { token: jwt.sign({}, config.jwtSecret, { subject: String(user.id), expiresIn: '7d' }), user: publicUser(user) };
}

export async function register(req: Request, res: Response) {
  const { email, password } = credentials(req.body);
  const name = String(req.body?.name || '').trim();
  if (name.length < 2 || name.length > 100) throw new HttpError(400, 'El nombre debe tener entre 2 y 100 caracteres');
  if (await User.findOne({ where: { email } })) throw new HttpError(409, 'Ese email ya está registrado');
  const user = await User.create({ name, email, passwordHash: await bcrypt.hash(password, 12) });
  res.status(201).json(session(user));
}

export async function login(req: Request, res: Response) {
  const { email, password } = credentials(req.body);
  const user = await User.findOne({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) throw new HttpError(401, 'Credenciales incorrectas');
  res.json(session(user));
}

export async function me(req: Request, res: Response) {
  const user = await User.findByPk(req.userId);
  if (!user) throw new HttpError(404, 'Usuario no encontrado');
  res.json(publicUser(user));
}

export async function updateMe(req: Request, res: Response) {
  const user = await User.findByPk(req.userId);
  if (!user) throw new HttpError(404, 'Usuario no encontrado');
  const name = String(req.body?.name || '').trim();
  const location = String(req.body?.location || '').trim();
  if (name.length < 2 || name.length > 100) throw new HttpError(400, 'El nombre debe tener entre 2 y 100 caracteres');
  if (location.length > 255) throw new HttpError(400, 'La localidad no puede superar los 255 caracteres');
  user.name = name;
  user.location = location;
  await user.save();
  res.json(publicUser(user));
}

export async function updatePassword(req: Request, res: Response) {
  const user = await User.findByPk(req.userId);
  if (!user) throw new HttpError(404, 'Usuario no encontrado');
  const currentPassword = String(req.body?.currentPassword || '');
  const newPassword = String(req.body?.newPassword || '');
  if (!(await bcrypt.compare(currentPassword, user.passwordHash))) throw new HttpError(401, 'Contraseña actual incorrecta');
  if (newPassword.length < 8 || newPassword.length > 128) throw new HttpError(400, 'La nueva contraseña debe tener entre 8 y 128 caracteres');
  user.passwordHash = await bcrypt.hash(newPassword, 12);
  await user.save();
  res.json({ message: 'Contraseña actualizada' });
}
