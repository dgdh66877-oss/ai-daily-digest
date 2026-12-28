# AGENTS.md — 多 AI 协作规则

> **所有 agent 开工前必须读完本文件。**
> Codex 自动读本文件；Claude Code 通过 `CLAUDE.md`、Gemini CLI 通过 `GEMINI.md` 被指向本文件。
> **本文件是唯一真相源**：要改协作规则，只改这里，不要去改另外两个入口文件。

---

## 1. 项目是什么（最小背景）

被派活的 agent 看不到总指挥与用户的对话，所以背景必须写在这里，不要指望"如上所述"。

| 项 | 内容 |
|---|---|
| 项目 | AI 每日速览 —— 每天自动汇总 AI 资讯与免费额度活动的中文静态网页 |
| 运行时 | Node.js 24（原生可直接运行 `.ts`，不需要 tsx） |
| 前端 | Astro 5，静态输出，构建时直接读 `data/*.json` |
| 流水线 | GitHub Actions 每天 08:00（北京时间）采集 → 测试 → 构建 → 部署 GitHub Pages |
| 数据契约 | `schema.json` —— 定义 `data/deals.json`、`data/YYYY-MM-DD.json`、`data/index.json` |
| 更多背景 | `README.md`（怎么跑）、`PLAN.md`（方案）、`TODO.md`（任务清单） |

**常用命令**

```bash
npm run collect        # 采集数据 → 写 data/
npm test               # 单元测试（24 项）
npm run validate:data  # 用 schema.json 校验数据文件
npm run build          # 构建静态站 → dist/
npm run preview        # 本地预览
```

**目录速查**

```
config/     数据源清单（sources.yaml / promos.yaml）
scripts/    采集脚本（sources/ 各源抓取器，lib/ 核心逻辑）
data/       采集产出（唯一的前后端接口）
src/        前端页面与组件（只读 data/）
tests/      单元测试
.handoff/   各 agent 的工作日志（只追加）
```

---

## 2. 角色与目录归属

**原则：写权限不重叠，读权限全开放。**

| 角色 | 只能写这些 | 典型任务 |
|---|---|---|
| **Claude Code**（总指挥） | `src/`、`public/`、`astro.config.mjs`、`package.json`、`tsconfig.json`、根目录 `*.md` | 前端页面、样式、文档、拆解与调度任务 |
| **Codex** | `scripts/`、`config/`、`.github/`、`data/` | 采集脚本、定时任务、数据产出 |
| **Gemini** | `tests/`、`docs/` | 补测试、独立评审、写文档 |

**特殊约定**

- `schema.json` 是**共享契约**。任何一方要改数据字段，必须先在本文件第 4 节登记，并在回报中明确写出改动，不能悄悄改。
- `data/` 只由 Codex 的采集脚本写。其它 agent 只读。
- `.handoff/<自己的角色>.md` 各自只写自己那份，永不碰别人的。
- 谁是总指挥由用户决定，**默认 Claude Code**。总指挥的目录同时也是它的直辖领地。

---

## 3. 铁律

违反以下任一条，任务即判定失败，需回滚重做。

1. **不写别人的目录。** 需要改动别人领地里的文件，写进回报的"下一步"，交给总指挥去派。
2. **不调用其他 AI。** 被派活的 agent 不得再执行 `claude` / `codex` / `gemini` 命令——这会形成 A 叫 B、B 叫 A 的死循环。
3. **`HANDOFF.md` 只有总指挥能写。** 其他 agent 一律只读。
4. **只追加自己的日志**（`.handoff/<自己>.md`），不改别人已有的内容。
5. **写任务开工前，git 工作区必须是干净的。** 不干净就停下来报告，不要动手。这是唯一的安全网——任何 agent 写坏了都能靠 git 回到干净状态。
6. **不编造。** 跑不了的测试就说跑不了，不要写"应该能过"；没验证的部分要明确标出来。
7. **不提交密钥。** `.env` 不进仓库，密钥只走 GitHub Secrets。
8. **不做无关节外改动。** 顺手重构、顺手改格式、顺手升级依赖——都不要。

---

## 4. 交接协议

### 4.1 任务简报模板（总指挥派活时必须用）

被派活的 agent 没有对话历史，**简报里偷懒，回来就是跑偏**。

```
【任务】一句话说清目标
【背景】为什么要做；相关上下文直接写出来，不要写"如上所述"
【范围】只允许改哪些文件/目录
【验收】怎样算做完，附可执行的检查命令
【禁止】明确不许做什么（如：不许改 schema、不许动 data/）
【回报】完成后按 AGENTS.md §4.2 格式输出
```

### 4.2 完成回报格式

```
状态：完成 / 部分完成 / 阻塞
改动：文件列表 + 每个文件一句话说明
验证：实际执行的命令 + 真实输出摘要（贴关键行，不要总结成"已通过"）
风险：没验证到的部分、已知问题、需要别人跟进的点
下一步：建议谁来做什么
```

### 4.3 日志追加

任务结束后，向 `.handoff/<自己的角色>.md` **追加**一条记录：

```markdown
## YYYY-MM-DD HH:mm · 任务标题
- 状态：完成 / 部分完成 / 阻塞
- 改动：`path/a.ts`（做了什么）
- 验证：`npm test` → 24 passed
- 备注：遗留问题 / 需要谁跟进
```

---

## 5. 冲突处理（三级防御）

按成本从低到高，逐级升级：

| 级别 | 手段 | 什么时候用 |
|---|---|---|
| **一** | 按目录分工（§2 的表） | 默认。90% 的冲突靠这个就没有了 |
| **二** | 串行派活：总指挥一次只派**一个写任务**，验收完再派下一个；其余 agent 此时只读 | 两个任务确实会碰相邻代码时 |
| **三** | git worktree / 独立分支隔离，最后合并 | 需要真正并行改相近区域时 |

补充：总指挥在 `HANDOFF.md` 的"占用登记"里写明"谁在改什么"，派活前先看一眼。

---

## 6. 调用方式与权限档位

以下参数已用 `--help` 核实。

### Codex

```bash
# 只读评审（安全，默认用这个）
codex exec -s read-only -C . "任务简报"

# 允许改工作区文件（写任务）
codex exec -s workspace-write -C . "任务简报"

# 把最终回复直接落到文件，便于总指挥读取
codex exec -s workspace-write -C . -o .handoff/codex-out.md "任务简报"
```

`-s/--sandbox` 可选值：`read-only`、`workspace-write`、`danger-full-access`。

### Gemini

```bash
# 只读评审（plan 模式，只读不写）
gemini -p "任务简报" --approval-mode plan -o text

# 只读评审 + 结构化输出
gemini -p "任务简报" --approval-mode plan -o json

# 允许自动应用编辑（写任务）
gemini -p "任务简报" --approval-mode auto_edit -o text
```

`--approval-mode` 可选值：`default`、`auto_edit`、`yolo`、`plan`。

### 禁止使用的档位

除非用户**明确要求**、且当前 git 已提交、且任务局限在项目目录内，否则一律不用：

- `codex exec --sandbox danger-full-access`
- `codex exec --dangerously-bypass-approvals-and-sandbox`
- `gemini --approval-mode yolo`（含 `-y`）

这些参数的字面含义就是关掉全部安全护栏，让模型在无人看管的目录里自由执行命令。

---

## 7. 改完必跑的回归检查

| 改了什么 | 必须跑 |
|---|---|
| `scripts/`、`config/` | `npm test` + `npm run validate:data` |
| `src/`、`src/styles/` | `npm run build` |
| `tests/` | `npm test` |
| `schema.json` | `npm run validate:data` + `npm run build` |
| 纯文档（`*.md`） | 无需命令 |

跑不动（环境缺依赖等）就如实写进回报的"风险"，不要跳过当成通过。

---

## 8. 已知限制

- **对话框不共享。** 三家产品之间没有互通聊天记录的机制，也不存在"自动同步上下文"。共享靠的是本文件 + `HANDOFF.md` + git 工作区。
- **权限会打断自动化。** 宿主的审批机制可能拦截某些命令并等人确认，所以"全程无人值守"不成立。
- **看板会腐烂。** `HANDOFF.md` 不更新就没有可信度，靠 §4.3 的强制动作维持。
- **额度各自计费。** 每个 agent 消耗各自的配额，并行派活会成倍放大消耗。
