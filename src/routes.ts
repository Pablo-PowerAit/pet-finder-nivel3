import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as auth from './controllers/auth';
import * as reports from './controllers/reports';
import { requireAuth } from './middleware/auth';
import { uploadPhoto } from './middleware/upload';

export const router = Router();
const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: 'draft-8', legacyHeaders: false });
const sightingLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, standardHeaders: 'draft-8', legacyHeaders: false });

router.post('/auth/register', authLimit, auth.register);
router.post('/auth/login', authLimit, auth.login);
router.get('/me', requireAuth, auth.me);
router.patch('/me', requireAuth, auth.updateMe);
router.patch('/me/password', requireAuth, auth.updatePassword);
router.get('/reports/nearby', reports.nearby);
router.get('/reports/mine', requireAuth, reports.myReports);
router.get('/reports/:id', reports.getReport);
router.post('/reports', requireAuth, uploadPhoto, reports.createReport);
router.patch('/reports/:id', requireAuth, uploadPhoto, reports.updateReport);
router.delete('/reports/:id', requireAuth, reports.deleteReport);
router.post('/reports/:id/sightings', sightingLimit, reports.sighting);
