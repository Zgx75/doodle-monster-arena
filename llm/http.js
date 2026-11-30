export class GenerationError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function providerSettings(label, keyVariable, defaultModel) {
  const key = process.env[keyVariable]?.trim();
  const model = process.env.LLM_MODEL?.trim() || defaultModel;
  if (!key || !model) {
    throw new GenerationError(503, '請在 .env 設定 LLM_MODEL 和 ' + keyVariable + '，才能使用 ' + label + '。');
  }
  return { key, model };
}

export async function requestJson(label, url, auth, body) {
  let response;
  try {
    response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...auth },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(30_000),
    });
  } catch (error) {
    if (error.name === 'TimeoutError') throw new GenerationError(504, label + ' 回覆逾時，請稍後再試。');
    throw new GenerationError(502, '無法連線到 ' + label + '，請檢查伺服器網路。');
  }

  // 轉譯服務商錯誤，避免把原始回應或金鑰送到瀏覽器。
  if (response.status === 429 || response.status === 402) {
    throw new GenerationError(429, label + ' 已達使用配額、速率或帳務限制。請檢查帳戶用量後再試。');
  }
  if ([400, 401, 403, 404].includes(response.status)) {
    throw new GenerationError(502, label + ' 拒絕這次請求。請檢查 API Key、模型名稱與模型權限。');
  }
  if (!response.ok) throw new GenerationError(502, label + ' 目前無法回覆，請稍後再試。');
  return response.json().catch(() => null);
}
