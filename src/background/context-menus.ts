// PageLens 浏览器右键菜单：划词总结/翻译（页内浮窗）+ 整页总结/翻译（侧边栏自动执行）
import { MSG_TYPES } from '@/shared/constants';
import { openSidePanelAndNotify } from './message-router';

const MENU_IDS = {
  selectionSummarize: 'pagelens-selection-summarize',
  selectionTranslate: 'pagelens-selection-translate',
  pageSummarize: 'pagelens-page-summarize',
  pageTranslate: 'pagelens-page-translate',
} as const;

/** 安装/更新时注册右键菜单（onInstalled 仅在安装、更新、浏览器更新时触发，不会重复创建） */
export function setupContextMenus(): void {
  chrome.runtime.onInstalled.addListener(() => {
    // 移除旧条目防止残留
    chrome.contextMenus.removeAll(() => {
      chrome.contextMenus.create({
        id: MENU_IDS.selectionSummarize,
        title: 'PageLens：总结选中内容',
        contexts: ['selection'],
      });
      chrome.contextMenus.create({
        id: MENU_IDS.selectionTranslate,
        title: 'PageLens：翻译选中内容',
        contexts: ['selection'],
      });
      chrome.contextMenus.create({
        id: MENU_IDS.pageSummarize,
        title: 'PageLens：总结整页',
        contexts: ['page'],
      });
      chrome.contextMenus.create({
        id: MENU_IDS.pageTranslate,
        title: 'PageLens：翻译整页',
        contexts: ['page'],
      });
    });
  });

  chrome.contextMenus.onClicked.addListener(async (info, tab) => {
    if (!tab?.id) return;
    const tabId = tab.id;

    switch (info.menuItemId) {
      // ---- 划词类：交给 content script 读取选区 → 页内浮窗 ----
      case MENU_IDS.selectionSummarize:
        await chrome.tabs.sendMessage(tabId, {
          type: MSG_TYPES.CONTEXT_MENU_TRIGGER,
          action: 'summarize',
        }).catch(() => {});
        break;

      case MENU_IDS.selectionTranslate:
        await chrome.tabs.sendMessage(tabId, {
          type: MSG_TYPES.CONTEXT_MENU_TRIGGER,
          action: 'translate',
        }).catch(() => {});
        break;

      // ---- 整页类：打开侧边栏自动执行 ----
      case MENU_IDS.pageSummarize: {
        await openSidePanelAndNotify(tabId, {
          action: 'summarize',
          sourceUrl: tab.url,
          sourceTitle: tab.title,
        });
        break;
      }

      case MENU_IDS.pageTranslate: {
        // 翻译方向由 content script 依据页面语言判定后再通知侧边栏
        try {
          await chrome.sidePanel.open({ tabId });
        } catch {
          // 打开失败时仍然尝试通知（侧边栏可能已打开）
        }
        await chrome.tabs.sendMessage(tabId, {
          type: MSG_TYPES.CONTEXT_MENU_TRIGGER,
          action: 'page-translate',
        }).catch(() => {});
        break;
      }

      default:
        break;
    }
  });
}
