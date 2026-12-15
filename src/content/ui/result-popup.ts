// 拾知 SIZHI 页内结果浮窗：轻量对话形态
// - 划词/右键触发的 AI 请求流式渲染
// - 支持浮窗内多轮追问（多行输入框 + 发送按钮），复杂追问可送入侧边栏
// - 单例浮窗：重复触发时重置对话并取消上一条流
import { MSG_TYPES } from '@/shared/constants';
import { ensureUiRoot, el } from './root';
import { t } from './labels';
import { renderMarkdown } from './markdown';
import {
  ICON_COPY,
  ICON_REFRESH,
  ICON_SQUARE,
  ICON_X,
  ICON_SEND_TO_PANEL,
  ICON_SEND,
} from './icons';

export interface FloatingAiOptions {
  /** 浮窗标题 */
  title: string;
  /** 首条 user prompt（已包含选中文本） */
  prompt: string;
  /** 选区第一行位置快照（浮窗显示在其左侧或右侧，可遮挡选区），可空 */
  anchor?: { left: number; top: number; right: number; bottom: number } | null;
  /** 原始选中文本（「侧边栏追问」时携带） */
  sourceText?: string;
}

interface PopupTurn {
  role: 'user' | 'assistant';
  /** 发送给模型的完整内容 */
  content: string;
  /** 展示给用户的文案；缺省显示 content（首条内部构造的 prompt 不直接展示） */
  display?: string;
  /** 对应的 DOM 节点（渲染增量用） */
  node?: HTMLElement;
}

const POPUP_MARGIN = 8;
const RENDER_INTERVAL_MS = 120;
const INPUT_MAX_HEIGHT = 88; // 输入框最大高度（约 4 行）

// ---------- 模块级状态（单例浮窗） ----------
let popupEl: HTMLElement | null = null;
let bodyEl: HTMLElement | null = null;      // 对话区
let titleEl: HTMLElement | null = null;
let copyBtn: HTMLButtonElement | null = null;
let retryBtn: HTMLButtonElement | null = null;
let stopBtn: HTMLButtonElement | null = null;
let panelBtn: HTMLButtonElement | null = null;
let inputEl: HTMLTextAreaElement | null = null;
let sendBtn: HTMLButtonElement | null = null;

let turns: PopupTurn[] = [];
let isStreaming = false;
let sessionId: number | null = null;
let renderTimer: ReturnType<typeof setInterval> | null = null;
let streamingDirty = false;
let listenerRegistered = false;
let lastOptions: FloatingAiOptions | null = null;

// ---------- DOM 构建 ----------

function ensurePopup(): HTMLElement {
  if (popupEl && popupEl.isConnected) return popupEl;
  const shadow = ensureUiRoot();

  popupEl = el('div', 'pl-popup');
  // 标题栏使用品牌 logo（icons 已列入 web_accessible_resources）
  const logoUrl = chrome.runtime.getURL('icons/icon-32.png');
  popupEl.innerHTML = `
    <div class="pl-popup-header">
      <img class="pl-popup-logo" src="${logoUrl}" alt="拾知">
      <div class="pl-popup-title"></div>
      <button class="pl-popup-close" title="close">${ICON_X}</button>
    </div>
    <div class="pl-popup-body"></div>
    <div class="pl-popup-actions"></div>
    <div class="pl-popup-inputrow"></div>`;

  titleEl = popupEl.querySelector('.pl-popup-title');
  bodyEl = popupEl.querySelector('.pl-popup-body');

  // 关闭（流式中直接关闭并取消流）
  popupEl.querySelector('.pl-popup-close')?.addEventListener('click', () => {
    cancelCurrentStream();
    popupEl?.remove();
    popupEl = null;
  });

  const labels = t().popup;

  // 操作条：复制 / 重试 / 停止 / 侧边栏追问
  const actions = popupEl.querySelector('.pl-popup-actions') as HTMLElement;

  copyBtn = el('button', 'pl-popup-footer-btn');
  copyBtn.innerHTML = `${ICON_COPY}<span></span>`;
  (copyBtn.querySelector('span') as HTMLElement).textContent = labels.copy;
  copyBtn.addEventListener('click', handleCopy);

  retryBtn = el('button', 'pl-popup-footer-btn');
  retryBtn.innerHTML = `${ICON_REFRESH}<span></span>`;
  (retryBtn.querySelector('span') as HTMLElement).textContent = labels.retry;
  retryBtn.addEventListener('click', handleRetry);

  stopBtn = el('button', 'pl-popup-footer-btn');
  stopBtn.innerHTML = `${ICON_SQUARE}<span></span>`;
  (stopBtn.querySelector('span') as HTMLElement).textContent = labels.stop;
  stopBtn.addEventListener('click', () => cancelCurrentStream());

  panelBtn = el('button', 'pl-popup-footer-btn');
  panelBtn.innerHTML = `${ICON_SEND_TO_PANEL}<span></span>`;
  (panelBtn.querySelector('span') as HTMLElement).textContent = labels.sendToPanel;
  panelBtn.addEventListener('click', handleSendToPanel);

  actions.appendChild(copyBtn);
  actions.appendChild(retryBtn);
  actions.appendChild(stopBtn);
  actions.appendChild(panelBtn);

  // 输入行：多行 textarea + 发送按钮
  const inputRow = popupEl.querySelector('.pl-popup-inputrow') as HTMLElement;
  inputEl = el('textarea', 'pl-popup-input') as HTMLTextAreaElement;
  inputEl.rows = 1;
  inputEl.placeholder = t().popup.inputPlaceholder;
  inputEl.addEventListener('input', autoResizeInput);
  inputEl.addEventListener('keydown', (e: KeyboardEvent) => {
    // Enter 发送 / Shift+Enter 换行
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      handleSendFollowUp();
    }
  });

  sendBtn = el('button', 'pl-popup-send', ICON_SEND);
  sendBtn.title = labels.send;
  sendBtn.addEventListener('click', handleSendFollowUp);

  inputRow.appendChild(inputEl);
  inputRow.appendChild(sendBtn);

  shadow.appendChild(popupEl);

  // 宽度拖拽热区（左右边缘）
  const leftHandle = el('div', 'pl-resize-handle pl-resize-handle-left');
  const rightHandle = el('div', 'pl-resize-handle pl-resize-handle-right');
  popupEl.appendChild(leftHandle);
  popupEl.appendChild(rightHandle);
  setupResize(leftHandle, 'left');
  setupResize(rightHandle, 'right');

  setupDrag(popupEl.querySelector('.pl-popup-header') as HTMLElement);
  return popupEl;
}

const POPUP_MIN_WIDTH = 320;
const POPUP_MAX_WIDTH = 720;

/** 宽度拖拽：抓住左/右边缘横向拉伸，范围 [320, 720] */
function setupResize(handle: HTMLElement, side: 'left' | 'right') {
  let resizing = false;
  let startX = 0;
  let startWidth = 0;
  let startLeft = 0;

  handle.addEventListener('pointerdown', (e: PointerEvent) => {
    if (e.button !== 0 || !popupEl) return;
    e.preventDefault();
    e.stopPropagation();
    resizing = true;
    startX = e.clientX;
    const rect = popupEl.getBoundingClientRect();
    startWidth = rect.width;
    startLeft = rect.left;
    handle.setPointerCapture(e.pointerId);
  });

  handle.addEventListener('pointermove', (e: PointerEvent) => {
    if (!resizing || !popupEl) return;
    const dx = e.clientX - startX;
    const maxW = Math.min(POPUP_MAX_WIDTH, window.innerWidth - 24);
    const rect = popupEl.getBoundingClientRect();
    if (side === 'right') {
      // 右边缘：宽度随 dx 变化，left 不动
      const width = Math.min(Math.max(startWidth + dx, POPUP_MIN_WIDTH), maxW);
      popupEl.style.width = `${width}px`;
    } else {
      // 左边缘：右边界固定，left 随宽度反向移动
      const width = Math.min(Math.max(startWidth - dx, POPUP_MIN_WIDTH), maxW);
      const left = startLeft + (startWidth - width);
      popupEl.style.width = `${width}px`;
      popupEl.style.left = `${left}px`;
      popupEl.style.right = 'auto';
    }
    void rect;
  });

  handle.addEventListener('pointerup', (e: PointerEvent) => {
    resizing = false;
    try {
      handle.releasePointerCapture(e.pointerId);
    } catch {
      // pointer 可能已释放
    }
  });
}

/** 标题栏拖动移动浮窗 */
function setupDrag(handle: HTMLElement) {
  let dragging = false;
  let offsetX = 0;
  let offsetY = 0;

  handle.addEventListener('pointerdown', (e: PointerEvent) => {
    if (e.button !== 0 || !popupEl) return;
    // 按在按钮上时不进入拖动：否则 setPointerCapture 会把 click 重定向，按钮点击失效
    if ((e.target as HTMLElement).closest('button')) return;
    dragging = true;
    const rect = popupEl.getBoundingClientRect();
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
    handle.setPointerCapture(e.pointerId);
  });

  handle.addEventListener('pointermove', (e: PointerEvent) => {
    if (!dragging || !popupEl) return;
    const rect = popupEl.getBoundingClientRect();
    let left = e.clientX - offsetX;
    let top = e.clientY - offsetY;
    left = Math.min(Math.max(left, 0), window.innerWidth - rect.width);
    top = Math.min(Math.max(top, 0), window.innerHeight - rect.height);
    popupEl.style.left = `${left}px`;
    popupEl.style.top = `${top}px`;
    popupEl.style.right = 'auto';
    popupEl.style.bottom = 'auto';
  });

  handle.addEventListener('pointerup', () => {
    dragging = false;
  });
}

/**
 * 定位浮窗：显示在选区第一行的左侧或右侧（可遮挡选区），垂直对齐第一行顶部。
 * 高度统一由 CSS 封顶（min(72vh, 640px)），内容超出时内部滚动，全程稳定不跳变：
 * 选区下方空间足够时 top 锚定向下展开；不足时 bottom 锚定贴视口底边向上生长，
 * 底部始终完整可见。
 */
function positionPopup(anchor: FloatingAiOptions['anchor']) {
  if (!popupEl) return;
  // 重置定位约束后测量当前尺寸
  popupEl.style.top = 'auto';
  popupEl.style.bottom = 'auto';
  popupEl.style.left = '0px';
  popupEl.style.right = 'auto';
  const rect = popupEl.getBoundingClientRect();
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  // 内容长高后的预期封顶高度（与 CSS max-height 一致），用于提前判断锚定方向
  const expectedMaxH = Math.min(vh * 0.72, 640);

  if (!anchor) {
    // 无选区：右下角贴底
    popupEl.style.left = `${Math.max(vw - rect.width - 24, POPUP_MARGIN)}px`;
    popupEl.style.bottom = `${POPUP_MARGIN + 8}px`;
    return;
  }

  // 水平：优先选区右侧 → 选区左侧 → 贴视口右缘
  let left = anchor.right + 12;
  if (left + rect.width > vw - POPUP_MARGIN) {
    left = anchor.left - rect.width - 12;
  }
  if (left < POPUP_MARGIN) {
    left = vw - rect.width - POPUP_MARGIN;
  }
  left = Math.min(Math.max(left, POPUP_MARGIN), vw - rect.width - POPUP_MARGIN);

  // 垂直：按「封顶高度」判断下方空间，避免内容长高后溢出
  const belowSpace = vh - anchor.bottom;
  if (belowSpace >= expectedMaxH + 24) {
    // 下方空间充足：top 锚定，向下展开
    let top = anchor.bottom + 12;
    top = Math.min(Math.max(top, POPUP_MARGIN), vh - POPUP_MARGIN);
    popupEl.style.top = `${top}px`;
    popupEl.style.left = `${left}px`;
  } else {
    // 下方放不下：bottom 锚定贴视口底边，向上生长且底部永远可见
    popupEl.style.bottom = `${POPUP_MARGIN}px`;
    popupEl.style.left = `${left}px`;
  }
}

/** 浮窗当前是否处于打开状态（供划词工具条判断是否需要避免重建） */
export function isPopupOpen(): boolean {
  return !!(popupEl && popupEl.isConnected);
}

// ---------- 对话渲染 ----------

/** 渲染一条 user 消息（右对齐气泡；展示 display 文案而非内部 prompt） */
function buildUserTurn(turn: PopupTurn): HTMLElement {
  const node = el('div', 'pl-msg-user');
  const bubble = el('div', 'pl-msg-user-bubble');
  bubble.textContent = turn.display ?? turn.content;
  node.appendChild(bubble);
  return node;
}

/** 渲染一条 assistant 消息（Markdown 正文容器） */
function buildAssistantTurn(): HTMLElement {
  return el('div', 'pl-msg-assistant');
}

/** 渲染轮次分隔 */
function buildDivider(): HTMLElement {
  return el('div', 'pl-turn-divider');
}

/** 全量重建对话区（非流式场景：初始化/追问提交/重试） */
function renderTurns() {
  const body = bodyEl;
  if (!body) return;
  body.innerHTML = '';
  turns.forEach((turn, i) => {
    if (i > 0) body.appendChild(buildDivider());
    if (turn.role === 'user') {
      const node = buildUserTurn(turn);
      turn.node = node;
      body.appendChild(node);
    } else {
      const node = buildAssistantTurn();
      if (turn.content) {
        node.innerHTML = renderMarkdown(turn.content);
      } else {
        node.innerHTML = '<div class="pl-loading"><div class="pl-spinner"></div><span></span></div>';
        const span = node.querySelector('.pl-loading span') as HTMLElement | null;
        if (span) span.textContent = t().popup.loading;
      }
      turn.node = node;
      body.appendChild(node);
    }
  });
  scrollToBottom();
}

/** 流式中的节流渲染：只更新最后一条 assistant */
function scheduleStreamRender() {
  streamingDirty = true;
  if (renderTimer) return;
  renderTimer = setInterval(() => {
    if (!streamingDirty) return;
    streamingDirty = false;
    renderStreamingTurn();
  }, RENDER_INTERVAL_MS);
}

function renderStreamingTurn() {
  const last = turns[turns.length - 1];
  if (!last || last.role !== 'assistant' || !last.node) return;
  last.node.innerHTML = renderMarkdown(last.content) + '<span class="pl-cursor"></span>';
  scrollToBottom();
}

function finishStreamingTurn() {
  const last = turns[turns.length - 1];
  if (last && last.role === 'assistant' && last.node) {
    last.node.innerHTML = renderMarkdown(last.content);
  }
  scrollToBottom();
}

function scrollToBottom() {
  if (bodyEl) bodyEl.scrollTop = bodyEl.scrollHeight;
}

function updateFooterButtons() {
  const labels = t().popup;
  const lastAssistantContent = [...turns].reverse().find((x) => x.role === 'assistant')?.content || '';
  if (copyBtn) {
    copyBtn.disabled = !lastAssistantContent;
    copyBtn.querySelector('span')!.textContent = labels.copy;
  }
  if (retryBtn) retryBtn.disabled = isStreaming || turns.length < 2;
  if (stopBtn) stopBtn.style.display = isStreaming ? '' : 'none';
  if (panelBtn) panelBtn.disabled = isStreaming || !lastAssistantContent;
  if (sendBtn) sendBtn.disabled = isStreaming;
  if (inputEl) inputEl.disabled = isStreaming;
}

// ---------- 请求链路 ----------

function cancelCurrentStream() {
  if (sessionId == null) return;
  chrome.runtime.sendMessage({
    type: MSG_TYPES.CANCEL_STREAM,
    conversationId: sessionId,
  }).catch(() => {});
}

/** 注册一次流式消息监听（按 sessionId 过滤） */
function registerStreamListener() {
  if (listenerRegistered) return;
  listenerRegistered = true;
  chrome.runtime.onMessage.addListener((msg: any) => {
    if (sessionId == null || !isStreaming) return;
    if (msg?.conversationId !== sessionId) return;
    switch (msg.type) {
      case MSG_TYPES.CHAT_STREAM_CHUNK: {
        console.log('[SIZHI] popup received chunk, len:', msg.content?.length);
        const last = turns[turns.length - 1];
        if (last?.role === 'assistant') {
          last.content += msg.content || '';
          scheduleStreamRender();
        }
        break;
      }
      case MSG_TYPES.CHAT_STREAM_END: {
        console.log('[SIZHI] popup stream end, fullContent length:', msg.fullContent?.length ?? 0);
        const last = turns[turns.length - 1];
        if (last?.role === 'assistant') {
          last.content = msg.fullContent || last.content;
          // 模型返回空内容（流式结构不兼容/接口异常）时给出可见提示，避免静默空白
          if (!last.content.trim()) {
            last.content = `⚠️ ${t().popup.emptyResponse}`;
          }
        }
        finishStream();
        break;
      }
      case MSG_TYPES.CHAT_STREAM_ERROR: {
        console.log('[SIZHI] popup stream error:', msg.error);
        const last = turns[turns.length - 1];
        if (last?.role === 'assistant') {
          const hasPartial = !!last.content;
          last.content += hasPartial
            ? `\n\n> ⚠️ ${msg.error || 'Unknown error'}`
            : `⚠️ ${msg.error || 'Unknown error'}`;
          finishStream();
        }
        break;
      }
      default:
        break;
    }
  });
}

function finishStream() {
  isStreaming = false;
  if (renderTimer) {
    clearInterval(renderTimer);
    renderTimer = null;
  }
  finishStreamingTurn();
  updateFooterButtons();
}

/** 发起流式请求（messages 取自当前 turns） */
function startStream() {
  sessionId = -Date.now();
  isStreaming = true;

  const messages = turns.map((x) => ({ role: x.role, content: x.content }));
  chrome.runtime.sendMessage({
    type: MSG_TYPES.CHAT_REQUEST,
    conversationId: sessionId,
    modelConfigId: 0, // 无效占位，由后台按兜底规则选择模型
    messages,
  })
    .then((response: any) => {
      // 模型未配置等场景：后台直接经 sendResponse 返回错误对象（不产生流式消息）
      if (response?.type === MSG_TYPES.CHAT_STREAM_ERROR) {
        const last = turns[turns.length - 1];
        if (last?.role === 'assistant') {
          last.content = `⚠️ ${response.error || 'Unknown error'}`;
        }
        finishStream();
      }
    })
    .catch(() => {
      const last = turns[turns.length - 1];
      if (last?.role === 'assistant') {
        last.content = `⚠️ ${t().popup.noModel}`;
      }
      finishStream();
    });
  updateFooterButtons();
}

/**
 * 发起一次页内 AI 请求并展示浮窗（新一轮对话）。
 * conversationId 使用负数空间，与侧边栏会话（正数自增 id）隔离。
 */
export function runFloatingAi(options: FloatingAiOptions): void {
  lastOptions = options;
  registerStreamListener();

  // 上一条流还在跑则先取消
  if (isStreaming && sessionId != null) {
    cancelCurrentStream();
  }

  ensurePopup();
  if (titleEl) titleEl.textContent = options.title;
  positionPopup(options.anchor ?? null);

  // 首条消息气泡只展示动作名；含 <selection> 包裹的完整 prompt 仅用于发送。
  // 必须同时放入 assistant 占位消息（流式内容写入它），否则所有流式块都会被丢弃
  turns = [
    { role: 'user', content: options.prompt, display: options.title },
    { role: 'assistant', content: '' },
  ];
  renderTurns();
  startStream();
}

/** 浮窗内追问：追加 user 消息并发起续写请求 */
function handleSendFollowUp() {
  const text = inputEl?.value.trim();
  if (!text || isStreaming) return;
  if (inputEl) {
    inputEl.value = '';
    autoResizeInput();
  }

  turns.push({ role: 'user', content: text });
  turns.push({ role: 'assistant', content: '' });
  renderTurns();
  startStream();
}

/** 重新生成最后一条 AI 回复 */
function handleRetry() {
  if (isStreaming || turns.length < 2) return;
  // 移除末尾的 assistant 回复（可能有多个连续 assistant？正常结构不会），重发
  while (turns.length > 0 && turns[turns.length - 1].role === 'assistant') {
    turns.pop();
  }
  if (turns.length === 0) return;
  turns.push({ role: 'assistant', content: '' });
  renderTurns();
  startStream();
}

// ---------- 底栏动作 ----------

function autoResizeInput() {
  if (!inputEl) return;
  inputEl.style.height = 'auto';
  inputEl.style.height = `${Math.min(inputEl.scrollHeight, INPUT_MAX_HEIGHT)}px`;
}

async function handleCopy() {
  const content = [...turns].reverse().find((x) => x.role === 'assistant')?.content || '';
  if (!content || !copyBtn) return;
  try {
    await navigator.clipboard.writeText(content);
    const span = copyBtn.querySelector('span') as HTMLElement;
    span.textContent = t().popup.copied;
    setTimeout(() => {
      span.textContent = t().popup.copy;
    }, 1500);
  } catch {
    // 剪贴板权限失败时静默
  }
}

/** 把「原文 + 对话结果」送入侧边栏继续深聊（送出后关闭浮窗） */
function handleSendToPanel() {
  const content = [...turns].reverse().find((x) => x.role === 'assistant')?.content || '';
  if (!content) return;
  const text = [
    '以下是我在页面中划选的内容与拾知浮窗的处理结果，请作为后续对话的上下文：',
    '',
    '【选中原文】',
    lastOptions?.sourceText || '（未提供原文）',
    '',
    '【浮窗结果】',
    content,
  ].join('\n');
  chrome.runtime.sendMessage({
    type: MSG_TYPES.OPEN_SIDEPANEL_ACTION,
    action: 'chat-with',
    text,
  }).catch(() => {});

  // 内容已移交侧边栏，关闭浮窗
  cancelCurrentStream();
  popupEl?.remove();
  popupEl = null;
}
