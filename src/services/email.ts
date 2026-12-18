import { Resend } from 'resend';
import { config } from '../config';
import { HttpError } from '../middleware/errors';

export function emailConfigured(): boolean { return !!(config.resend.apiKey && config.resend.from); }

export async function sendSightingEmail(input: {
  ownerEmail: string; petName: string; reporterName: string; reporterPhone: string; location: string; message: string;
}): Promise<void> {
  if (!emailConfigured()) throw new HttpError(503, 'Falta configurar Resend');
  const resend = new Resend(config.resend.apiKey);
  const { error } = await resend.emails.send({
    from: config.resend.from,
    to: input.ownerEmail,
    subject: `Posible avistaje de ${input.petName}`,
    text: `Hola. ${input.reporterName} informó un posible avistaje de ${input.petName}.\n\nLugar: ${input.location}\nDetalles: ${input.message}\n\nTeléfono de contacto: ${input.reporterPhone}`
  });
  if (error) throw new Error(`Resend: ${error.message}`);
}
