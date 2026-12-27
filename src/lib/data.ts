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

export function latestDigest(): Digest | null {
  const dates = listDates();
  return dates.length ? loadDigest(dates[0]) : null;
}

export function loadDeals(): Deal[] {
  return readJson<Deal[]>('deals.json', []);
}

export type { Deal, Digest, NewsItem };
