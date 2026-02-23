import OpenAI from 'openai';
import { AI_MODEL, AI_TEMPERATURE, AI_MAX_TOKENS } from '@/lib/constants';

let clientInstance: OpenAI | null = null;

function getClient(): OpenAI {
  if (!clientInstance) {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      throw new Error('OPENAI_API_KEY not set. Add it to .env.local to enable AI features.');
    }
    clientInstance = new OpenAI({ apiKey });
  }
  return clientInstance;
}

export interface ChatOptions {
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  temperature?: number;
}

export async function chatCompletion(options: ChatOptions): Promise<string> {
  const client = getClient();

  try {
    const response = await client.chat.completions.create({
      model: AI_MODEL,
      temperature: options.temperature ?? AI_TEMPERATURE,
      max_tokens: options.maxTokens ?? AI_MAX_TOKENS,
      messages: [
        { role: 'system', content: options.systemPrompt },
        { role: 'user', content: options.userPrompt },
      ],
    });

    return response.choices[0]?.message?.content?.trim() ?? '';
  } catch (err) {
    // Sanitize error messages to avoid leaking API key
    const message = err instanceof Error ? err.message : 'AI generation failed';
    const sanitized = message.replace(/sk-[a-zA-Z0-9]+/g, 'sk-***');
    throw new Error(sanitized);
  }
}
