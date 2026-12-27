import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  computeStatus,
  extractOpenRouterFree,
  parseCommunityReadme,
  parseRedditPosts,
} from '../scripts/lib/promos.ts';

const now = new Date('2026-12-27T00:00:00.000Z');

test('computeStatus：过期 / 即将截止 / 可领 / 待确认', () => {
  assert.equal(computeStatus('2026-12-20T00:00:00.000Z', true, now), 'expired');
  assert.equal(computeStatus('2026-12-30T00:00:00.000Z', true, now), 'ending');
  assert.equal(computeStatus('2027-06-01T00:00:00.000Z', true, now), 'active');
  assert.equal(computeStatus(null, true, now), 'active');
  assert.equal(computeStatus(null, false, now), 'unknown');
  assert.equal(computeStatus('not-a-date', true, now), 'active');
});

test('extractOpenRouterFree：只保留 prompt 和 completion 都为 0 的模型', () => {
  const free = extractOpenRouterFree([
    { id: 'a:free', pricing: { prompt: '0', completion: '0' } },
    { id: 'b', pricing: { prompt: '0.000001', completion: '0.000002' } },
    { id: 'c', pricing: { prompt: '0', completion: '0.5' } },
    { id: 'd:free', pricing: { prompt: '0', completion: '0' } },
    { id: 'no-pricing' },
  ]);
  assert.deepEqual(free, ['a:free', 'd:free']);
});

test('parseCommunityReadme：解析 rowspan 表格', () => {
  const md = `# title
<table>
<thead><tr><th>Provider</th><th>Notes</th><th>Model</th><th>Limits</th></tr></thead>
<tbody>
<tr><td rowspan="2"><a href="https://console.groq.com">Groq</a></td><td rowspan="2"></td><td>Model A</td><td>100 req/day</td></tr>
<tr><td>Model B</td><td>200 req/day</td></tr>
<tr><td rowspan="1"><a href="https://x.example">X</a></td><td rowspan="1">note</td><td>Model C</td><td>limit</td></tr>
</tbody></table>`;
  const providers = parseCommunityReadme(md);
  assert.equal(providers.length, 2);
  assert.equal(providers[0].name, 'Groq');
  assert.equal(providers[0].link, 'https://console.groq.com');
  assert.equal(providers[0].models.length, 2);
  assert.equal(providers[0].models[1].name, 'Model B');
  assert.equal(providers[0].models[1].limits, '200 req/day');
  assert.equal(providers[1].name, 'X');
  assert.equal(providers[1].models[0].name, 'Model C');
  assert.equal(parseCommunityReadme('no table here').length, 0);
});

test('parseRedditPosts：过滤置顶、过期和不相关帖子', () => {
  const recent = Math.floor(now.getTime() / 1000) - 3 * 86400;
  const old = Math.floor(now.getTime() / 1000) - 90 * 86400;
  const json = {
    data: {
      children: [
        { data: { id: '1', title: 'Free API credits giveaway', permalink: '/r/x/1', created_utc: recent, stickied: false } },
        { data: { id: '2', title: 'Free credits', permalink: '/r/x/2', created_utc: recent, stickied: true } },
        { data: { id: '3', title: 'Old free credits', permalink: '/r/x/3', created_utc: old, stickied: false } },
        { data: { id: '4', title: 'Unrelated discussion', permalink: '/r/x/4', created_utc: recent, stickied: false } },
      ],
    },
  };
  const posts = parseRedditPosts(json, now);
  assert.deepEqual(posts.map((p) => p.id), ['1']);
});
