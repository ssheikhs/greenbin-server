import { Type } from '@google/genai';
import { env } from '../../config/env.js';
import { AppError } from '../../lib/app-error.js';
import { getGemini } from '../../lib/gemini.js';
import { groqComplete, groqStream } from '../../lib/groq.js';
import { Category } from '../category/category.model.js';
import { buildSystemInstruction } from './ai.prompt.js';
import type { ChatInput } from './ai.validation.js';

const useGroq = () => env.aiProvider === 'groq';

const toAiError = (error: unknown) => {
  if (error instanceof AppError) return error;
  console.error('AI error', error);
  const status = typeof error === 'object' && error && 'status' in error ? Number(error.status) : 0;
  if (status === 429) return new AppError(429, 'The assistant is busy right now. Please try again shortly');
  return new AppError(502, 'The assistant could not answer right now. Please try again');
};

// returns an async iterator of text chunks
const streamChat = async (input: ChatInput) => {
  try {
    const systemInstruction = await buildSystemInstruction();

    if (useGroq()) {
      const stream = groqStream([
        { role: 'system', content: systemInstruction },
        ...input.messages.map((m) => ({ role: m.role === 'model' ? ('assistant' as const) : ('user' as const), content: m.text })),
      ]);
      // read the first chunk here so API errors become a normal error response
      const first = await stream.next();
      return (async function* () {
        if (!first.done) yield first.value;
        yield* stream;
      })();
    }

    const stream = await getGemini().models.generateContentStream({
      model: env.gemini.model,
      contents: input.messages.map((m) => ({ role: m.role, parts: [{ text: m.text }] })),
      config: { systemInstruction, temperature: 0.6, maxOutputTokens: 1024 },
    });
    return (async function* () {
      for await (const chunk of stream) {
        if (chunk.text) yield chunk.text;
      }
    })();
  } catch (error) {
    throw toAiError(error);
  }
};

type Suggestion = { categoryId: string; reason: string };

const askForSuggestions = async (prompt: string) => {
  if (useGroq()) {
    const text = await groqComplete(
      [
        {
          role: 'system',
          content:
            'You sort household waste into categories. Reply with JSON only, shaped as {"suggestions":[{"categoryId":"...","reason":"..."}],"tip":"..."}.',
        },
        { role: 'user', content: prompt },
      ],
      { temperature: 0.2, maxTokens: 600, json: true }
    );
    return text;
  }

  const response = await getGemini().models.generateContent({
    model: env.gemini.model,
    contents: prompt,
    config: {
      temperature: 0.2,
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          suggestions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                categoryId: { type: Type.STRING },
                reason: { type: Type.STRING },
              },
              required: ['categoryId', 'reason'],
            },
          },
          tip: { type: Type.STRING },
        },
        required: ['suggestions', 'tip'],
      },
    },
  });
  return response.text ?? '';
};

// Smart category suggestion used on the request pickup form.
const suggestCategories = async (description: string) => {
  const categories = await Category.find({ isActive: true }).select('name description examples').lean();
  if (!categories.length) return { suggestions: [], tip: 'No categories are available right now.' };

  const prompt = `Waste description from a customer: "${description}"

Available categories:
${categories.map((c) => `- id=${c._id} | ${c.name}: ${c.description} (examples: ${c.examples.join(', ')})`).join('\n')}

Pick the categories (max 3) that fit the description best. Only use ids from the list. Add one short tip for preparing the waste.`;

  try {
    const parsed = JSON.parse((await askForSuggestions(prompt)) || '{}') as {
      suggestions?: Suggestion[];
      tip?: string;
    };
    const valid = new Map(categories.map((c) => [String(c._id), c.name]));
    // drop anything the model made up
    const suggestions = (parsed.suggestions ?? [])
      .filter((s) => valid.has(s.categoryId))
      .slice(0, 3)
      .map((s) => ({ ...s, name: valid.get(s.categoryId)! }));
    return { suggestions, tip: parsed.tip ?? '' };
  } catch (error) {
    throw toAiError(error);
  }
};

export const aiService = { streamChat, suggestCategories };
