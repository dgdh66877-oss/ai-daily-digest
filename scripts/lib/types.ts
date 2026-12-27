export type Category = 'model' | 'product' | 'research' | 'industry' | 'tool' | 'other';
export type Lang = 'zh' | 'en';

export const CATEGORIES: Category[] = ['model', 'product', 'research', 'industry', 'tool', 'other'];

export const CATEGORY_LABELS: Record<Category, string> = {
  model: '模型发布',
  product: '产品应用',
  research: '研究论文',
  industry: '行业动态',
  tool: '工具开源',
  other: '其他',
};

/** 采集器产出的原始条目（还没去重、没摘要） */
export interface RawItem {
  title: string;
  url: string;
  snippet: string;
  sourceId: string;
  source: string;
  lang: Lang;
  defaultCategory: Category;
  publishedAt: string | null;
  score: number;
}

export interface NewsItem {
  id: string;
  title: string;
  titleZh: string;
  /** 是否已翻译成中文（英文源经 LLM 翻译后为 true） */
  translated: boolean;
  summary: string;
  summaryBy: 'llm' | 'extract';
  url: string;
  sourceId: string;
  source: string;
  lang: Lang;
  category: Category;
  publishedAt: string | null;
  fetchedAt: string;
  score: number;
  alsoReportedBy: { source: string; url: string }[];
}

export type DealStatus = 'active' | 'ending' | 'expired' | 'unknown';

export interface Deal {
  id: string;
  platform: string;
  offer: string;
  howToClaim: string;
  link: string;
  kind: 'official' | 'community';
  expiresAt: string | null;
  status: DealStatus;
  lastChecked: string | null;
  changed: boolean;
  changeNote: string;
  verified: boolean;
  sourceNote: string;
  tags: string[];
}

export interface DigestStats {
  sourcesOk: number;
  sourcesFailed: number;
  failedSources: string[];
  rawCount: number;
  itemCount: number;
}

export interface Digest {
  date: string;
  generatedAt: string;
  highlights: string[];
  items: NewsItem[];
  deals: Deal[];
  stats: DigestStats;
  llm: { enabled: boolean; model: string | null; note: string };
}

export interface NewsSourceConfig {
  id: string;
  name: string;
  type: 'rss' | 'hackernews' | 'arxiv' | 'anthropic_news';
  url?: string;
  lang: Lang;
  category: Category;
  filter_keywords?: string[];
  queries?: string[];
  min_points?: number;
  limit?: number;
  categories?: string[];
}

export interface SourcesConfig {
  lookback_hours: number;
  max_items: number;
  news: NewsSourceConfig[];
}

export interface PromoConfigEntry {
  id: string;
  platform: string;
  offer: string;
  howToClaim?: string;
  link: string;
  monitor?: string;
  expiresAt?: string | null;
  tags?: string[];
  special?: 'openrouter_free';
}

export interface CommunitySourceConfig {
  id: string;
  type: 'github_readme' | 'reddit_search';
  name: string;
  url: string;
  page: string;
  query?: string;
}

export interface PromosConfig {
  promos: PromoConfigEntry[];
  community?: CommunitySourceConfig[];
}

export interface PromoStateEntry {
  hash: string;
  checkedAt: string;
}

export type PromoState = Record<string, PromoStateEntry>;
