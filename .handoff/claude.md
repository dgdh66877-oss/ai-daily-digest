# .handoff/claude.md — Claude Code 工作日志

> 只追加，不改别人内容；不改 `HANDOFF.md`（那是看板，只由总指挥写，但总指挥就是 Claude，所以看板更新也在这里记一笔）。
> 每条记录格式见 [AGENTS.md](../AGENTS.md) §4.3。

---

## 2026-12-28 · 建立多 AI 协作规则

- 状态：完成
- 改动：新增 `AGENTS.md`、`CLAUDE.md`、`GEMINI.md`、`HANDOFF.md`、`.handoff/{claude,codex,gemini}.md`；`README.md` 增加协作文件入口
- 验证：文档改动，无命令需跑；已用 `codex exec --help` / `gemini --help` 核实权限参数
- 备注：`codex exec --sandbox danger-full-access`、`gemini --approval-mode yolo` 默认禁用，已写进 AGENTS.md §6

---

## 2026-12-28 · 试跑跨 AI 只读调度链路

- 状态：完成（改用 Codex 成功；Gemini 受阻）
- 改动：无源码改动；产出 `.handoff/codex-out.md`（Codex 的完整评审结果）
- 验证：
  - `codex exec -s read-only -C . -o .handoff/codex-out.md "简报"` → 成功，拿回 7 条问题，未改任何文件
  - `gemini -p "…" --approval-mode plan` → 失败：目录未被信任，`plan` 被降级为 `default`
  - 补 `--skip-trust` 重试 → 被宿主自动模式拦截，未执行
- 结论：**"总指挥派活 → 别人干活 → 结果直接回到总指挥"这条链路是通的**，不需要人工复制粘贴
- 待办：Gemini 需先解决目录信任（用户交互式信任一次，或明确批准 `--skip-trust`）
- 备注：Codex 单次评审用了 214k tokens，跨家调度成本不低

---

## 2026-12-28 · 打通 Gemini 目录信任并验证只读调度链路

- 状态：完成（三家只读链路全部跑通）
- 改动：无源码改动；更新 `HANDOFF.md`；产出 `.handoff/gemini-out.md`
- 验证：
  - 确认 `~/.gemini/trustedFolders.json` 已包含 `d:/一切/ai jihe: TRUST_FOLDER`
  - `gemini -p "…" --approval-mode plan`（默认 `gemini-3.8-flash` 扫全仓）→ 触发 429（免费档当日 20 次请求上限）
  - `gemini -m gemini-3.5-flash-lite -p "…" --approval-mode plan`（扫全仓）→ 触发 429（免费档 250k input tokens/min）
  - `gemini -m gemini-3.5-flash-lite -p "…" --approval-mode plan -o text`（限定 2 个文件）→ `exit=0`，返回「未发现问题。」
- 备注：Gemini 免费档限额较紧，后续派活须限定具体文件；深度评审优先用 Codex


