// Background Service Worker Entry Point
import { setupMessageRouter } from './message-router';
import { setupContextMenus } from './context-menus';

// Initialize side panel behavior
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true });

// Setup message router
setupMessageRouter();

// Setup browser context menus (划词/整页 快捷入口)
setupContextMenus();

// 动态注册 content script：单文件 IIFE（public/content-script.js），无动态 import，
// 不受页面 CSP 影响（crxjs loader 的动态 import 会被严格 CSP 页面拦截）。
// SW 每次唤醒都会执行，getRegisteredContentScripts 保证幂等。
const CONTENT_SCRIPT_REGISTRATION = {
  id: 'sizhi-inpage-ui',
  matches: ['http://*/*', 'https://*/*'],
  js: ['content-script.js'],
  runAt: 'document_idle' as const,
  persistAcrossSessions: true,
};

// 品牌更名遗留：清理旧版注册（pagelens-inpage-ui），避免新旧两套 content script 同时注入
const LEGACY_CONTENT_SCRIPT_ID = 'pagelens-inpage-ui';

chrome.scripting
  .getRegisteredContentScripts()
  .then(async (registered) => {
    if (registered.some((s) => s.id === LEGACY_CONTENT_SCRIPT_ID)) {
      await chrome.scripting
        .unregisterContentScripts({ ids: [LEGACY_CONTENT_SCRIPT_ID] })
        .catch(() => {});
      console.log('[SIZHI] legacy content script registration removed');
    }
    if (!registered.some((s) => s.id === CONTENT_SCRIPT_REGISTRATION.id)) {
      await chrome.scripting.registerContentScripts([CONTENT_SCRIPT_REGISTRATION]);
    }
    return undefined;
  })
  .then(() => {
    console.log('[SIZHI] content script registered');
  })
  .catch((err) => {
    console.error('[SIZHI] register content script failed:', err);
  });

// Log startup
console.log('[SIZHI] Background service worker initialized');
