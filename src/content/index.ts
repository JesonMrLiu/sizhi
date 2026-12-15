// Content Script Entry Point
import { MSG_TYPES } from '@/shared/constants';
import { extractPageContent } from './extractor';
import { initUiLang } from './ui/labels';
import { initFloatingBall } from './ui/floating-ball';
import { initSelectionToolbar, triggerFromContextMenu } from './ui/selection-toolbar';

// Listen for extraction requests from the background service worker
chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message.type === MSG_TYPES.EXTRACT) {
    try {
      const pageContent = extractPageContent();
      sendResponse({
        type: MSG_TYPES.EXTRACT_RESULT,
        data: pageContent,
      });
    } catch (err: any) {
      sendResponse({
        type: MSG_TYPES.EXTRACT_RESULT,
        data: null,
        error: err.message,
      });
    }
    return true; // Keep channel open for async response
  }

  // 右键菜单触发页内浮窗（划词总结 / 翻译）
  if (message.type === MSG_TYPES.CONTEXT_MENU_TRIGGER) {
    triggerFromContextMenu(message.action);
    return false;
  }

  return false;
});

// ===================== 页内交互 UI 初始化 =====================
(async () => {
  // 仅顶层 frame 注入 UI（iframe 内无悬浮球）
  if (window.self !== window.top) {
    console.log('[PageLens] in iframe, skip floating UI');
    return;
  }

  console.log(
    `[PageLens] content script v${chrome.runtime.getManifest().version} (standalone) loaded on`,
    window.location.href,
  );

  try {
    await initUiLang();
  } catch (err) {
    console.error('[PageLens] initUiLang failed:', err);
  }

  // 两个模块独立初始化：一个失败不影响另一个
  try {
    await initFloatingBall();
    console.log('[PageLens] floating ball ready');
  } catch (err) {
    console.error('[PageLens] floating ball init failed:', err);
  }

  try {
    await initSelectionToolbar();
    console.log('[PageLens] selection toolbar ready');
  } catch (err) {
    console.error('[PageLens] selection toolbar init failed:', err);
  }
})();
