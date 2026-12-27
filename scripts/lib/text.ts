import { createHash } from 'node:crypto';

/** 去掉 HTML 标签、常见实体，压缩空白 */
export function stripHtml(input: string): string {
  if (!input) return '';
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, ' ')
    .trim();
}

/** 按字符截断，超出加省略号 */
export function truncate(s: string, max: number): string {
  const str = (s ?? '').trim();
  if (str.length <= max) return str;
  return str.slice(0, max).replace(/\s+\S*$/, '') + '…';
}

const TRACKING_PARAMS = /^(utm_[a-z]+|fbclid|gclid|spm|ref|ref_src|mc_cid|mc_eid|igshid|from)$/i;

/** 归一化 URL：去掉协议差异、www、锚点、跟踪参数和末尾斜杠，便于判重 */
export function normalizeUrl(input: string): string {
  const raw = (input ?? '').trim();
  if (!raw) return '';
  try {
    const u = new URL(raw);
    u.hash = '';
    u.hostname = u.hostname.toLowerCase().replace(/^www\./, '');
    u.protocol = 'https:';
    u.pathname = u.pathname.replace(/\/+$/, '') || '/';
    const keep: [string, string][] = [];
    u.searchParams.forEach((v, k) => {
      if (!TRACKING_PARAMS.test(k)) keep.push([k, v]);
    });
    keep.sort((a, b) => a[0].localeCompare(b[0]));
    u.search = '';
    for (const [k, v] of keep) u.searchParams.append(k, v);
    let out = u.toString();
    out = out.replace(/\/$/, '');
    return out;
  } catch {
    return raw.toLowerCase();
  }
}

/** 标题归一化：小写、去标点、压缩空格 */
export function normalizeTitle(title: string): string {
  return stripHtml(title)
    .toLowerCase()
    .replace(/[\p{P}\p{S}]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** 基于字符二元组的 Dice 相似度（0~1），中英文都适用 */
export function similarity(a: string, b: string): number {
  const x = normalizeTitle(a).replace(/\s+/g, '');
  const y = normalizeTitle(b).replace(/\s+/g, '');
  if (!x || !y) return 0;
  if (x === y) return 1;
  const bigrams = (s: string): Map<string, number> => {
    const m = new Map<string, number>();
    for (let i = 0; i < s.length - 1; i++) {
      const g = s.slice(i, i + 2);
      m.set(g, (m.get(g) ?? 0) + 1);
    }
    return m;
  };
  const bx = bigrams(x);
  const by = bigrams(y);
  let overlap = 0;
  for (const [g, c] of bx) {
    const d = by.get(g);
    if (d) overlap += Math.min(c, d);
  }
  return (2 * overlap) / (x.length - 1 + (y.length - 1));
}

export function hashId(input: string, len = 12): string {
  return createHash('sha256').update(input).digest('hex').slice(0, len);
}

/** 去空白后的内容哈希，用于检测页面变化 */
export function contentHash(text: string): string {
  const norm = (text ?? '').replace(/\s+/g, ' ').trim();
  return createHash('sha256').update(norm).digest('hex').slice(0, 16);
}

/** 以北京时间（Asia/Shanghai）输出 YYYY-MM-DD */
export function beijingDate(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(d);
}

export function isoOrNull(v: unknown): string | null {
  if (!v) return null;
  const d = new Date(String(v));
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
