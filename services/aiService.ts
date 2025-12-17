
import { GoogleGenAI } from "@google/genai";
import { CaptionStyle, AIProvider } from "../types";
import { STYLE_PROMPTS } from "../constants";

interface GenerateCaptionParams {
  base64Image: string;
  mimeType: string;
  style: CaptionStyle;
  provider: AIProvider;
  model: string;
  locationLabel?: string;
  voice?: string;
  apiKeys?: Record<string, string>;
  customPrompts?: Record<CaptionStyle, string>;
}

const buildPrompt = (style: CaptionStyle, customPrompts?: Record<CaptionStyle, string>, locationLabel?: string, voice?: string): string => {
  // Use custom prompt if available, otherwise fall back to default constant
  const basePrompt = customPrompts?.[style] || STYLE_PROMPTS[style];
  
  let fullPrompt = `${basePrompt}\n\n`;
  
  if (voice && voice.trim()) {
    fullPrompt += `IMPORTANT: Adopt the following voice/tone/persona for the caption: "${voice.trim()}".\n\n`;
  }

  if (locationLabel) {
    fullPrompt += `This photo was taken at/near coordinates: ${locationLabel}. Use this to infer the location if relevant (e.g., city, landmark, park), but do not explicitly state the coordinates.\n`;
  }
  
  fullPrompt += "Output ONLY the final caption text. Do not include quotes or prefixes like 'Caption:'.";
  return fullPrompt;
};

// --- Google Gemini Handler ---
const generateGemini = async (params: GenerateCaptionParams, apiKey: string): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey });
  const prompt = buildPrompt(params.style, params.customPrompts, params.locationLabel, params.voice);
  
  // Strip the data URL prefix if present for Gemini SDK
  const cleanBase64 = params.base64Image.includes('base64,') 
    ? params.base64Image.split(',')[1] 
    : params.base64Image;

  try {
    const response = await ai.models.generateContent({
      model: params.model,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: params.mimeType,
              data: cleanBase64
            }
          },
          { text: prompt }
        ]
      }
    });
    return response.text?.trim() || "";
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    if (error.status === 403 || (error.message && error.message.includes("403"))) {
       throw new Error("Permission Denied (403). Check API key or model access.");
    }
    throw error;
  }
};

// --- OpenAI Handler ---
const generateOpenAI = async (params: GenerateCaptionParams, apiKey: string): Promise<string> => {
  const prompt = buildPrompt(params.style, params.customPrompts, params.locationLabel, params.voice);
  
  // OpenAI expects a full data URL for base64 images
  // Ensure we have the prefix
  let imageUrl = params.base64Image;
  if (!imageUrl.startsWith('data:')) {
    imageUrl = `data:${params.mimeType};base64,${params.base64Image}`;
  }

  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: params.model,
      messages: [
        {
          role: "user",
          content: [
            { type: "text", text: prompt },
            {
              type: "image_url",
              image_url: {
                url: imageUrl,
                detail: "high"
              }
            }
          ]
        }
      ],
      max_tokens: 300
    })
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(`OpenAI Error: ${errorData.error?.message || response.statusText}`);
  }

  const data = await response.json();
  return data.choices[0]?.message?.content?.trim() || "";
};

// --- Anthropic Handler ---
const generateAnthropic = async (params: GenerateCaptionParams, apiKey: string): Promise<string> => {
  const prompt = buildPrompt(params.style, params.customPrompts, params.locationLabel, params.voice);

  const cleanBase64 = params.base64Image.includes('base64,') 
  ? params.base64Image.split(',')[1] 
  : params.base64Image;

  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'x-api-key': apiKey,
      'anthropic-version': '2023-06-01',
      'content-type': 'application/json',
      'dangerously-allow-browser': 'true' // Note: This header is for the JS SDK, technically REST API respects CORS.
    },
    body: JSON.stringify({
      model: params.model,
      max_tokens: 300,
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image",
              source: {
                type: "base64",
                media_type: params.mimeType,
                data: cleanBase64,
              },
            },
            {
              type: "text",
              text: prompt
            }
          ],
        }
      ]
    })
  });
  
  if (!response.ok) {
     if (response.status === 0) {
         throw new Error("Anthropic API connection failed. This is likely a CORS issue when calling directly from the browser. A backend proxy is recommended for Anthropic.");
     }
     const errorData = await response.json().catch(() => ({}));
     throw new Error(`Anthropic Error: ${errorData.error?.message || response.statusText}`);
  }

  const data = await response.json();
  return data.content[0]?.text?.trim() || "";
};


// --- Main Export ---
export const generateImageCaption = async (params: GenerateCaptionParams): Promise<string> => {
  const { provider, apiKeys } = params;

  if (provider === AIProvider.GEMINI) {
    // Prefer passed key, fallback to env
    const apiKey = (apiKeys && apiKeys[AIProvider.GEMINI]) || process.env.API_KEY;
    if (!apiKey) throw new Error("Google API Key not found. Please select a key.");
    return generateGemini(params, apiKey);
  } 
  
  if (provider === AIProvider.OPENAI) {
    const apiKey = (apiKeys && apiKeys[AIProvider.OPENAI]) || process.env.OPENAI_API_KEY;
    if (!apiKey) throw new Error("OpenAI API Key not found. Please add it in settings.");
    return generateOpenAI(params, apiKey);
  }
  
  if (provider === AIProvider.ANTHROPIC) {
    const apiKey = (apiKeys && apiKeys[AIProvider.ANTHROPIC]) || process.env.ANTHROPIC_API_KEY;
    if (!apiKey) throw new Error("Anthropic API Key not found. Please add it in settings.");
    return generateAnthropic(params, apiKey);
  }

  throw new Error(`Unsupported provider: ${provider}`);
};
