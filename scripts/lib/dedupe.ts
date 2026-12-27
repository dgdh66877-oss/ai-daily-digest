import { hashId, normalizeUrl, similarity } from './text.ts';
import type { NewsItem, RawItem } from './types.ts';

export interface Dedupable {
  url: string;
  title: string;
}

/**
 * 把重复条目分组：URL 归一化后相同 → 同一组；标题相似度 ≥ threshold → 同一组。
 * 返回分组（每组第一项是代表）。
 */
export function groupDuplicates<T extends Dedupable>(items: T[], threshold = 0.7): T[][] {
  const groups: T[][] = [];
  const byUrl = new Map<string, T[]>();

  for (const item of items) {
    const key = normalizeUrl(item.url);
    const existing = byUrl.get(key);
    if (existing) {
      existing.push(item);
      continue;
    }
    let matched: T[] | undefined;
    for (const g of groups) {
      if (similarity(g[0].title, item.title) >= threshold) {
        matched = g;
        break;
      }
    }
    if (matched) {
      matched.push(item);
    } else {
      const g = [item];
      groups.push(g);
      byUrl.set(key, g);
    }
  }
  return groups;
}

/** 把原始条目转成 NewsItem（未摘要版），便于去重合并 */
export function rawToFallbackItem(raw: RawItem, fetchedAt: string): NewsItem {
  const title = raw.title.trim();
  const snippet = raw.snippet.trim();
  const isZh = raw.lang === 'zh';
  return {
    id: hashId(normalizeUrl(raw.url) + '|' + title.toLowerCase()),
    title,
    titleZh: title,
    translated: false,
    summary: snippet ? snippet.slice(0, 160) : '暂无摘要，点击查看原文。',
    summaryBy: 'extract',
    url: raw.url,
    sourceId: raw.sourceId,
    source: raw.source,
    lang: raw.lang,
    category: raw.defaultCategory,
    publishedAt: raw.publishedAt,
    fetchedAt,
    score: raw.score,
    alsoReportedBy: [],
  };
}

/** 合并重复组：保留第一项作为主条目，其余来源记入 alsoReportedBy，保留最早发布时间 */
export function mergeGroups(groups: NewsItem[][]): NewsItem[] {
  return groups.map((g) => {
    const [primary, ...rest] = g;
    const merged: NewsItem = { ...primary, alsoReportedBy: [...primary.alsoReportedBy] };
    const seen = new Set([primary.sourceId]);
    for (const other of rest) {
      if (seen.has(other.sourceId)) continue;
      seen.add(other.sourceId);
      merged.alsoReportedBy.push({ source: other.source, url: other.url });
      if (other.publishedAt && (!merged.publishedAt || other.publishedAt < merged.publishedAt)) {
        merged.publishedAt = other.publishedAt;
      }
      merged.score = Math.max(merged.score, other.score);
    }
    return merged;
  });
}
