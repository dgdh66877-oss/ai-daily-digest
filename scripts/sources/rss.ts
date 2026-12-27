import Parser from 'rss-parser';
import { fetchText } from '../lib/http.ts';
import { isoOrNull, stripHtml, truncate } from '../lib/text.ts';
import type { NewsSourceConfig, RawItem } from '../lib/types.ts';

const parser = new Parser();

function matchesKeywords(text: string, keywords: string[] | undefined): boolean {
  if (!keywords || keywords.length === 0) return true;
  const lower = text.toLowerCase();
  return keywords.some((k) => lower.includes(k.toLowerCase()));
}

/** 通用 RSS / Atom 抓取 */
export async function fetchRss(src: NewsSourceConfig, lookbackHours: number, now: Date): Promise<RawItem[]> {
  if (!src.url) throw new Error(`${src.id} 缺少 url`);
  const xml = await fetchText(src.url, { timeoutMs: 25000 });
  const feed = await parser.parseString(xml);
  const cutoff = now.getTime() - lookbackHours * 3600 * 1000;
  const items: RawItem[] = [];

  for (const entry of feed.items ?? []) {
    const title = stripHtml(entry.title ?? '');
    const link = (entry.link ?? '').trim();
    if (!title || !link) continue;
    const publishedAt = isoOrNull(entry.isoDate ?? entry.pubDate);
    if (publishedAt && new Date(publishedAt).getTime() < cutoff) continue;

    const rawSnippet = stripHtml(entry.contentSnippet ?? entry.content ?? entry.summary ?? '');
    const snippet = truncate(rawSnippet, 300);
    if (!matchesKeywords(`${title} ${snippet}`, src.filter_keywords)) continue;

    items.push({
      title,
      url: link,
      snippet,
      sourceId: src.id,
      source: src.name,
      lang: src.lang,
      defaultCategory: src.category,
      publishedAt,
      score: 1,
    });
  }

  return items.slice(0, src.limit ?? 15);
}
