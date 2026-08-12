# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 常用命令

- `npm run dev` — Vite 开发服务器（含 HMR）；开发时需在 Chrome/Edge 的 `chrome://extensions` 开启开发者模式后加载 `dist/` 目录
- `npm run build` — 先 `typecheck` 再 `vite build`，产物输出到 `dist/`
- `npm run typecheck` — `tsc --noEmit`，纯类型检查（无构建产物）
- `npm run preview` — Vite 预览构建产物
- **未配置任何测试 / lint 脚本**（`package.json` 无 `test` / `lint`）；验证手段是 `typecheck` + 浏览器手动加载扩展

## 高层架构

PageLens 是 Manifest V3 浏览器扩展（Chrome / Edge），分三个运行上下文，由 `manifest.config.ts` 声明，三者通过 **Chrome Runtime Messaging** 通信；UI 不直接发起 AI 请求，一律经后台：

- **Side Panel**（React 18 应用，入口 `index.html` → `src/sidepanel/index.tsx`）—— 所有 UI
- **Background Service Worker**（`src/background/index.ts`）—— 消息路由、AI / 飞书 / Notion 调用、页面提取编排
- **Content Script**（`src/content/index.ts`）—— 注入网页，启发式提取正文

### 扩展新消息的标准流程

1. `src/shared/constants.ts` 的 `MSG_TYPES` 加常量
2. `src/shared/messages.ts` 加 interface 并并入 `ExtensionMessage` 联合类型
3. `src/background/message-router.ts` 的 `setupMessageRouter` switch 加 case + handler（异步 handler 必须 `return true` 保持通道，用 `sendResponse` 回传）
4. UI 侧用 `sendMessage()`（`shared/messages.ts`）发起

### 流式响应的回传机制

`CHAT_REQUEST` 在后台**立即返回** `{ status: 'streaming' }`，真正的流式块（`CHAT_STREAM_CHUNK` / `CHAT_STREAM_END` / `THINK_STREAM_*`）通过 `chrome.tabs.sendMessage(senderTabId, msg)` 异步推回发起方 tab。`sendToSender` helper（`message-router.ts`）有 tab 失活时回退到 `runtime.sendMessage` 的兜底。每会话的 `AbortController` 存在 `activeStreams: Map<number, AbortController>`，`CANCEL_STREAM` 据此中断。

### 数据层（`src/db/`）—— chrome.storage.local 的内存缓存模型

- 全部应用数据（modelConfigs / feishuConfigs / notionConfigs / conversations / messages / notes / nextId）是 `chrome.storage.local` 里**单个 JSON 对象**（key = `STORAGE_KEYS.DB_DATA = 'ai_summary_data'`），不是分键
- `database.ts` 启动时一次性加载到模块级 `cachedData`，所有读写经此内存对象，`saveDatabase()` 整体写回；`getNextId()` 维护自增主键
- 各实体走 `db/repositories/*.repo.ts`；新增字段须在 `initDatabase()` 加迁移（兼容旧数据）—— 见现有 `message_id` / `notion_page_*` / `full_url` 迁移示例
- 会话有 TTL：超过 `CONVERSATION_TTL_MS`（24h）的会话及消息在启动时自动清理，但 `notes` 是独立副本不受影响

### Service Worker 不能用 DB 层的约束（关键陷阱）

Background 不能直接 import repositories（Service Worker 环境受限），所以模型配置由 Side Panel 写入 `chrome.storage.local['ai_summary_model_<id>']`，后台 `handleChatRequest` 反查此 key；图片 dataUrl 经 `chrome.storage.session` 临时传递（`attachmentStorageKey`，取完即删以释放配额）。新功能若需后台读取持久配置，沿用这套 storage 桥接而非直接调 DB。

### AI Client（`src/background/ai-client.ts`，OpenAI 兼容）

- `streamChatCompletion` 用原生 fetch + ReadableStream 解析 SSE；`fullUrl: true` 时直接用 baseUrl，否则拼接 `/chat/completions`
- **思考模式**（`message-router.ts` 的 `executeThinkingChat`）：1–N 轮 `streamThinkingRound` 推理，每轮把上轮思考作为 system 上下文累积，最后再 `streamChatCompletion` 出最终答案；`buildThinkMessages` / `buildSummaryMessages` 构造提示
- **长内容降级**（`summarizeLongContent`，结构感知）：当命中上下文超长错误（`isContextLengthError`）且未重试过，对 `<page_content>`（正文，段落边界分块累积摘要）和 `<comments>`（评论，按 `[N]` 条目分组、不劈单条）分别摘要，metadata 永不摘要；每会话最多重试一次。空摘要用原始片段兜底（绝不用空串替换）

### 集成客户端

- `feishu-client.ts` —— 飞书 docx，Mermaid 图表自动渲染为图片上传
- `notion-client.ts` —— 双向：同步笔记 + 读取 Notion 页面作为对话上下文

均受 `message-router.ts` 的 `handle*` 编排。

## 工程约定

- 路径别名 `@` → `src`（`vite.config.ts` + TS paths）；import 一律用 `@/...`
- 状态管理用 **Zustand**（`src/sidepanel/stores/`），UI 数据获取用自定义 Hooks（`src/sidepanel/hooks/`），不直接在组件里调 chrome API
- 样式 Tailwind 3，i18n 中英双语（`src/sidepanel/i18n/zh.ts` / `en.ts`，新增文案两份都要改）
- 与用户交流、代码注释均使用中文（与现有提交风格一致）
