import fs from 'node:fs';
import path from 'node:path';
import type { Deal, Digest, NewsItem } from '../../scripts/lib/types';

const DATA_DIR = path.resolve(process.cwd(), 'data');

function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8')) as T;
  } catch {
    return fallback;
  }
}

export function listDates(): string[] {
  return readJson<{ dates: string[] }>('index.json', { dates: [] }).dates;
}

export function loadDigest(date: string): Digest | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  return readJson<Digest | null>(`${date}.json`, null);
}

export function loadReadableDigests(): Digest[] {
  const seen = new Set<string>();
  const out: Digest[] = [];
  for (const date of listDates()) {
    if (seen.has(date)) continue;
    seen.add(date);
    const d = loadDigest(date);
    if (d) out.push(d);
  }
  return out;
}

export function latestDigest(): Digest | null {
  for (const date of listDates()) {
    const d = loadDigest(date);
    if (d) return d;
  }
  return null;
}

export function loadDeals(): Deal[] {
  return readJson<Deal[]>('deals.json', []);
}

export type { Deal, Digest, NewsItem };
