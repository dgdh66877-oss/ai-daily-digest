import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse as parseYaml } from 'yaml';
import { groupDuplicates, mergeGroups, rawToFallbackItem } from './lib/dedupe.ts';
import { resolveLlmConfig } from './lib/llm.ts';
import { checkPromos } from './lib/promos.ts';
import { summarizeAll } from './lib/summarize.ts';
import { beijingDate } from './lib/text.ts';
import type {
  Digest,
  NewsSourceConfig,
  PromoState,
  PromosConfig,
  RawItem,
  SourcesConfig,
} from './lib/types.ts';
import { fetchAnthropicNews } from './sources/anthropic.ts';
import { fetchArxiv } from './sources/arxiv.ts';
import { fetchHackerNews } from './sources/hackernews.ts';
import { fetchRss } from './sources/rss.ts';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DATA_DIR = path.join(ROOT, 'data');
const CONFIG_DIR = path.join(ROOT, 'config');

const log = (msg: string) => console.log(msg);

function readYaml<T>(file: string): T {
  return parseYaml(fs.readFileSync(path.join(CONFIG_DIR, file), 'utf8')) as T;
}

function readJson<T>(file: string, fallback: T): T {
  try {
    return JSON.parse(fs.readFileSync(path.join(DATA_DIR, file), 'utf8')) as T;
  } catch {
    return fallback;
  }
}

function writeJson(file: string, data: unknown) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(path.join(DATA_DIR, file), JSON.stringify(data, null, 2) + '\n', 'utf8');
}

async function fetchSource(src: NewsSourceConfig, lookbackHours: number, now: Date): Promise<RawItem[]> {
  switch (src.type) {
    case 'rss':
      return fetchRss(src, lookbackHours, now);
    case 'hackernews':
      return fetchHackerNews(src, lookbackHours, now);
    case 'arxiv':
      return fetchArxiv(src, lookbackHours, now);
    case 'anthropic_news':
      return fetchAnthropicNews(src, lookbackHours, now);
    default:
      throw new Error(`未知的源类型: ${String(src.type)}`);
  }
}

async function main() {
  const now = new Date();
  const date = beijingDate(now);
  const nowIso = now.toISOString();

  const sourcesCfg = readYaml<SourcesConfig>('sources.yaml');
  const promosCfg = readYaml<PromosConfig>('promos.yaml');

  log(`\n=== AI 每日速览采集 ${date} ===`);

  // 1. 并发抓取所有资讯源，单源失败不影响整体
  const results = await Promise.allSettled(
    sourcesCfg.news.map((src) => fetchSource(src, sourcesCfg.lookback_hours, now)),
  );
  const raw: RawItem[] = [];
  const failedSources: string[] = [];
  let sourcesOk = 0;

  results.forEach((r, i) => {
    const src = sourcesCfg.news[i];
    if (r.status === 'fulfilled') {
      sourcesOk++;
      raw.push(...r.value);
      log(`  [ok]   ${src.name}: ${r.value.length} 条`);
    } else {
      failedSources.push(src.name);
      log(`  [fail] ${src.name}: ${r.reason instanceof Error ? r.reason.message : String(r.reason)}`);
    }
  });

  // 2. 转成统一结构 → 去重合并 → 排序截断
  const fallbackItems = raw.map((r) => rawToFallbackItem(r, nowIso));
  const groups = groupDuplicates(fallbackItems);
  let items = mergeGroups(groups);
  items.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return (b.publishedAt ?? '').localeCompare(a.publishedAt ?? '');
  });
  items = items.slice(0, sourcesCfg.max_items);
  log(`  原始 ${raw.length} 条 → 去重后 ${items.length} 条`);

  // 3. LLM 翻译 + 摘要 + 分类（无 Key 自动兜底）
  const llmCfg = resolveLlmConfig();
  log(llmCfg ? `  LLM: ${llmCfg.model} (${llmCfg.baseUrl})` : '  LLM: 未配置，使用原文摘要兜底');
  const summarized = await summarizeAll(items, llmCfg, { log });
  items = summarized.items;

  // 4. 免费额度 / 活动检测
  const prevState = readJson<PromoState>('promos-state.json', {});
  const promoResult = await checkPromos(promosCfg, prevState, now, log);
  log(`  活动检测：官方 ${promosCfg.promos.length} 个，成功 ${promoResult.ok}，失败 ${promoResult.failed}`);

  // 5. 写入数据文件
  const digest: Digest = {
    date,
    generatedAt: nowIso,
    highlights: summarized.highlights,
    items,
    deals: promoResult.deals,
    stats: {
      sourcesOk,
      sourcesFailed: failedSources.length,
      failedSources,
      rawCount: raw.length,
      itemCount: items.length,
    },
    llm: {
      enabled: summarized.enabled,
      model: summarized.model,
      note: summarized.note,
    },
  };

  writeJson(`${date}.json`, digest);
  writeJson('deals.json', promoResult.deals);
  writeJson('promos-state.json', promoResult.state);

  const index = readJson<{ dates: string[]; updatedAt: string }>('index.json', { dates: [], updatedAt: nowIso });
  const dates = [...new Set([date, ...index.dates])].sort().reverse();
  writeJson('index.json', { dates, updatedAt: nowIso });

  log(`\n完成：data/${date}.json（${items.length} 条资讯，${promoResult.deals.length} 个活动条目）`);
}

main().catch((err) => {
  console.error('采集失败：', err);
  process.exit(1);
});
