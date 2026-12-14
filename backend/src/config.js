import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const BACKEND_DIR = path.resolve(__dirname, '..');
export const ROOT_DIR = path.resolve(BACKEND_DIR, '..');

dotenv.config({ path: path.join(ROOT_DIR, '.env') });

export const PATHS = {
  root: ROOT_DIR,
  skills: path.join(ROOT_DIR, '.agents', 'skills'),
  linkedin: path.join(ROOT_DIR, 'linkedin'),
  inputs: path.join(ROOT_DIR, 'inputs'),
  out: path.join(ROOT_DIR, 'out'),
  tokenFile: path.join(BACKEND_DIR, '.linkedin-tokens.json'),
  frontendDist: path.join(ROOT_DIR, 'frontend', 'dist'),
};

export const CONFIG = {
  port: Number(process.env.PORT || 4000),
  frontendUrl: process.env.FRONTEND_URL || 'http://localhost:5173',
  aiProvider: (process.env.AI_PROVIDER || 'gemini').toLowerCase(),
  gemini: {
    apiKey: process.env.GEMINI_API_KEY || '',
    model: process.env.GEMINI_MODEL || 'gemini-3.8-flash',
  },
  openai: {
    apiKey: process.env.OPENAI_API_KEY || '',
    model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
  },
  anthropic: {
    apiKey: process.env.ANTHROPIC_API_KEY || '',
    model: process.env.ANTHROPIC_MODEL || 'claude-3-5-sonnet-latest',
  },
  openrouter: {
    apiKey: process.env.OPENROUTER_API_KEY || '',
    model: process.env.OPENROUTER_MODEL || 'google/gemini-2.5-flash',
  },
  linkedin: {
    clientId: process.env.LINKEDIN_CLIENT_ID || '',
    clientSecret: process.env.LINKEDIN_CLIENT_SECRET || '',
    redirectUri:
      process.env.LINKEDIN_REDIRECT_URI ||
      `http://localhost:${process.env.PORT || 4000}/api/linkedin/callback`,
    apiVersion: process.env.LINKEDIN_API_VERSION || '202602',
  },
};
