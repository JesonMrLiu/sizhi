import { MSG_TYPES } from './constants';
import type { SidePanelActionKey } from './constants';
import type { PageContent, ChatMessageInput, CreateModelConfig, ThinkMode } from './types';

// ===================== Message Type Definitions =====================
export interface ExtractPageMessage {
  type: typeof MSG_TYPES.EXTRACT_PAGE;
}

export interface ExtractPageResultMessage {
  type: typeof MSG_TYPES.EXTRACT_PAGE_RESULT;
  data: PageContent | null;
  error?: string;
}

export interface ChatRequestMessage {
  type: typeof MSG_TYPES.CHAT_REQUEST;
  conversationId: number;
  modelConfigId: number;
  messages: ChatMessageInput[];
  attachmentStorageKey?: string;
  thinkMode?: ThinkMode;
  thinkRounds?: number;
}

export interface ChatStreamChunkMessage {
  type: typeof MSG_TYPES.CHAT_STREAM_CHUNK;
  conversationId: number;
  content: string;
}

export interface ChatStreamEndMessage {
  type: typeof MSG_TYPES.CHAT_STREAM_END;
  conversationId: number;
  fullContent: string;
}

export interface ChatStreamErrorMessage {
  type: typeof MSG_TYPES.CHAT_STREAM_ERROR;
  conversationId: number;
  error: string;
}

export interface ThinkStreamChunkMessage {
  type: 'THINK_STREAM_CHUNK';
  conversationId: number;
  round: number;
  content: string;
}

export interface ThinkStreamStartMessage {
  type: 'THINK_STREAM_START';
  conversationId: number;
  totalRounds: number;
}

export interface ThinkStreamRoundEndMessage {
  type: 'THINK_STREAM_ROUND_END';
  conversationId: number;
  round: number;
  fullContent: string;
}

export interface CancelStreamMessage {
  type: typeof MSG_TYPES.CANCEL_STREAM;
  conversationId: number;
}

export interface TestAiConnectionMessage {
  type: typeof MSG_TYPES.TEST_AI_CONNECTION;
  modelConfig: Omit<CreateModelConfig, 'name'>;
}

export interface TestAiResultMessage {
  type: typeof MSG_TYPES.TEST_AI_RESULT;
  success: boolean;
  error?: string;
}

export interface TestFeishuConnectionMessage {
  type: typeof MSG_TYPES.TEST_FEISHU_CONNECTION;
  appId: string;
  appSecret: string;
}

export interface TestFeishuResultMessage {
  type: typeof MSG_TYPES.TEST_FEISHU_RESULT;
  success: boolean;
  error?: string;
}

export interface ExportToFeishuMessage {
  type: typeof MSG_TYPES.EXPORT_TO_FEISHU;
  noteId: number;
  title: string;
  content: string;
  mermaidImages?: Array<{ base64: string; width: number; height: number } | null>;
  feishuConfig?: {
    appId: string;
    appSecret: string;
    folderToken?: string;
  };
}

export interface ExportToFeishuResultMessage {
  type: typeof MSG_TYPES.EXPORT_TO_FEISHU_RESULT;
  success: boolean;
  docUrl?: string;
  docId?: string;
  error?: string;
  skippedCount?: number;
}

export interface CheckFeishuDocMessage {
  type: typeof MSG_TYPES.CHECK_FEISHU_DOC;
  docId: string;
  feishuConfig: {
    appId: string;
    appSecret: string;
  };
}

export interface CheckFeishuDocResultMessage {
  type: typeof MSG_TYPES.CHECK_FEISHU_DOC_RESULT;
  exists: boolean;
  deleted?: boolean;
  error?: string;
}

export interface TestNotionConnectionMessage {
  type: typeof MSG_TYPES.TEST_NOTION_CONNECTION;
  token: string;
  parentPageId?: string;
}

export interface TestNotionResultMessage {
  type: typeof MSG_TYPES.TEST_NOTION_RESULT;
  success: boolean;
  error?: string;
}

export interface SyncToNotionMessage {
  type: typeof MSG_TYPES.SYNC_TO_NOTION;
  noteId: number;
  title: string;
  content: string;
  /** 已同步过的 Notion 页面 id；为空表示首次同步（创建新页面） */
  notionPageId?: string;
  notionConfig: {
    token: string;
    parentPageId?: string;
  };
}

export interface SyncToNotionResultMessage {
  type: typeof MSG_TYPES.SYNC_TO_NOTION_RESULT;
  success: boolean;
  pageId?: string;
  pageUrl?: string;
  /** created = 新建页面；updated = 更新已有页面 */
  mode?: 'created' | 'updated';
  error?: string;
}

export interface NotionListPagesMessage {
  type: typeof MSG_TYPES.NOTION_LIST_PAGES;
  token: string;
  parentPageId: string;
  query?: string;
}

export interface NotionListPagesResultMessage {
  type: typeof MSG_TYPES.NOTION_LIST_PAGES_RESULT;
  success: boolean;
  pages?: Array<{ id: string; title: string; url: string }>;
  error?: string;
}

export interface NotionReadPageMessage {
  type: typeof MSG_TYPES.NOTION_READ_PAGE;
  token: string;
  pageId: string;
}

export interface NotionReadPageResultMessage {
  type: typeof MSG_TYPES.NOTION_READ_PAGE_RESULT;
  success: boolean;
  title?: string;
  url?: string;
  markdown?: string;
  error?: string;
}

export interface GenerateTitleMessage {
  type: typeof MSG_TYPES.GENERATE_TITLE;
  content: string;
  modelConfig: {
    baseUrl: string;
    apiKey: string;
    model: string;
  };
}

export interface GenerateTitleResultMessage {
  type: typeof MSG_TYPES.GENERATE_TITLE_RESULT;
  success: boolean;
  title?: string;
  error?: string;
}

export interface GetActiveTabMessage {
  type: typeof MSG_TYPES.GET_ACTIVE_TAB;
}

export interface GetActiveTabResultMessage {
  type: typeof MSG_TYPES.GET_ACTIVE_TAB_RESULT;
  tabId: number;
  url: string;
  title: string;
}

export interface ExtractContentScriptMessage {
  type: typeof MSG_TYPES.EXTRACT;
}

export interface ExtractContentScriptResultMessage {
  type: typeof MSG_TYPES.EXTRACT_RESULT;
  data: PageContent | null;
  error?: string;
}

export interface ChunkedSummaryStartMessage {
  type: typeof MSG_TYPES.CHUNKED_SUMMARY_START;
  conversationId: number;
  totalChunks: number;
}

export interface ChunkedSummaryProgressMessage {
  type: typeof MSG_TYPES.CHUNKED_SUMMARY_PROGRESS;
  conversationId: number;
  currentChunk: number;
  totalChunks: number;
}

export interface ChunkedSummaryEndMessage {
  type: typeof MSG_TYPES.CHUNKED_SUMMARY_END;
  conversationId: number;
}

// ===================== In-Page Floating UI =====================
/** content → background：请求打开侧边栏并执行动作（需用户手势场景由 Chrome 版本决定是否生效） */
export interface OpenSidePanelActionMessage {
  type: typeof MSG_TYPES.OPEN_SIDEPANEL_ACTION;
  action: SidePanelActionKey;
  /** action = 'chat-with' 时携带要自动发送的文本（浮窗「送入侧边栏」） */
  text?: string;
}

/** background → sidepanel：让侧边栏自动执行动作 */
export interface SidePanelRunActionMessage {
  type: typeof MSG_TYPES.SIDEPANEL_RUN_ACTION;
  action: SidePanelActionKey;
  text?: string;
  /** 触发来源页信息（供整页快捷操作时参考） */
  sourceUrl?: string;
  sourceTitle?: string;
}

/** background → content：右键菜单触发页内浮窗 */
export interface ContextMenuTriggerMessage {
  type: typeof MSG_TYPES.CONTEXT_MENU_TRIGGER;
  action: 'summarize' | 'translate';
}

// ===================== 侧边栏存活检测 =====================
export interface SidePanelHeartbeatMessage {
  type: typeof MSG_TYPES.SIDEPANEL_HEARTBEAT;
}

export interface SidePanelClosedMessage {
  type: typeof MSG_TYPES.SIDEPANEL_CLOSED;
}

export interface IsSidePanelAliveMessage {
  type: typeof MSG_TYPES.IS_SIDEPANEL_ALIVE;
}

export interface IsSidePanelAliveResultMessage {
  type: typeof MSG_TYPES.IS_SIDEPANEL_ALIVE;
  alive: boolean;
}

/** background → content：通知悬浮球隐藏/显示 */
export interface SidePanelVisibilityMessage {
  type: typeof MSG_TYPES.SIDEPANEL_VISIBILITY;
  visible: boolean;
}

export type ExtensionMessage =
  | ExtractPageMessage
  | ExtractPageResultMessage
  | ChatRequestMessage
  | ChatStreamChunkMessage
  | ChatStreamEndMessage
  | ChatStreamErrorMessage
  | ThinkStreamStartMessage
  | ThinkStreamChunkMessage
  | ThinkStreamRoundEndMessage
  | CancelStreamMessage
  | TestAiConnectionMessage
  | TestAiResultMessage
  | TestFeishuConnectionMessage
  | TestFeishuResultMessage
  | ExportToFeishuMessage
  | ExportToFeishuResultMessage
  | CheckFeishuDocMessage
  | CheckFeishuDocResultMessage
  | TestNotionConnectionMessage
  | TestNotionResultMessage
  | SyncToNotionMessage
  | SyncToNotionResultMessage
  | NotionListPagesMessage
  | NotionListPagesResultMessage
  | NotionReadPageMessage
  | NotionReadPageResultMessage
  | GenerateTitleMessage
  | GenerateTitleResultMessage
  | GetActiveTabMessage
  | GetActiveTabResultMessage
  | ExtractContentScriptMessage
  | ExtractContentScriptResultMessage
  | ChunkedSummaryStartMessage
  | ChunkedSummaryProgressMessage
  | ChunkedSummaryEndMessage
  | OpenSidePanelActionMessage
  | SidePanelRunActionMessage
  | ContextMenuTriggerMessage
  | SidePanelHeartbeatMessage
  | SidePanelClosedMessage
  | IsSidePanelAliveMessage
  | IsSidePanelAliveResultMessage
  | SidePanelVisibilityMessage;

// ===================== Message Helpers =====================
export function sendMessage<T = unknown>(message: ExtensionMessage): Promise<T> {
  return chrome.runtime.sendMessage(message);
}

export function sendTabMessage<T = unknown>(tabId: number, message: ExtensionMessage): Promise<T> {
  return chrome.tabs.sendMessage(tabId, message);
}

export function onMessage(
  handler: (message: ExtensionMessage, sender: chrome.runtime.MessageSender) => Promise<ExtensionMessage | undefined>,
): void {
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    handler(message as ExtensionMessage, sender)
      .then(sendResponse)
      .catch((err) => {
        console.error('Message handler error:', err);
        sendResponse({ error: err.message } as ExtensionMessage);
      });
    return true; // Keep the message channel open for async response
  });
}
