import { generateGemini } from './gemini.js';
import { styleGalleryModel } from './gallery-model.js';
import { GenerationError } from './http.js';
import { generateMock } from './mock.js';
import { generateOpenAI } from './openai.js';
import { BUDGET, monsterSchema, STAT_MIN } from './prompt.js';

const providers = { mock: generateMock, gemini: generateGemini, openai: generateOpenAI };

export function getProvider() {
  const configured = process.env.LLM_PROVIDER?.trim().toLowerCase();
  const name = configured || (process.env.OPENAI_API_KEY?.trim() ? 'openai' : 'mock');
  if (!Object.hasOwn(providers, name)) {
    throw new GenerationError(503, '請在 .env 設定有效的 LLM_PROVIDER。');
  }
  return { name, generate: providers[name] };
}

export function statPoints(stats) {
  return stats.hp / 2 + stats.attack + stats.defense + stats.speed;
}

// 等比例縮放四項數值高於下限的部分，向下取整後仍滿足預算與最低值。
function balanceStats(stats) {
  if (statPoints(stats) <= BUDGET) return stats;
  const minimum = statPoints(STAT_MIN);
  const ratio = (BUDGET - minimum) / (statPoints(stats) - minimum);
  return Object.fromEntries(Object.entries(STAT_MIN).map(([key, floor]) => [
    key, Math.floor(floor + (stats[key] - floor) * ratio),
  ]));
}

function schemaMatches(value, rule) {
  switch (rule.type) {
    case 'object':
      return value !== null && typeof value === 'object' && !Array.isArray(value) &&
        Object.keys(value).length === rule.required.length &&
        rule.required.every((key) => Object.hasOwn(value, key) && schemaMatches(value[key], rule.properties[key]));
    case 'array':
      return Array.isArray(value) && value.length >= rule.minItems && value.length <= rule.maxItems &&
        value.every((item) => schemaMatches(item, rule.items));
    case 'integer':
      return Number.isInteger(value) && value >= rule.minimum && value <= rule.maximum;
    case 'string': {
      if (typeof value !== 'string' || !value.trim()) return false;
      if (rule.enum) return rule.enum.includes(value);
      const length = [...value].length;
      return length >= rule.minLength && length <= rule.maxLength &&
        (!rule.pattern || new RegExp(rule.pattern, 'u').test(value));
    }
    default:
      return false;
  }
}

export async function generateMonster(generate, png) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const output = await generate(png, attempt);
    if (typeof output !== 'string') continue;
    try {
      // 接受純 JSON 或完整的 Markdown JSON 程式區塊，拒絕多餘文字與欄位。
      const clean = output.trim().replace(/^\x60\x60\x60(?:json)?\s*([\s\S]*?)\s*\x60\x60\x60$/i, '$1');
      const monster = JSON.parse(clean);
      if (schemaMatches(monster, monsterSchema) &&
          monster.model3d.parts.some((part) => part.role === 'body') &&
          monster.skills.some((skill) => skill.type === 'attack')) {
        return {
          ...monster,
          model3d: styleGalleryModel(monster.model3d, monster.element),
          stats: balanceStats(monster.stats),
        };
      }
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
    }
  }
  throw new GenerationError(502, '模型連續三次回傳無效的怪獸資料。請重新生成，或檢查模型設定。');
}
