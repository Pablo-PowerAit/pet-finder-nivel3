import { Request, Response } from 'express';
import { HttpError } from '../middleware/errors';
import { Report, User, publicReport } from '../models';
import { removePhoto, savePhoto, photoConfigured } from '../services/photo';
import { indexReport, nearbyReports, removeFromIndex } from '../services/search';
import { emailConfigured, sendSightingEmail } from '../services/email';

function coordinate(value: unknown, min: number, max: number, name: string): number {
  const n = Number(value);
  if (value === '' || value === null || value === undefined || !Number.isFinite(n) || n < min || n > max)
    throw new HttpError(400, `${name} inválida`);
  return n;
}

function fields(body: Record<string, unknown>) {
  const petName = String(body.petName || '').trim();
  const description = String(body.description || '').trim();
  const status = String(body.status || 'perdida');
  const location = String(body.location || '').trim();
  if (petName.length < 2 || petName.length > 100) throw new HttpError(400, 'Nombre de mascota inválido');
  if (description.length < 5 || description.length > 3000) throw new HttpError(400, 'La descripción debe tener entre 5 y 3000 caracteres');
  if (status !== 'perdida' && status !== 'encontrada') throw new HttpError(400, 'Estado inválido');
  if (location.length < 2 || location.length > 255) throw new HttpError(400, 'Ubicación inválida');
  return { petName, description, status, location,
    latitude: coordinate(body.latitude, -90, 90, 'Latitud'),
    longitude: coordinate(body.longitude, -180, 180, 'Longitud') };
}

async function reportById(req: Request): Promise<Report> {
  const id = Number(req.params.id);
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'ID inválido');
  const report = await Report.findByPk(id, { include: [{ model: User, as: 'owner', attributes: ['id', 'name', 'email'] }] });
  if (!report) throw new HttpError(404, 'Reporte no encontrado');
  return report;
}

export async function getReport(req: Request, res: Response) { res.json(publicReport(await reportById(req))); }

export async function myReports(req: Request, res: Response) {
  const reports = await Report.findAll({ where: { userId: req.userId }, order: [['createdAt', 'DESC']] });
  res.json(reports.map(publicReport));
}

export async function createReport(req: Request, res: Response) {
  const data = fields(req.body);
  if (!req.file) throw new HttpError(400, 'Agregá una foto');
  if (!photoConfigured()) throw new HttpError(503, 'Falta configurar Cloudinary');
  const photo = await savePhoto(req.file.buffer);
  try {
    const report = await Report.create({ ...data, photoUrl: photo.url, photoPublicId: photo.publicId, userId: req.userId });
    try { await indexReport(report); }
    catch (error) { console.error('No se pudo indexar el reporte; ejecutá npm run reindex:', error); }
    res.status(201).json(publicReport(report));
  } catch (error) { await removePhoto(photo.publicId).catch(console.error); throw error; }
}

export async function updateReport(req: Request, res: Response) {
  const report = await reportById(req);
  if (report.userId !== req.userId) throw new HttpError(403, 'Solo podés editar tus reportes');
  const data = fields({ ...report.get(), ...req.body });
  let photo: { url: string; publicId: string } | undefined;
  if (req.file) photo = await savePhoto(req.file.buffer);
  const oldPublicId = report.photoPublicId;
  try {
    await report.update({ ...data, ...(photo ? { photoUrl: photo.url, photoPublicId: photo.publicId } : {}) });
    if (photo) await removePhoto(oldPublicId).catch(console.error);
    try { await indexReport(report); }
    catch (error) { console.error('No se pudo reindexar el reporte; ejecutá npm run reindex:', error); }
    res.json(publicReport(report));
  } catch (error) { if (photo) await removePhoto(photo.publicId).catch(console.error); throw error; }
}

export async function deleteReport(req: Request, res: Response) {
  const report = await reportById(req);
  if (report.userId !== req.userId) throw new HttpError(403, 'Solo podés eliminar tus reportes');
  await report.destroy();
  await Promise.allSettled([removeFromIndex(report.id), removePhoto(report.photoPublicId)]).then(results => {
    results.forEach(result => { if (result.status === 'rejected') console.error('Limpieza externa pendiente:', result.reason); });
  });
  res.status(204).end();
}

export async function nearby(req: Request, res: Response) {
  const latitude = coordinate(req.query.latitude, -90, 90, 'Latitud');
  const longitude = coordinate(req.query.longitude, -180, 180, 'Longitud');
  const radius = coordinate(req.query.radius ?? 10000, 100, 50000, 'Radio');
  res.json(await nearbyReports(latitude, longitude, radius));
}

export async function sighting(req: Request, res: Response) {
  const report = await reportById(req);
  if (report.status !== 'perdida') throw new HttpError(409, 'La mascota ya figura como encontrada');
  const reporterName = String(req.body?.name || '').trim();
  const reporterPhone = String(req.body?.phone || '').trim();
  const location = String(req.body?.location || '').trim();
  const message = String(req.body?.message || '').trim();
  if (reporterName.length < 2 || reporterName.length > 100) throw new HttpError(400, 'Nombre inválido');
  if (!/^[+\d\s().-]{6,30}$/.test(reporterPhone)) throw new HttpError(400, 'Teléfono inválido');
  if (location.length < 3 || location.length > 255) throw new HttpError(400, 'Lugar del avistaje inválido');
  if (message.length > 2000) throw new HttpError(400, 'El mensaje no puede superar los 2000 caracteres');
  if (!emailConfigured()) throw new HttpError(503, 'Falta configurar Resend');
  await sendSightingEmail({ ownerEmail: report.owner!.email, petName: report.petName, reporterName, reporterPhone, location, message });
  res.json({ message: 'Aviso enviado al dueño' });
}
