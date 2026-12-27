import * as cheerio from 'cheerio';
import { fetchText } from '../lib/http.ts';
import { isoOrNull, stripHtml } from '../lib/text.ts';
import type { NewsSourceConfig, RawItem } from '../lib/types.ts';

/** Anthropic 官网没有 RSS，直接解析新闻列表页（tileLink 链接 + h2 标题 + time 日期） */
export async function fetchAnthropicNews(src: NewsSourceConfig, lookbackHours: number, now: Date): Promise<RawItem[]> {
  if (!src.url) throw new Error(`${src.id} 缺少 url`);
  const html = await fetchText(src.url, { timeoutMs: 25000 });
  const $ = cheerio.load(html);
  const cutoff = now.getTime() - lookbackHours * 3600 * 1000;
  const seen = new Set<string>();
  const items: RawItem[] = [];

  $('a[class*="tileLink"]').each((_, el) => {
    const a = $(el);
    const href = a.attr('href') ?? '';
    const title = stripHtml(a.find('h2').first().text() || a.text());
    if (!href || !title) return;
    const link = href.startsWith('http') ? href : `https://www.anthropic.com${href.startsWith('/') ? '' : '/'}${href}`;
    if (seen.has(link)) return;
    seen.add(link);

    const card = a.closest('article, li, section, div');
    const timeText = card.find('time').first().text().trim();
    const publishedAt = isoOrNull(timeText);
    if (publishedAt && new Date(publishedAt).getTime() < cutoff) return;

    items.push({
      title,
      url: link,
      snippet: '',
      sourceId: src.id,
      source: src.name,
      lang: src.lang,
      defaultCategory: src.category,
      publishedAt,
      score: 2,
    });
  });

  return items.slice(0, 6);
}
