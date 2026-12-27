import assert from 'node:assert/strict';
import { test } from 'node:test';
import { groupDuplicates, mergeGroups, rawToFallbackItem } from '../scripts/lib/dedupe.ts';
import type { RawItem } from '../scripts/lib/types.ts';

const raw = (over: Partial<RawItem>): RawItem => ({
  title: 'OpenAI 发布新模型',
  url: 'https://example.com/a',
  snippet: '摘要内容',
  sourceId: 's1',
  source: '源A',
  lang: 'zh',
  defaultCategory: 'industry',
  publishedAt: '2026-12-27T00:00:00.000Z',
  score: 1,
  ...over,
});

test('groupDuplicates：相同 URL（含跟踪参数）合并为一组', () => {
  const groups = groupDuplicates([
    { url: 'https://example.com/a?utm_source=rss', title: '标题一' },
    { url: 'https://example.com/a', title: '完全不同的标题' },
    { url: 'https://example.com/b', title: '另一条新闻' },
  ]);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].length, 2);
});

test('groupDuplicates：相似标题合并，不同标题不合并', () => {
  const groups = groupDuplicates([
    { url: 'https://a.com/1', title: 'OpenAI 发布 GPT-6 模型' },
    { url: 'https://b.com/2', title: 'OpenAI 正式发布 GPT-6 模型' },
    { url: 'https://c.com/3', title: 'Google 发布 Gemini 4 模型' },
  ]);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].length, 2);
  assert.equal(groups[1][0].title, 'Google 发布 Gemini 4 模型');
});

test('mergeGroups：合并来源、保留最早时间、取最高分', () => {
  const now = '2026-12-27T08:00:00.000Z';
  const a = rawToFallbackItem(raw({ sourceId: 's1', source: '源A', score: 1, publishedAt: '2026-12-27T03:00:00.000Z' }), now);
  const b = rawToFallbackItem(raw({ sourceId: 's2', source: '源B', url: 'https://example.com/a?utm_source=x', score: 5, publishedAt: '2026-12-27T01:00:00.000Z' }), now);
  const merged = mergeGroups(groupDuplicates([a, b]));
  assert.equal(merged.length, 1);
  assert.equal(merged[0].source, '源A');
  assert.equal(merged[0].score, 5);
  assert.equal(merged[0].publishedAt, '2026-12-27T01:00:00.000Z');
  assert.deepEqual(merged[0].alsoReportedBy, [{ source: '源B', url: 'https://example.com/a?utm_source=x' }]);
});

test('rawToFallbackItem：空摘要给默认文案，保留原文标题', () => {
  const item = rawToFallbackItem(raw({ snippet: '', title: 'OpenAI ships new model', lang: 'en' }), '2026-12-27T08:00:00.000Z');
  assert.equal(item.summary, '暂无摘要，点击查看原文。');
  assert.equal(item.titleZh, 'OpenAI ships new model');
  assert.equal(item.translated, false);
  assert.equal(item.summaryBy, 'extract');
});
