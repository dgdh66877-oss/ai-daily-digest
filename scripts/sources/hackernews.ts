import { fetchJson } from '../lib/http.ts';
import type { NewsSourceConfig, RawItem } from '../lib/types.ts';

interface HnHit {
  objectID: string;
  title?: string | null;
  url?: string | null;
  points?: number | null;
  num_comments?: number | null;
  created_at_i?: number;
  story_text?: string | null;
}

interface HnResponse {
  hits: HnHit[];
}

/** Hacker News Algolia API：按关键词搜最近的热门帖子，按 points 过滤 */
export async function fetchHackerNews(src: NewsSourceConfig, lookbackHours: number, now: Date): Promise<RawItem[]> {
  const cutoff = Math.floor((now.getTime() - lookbackHours * 3600 * 1000) / 1000);
  const minPoints = src.min_points ?? 30;
  const queries = src.queries ?? ['AI'];
  const seen = new Map<string, RawItem>();

  for (const q of queries) {
    const url =
      'https://hn.algolia.com/api/v1/search?' +
      new URLSearchParams({
        query: q,
        tags: 'story',
        numericFilters: `created_at_i>${cutoff},points>${minPoints}`,
        hitsPerPage: '20',
      }).toString();
    try {
      const data = await fetchJson<HnResponse>(url, { timeoutMs: 20000 });
      for (const hit of data.hits ?? []) {
        if (!hit.title || seen.has(hit.objectID)) continue;
        const points = hit.points ?? 0;
        const comments = hit.num_comments ?? 0;
        seen.set(hit.objectID, {
          title: hit.title,
          url: hit.url || `https://news.ycombinator.com/item?id=${hit.objectID}`,
          snippet: `Hacker News 热门讨论（${points} 分，${comments} 条评论）${hit.story_text ? '：' + hit.story_text.slice(0, 120) : ''}`,
          sourceId: src.id,
          source: src.name,
          lang: src.lang,
          defaultCategory: src.category,
          publishedAt: hit.created_at_i ? new Date(hit.created_at_i * 1000).toISOString() : null,
          score: Math.min(10, Math.round(points / 20)),
        });
      }
    } catch {
      // 单个关键词失败不影响其他关键词
    }
  }

  return [...seen.values()].sort((a, b) => b.score - a.score).slice(0, src.limit ?? 8);
}
