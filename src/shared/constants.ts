// ===================== Think Mode =====================
export const THINK_MODES = {
  none: { label: '直接回答', rounds: 0 },
  normal: { label: '一般思考', rounds: 1 },
  deep: { label: '深度思考', rounds: 3 },
} as const;

export const MAX_THINK_ROUNDS = 5;
export const DEFAULT_NORMAL_ROUNDS = 1;
export const DEFAULT_DEEP_ROUNDS = 3;

// ===================== Message Types =====================
export const MSG_TYPES = {
  // Page extraction
  EXTRACT_PAGE: 'EXTRACT_PAGE',
  EXTRACT_PAGE_RESULT: 'EXTRACT_PAGE_RESULT',

  // Chat
  CHAT_REQUEST: 'CHAT_REQUEST',
  CHAT_STREAM_CHUNK: 'CHAT_STREAM_CHUNK',
  CHAT_STREAM_END: 'CHAT_STREAM_END',
  CHAT_STREAM_ERROR: 'CHAT_STREAM_ERROR',
  THINK_STREAM_START: 'THINK_STREAM_START',
  CANCEL_STREAM: 'CANCEL_STREAM',

  // Connection testing
  TEST_AI_CONNECTION: 'TEST_AI_CONNECTION',
  TEST_AI_RESULT: 'TEST_AI_RESULT',
  TEST_FEISHU_CONNECTION: 'TEST_FEISHU_CONNECTION',
  TEST_FEISHU_RESULT: 'TEST_FEISHU_RESULT',
  TEST_NOTION_CONNECTION: 'TEST_NOTION_CONNECTION',
  TEST_NOTION_RESULT: 'TEST_NOTION_RESULT',

  // Feishu export
  EXPORT_TO_FEISHU: 'EXPORT_TO_FEISHU',
  EXPORT_TO_FEISHU_RESULT: 'EXPORT_TO_FEISHU_RESULT',

  // Notion sync
  SYNC_TO_NOTION: 'SYNC_TO_NOTION',
  SYNC_TO_NOTION_RESULT: 'SYNC_TO_NOTION_RESULT',

  // Notion read (chat context)
  NOTION_LIST_PAGES: 'NOTION_LIST_PAGES',
  NOTION_LIST_PAGES_RESULT: 'NOTION_LIST_PAGES_RESULT',
  NOTION_READ_PAGE: 'NOTION_READ_PAGE',
  NOTION_READ_PAGE_RESULT: 'NOTION_READ_PAGE_RESULT',

  // Feishu doc existence check (verify a saved cloud doc still exists)
  CHECK_FEISHU_DOC: 'CHECK_FEISHU_DOC',
  CHECK_FEISHU_DOC_RESULT: 'CHECK_FEISHU_DOC_RESULT',

  // AI title generation
  GENERATE_TITLE: 'GENERATE_TITLE',
  GENERATE_TITLE_RESULT: 'GENERATE_TITLE_RESULT',

  // Tab info
  GET_ACTIVE_TAB: 'GET_ACTIVE_TAB',
  GET_ACTIVE_TAB_RESULT: 'GET_ACTIVE_TAB_RESULT',

  // Content script extraction
  EXTRACT: 'EXTRACT',
  EXTRACT_RESULT: 'EXTRACT_RESULT',

  // Chunked summary for long content
  CHUNKED_SUMMARY_START: 'CHUNKED_SUMMARY_START',
  CHUNKED_SUMMARY_PROGRESS: 'CHUNKED_SUMMARY_PROGRESS',
  CHUNKED_SUMMARY_END: 'CHUNKED_SUMMARY_END',

  // In-page floating UI (悬浮球 / 划词浮窗)
  /** content → background：打开侧边栏并让侧边栏执行动作（总结/翻译/设置/纯打开） */
  OPEN_SIDEPANEL_ACTION: 'OPEN_SIDEPANEL_ACTION',
  /** background → sidepanel：让侧边栏自动执行动作 */
  SIDEPANEL_RUN_ACTION: 'SIDEPANEL_RUN_ACTION',
  /** background → content：右键菜单触发页内浮窗 */
  CONTEXT_MENU_TRIGGER: 'CONTEXT_MENU_TRIGGER',

  // 侧边栏存活检测（悬浮球随侧边栏开关隐藏/显示）
  /** sidepanel → background：存活心跳（定时发送） */
  SIDEPANEL_HEARTBEAT: 'SIDEPANEL_HEARTBEAT',
  /** sidepanel → background：面板即将关闭 */
  SIDEPANEL_CLOSED: 'SIDEPANEL_CLOSED',
  /** content → background：询问侧边栏是否存活 */
  IS_SIDEPANEL_ALIVE: 'IS_SIDEPANEL_ALIVE',
  /** background → content：通知悬浮球隐藏/显示 */
  SIDEPANEL_VISIBILITY: 'SIDEPANEL_VISIBILITY',
} as const;

// ===================== In-Page Floating UI =====================
/**
 * 侧边栏可被远程触发的动作 key：
 * - summarize / translate-zh / translate-en：与 QuickActionKey 对齐，自动发起整页快捷操作
 * - settings：打开侧边栏并跳到设置页
 * - none：仅打开侧边栏
 * - chat-with：打开侧边栏并自动发送 text 字段内容（浮窗「送入侧边栏继续追问」）
 */
export type SidePanelActionKey =
  | 'summarize'
  | 'translate-zh'
  | 'translate-en'
  | 'settings'
  | 'none'
  | 'chat-with';

/** 划词总结的提示词（页内浮窗用，独立于整页 QUICK_PROMPTS） */
export const SELECTION_SUMMARIZE_PROMPT =
  '请总结以下选中的内容，提炼核心要点，简明扼要：\n\n<selection>\n{TEXT}\n</selection>';

/** 划词翻译提示词（译为中文） */
export const SELECTION_TRANSLATE_ZH_PROMPT =
  '请将以下选中的内容翻译为中文，保持原意与术语准确，仅输出译文：\n\n<selection>\n{TEXT}\n</selection>';

/** 划词翻译提示词（译为英文） */
export const SELECTION_TRANSLATE_EN_PROMPT =
  'Please translate the following selected text into English, preserving the original meaning and terminology. Output only the translation:\n\n<selection>\n{TEXT}\n</selection>';

/** 选区中文字符占比超过此值判定为中文，翻译方向为 → 英文 */
export const CJK_RATIO_THRESHOLD = 0.3;

/** 划词工具条触发的最小选区长度（字符） */
export const SELECTION_MIN_LENGTH = 2;

// ===================== Defaults =====================
export const DEFAULT_MAX_TOKENS = 4096;
export const DEFAULT_TEMPERATURE = 0.7;

// ===================== Long Content Processing =====================
/** 长内容处理阈值 - 超过此长度触发分块摘要 */
export const CHUNK_THRESHOLD = 50000;
/** 每个分块的目标大小 */
export const CHUNK_SIZE = 8000;
/** 分块之间的重叠字符数，避免边界丢失 */
export const CHUNK_OVERLAP = 200;
/** 页面内容绝对上限（字符数），超过此值截断 */
export const MAX_PAGE_CONTENT_ABSOLUTE = 200000;

// ===================== Prompt Templates =====================
/**
 * 快捷功能（总结 / 英→中 / 中→英）的用户提示词默认值。
 * key 与 QuickActions 的 action key 对齐，可在「设置 → 通用」中由用户覆盖。
 */
export const DEFAULT_QUICK_PROMPTS = {
  summarize: '请总结当前页面内容，包含核心摘要和关键要点。',
  'translate-zh': '请将当前页面的内容翻译为中文，保持原有格式。',
  'translate-en': 'Please translate the current page content to English, preserving the original formatting.',
} as const;

export type QuickActionKey = keyof typeof DEFAULT_QUICK_PROMPTS;

// ===================== Storage Keys =====================
export const STORAGE_KEYS = {
  DB_DATA: 'ai_summary_data',
  DB_VERSION: 'ai_summary_db_version',
  SETTINGS_LANGUAGE: 'ai_summary_language',
  SETTINGS_THEME: 'ai_summary_theme',
  THINK_NORMAL_ROUNDS: 'ai_summary_think_normal_rounds',
  THINK_DEEP_ROUNDS: 'ai_summary_think_deep_rounds',
  QUICK_PROMPTS: 'ai_summary_quick_prompts',

  // 页内悬浮球 / 划词浮窗
  /** '1' = 显示悬浮球（默认），'0' = 隐藏 */
  FLOATING_BALL_ENABLED: 'ai_summary_floating_ball_enabled',
  /** 悬浮球位置 { xRatio, yRatio }，相对视口的比例坐标 */
  FLOATING_BALL_POS: 'ai_summary_floating_ball_pos',
  /** '1' = 启用划词工具条（默认），'0' = 禁用 */
  SELECTION_TOOLBAR_ENABLED: 'ai_summary_selection_toolbar_enabled',
  /** 浮窗/快捷操作默认使用的模型配置 id；缺省时后台按兜底规则选择 */
  LAST_MODEL_ID: 'ai_summary_last_model_id',
  /**
   * 模型配置桥接存储：sidepanel 把全部模型配置（驼峰字段）同步到此 key，
   * 供后台（Service Worker 无法访问 sql.js DB）为浮窗/快捷请求选择模型。
   */
  MODELS_BRIDGE: 'ai_summary_models',
} as const;

// ===================== DB Constants =====================
export const CURRENT_SCHEMA_VERSION = 1;

// ===================== Conversation TTL =====================
/** 会话过期时长（毫秒）：最后一条消息时间超过此时长的会话在启动时自动清理 */
export const CONVERSATION_TTL_MS = 24 * 60 * 60 * 1000;
