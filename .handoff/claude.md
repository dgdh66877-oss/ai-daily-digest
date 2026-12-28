# .handoff/claude.md — Claude Code 工作日志

> 只追加，不改别人内容；不改 `HANDOFF.md`（那是看板，只由总指挥写，但总指挥就是 Claude，所以看板更新也在这里记一笔）。
> 每条记录格式见 [AGENTS.md](../AGENTS.md) §4.3。

---

## 2026-12-28 · 建立多 AI 协作规则

- 状态：完成
- 改动：新增 `AGENTS.md`、`CLAUDE.md`、`GEMINI.md`、`HANDOFF.md`、`.handoff/{claude,codex,gemini}.md`；`README.md` 增加协作文件入口
- 验证：文档改动，无命令需跑；已用 `codex exec --help` / `gemini --help` 核实权限参数
- 备注：`codex exec --sandbox danger-full-access`、`gemini --approval-mode yolo` 默认禁用，已写进 AGENTS.md §6
