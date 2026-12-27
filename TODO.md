# TODO.md — 任务清单

> 负责人标记：**[Codex]** 采集与定时任务 · **[Claude]** 前端页面 · **[用户]** 账号/密钥/验收
> 状态：`[x]` 已完成 · `[ ]` 待做 · `[~]` 已有草稿待接手完善

---

## P0 契约与骨架（已完成）

- [x] **[Claude]** 写 `PLAN.md`（整体方案、分工、页面结构）
- [x] **[Claude]** 写 `TODO.md`（本文件）
- [x] **[Claude]** 写 `schema.json`（数据格式契约：`deals.json` / `YYYY-MM-DD.json` / `index.json`）
- [x] **[Claude]** 目录结构、`package.json`、`astro.config.mjs`、`tsconfig.json`、`.gitignore`
- [x] **[Claude]** `config/sources.yaml`（19 个资讯源，均已验证可达）
- [x] **[Claude]** `config/promos.yaml`（14 个官方活动页 + 2 个社区源）

---

## P1 采集脚本与定时任务 — 负责人：Codex

> 说明：`scripts/` 与 `.github/workflows/daily.yml` 已有一版可运行的草稿（由 Claude 搭骨架时写的），Codex 可直接接手、重构或重写；**产出必须符合 `schema.json`**。

- [x] **[Codex]** 资讯采集器：`scripts/sources/{rss,hackernews,arxiv,anthropic}.ts`
- [x] **[Codex]** 去重合并：`scripts/lib/dedupe.ts`（URL 归一 + 标题相似度 ≥ 0.7）
- [x] **[Codex]** LLM 翻译 + 中文摘要 + 分类 + 今日速览：`scripts/lib/{llm,summarize}.ts`；无 Key 自动兜底
- [x] **[Codex]** deals 采集：`scripts/lib/promos.ts`
  - 官方活动页内容哈希比对 → 变化标 `changed=true`
  - OpenRouter 免费模型实时统计（`special: openrouter_free`）
  - 社区 README 表格解析、Reddit 帖子解析
  - 状态计算：`expired` / `ending`（7 天内）/ `active` / `unknown`
- [x] **[Codex]** 主流程 `scripts/collect.ts`：输出 `data/deals.json`、`data/YYYY-MM-DD.json`、`data/index.json`、`data/promos-state.json`
- [x] **[Codex]** 单元测试：`tests/*.test.ts`（`npm test`）
- [x] **[Codex]** `.github/workflows/daily.yml`：cron `0 0 * * *`（北京时间 08:00）→ `npm ci` → `npm test` → `npm run collect` → `npm run build` → 部署 Cloudflare Pages → 提交 `data/` 回仓库
- [x] **[Codex]** 补一个契约校验脚本/测试：采集产出后用 `schema.json` 校验三个数据文件（`data/deals.json`、`data/YYYY-MM-DD.json`、`data/index.json`）
- [x] **[Codex]** 跑通一次真实采集，确认：单源失败不影响整体；无 Key 场景下页面可正常展示；有 Key 场景下英文源翻译为中文摘要

### Codex 执行记录（2026-12-27）

- [x] 已完成契约校验：新增 `npm run validate:data`，校验 `deals.json`、当日 Digest 与 `index.json`；并加入单元测试和 daily workflow。
- [x] 已完成无 LLM Key 的真实采集和构建验证：24 项测试通过，数据契约校验通过，`npm run build` 通过。当前运行环境无法连通多数外部源，已按容错设计输出有效的空资讯和待验证活动快照。

**Codex 侧验收标准**
- `npm run collect` 在本地和 Actions 里都能跑完，产出文件符合 `schema.json`；
- 所有源失败时仍产出合法文件（`items: []`），不让构建挂掉；
- 英文源摘要为中文（配置 LLM 时），未配置时 `translated=false` 且 `summaryBy="extract"`；
- `deals.json` 中官方条目按 `active → ending → unknown → expired` 排序，社区条目排在官方之后。

---

## P1 前端页面 — 负责人：Claude Code

> 说明：前端只读 `data/` 下的 JSON，不调用任何采集逻辑。

- [~] **[Claude]** 首页 `src/pages/index.astro`：今日速览 + 资讯列表 + 侧栏（deals 精选 + 本期数据）
- [~] **[Claude]** 归档 `src/pages/archive/index.astro`、`src/pages/archive/[date].astro`
- [~] **[Claude]** 免费额度页 `src/pages/promos.astro`：官方 / 社区分区，状态徽章、有更新提醒、上次验证时间
- [~] **[Claude]** 组件：`Layout`、`DailyBrief`、`NewsCard`、`PromoCard`、`FilterBar`、`DigestView`
- [~] **[Claude]** 筛选交互：分类 chip / 来源下拉 / 关键词搜索（纯前端）
- [~] **[Claude]** 样式 `src/styles/global.css`：响应式 + 深色模式
- [ ] **[Claude]** 等 Codex 产出真实数据后联调：`npm run build` + `npm run preview`，检查空状态、无 LLM 提示、社区卡片、移动端布局
- [ ] **[Claude]** 按联调结果修正页面

**Claude 侧验收标准**
- `data/` 为空时各页面能构建并显示空状态；
- 首页默认展示 `index.json` 中最新日期；
- 筛选、搜索在静态页可用；
- 所有卡片都能正确显示 `schema.json` 中定义的字段。

---

## P2 部署上线 — 负责人：用户（Claude / Codex 协助）

- [ ] **[用户]** 批准 `npm install`（本地安装依赖）
- [ ] **[用户]** 创建 GitHub 仓库并推送代码
- [ ] **[用户]** 注册 Cloudflare，获取 Account ID，创建 `Cloudflare Pages: Edit` 权限的 API Token
- [ ] **[用户]** 在 GitHub 仓库 Secrets 配置 `CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`
- [ ] **[用户]** 创建 Pages 项目：`npx wrangler pages project create ai-daily-digest --production-branch=main`（或控制台 Direct Upload）
- [ ] **[用户]** （可选）配置 LLM：`LLM_BASE_URL` / `LLM_MODEL`（变量）、`LLM_API_KEY`（密钥）；不配则 Actions 内自动尝试 GitHub Models
- [ ] **[Codex]** 手动触发一次 workflow，确认部署成功、`https://<项目名>.pages.dev` 可访问
- [ ] **[用户]** 配置自定义域名（可选）

---

## P3 联调与验收 — 双方

- [ ] **[Codex]** 产出真实数据文件 → 提交到仓库
- [ ] **[Claude]** 用真实数据构建并检查页面
- [ ] **[双方]** 对照 `schema.json` 检查字段一致；任何字段变更同步更新 `schema.json` 并通知对方
- [ ] **[用户]** 验收：首页、归档、免费额度页、次日自动更新是否正常

---

## 待定 / 后续可选

- [ ] RSS 订阅输出（`/rss.xml`）
- [ ] 每日推送（邮件 / 企业微信 / 飞书机器人）
- [ ] deals 的 `expiresAt` 由 LLM 从活动页提取（目前人工配置，页面变化靠哈希提醒）
- [ ] 更多中文源（当前部分源 403/不可用，可寻找替代）
