export interface LlmConfig {
  baseUrl: string;
  apiKey: string;
  model: string;
}

/**
 * 解析 LLM 配置：
 * 1) 显式配置：LLM_BASE_URL + LLM_API_KEY + LLM_MODEL（任何 OpenAI 兼容服务）
 * 2) GitHub Actions 里自动用 GITHUB_TOKEN 调 GitHub Models 免费额度
 * 3) 都没有 → 返回 null，走无 LLM 兜底
 */
export function resolveLlmConfig(env: Record<string, string | undefined> = process.env): LlmConfig | null {
  const base = env.LLM_BASE_URL?.trim();
  const key = env.LLM_API_KEY?.trim();
  const model = env.LLM_MODEL?.trim();
  if (base && key && model) {
    return { baseUrl: base.replace(/\/+$/, ''), apiKey: key, model };
  }
  if (env.GITHUB_ACTIONS === 'true' && env.GITHUB_TOKEN) {
    return {
      baseUrl: 'https://models.github.ai/inference',
      apiKey: env.GITHUB_TOKEN,
      model: model || 'openai/gpt-4o-mini',
    };
  }
  return null;
}

/** 从可能带 markdown 代码块的回复里抠出 JSON */
export function parseJsonLoose(text: string): unknown {
  const trimmed = (text ?? '').trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(body);
  } catch {
    // 尝试截取第一个 { 或 [ 到最后一个 } 或 ]
    const start = body.search(/[{[]/);
    const lastObj = body.lastIndexOf('}');
    const lastArr = body.lastIndexOf(']');
    const end = Math.max(lastObj, lastArr);
    if (start >= 0 && end > start) {
      return JSON.parse(body.slice(start, end + 1));
    }
    throw new Error('无法解析 LLM 返回的 JSON');
  }
}

export async function chatJson(
  cfg: LlmConfig,
  system: string,
  user: string,
  opts: { timeoutMs?: number } = {},
): Promise<unknown> {
  const { timeoutMs = 120000 } = opts;
  const res = await fetch(`${cfg.baseUrl}/chat/completions`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: `Bearer ${cfg.apiKey}`,
    },
    body: JSON.stringify({
      model: cfg.model,
      temperature: 0.2,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!res.ok) {
    const body = (await res.text()).slice(0, 200);
    throw new Error(`LLM HTTP ${res.status}: ${body}`);
  }
  const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
  const content = data.choices?.[0]?.message?.content;
  if (typeof content !== 'string' || !content.trim()) {
    throw new Error('LLM 返回内容为空');
  }
  return parseJsonLoose(content);
}
