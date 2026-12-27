import { chatJson, type LlmConfig } from './llm.ts';
import { CATEGORIES, type Category, type NewsItem } from './types.ts';

export interface LlmItemResult {
  i: number;
  title_zh?: string;
  summary_zh?: string;
  category?: string;
}

export interface LlmBatchResult {
  items?: LlmItemResult[];
  highlights?: string[];
}

export function normalizeCategory(v: unknown): Category | null {
  if (typeof v !== 'string') return null;
  const c = v.trim().toLowerCase();
  return (CATEGORIES as string[]).includes(c) ? (c as Category) : null;
}

/** 无 LLM 时的速览：按分数取前 5 条标题 */
export function fallbackHighlights(items: NewsItem[], max = 5): string[] {
  return [...items]
    .sort((a, b) => b.score - a.score)
    .slice(0, max)
    .map((it) => `${it.titleZh || it.title}（${it.source}）`);
}

export function buildBatchPrompt(items: NewsItem[]): string {
  const payload = items.map((it, i) => ({
    i,
    source: it.source,
    lang: it.lang,
    title: it.title,
    snippet: it.summary.slice(0, 400),
  }));
  return [
    '下面是今天采集到的 AI 资讯条目（JSON 数组）。请逐条处理并只输出一个 JSON 对象，不要输出任何解释文字。',
    '',
    '要求：',
    '1. title_zh：中文标题。英文标题翻译成简洁自然的中文；中文标题保持原样（可微调去掉媒体名后缀）。',
    '2. summary_zh：2~3 句中文摘要，不超过 90 字。只能基于给出的 title 和 snippet 概括，严禁补充外部信息、严禁编造数字或引语；snippet 信息不足时，就写能确定的内容，不要硬编。',
    '3. category：从 model（模型发布）、product（产品/应用）、research（研究/论文）、industry（行业/商业）、tool（工具/开源）、other 中选一个。',
    '4. highlights：从全部条目中挑 3~5 条今天最值得关注的，每条一句话中文（不超过 40 字），以字符串数组返回。',
    '',
    '输出格式：{"items":[{"i":0,"title_zh":"…","summary_zh":"…","category":"model"}],"highlights":["…"]}',
    '',
    '资讯条目：',
    JSON.stringify(payload),
  ].join('\n');
}

export const SYSTEM_PROMPT =
  '你是一名严谨的中文 AI 资讯编辑。你只根据用户提供的文本工作，不编造事实，输出严格合法的 JSON。';

/** 把 LLM 的返回应用到条目上；缺失或非法字段保留兜底值 */
export function applyLlmResult(items: NewsItem[], result: LlmBatchResult): { items: NewsItem[]; highlights: string[] } {
  const byIndex = new Map<number, LlmItemResult>();
  for (const r of result.items ?? []) {
    if (typeof r?.i === 'number') byIndex.set(r.i, r);
  }
  const out = items.map((it, i) => {
    const r = byIndex.get(i);
    if (!r) return it;
    const titleZh = typeof r.title_zh === 'string' && r.title_zh.trim() ? r.title_zh.trim() : it.titleZh;
    const summary = typeof r.summary_zh === 'string' && r.summary_zh.trim() ? r.summary_zh.trim() : it.summary;
    const category = normalizeCategory(r.category) ?? it.category;
    const translated = it.lang === 'en' && typeof r.title_zh === 'string' && !!r.title_zh.trim();
    return { ...it, titleZh, summary, summaryBy: 'llm' as const, category, translated };
  });
  const highlights = (result.highlights ?? []).filter((h): h is string => typeof h === 'string' && !!h.trim());
  return { items: out, highlights };
}

export interface SummarizeOutcome {
  items: NewsItem[];
  highlights: string[];
  enabled: boolean;
  model: string | null;
  note: string;
}

/**
 * 批量调 LLM 翻译 + 摘要 + 分类。失败自动降级为原文摘要，保证流水线不中断。
 */
export async function summarizeAll(
  items: NewsItem[],
  cfg: LlmConfig | null,
  opts: { batchSize?: number; log?: (msg: string) => void } = {},
): Promise<SummarizeOutcome> {
  const { batchSize = 15, log = () => {} } = opts;

  if (!cfg) {
    return {
      items,
      highlights: fallbackHighlights(items),
      enabled: false,
      model: null,
      note: '未配置摘要模型：英文源未翻译，摘要为原文截取。',
    };
  }

  const out: NewsItem[] = [];
  let highlights: string[] = [];
  let failedBatches = 0;
  const totalBatches = Math.ceil(items.length / batchSize);

  for (let b = 0; b < totalBatches; b++) {
    const batch = items.slice(b * batchSize, (b + 1) * batchSize);
    let ok = false;
    for (let attempt = 0; attempt < 2 && !ok; attempt++) {
      try {
        const result = (await chatJson(cfg, SYSTEM_PROMPT, buildBatchPrompt(batch))) as LlmBatchResult;
        const applied = applyLlmResult(batch, result);
        out.push(...applied.items);
        if (applied.highlights.length) highlights = applied.highlights;
        ok = true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        log(`  [LLM] 第 ${b + 1}/${totalBatches} 批失败（第 ${attempt + 1} 次）：${msg}`);
      }
    }
    if (!ok) {
      failedBatches++;
      out.push(...batch);
    }
  }

  if (!highlights.length) highlights = fallbackHighlights(out);

  const note =
    failedBatches === 0
      ? `已用 ${cfg.model} 生成中文摘要与翻译。`
      : `部分批次调用 ${cfg.model} 失败（${failedBatches}/${totalBatches}），对应条目保留原文摘要。`;

  return { items: out, highlights, enabled: true, model: cfg.model, note };
}
