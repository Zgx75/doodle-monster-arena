import { providerSettings, requestJson } from './http.js';
import { SYSTEM_PROMPT, providerSchema, userPrompt } from './prompt.js';

export async function generateGemini(png, attempt) {
  const { key, model } = providerSettings('Gemini', 'GEMINI_API_KEY');
  const modelName = encodeURIComponent(model.replace(/^models\//, ''));
  const url = 'https://generativelanguage.googleapis.com/v1beta/models/' + modelName + ':generateContent';
  const result = await requestJson('Gemini', url, { 'x-goog-api-key': key }, {
    systemInstruction: { parts: [{ text: SYSTEM_PROMPT }] },
    contents: [{ role: 'user', parts: [
      { text: userPrompt(attempt) },
      { inlineData: { mimeType: 'image/png', data: png } },
    ] }],
    generationConfig: { responseMimeType: 'application/json', responseJsonSchema: providerSchema },
  });
  const candidate = result?.candidates?.[0];
  if (candidate?.finishReason !== 'STOP') return '';
  return candidate.content?.parts?.filter((part) => !part.thought).map((part) => part.text || '').join('') || '';
}
