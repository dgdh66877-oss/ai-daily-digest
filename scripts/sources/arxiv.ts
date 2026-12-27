import * as cheerio from 'cheerio';
import { fetchText } from '../lib/http.ts';
import { isoOrNull, stripHtml, truncate } from '../lib/text.ts';
import type { NewsSourceConfig, RawItem } from '../lib/types.ts';

/** arXiv API：拉取指定分类最新论文 */
export async function fetchArxiv(src: NewsSourceConfig, lookbackHours: number, now: Date): Promise<RawItem[]> {
  const cats = src.categories ?? ['cs.AI'];
  const query = cats.map((c) => `cat:${c}`).join(' OR ');
  const url =
    'http://export.arxiv.org/api/query?' +
    new URLSearchParams({
      search_query: query,
      sortBy: 'submittedDate',
      sortOrder: 'descending',
      max_results: String(src.limit ?? 10),
    }).toString();

  const xml = await fetchText(url, { timeoutMs: 30000 });
  const $ = cheerio.load(xml, { xmlMode: true });
  const cutoff = now.getTime() - lookbackHours * 3600 * 1000;
  const items: RawItem[] = [];

  $('entry').each((_, el) => {
    const entry = $(el);
    const title = stripHtml(entry.find('title').first().text());
    const link = entry.find('id').first().text().trim() || entry.find('link').attr('href') || '';
    const publishedAt = isoOrNull(entry.find('published').first().text().trim());
    if (!title || !link) return;
    if (publishedAt && new Date(publishedAt).getTime() < cutoff) return;

    items.push({
      title,
      url: link,
      snippet: truncate(stripHtml(entry.find('summary').first().text()), 300),
      sourceId: src.id,
      source: src.name,
      lang: src.lang,
      defaultCategory: src.category,
      publishedAt,
      score: 1,
    });
  });

  return items;
}
