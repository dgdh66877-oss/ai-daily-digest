import assert from 'node:assert/strict';
import { test } from 'node:test';
import { contentHash, normalizeUrl, similarity, stripHtml, truncate } from '../scripts/lib/text.ts';

test('normalizeUrl 去掉跟踪参数、www、锚点和末尾斜杠', () => {
  assert.equal(
    normalizeUrl('http://www.Example.com/a/b/?utm_source=x&id=1#top'),
    'https://example.com/a/b?id=1',
  );
  assert.equal(
    normalizeUrl('https://example.com/news/1?utm_medium=rss&fbclid=abc'),
    'https://example.com/news/1',
  );
  // 不同参数顺序归一后一致
  assert.equal(normalizeUrl('https://example.com/x?b=2&a=1'), normalizeUrl('https://example.com/x?a=1&b=2'));
  assert.equal(normalizeUrl(''), '');
});

test('stripHtml 去掉标签和实体', () => {
  assert.equal(stripHtml('<p>Hello&nbsp;<b>World</b> &amp; more</p>'), 'Hello World & more');
  assert.equal(stripHtml('<script>alert(1)</script>text'), 'text');
});

test('truncate 按长度截断并加省略号', () => {
  assert.equal(truncate('hello world', 5), 'hello…');
  assert.equal(truncate('short', 10), 'short');
  assert.equal(truncate('', 10), '');
});

test('similarity：相似标题高、不同标题低', () => {
  assert.ok(similarity('OpenAI 发布 GPT-6 模型', 'OpenAI 正式发布 GPT-6 模型') >= 0.7);
  assert.ok(similarity('OpenAI 发布 GPT-6 模型', 'Google 发布 Gemini 4 模型') < 0.5);
  assert.equal(similarity('Same Title', 'same title'), 1);
  assert.equal(similarity('', 'anything'), 0);
});

test('contentHash 忽略空白差异', () => {
  assert.equal(contentHash('a  b\n c'), contentHash('a b c'));
  assert.notEqual(contentHash('a b c'), contentHash('a b d'));
});
