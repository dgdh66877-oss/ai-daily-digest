import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseJsonLoose, resolveLlmConfig } from '../scripts/lib/llm.ts';
import { applyLlmResult, buildBatchPrompt, fallbackHighlights, normalizeCategory } from '../scripts/lib/summarize.ts';
import type { NewsItem } from '../scripts/lib/types.ts';

const item = (over: Partial<NewsItem> = {}): NewsItem => ({
  id: 'x',
  title: 'OpenAI ships new model',
  titleZh: 'OpenAI ships new model',
  translated: false,
  summary: 'Original snippet',
  summaryBy: 'extract',
  url: 'https://example.com/a',
  sourceId: 's1',
  source: '源A',
  lang: 'en',
  category: 'other',
  publishedAt: null,
  fetchedAt: '2026-12-27T08:00:00.000Z',
  score: 1,
  alsoReportedBy: [],
  ...over,
});

test('resolveLlmConfig：显式配置优先', () => {
  const cfg = resolveLlmConfig({ LLM_BASE_URL: 'https://api.deepseek.com/v1/', LLM_API_KEY: 'k', LLM_MODEL: 'deepseek-chat' });
  assert.deepEqual(cfg, { baseUrl: 'https://api.deepseek.com/v1', apiKey: 'k', model: 'deepseek-chat' });
});

test('resolveLlmConfig：GitHub Actions 自动用 GITHUB_TOKEN', () => {
  const cfg = resolveLlmConfig({ GITHUB_ACTIONS: 'true', GITHUB_TOKEN: 'ghs_x' });
  assert.equal(cfg?.baseUrl, 'https://models.github.ai/inference');
  assert.equal(cfg?.apiKey, 'ghs_x');
  assert.ok(cfg?.model);
});

test('resolveLlmConfig：都没有返回 null', () => {
  assert.equal(resolveLlmConfig({}), null);
  assert.equal(resolveLlmConfig({ LLM_API_KEY: 'k' }), null);
});

test('parseJsonLoose：处理代码块和前后杂文', () => {
  assert.deepEqual(parseJsonLoose('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(parseJsonLoose('好的，结果如下：{"items":[]} 以上。'), { items: [] });
  assert.throws(() => parseJsonLoose('not json at all'));
});

test('normalizeCategory：只接受合法分类', () => {
  assert.equal(normalizeCategory('Model'), 'model');
  assert.equal(normalizeCategory('research'), 'research');
  assert.equal(normalizeCategory('unknown-cat'), null);
  assert.equal(normalizeCategory(undefined), null);
});

test('applyLlmResult：翻译并覆盖摘要与分类', () => {
  const [out] = applyLlmResult([item()], {
    items: [{ i: 0, title_zh: 'OpenAI 发布新模型', summary_zh: '中文摘要。', category: 'model' }],
    highlights: ['重点一', '重点二'],
  }).items;
  assert.equal(out.titleZh, 'OpenAI 发布新模型');
  assert.equal(out.summary, '中文摘要。');
  assert.equal(out.category, 'model');
  assert.equal(out.translated, true);
  assert.equal(out.summaryBy, 'llm');
});

test('applyLlmResult：缺失或非法字段保留兜底值；中文源不算翻译', () => {
  const zh = item({ lang: 'zh', title: '中文标题', titleZh: '中文标题' });
  const res = applyLlmResult([zh], { items: [{ i: 0, title_zh: '中文标题', summary_zh: '摘要', category: 'bogus' }] });
  assert.equal(res.items[0].translated, false);
  assert.equal(res.items[0].category, 'other');
  assert.equal(res.items[0].summary, '摘要');

  const missing = applyLlmResult([item()], { items: [] }).items[0];
  assert.equal(missing.summaryBy, 'extract');
  assert.equal(missing.titleZh, 'OpenAI ships new model');
});

test('fallbackHighlights：按分数取前 5', () => {
  const items = [1, 5, 3, 2, 9, 7].map((s) => item({ score: s, titleZh: `标题${s}` }));
  const hl = fallbackHighlights(items);
  assert.equal(hl.length, 5);
  assert.ok(hl[0].startsWith('标题9'));
  assert.ok(hl[1].startsWith('标题7'));
});

test('buildBatchPrompt：包含条目与 JSON 格式要求', () => {
  const prompt = buildBatchPrompt([item()]);
  assert.ok(prompt.includes('OpenAI ships new model'));
  assert.ok(prompt.includes('"summary_zh"'));
});
