import { GoogleGenAI } from "@google/genai";
import { CaptionStyle } from "../types";
import { STYLE_PROMPTS, GEMINI_MODEL_FAST, GEMINI_MODEL_QUALITY } from "../constants";

interface GenerateCaptionParams {
  base64Image: string;
  mimeType: string;
  style: CaptionStyle;
  locationLabel?: string;
  useHighQuality?: boolean;
  voice?: string;
}

export const generateImageCaption = async ({
  base64Image,
  mimeType,
  style,
  locationLabel,
  useHighQuality = false,
  voice
}: GenerateCaptionParams): Promise<string> => {
  
  // Initialize AI client here to ensure we use the latest API Key available in the environment.
  // This is critical for environments where the key is injected after module load.
  const apiKey = process.env.API_KEY;
  if (!apiKey) {
    throw new Error("API Key not found. Please ensure you have selected an API key.");
  }
  
  const ai = new GoogleGenAI({ apiKey });
  
  const modelName = useHighQuality ? GEMINI_MODEL_QUALITY : GEMINI_MODEL_FAST;
  
  const basePrompt = STYLE_PROMPTS[style];
  let fullPrompt = `${basePrompt}\n\n`;
  
  if (voice && voice.trim()) {
    fullPrompt += `IMPORTANT: Adopt the following voice/tone/persona for the caption: "${voice.trim()}".\n\n`;
  }

  if (locationLabel) {
    fullPrompt += `This photo was taken at/near coordinates: ${locationLabel}. Use this to infer the location if relevant (e.g., city, landmark, park), but do not explicitly state the coordinates.\n`;
  }
  
  fullPrompt += "Output ONLY the final caption text. Do not include quotes or prefixes like 'Caption:'.";

  try {
    // Strip the data URL prefix (e.g., "data:image/jpeg;base64,")
    const cleanBase64 = base64Image.split(',')[1];

    const response = await ai.models.generateContent({
      model: modelName,
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: mimeType,
              data: cleanBase64
            }
          },
          {
            text: fullPrompt
          }
        ]
      }
    });

    const text = response.text || "";
    return text.trim();
  } catch (error: any) {
    console.error("Gemini API Error:", error);
    
    // Provide more helpful error messages for common issues
    if (error.status === 403 || (error.message && error.message.includes("403"))) {
      throw new Error("Permission Denied (403). Your API key may be invalid or lacks access to this model.");
    }
    
    throw new Error(error.message || "Failed to generate caption.");
  }
};