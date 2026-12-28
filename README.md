# AI 每日速览

每天自动汇总 **AI 资讯** 和 **免费薅 token / 免费额度活动** 的中文静态网页。

- 资讯：中英文多源采集 → 去重合并 → LLM 翻译 + 中文摘要 + 分类 → 生成"今日速览"
- 免费额度：官方活动页每天抓取监控（页面变化自动标"有更新"）+ 社区汇总源
- 全静态站：数据存仓库 JSON，无数据库、无后端，GitHub Actions 每天定时跑

## 协作约定

本项目由多个 AI 协作开发，通过共享文件与 `data/*.json` 解耦（各家对话框互不相通，不要指望自动同步聊天记录）：

- [`AGENTS.md`](./AGENTS.md) — **协作规则（唯一真相源）**：分工、目录归属、交接格式、权限档位、铁律
- [`HANDOFF.md`](./HANDOFF.md) — 任务看板：当前任务、占用登记、最近完成（只有总指挥能写）
- [`.handoff/`](./.handoff/) — 各 agent 的追加式工作日志
- [`PLAN.md`](./PLAN.md) — 整体方案、技术栈、页面结构
- [`TODO.md`](./TODO.md) — 任务清单（谁做什么）
- [`schema.json`](./schema.json) — 数据格式契约（`data/deals.json`、`data/YYYY-MM-DD.json`、`data/index.json`）

入口文件：Codex 自动读 `AGENTS.md`；Claude Code 读 [`CLAUDE.md`](./CLAUDE.md)；Gemini CLI 读 [`GEMINI.md`](./GEMINI.md)。后两者只指向 `AGENTS.md`，改规则只改 `AGENTS.md`。

## 快速开始（本地）

```bash
npm install
npm run collect     # 采集今天的数据 → data/YYYY-MM-DD.json
npm run build       # 构建静态站 → dist/
npm run preview     # 本地预览 http://localhost:4321
npm test            # 单元测试
```

> 不配置任何 API Key 也能跑：英文源保留原文、摘要为原文截取（页面会有提示）。
> 配置 LLM 后自动翻译成中文摘要。

## 配置 LLM 摘要（可选）

任何 **OpenAI 兼容** 接口都可以，在 GitHub 仓库 `Settings → Secrets and variables → Actions` 里配置：

| 变量 | 说明 | 示例 |
|---|---|---|
| `LLM_BASE_URL`（变量） | 接口地址 | `https://api.deepseek.com/v1` |
| `LLM_API_KEY`（密钥） | API Key | — |
| `LLM_MODEL`（变量） | 模型名 | `deepseek-chat` |

可用平台示例（任选其一，以各平台文档为准）：

| 平台 | BASE_URL | 备注 |
|---|---|---|
| GitHub Models | 无需配置 | Actions 里自动用 `GITHUB_TOKEN` 调免费额度 |
| DeepSeek | `https://api.deepseek.com/v1` | 便宜，中文好 |
| 智谱 BigModel | `https://open.bigmodel.cn/api/paas/v4` | 有免费模型可用 |
| 硅基流动 | `https://api.siliconflow.cn/v1` | 新用户有赠送额度，部分模型免费 |
| Gemini | `https://generativelanguage.googleapis.com/v1beta/openai` | 免费层有额度 |

> 调用失败会自动降级为原文摘要，不会让流水线中断。

## 部署到 Cloudflare Pages（免费）

1. 把项目推到 GitHub 仓库。
2. 注册/登录 [Cloudflare](https://dash.cloudflare.com/)，在 **Workers & Pages** 页面右侧找到 **Account ID**。
3. 创建 API Token：右上角头像 → **My Profile → API Tokens → Create Token** → 选 **Cloudflare Pages: Edit** 模板。
4. 在 GitHub 仓库 `Settings → Secrets and variables → Actions` 添加：
   - `CLOUDFLARE_API_TOKEN`（密钥）
   - `CLOUDFLARE_ACCOUNT_ID`（密钥）
   - 可选变量 `CF_PAGES_PROJECT`，默认项目名 `ai-daily-digest`
5. 首次部署前先创建 Pages 项目（二选一）：
   - 本地执行：`npx wrangler pages project create ai-daily-digest --production-branch=main`
   - 或在 Cloudflare 控制台 Workers & Pages → Create → Pages → **Direct Upload** 手动创建一个同名项目
6. 在 GitHub 仓库 **Actions** 页面手动点一次 **Run workflow** 验证；之后每天北京时间 08:00 自动运行。

完成后网址是 `https://<项目名>.pages.dev`。想用自定义域名可在 Cloudflare Pages 项目里绑定。

## 目录结构

```
config/sources.yaml      资讯源清单（加源/删源只改这里）
config/promos.yaml       免费额度活动清单（官方 + 社区源）
scripts/collect.ts       采集主流程
scripts/sources/         rss / hackernews / arxiv / anthropic 各源抓取器
scripts/lib/             去重、LLM 摘要、活动检测等核心逻辑
data/                    每日数据（YYYY-MM-DD.json）、归档索引、活动状态
src/pages/               index 首页 / archive 归档 / promos 免费额度页
src/components/          页面组件
tests/                   单元测试
.github/workflows/       每日定时采集 + 部署
```

## 数据说明

- 资讯只保留最近 `lookback_hours`（默认 36 小时）内发布的内容，`max_items`（默认 60 条）封顶。
- 同一事件被多家报道时自动合并，卡片下方显示"另有 N 家报道"。
- 免费额度条目的「上次验证」时间是最后一次成功抓取该页面的时间；抓取失败显示"待确认"。
- 所有摘要都附原文链接；活动信息以官方页面为准。
