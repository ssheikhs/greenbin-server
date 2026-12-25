import { env } from '../config/env.js';
import { AppError } from './app-error.js';

const BASE_URL = 'https://api.groq.com/openai/v1/chat/completions';

export type ChatMessage = { role: 'system' | 'user' | 'assistant'; content: string };

type Options = { temperature?: number; maxTokens?: number; json?: boolean };

// error that keeps the HTTP status so callers can map 429 etc.
class GroqError extends Error {
  constructor(
    public status: number,
    message: string
  ) {
    super(message);
  }
}

const request = async (messages: ChatMessage[], options: Options, stream: boolean) => {
  if (!env.groq.apiKey) throw new AppError(503, 'The AI assistant is not configured yet');

  const isGptOss = env.groq.model.startsWith('openai/gpt-oss');
  const response = await fetch(BASE_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.groq.apiKey}` },
    body: JSON.stringify({
      model: env.groq.model,
      messages,
      stream,
      temperature: options.temperature ?? 0.6,
      max_completion_tokens: options.maxTokens ?? 1024,
      ...(options.json && { response_format: { type: 'json_object' } }),
      // gpt-oss models think before answering; keep it short for a chat widget
      ...(isGptOss && { reasoning_effort: 'low', include_reasoning: false }),
    }),
  });

  if (!response.ok) {
    const body = await response.text();
    throw new GroqError(response.status, `Groq request failed (${response.status}): ${body.slice(0, 300)}`);
  }
  return response;
};

export const groqComplete = async (messages: ChatMessage[], options: Options = {}) => {
  const response = await request(messages, options, false);
  const data = (await response.json()) as { choices?: { message?: { content?: string } }[] };
  return data.choices?.[0]?.message?.content ?? '';
};

// yields text chunks from the server-sent events stream
export async function* groqStream(messages: ChatMessage[], options: Options = {}) {
  const response = await request(messages, options, true);
  if (!response.body) return;

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith('data:')) continue;
      const payload = trimmed.slice(5).trim();
      if (payload === '[DONE]') return;
      const chunk = JSON.parse(payload) as { choices?: { delta?: { content?: string } }[] };
      const text = chunk.choices?.[0]?.delta?.content;
      if (text) yield text;
    }
  }
}
