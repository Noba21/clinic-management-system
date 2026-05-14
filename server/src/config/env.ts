import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import { z } from "zod";

const envDir = path.dirname(fileURLToPath(import.meta.url));
// Always load server/.env (npm/tsx cwd is not always the server folder)
dotenv.config({ path: path.join(envDir, "../../.env") });

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "production", "test"]).default("development"),
  PORT: z.coerce.number().default(4000),
  DATABASE_URL: z.string().min(1),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  ACCESS_TOKEN_TTL: z.string().default("15m"),
  REFRESH_TOKEN_TTL: z.string().default("7d"),
  CLIENT_ORIGIN: z.string().default("http://localhost:5173"),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_BASE_URL: z.string().optional(),
  FEATURE_AI_SOAP: z
    .string()
    .optional()
    .transform((v) => v === "true" || v === "1"),
  FEATURE_TELEHEALTH: z
    .string()
    .optional()
    .transform((v) => v === "true" || v === "1"),
  /** Gmail address used to send mail (via smtp.gmail.com). */
  MAIL_USER: z.string().optional(),
  /** Gmail App Password (16 chars). Not your normal Gmail password. */
  GMAIL_APP_PASSWORD: z.string().optional(),
  MAIL_FROM: z.string().optional(),
  /** Gmail submission port; default 587 (STARTTLS). Use 465 for implicit SSL. */
  MAIL_PORT: z.coerce.number().optional(),
  SMS_PROVIDER: z.string().default("stub"),
});

export const env = envSchema.parse(process.env);

export function isProd() {
  return env.NODE_ENV === "production";
}
