// 拾知 SIZHI 划词工具条：选中文本后浮现「总结 / 翻译」按钮，点击后在页内浮窗流式输出
import { MSG_TYPES, STORAGE_KEYS, SELECTION_SUMMARIZE_PROMPT, SELECTION_TRANSLATE_ZH_PROMPT, SELECTION_TRANSLATE_EN_PROMPT, CJK_RATIO_THRESHOLD, SELECTION_MIN_LENGTH } from '@/shared/constants';
import { ensureUiRoot, getUiHost, el } from './root';
import { t } from './labels';
import { runFloatingAi, isPopupOpen } from './result-popup';
import { ICON_SPARKLES, ICON_LANGUAGES, ICON_GRIP } from './icons';

let toolbarEl: HTMLElement | null = null;
let enabled = true;
let hideTimer: ReturnType<typeof setTimeout> | null = null;

/** 统计文本中中日韩字符占比 */
function cjkRatio(text: string): number {
  const cjk = text.match(/[一-鿿㐀-䶿぀-ヿ가-힯]/g);
  if (!cjk) return 0;
  return cjk.length / text.length;
}

/** 读取当前选区信息；无效（空/过短/在输入框内）返回 null */
function getSelectionInfo(): { text: string; rect: DOMRect; firstRect: DOMRect } | null {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return null;
  const text = selection.toString().trim();
  if (text.length < SELECTION_MIN_LENGTH) return null;
  let rect: DOMRect;
  let firstRect: DOMRect;
  try {
    const range = selection.getRangeAt(0);
    rect = range.getBoundingClientRect();
    // 多行选区时取第一行的矩形（浮窗对齐第一行，显示在其左/右侧）
    const rects = range.getClientRects();
    firstRect = rects && rects.length > 0 ? rects[0] : rect;
  } catch {
    return null;
  }
  if (!rect || (rect.width === 0 && rect.height === 0)) return null;
  return { text, rect, firstRect };
}

function hideToolbar() {
  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }
  toolbarEl?.remove();
  toolbarEl = null;
}

/** 延迟隐藏（给按钮点击留出时间窗） */
function scheduleHide() {
  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = setTimeout(hideToolbar, 180);
}

function showToolbar(text: string, rect: DOMRect, firstRect: DOMRect) {
  hideToolbar();
  const shadow = ensureUiRoot();
  const labels = t().toolbar;

  toolbarEl = el('div', 'pl-toolbar');

  // 左侧拖拽手柄：按住可移动整条工具条
  const grip = el('div', 'pl-toolbar-grip', ICON_GRIP);
  let dragging = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let gripStartLeft = 0;
  let gripStartTop = 0;

  grip.addEventListener('pointerdown', (e: PointerEvent) => {
    if (e.button !== 0 || !toolbarEl) return;
    e.preventDefault();
    e.stopPropagation();
    dragging = true;
    dragStartX = e.clientX;
    dragStartY = e.clientY;
    const r = toolbarEl.getBoundingClientRect();
    gripStartLeft = r.left;
    gripStartTop = r.top;
    grip.setPointerCapture(e.pointerId);
  });

  grip.addEventListener('pointermove', (e: PointerEvent) => {
    if (!dragging || !toolbarEl) return;
    const r = toolbarEl.getBoundingClientRect();
    const left = Math.min(
      Math.max(gripStartLeft + (e.clientX - dragStartX), 4),
      window.innerWidth - r.width - 4,
    );
    const top = Math.min(
      Math.max(gripStartTop + (e.clientY - dragStartY), 4),
      window.innerHeight - r.height - 4,
    );
    toolbarEl.style.left = `${left}px`;
    toolbarEl.style.top = `${top}px`;
  });

  grip.addEventListener('pointerup', (e: PointerEvent) => {
    dragging = false;
    try {
      grip.releasePointerCapture(e.pointerId);
    } catch {
      // pointer 可能已释放
    }
  });

  const summarizeBtn = el('button', 'pl-toolbar-btn');
  summarizeBtn.innerHTML = `${ICON_SPARKLES}<span></span>`;
  (summarizeBtn.querySelector('span') as HTMLElement).textContent = labels.summarize;

  const translateBtn = el('button', 'pl-toolbar-btn');
  translateBtn.innerHTML = `${ICON_LANGUAGES}<span></span>`;
  (translateBtn.querySelector('span') as HTMLElement).textContent = labels.translate;

  // mousedown 阻止默认行为，防止选区在点击时被清除
  toolbarEl.addEventListener('mousedown', (e) => e.preventDefault());

  const openPopup = (title: string, prompt: string) => {
    hideToolbar();
    runFloatingAi({
      title,
      prompt,
      // 浮窗对齐选区第一行（显示在其左侧或右侧，可遮挡选区）
      anchor: { left: firstRect.left, top: firstRect.top, right: firstRect.right, bottom: firstRect.bottom },
      sourceText: text,
    });
  };

  summarizeBtn.addEventListener('click', () => {
    openPopup(t().popup.summarizeSelection, SELECTION_SUMMARIZE_PROMPT.replace('{TEXT}', text));
  });

  translateBtn.addEventListener('click', () => {
    const toEnglish = cjkRatio(text) > CJK_RATIO_THRESHOLD;
    openPopup(
      `${t().popup.translate}（${toEnglish ? '→ EN' : '→ 中文'}）`,
      (toEnglish ? SELECTION_TRANSLATE_EN_PROMPT : SELECTION_TRANSLATE_ZH_PROMPT).replace('{TEXT}', text),
    );
  });

  toolbarEl.appendChild(grip);

  // 品牌 logo（icons 已列入 web_accessible_resources）；加载失败直接移除不留破图
  const logo = document.createElement('img');
  logo.className = 'pl-toolbar-logo';
  logo.src = chrome.runtime.getURL('icons/icon-16.png');
  logo.alt = '拾知';
  logo.addEventListener('error', () => logo.remove());
  toolbarEl.appendChild(logo);

  // 品牌区与功能区之间的分隔线（功能按钮之间不再用竖线）
  toolbarEl.appendChild(el('div', 'pl-toolbar-separator'));
  toolbarEl.appendChild(summarizeBtn);
  toolbarEl.appendChild(translateBtn);
  shadow.appendChild(toolbarEl);

  // 定位：选区上方居中；顶部空间不足则放到下方
  const tw = toolbarEl.offsetWidth || 140;
  const th = toolbarEl.offsetHeight || 34;
  let left = rect.left + rect.width / 2 - tw / 2;
  left = Math.min(Math.max(left, 8), window.innerWidth - tw - 8);
  let top = rect.top - th - 8;
  if (top < 8) top = rect.bottom + 8;
  toolbarEl.style.left = `${left}px`;
  toolbarEl.style.top = `${top}px`;
}

/** 判断页面主体语言是否为中文（<html lang> 优先，退回正文中文占比） */
function isPageChinese(): boolean {
  const lang = (document.documentElement.lang || '').toLowerCase();
  if (lang.startsWith('zh')) return true;
  if (lang.startsWith('en')) return false;
  const sample = (document.body?.innerText || '').slice(0, 3000);
  return cjkRatio(sample) > CJK_RATIO_THRESHOLD;
}

/** 整页翻译：判断方向后直接通知侧边栏执行（侧边栏由 background 负责打开） */
function runPageTranslateAction() {
  const action = isPageChinese() ? 'translate-en' : 'translate-zh';
  const send = (attempt: number): void => {
    chrome.runtime.sendMessage({
      type: MSG_TYPES.SIDEPANEL_RUN_ACTION,
      action,
    }).catch(() => {
      if (attempt < 4) setTimeout(() => send(attempt + 1), 500);
    });
  };
  send(0);
}

/** 右键菜单触发入口：读取当前选区并发起浮窗请求 / 整页翻译 */
export function triggerFromContextMenu(action: 'summarize' | 'translate' | 'page-translate') {
  // 整页翻译：无需选区
  if (action === 'page-translate') {
    runPageTranslateAction();
    return;
  }

  const info = getSelectionInfo();
  if (!info) return;
  hideToolbar();
  const anchor = {
    left: info.firstRect.left,
    top: info.firstRect.top,
    right: info.firstRect.right,
    bottom: info.firstRect.bottom,
  };
  if (action === 'summarize') {
    runFloatingAi({
      title: t().popup.summarizeSelection,
      prompt: SELECTION_SUMMARIZE_PROMPT.replace('{TEXT}', info.text),
      anchor,
      sourceText: info.text,
    });
  } else {
    const toEnglish = cjkRatio(info.text) > CJK_RATIO_THRESHOLD;
    runFloatingAi({
      title: `${t().popup.translate}（${toEnglish ? '→ EN' : '→ 中文'}）`,
      prompt: (toEnglish ? SELECTION_TRANSLATE_EN_PROMPT : SELECTION_TRANSLATE_ZH_PROMPT).replace('{TEXT}', info.text),
      anchor,
      sourceText: info.text,
    });
  }
}

function setupListeners() {
  // 鼠标抬起时检测选区
  document.addEventListener('mouseup', (e) => {
    if (!enabled) return;
    // closed Shadow DOM 下，拾知 UI 内部元素的事件 target 对外重定向为 host
    // （composedPath 对外部监听不可靠，不能用 includes 判断）
    if (e.target === getUiHost()) return;
    scheduleHide();
    // 略等选区稳定
    setTimeout(() => {
      if (!enabled) return;
      // 浮窗已打开（点击总结/翻译后）：不再重建工具条
      if (isPopupOpen()) return;
      const info = getSelectionInfo();
      if (info) {
        console.log('[SIZHI] selection detected, showing toolbar:', info.text.slice(0, 30));
        showToolbar(info.text, info.rect, info.firstRect);
      }
    }, 30);
  }, true);

  // 选区变化时若已折叠则隐藏工具条
  document.addEventListener('selectionchange', () => {
    if (!toolbarEl) return;
    const selection = window.getSelection();
    if (!selection || selection.isCollapsed) hideToolbar();
  });

  // 滚动时隐藏
  window.addEventListener('scroll', hideToolbar, true);
  window.addEventListener('resize', hideToolbar);
}

/** 初始化划词工具条（读取开关并注册监听） */
export async function initSelectionToolbar(): Promise<void> {
  try {
    const result = await chrome.storage.local.get([STORAGE_KEYS.SELECTION_TOOLBAR_ENABLED]);
    enabled = result[STORAGE_KEYS.SELECTION_TOOLBAR_ENABLED] !== '0'; // 缺省启用
  } catch {
    enabled = true;
  }

  setupListeners();

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[STORAGE_KEYS.SELECTION_TOOLBAR_ENABLED]) {
      enabled = changes[STORAGE_KEYS.SELECTION_TOOLBAR_ENABLED].newValue !== '0';
      if (!enabled) hideToolbar();
    }
  });
}
