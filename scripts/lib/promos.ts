import * as cheerio from 'cheerio';
import { fetchJson, fetchText } from './http.ts';
import { contentHash, hashId, stripHtml } from './text.ts';
import type {
  CommunitySourceConfig,
  PromoConfigEntry,
  Deal,
  PromoState,
  DealStatus,
} from './types.ts';

const DAY = 24 * 3600 * 1000;
const ENDING_WINDOW_DAYS = 7;

/** 计算活动状态：过期 > 即将截止 > 可领；抓取失败为 unknown */
export function computeStatus(expiresAt: string | null, verified: boolean, now: Date): DealStatus {
  if (expiresAt) {
    const exp = new Date(expiresAt);
    if (!Number.isNaN(exp.getTime())) {
      if (exp.getTime() < now.getTime()) return 'expired';
      if (exp.getTime() - now.getTime() <= ENDING_WINDOW_DAYS * DAY) return 'ending';
    }
  }
  return verified ? 'active' : 'unknown';
}

export interface OpenRouterModel {
  id: string;
  pricing?: { prompt?: string; completion?: string };
}

/** 从 OpenRouter 模型列表里筛出免费模型（prompt 和 completion 价格都为 0） */
export function extractOpenRouterFree(models: OpenRouterModel[]): string[] {
  return models
    .filter((m) => m?.pricing && Number(m.pricing.prompt) === 0 && Number(m.pricing.completion) === 0)
    .map((m) => m.id);
}

export interface CommunityProvider {
  name: string;
  link: string;
  models: { name: string; limits: string }[];
}

/** 解析 free-llm-api-resources 的 README HTML 表格（provider 用 rowspan 合并单元格） */
export function parseCommunityReadme(markdown: string): CommunityProvider[] {
  const htmlMatch = markdown.match(/<table[\s\S]*?<\/table>/i);
  if (!htmlMatch) return [];
  const $ = cheerio.load(htmlMatch[0]);
  const providers: CommunityProvider[] = [];
  let current: CommunityProvider | null = null;

  $('tbody tr').each((_, tr) => {
    const tds = $(tr).find('td');
    if (!tds.length) return;
    let idx = 0;
    const first = tds.eq(0);
    if (first.attr('rowspan')) {
      const link = first.find('a').first();
      current = {
        name: stripHtml(first.text()) || link.text().trim(),
        link: link.attr('href') ?? '',
        models: [],
      };
      providers.push(current);
      idx = 1;
    }
    // 第二列可能是 provider 备注（也有 rowspan），跳过
    if (idx < tds.length && tds.eq(idx).attr('rowspan')) idx++;
    const nameTd = tds.eq(idx);
    const limitTd = tds.eq(idx + 1);
    if (current && nameTd.length) {
      const modelName = stripHtml(nameTd.text());
      if (modelName) {
        current.models.push({
          name: modelName,
          limits: stripHtml(limitTd.text()),
        });
      }
    }
  });

  return providers.filter((p) => p.name && p.models.length > 0);
}

interface RedditPost {
  id: string;
  title: string;
  permalink: string;
  created_utc: number;
  score?: number;
  selftext?: string;
  stickied?: boolean;
}

export function parseRedditPosts(json: unknown, now: Date, maxAgeDays = 30): RedditPost[] {
  const children = (json as { data?: { children?: { data?: RedditPost }[] } })?.data?.children ?? [];
  const cutoff = now.getTime() - maxAgeDays * DAY;
  return children
    .map((c) => c.data)
    .filter((p): p is RedditPost => !!p && !p.stickied && typeof p.title === 'string')
    .filter((p) => p.created_utc * 1000 >= cutoff)
    .filter((p) => /free|credit|额度|免费|trial|giveaway/i.test(p.title + ' ' + (p.selftext ?? '')))
    .slice(0, 8);
}

function slugify(s: string): string {
  return hashId(s, 8);
}

function officialItem(entry: PromoConfigEntry, patch: Partial<Deal>): Deal {
  return {
    id: entry.id,
    platform: entry.platform,
    offer: entry.offer,
    howToClaim: entry.howToClaim ?? '',
    link: entry.link,
    kind: 'official',
    expiresAt: entry.expiresAt ?? null,
    status: 'unknown',
    lastChecked: null,
    changed: false,
    changeNote: '',
    verified: false,
    sourceNote: '来自官方页面，领取前请以官方最新信息为准',
    tags: entry.tags ?? [],
    ...patch,
  };
}

export interface CheckPromosResult {
  deals: Deal[];
  state: PromoState;
  ok: number;
  failed: number;
}

/**
 * 检测所有官方活动页 + 社区源。
 * 每个被监控页面存一份内容哈希，变了就标 changed=true 提醒"有新变化"。
 */
export async function checkPromos(
  config: { promos: PromoConfigEntry[]; community?: CommunitySourceConfig[] },
  prevState: PromoState,
  now: Date,
  log: (msg: string) => void = () => {},
): Promise<CheckPromosResult> {
  const state: PromoState = { ...prevState };
  const promos: Deal[] = [];
  let ok = 0;
  let failed = 0;
  const nowIso = now.toISOString();

  // ---------- 官方活动 ----------
  for (const entry of config.promos) {
    const item = officialItem(entry, {});
    try {
      if (entry.special === 'openrouter_free') {
        const data = await fetchJson<{ data: OpenRouterModel[] }>(entry.monitor ?? entry.link, { timeoutMs: 30000 });
        const free = extractOpenRouterFree(data.data ?? []);
        const hash = contentHash(free.join('\n'));
        const prev = state[entry.id];
        item.offer = `当前有 ${free.length} 个免费模型（如 ${free.slice(0, 3).join('、')}）`;
        item.verified = true;
        item.lastChecked = nowIso;
        item.changed = !!prev && prev.hash !== hash;
        item.changeNote = item.changed ? '免费模型列表与上次相比有变化' : '';
        state[entry.id] = { hash, checkedAt: nowIso };
      } else {
        const url = entry.monitor ?? entry.link;
        const html = await fetchText(url, { timeoutMs: 25000 });
        const hash = contentHash(html);
        const prev = state[entry.id];
        item.verified = true;
        item.lastChecked = nowIso;
        item.changed = !!prev && prev.hash !== hash;
        item.changeNote = item.changed ? '监控页面内容与上次快照不同，可能有新活动或规则变化，请点开确认' : '';
        state[entry.id] = { hash, checkedAt: nowIso };
      }
      ok++;
    } catch (err) {
      failed++;
      item.verified = false;
      item.lastChecked = state[entry.id]?.checkedAt ?? null;
      item.status = 'unknown';
      log(`  [promo] ${entry.platform} 页面抓取失败：${err instanceof Error ? err.message : String(err)}`);
      promos.push(item);
      continue;
    }
    item.status = computeStatus(item.expiresAt, item.verified, now);
    promos.push(item);
  }

  // ---------- 社区源 ----------
  for (const src of config.community ?? []) {
    try {
      if (src.type === 'github_readme') {
        const md = await fetchText(src.url, { timeoutMs: 25000 });
        const providers = parseCommunityReadme(md);
        const hash = contentHash(md);
        const prev = state[src.id];
        const changed = !!prev && prev.hash !== hash;
        state[src.id] = { hash, checkedAt: nowIso };

        for (const p of providers.slice(0, 30)) {
          const sample = p.models.slice(0, 2).map((m) => m.name).join('、');
          promos.push({
            id: `${src.id}-${slugify(p.name)}`,
            platform: p.name,
            offer: `社区整理：${p.models.length} 个免费模型（如 ${sample}）`,
            howToClaim: '详见社区列表或该平台官网',
            link: p.link || src.page,
            kind: 'community',
            expiresAt: null,
            status: 'active',
            lastChecked: nowIso,
            changed,
            changeNote: changed ? '社区汇总列表今日有更新' : '',
            verified: true,
            sourceNote: `来自社区汇总「${src.name}」，未逐条核实，以平台官方为准`,
            tags: ['社区整理'],
          });
        }
        ok++;
      } else if (src.type === 'reddit_search') {
        const data = await fetchJson(src.url, {
          timeoutMs: 25000,
          headers: { 'user-agent': 'Mozilla/5.0 (X11; Linux x86_64; rv:120.0) Gecko/20100101 Firefox/120.0' },
        });
        const posts = parseRedditPosts(data, now);
        const hash = contentHash(posts.map((p) => p.id).join(','));
        const prev = state[src.id];
        const changed = !!prev && prev.hash !== hash;
        state[src.id] = { hash, checkedAt: nowIso };

        for (const p of posts) {
          promos.push({
            id: `${src.id}-${p.id}`,
            platform: `${src.name} 帖子`,
            offer: stripHtml(p.title),
            howToClaim: '点开原帖查看详情（社区帖子，请自行甄别）',
            link: `https://www.reddit.com${p.permalink}`,
            kind: 'community',
            expiresAt: null,
            status: 'active',
            lastChecked: nowIso,
            changed,
            changeNote: '',
            verified: false,
            sourceNote: `来自 ${src.name} 社区讨论，未经核实，以官方为准`,
            tags: ['社区帖子'],
          });
        }
        ok++;
      }
    } catch (err) {
      failed++;
      log(`  [community] ${src.name} 抓取失败：${err instanceof Error ? err.message : String(err)}`);
    }
  }

  const order: Record<DealStatus, number> = { active: 0, ending: 1, unknown: 2, expired: 3 };
  const official = promos.filter((p) => p.kind === 'official').sort((a, b) => order[a.status] - order[b.status]);
  const community = promos.filter((p) => p.kind === 'community');
  return { deals: [...official, ...community], state, ok, failed };
}
