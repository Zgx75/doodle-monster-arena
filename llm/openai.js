import { providerSettings, requestJson } from './http.js';
import { SYSTEM_PROMPT, providerSchema, userPrompt } from './prompt.js';

export async function generateOpenAI(png, attempt) {
  const { key, model } = providerSettings('OpenAI', 'OPENAI_API_KEY', 'gpt-4.1-mini');
  const result = await requestJson('OpenAI', 'https://api.openai.com/v1/responses', { Authorization: 'Bearer ' + key }, {
    model,
    store: false,
    instructions: SYSTEM_PROMPT,
    input: [{ role: 'user', content: [
      { type: 'input_text', text: userPrompt(attempt) },
      { type: 'input_image', image_url: 'data:image/png;base64,' + png, detail: 'high' },
    ] }],
    text: { format: { type: 'json_schema', name: 'monster', strict: true, schema: providerSchema } },
  });
  if (result?.status !== 'completed') return '';
  return result.output?.flatMap((item) => item.content || [])
    .filter((item) => item.type === 'output_text').map((item) => item.text).join('') || '';
}
