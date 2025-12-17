import { CaptionStyle, AIProvider } from './types';

export const SUPPORTED_MIME_TYPES = [
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp'
];

export const WRITABLE_MIME_TYPES = [
  'image/jpeg',
  'image/jpg'
];

export const STYLE_PROMPTS: Record<CaptionStyle, string> = {
  [CaptionStyle.DESCRIPTIVE]: "Write a clear, factual, and detailed description of the image. Focus on visual elements, lighting, and composition.",
  [CaptionStyle.ARTISTIC]: "Write a poetic, abstract, and evocative caption. Focus on the mood, emotions, and artistic qualities of the image.",
  [CaptionStyle.SOCIAL_MEDIA]: "Write an engaging, trendy social media caption. Use a friendly tone, include relevant emojis, and add 3-5 popular hashtags.",
  [CaptionStyle.MINIMAL]: "Write a very short, punchy, one-sentence caption. Lowercase, minimalist aesthetic.",
  [CaptionStyle.TRAVEL]: "Write an inspiring travel caption. Focus on the destination, the feeling of wanderlust, and the adventure.",
  [CaptionStyle.FUNNY]: "Write a witty, humorous, or pun-filled caption related to the image content."
};

export interface ModelOption {
  id: string;
  name: string;
}

export const PROVIDER_LABELS: Record<AIProvider, string> = {
  [AIProvider.GEMINI]: 'Google Gemini',
  [AIProvider.OPENAI]: 'OpenAI',
  [AIProvider.ANTHROPIC]: 'Anthropic'
};

export const PROVIDER_MODELS: Record<AIProvider, ModelOption[]> = {
  [AIProvider.GEMINI]: [
    { id: 'gemini-2.5-flash-latest', name: 'Gemini 2.5 Flash' },
    { id: 'gemini-3-pro-preview', name: 'Gemini 3 Pro (Preview)' },
    { id: 'gemini-3-flash-preview', name: 'Gemini 3 Flash (Preview)' }
  ],
  [AIProvider.OPENAI]: [
    { id: 'gpt-4o', name: 'GPT-4o' },
    { id: 'gpt-4o-mini', name: 'GPT-4o Mini' }
  ],
  [AIProvider.ANTHROPIC]: [
    { id: 'claude-3-5-sonnet-20240620', name: 'Claude 3.5 Sonnet' },
    { id: 'claude-3-opus-20240229', name: 'Claude 3 Opus' }
  ]
};

// Default models
export const DEFAULT_MODELS: Record<AIProvider, string> = {
  [AIProvider.GEMINI]: 'gemini-2.5-flash-latest',
  [AIProvider.OPENAI]: 'gpt-4o-mini',
  [AIProvider.ANTHROPIC]: 'claude-3-5-sonnet-20240620'
};

// Export constants required by services/geminiService.ts
export const GEMINI_MODEL_FAST = 'gemini-3-flash-preview';
export const GEMINI_MODEL_QUALITY = 'gemini-3-pro-preview';
