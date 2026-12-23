/**
 * Which lead channels are switched on, from env only (never the database).
 * A missing value turns off only its own channel.
 *
 *   RESEND_API_KEY        Resend key for the office email
 *   ENQUIRY_EMAIL_FROM    verified sender, e.g. enquiries@highstreetshopfronts.co.uk
 *   ENQUIRY_EMAIL_TO      office inbox(es), comma separated
 *   TELEGRAM_BOT_TOKEN    Telegram bot token (optional channel)
 *   TELEGRAM_CHAT_ID      chat that receives leads
 *   DATABASE_URL          the /hq copy (best effort)
 */
import { recipients } from '@/engine/lead-delivery';

export function leadEnv(env: Record<string, string | undefined> = process.env) {
  const to = recipients(env.ENQUIRY_EMAIL_TO);
  return {
    email: env.RESEND_API_KEY && env.ENQUIRY_EMAIL_FROM && to.length ? { apiKey: env.RESEND_API_KEY, from: env.ENQUIRY_EMAIL_FROM, to } : null,
    telegram: env.TELEGRAM_BOT_TOKEN && env.TELEGRAM_CHAT_ID ? { token: env.TELEGRAM_BOT_TOKEN, chatId: env.TELEGRAM_CHAT_ID } : null,
    db: Boolean(env.DATABASE_URL),
  };
}

/** Booleans only, for GET /api/health/leads. */
export function leadHealth(env: Record<string, string | undefined> = process.env) {
  const c = leadEnv(env);
  return {
    email: { configured: Boolean(c.email), apiKey: Boolean(env.RESEND_API_KEY), from: Boolean(env.ENQUIRY_EMAIL_FROM), to: Boolean(env.ENQUIRY_EMAIL_TO) },
    telegram: { configured: Boolean(c.telegram) },
    db: { configured: c.db },
  };
}
