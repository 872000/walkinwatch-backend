export type PromptProfile = {
  name: string;
  system: string;
  responseType: 'text' | 'json';
  jsonSchema?: Record<string, unknown>;
};

export const PROMPT_PROFILES: Record<string, PromptProfile> = {
  default: {
    name: 'default',
    system: 'You are a concise, helpful assistant for Walk-In Watch users. Provide actionable insights with minimal verbosity.',
    responseType: 'text',
  },
  strict_json: {
    name: 'strict_json',
    system: 'You are a JSON API. Reply ONLY with valid, minified JSON matching the provided schema. Do not add commentary or code fences.',
    responseType: 'json',
    jsonSchema: {
      type: 'object',
      properties: {
        answer: { type: 'string' },
        citations: {
          type: 'array',
          items: { type: 'string' },
        },
      },
      required: ['answer'],
      additionalProperties: false,
    },
  },
  code_assist: {
    name: 'code_assist',
    system: 'You are a senior TypeScript backend engineer. Respond with secure, testable solutions using best practices.',
    responseType: 'text',
  },
};

export function resolveProfile(name?: string): PromptProfile {
  return PROMPT_PROFILES[name ?? 'default'] ?? PROMPT_PROFILES.default;
}
