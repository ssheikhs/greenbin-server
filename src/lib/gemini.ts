import { GoogleGenAI } from '@google/genai';
import { env } from '../config/env.js';
import { AppError } from './app-error.js';

let client: GoogleGenAI | null = null;

export const getGemini = () => {
  if (!env.gemini.apiKey) throw new AppError(503, 'The AI assistant is not configured yet');
  client ??= new GoogleGenAI({ apiKey: env.gemini.apiKey });
  return client;
};
