// PageLens 页内 UI 文案（content script 不走 React i18n 体系，独立轻量实现）

export type UiLang = 'zh' | 'en';

const zh = {
  menu: {
    summarizePage: '总结整页',
    translateZhPage: '翻译成中文',
    translateEnPage: '翻译成英文',
    openPanel: '打开侧边栏',
    settings: '设置',
    hideBall: '隐藏悬浮球',
  },
  toolbar: {
    summarize: '总结',
    translate: '翻译',
  },
  popup: {
    summarizeSelection: '划词总结',
    translate: '翻译',
    loading: '正在生成…',
    copy: '复制',
    copied: '已复制',
    retry: '重试',
    stop: '停止',
    sendToPanel: '侧边栏追问',
    inputPlaceholder: '继续追问…（Enter 发送，Shift+Enter 换行）',
    send: '发送',
    errorTitle: '出错了',
    noModel: '尚未配置模型，请打开侧边栏设置默认模型后重试',
    emptyResponse: '模型未返回内容，请点「重试」；若多次如此请到侧边栏确认模型是否可用',
    sidePanelUnavailable: '无法自动打开侧边栏，请点击浏览器工具栏中的 PageLens 图标',
  },
};

const en: typeof zh = {
  menu: {
    summarizePage: 'Summarize page',
    translateZhPage: 'Translate to Chinese',
    translateEnPage: 'Translate to English',
    openPanel: 'Open side panel',
    settings: 'Settings',
    hideBall: 'Hide floating ball',
  },
  toolbar: {
    summarize: 'Summarize',
    translate: 'Translate',
  },
  popup: {
    summarizeSelection: 'Summarize selection',
    translate: 'Translate',
    loading: 'Generating…',
    copy: 'Copy',
    copied: 'Copied',
    retry: 'Retry',
    stop: 'Stop',
    sendToPanel: 'Ask in panel',
    inputPlaceholder: 'Ask a follow-up… (Enter to send, Shift+Enter for newline)',
    send: 'Send',
    errorTitle: 'Error',
    noModel: 'No model configured. Open the side panel to set a default model, then retry.',
    emptyResponse: 'The model returned no content. Click Retry; if it keeps happening, verify the model works in the side panel.',
    sidePanelUnavailable: 'Cannot open the side panel automatically. Click the PageLens icon in the browser toolbar.',
  },
};

const bundles: Record<UiLang, typeof zh> = { zh, en };

let currentLang: UiLang = 'zh';

/** 从 storage 读取语言设置并应用（sidepanel 与此处共用同一 key） */
export async function initUiLang(): Promise<void> {
  try {
    const result = await chrome.storage.local.get('ai_summary_language');
    const lang = result['ai_summary_language'];
    if (lang === 'en' || lang === 'zh') {
      currentLang = lang;
    }
  } catch {
    // 保持默认中文
  }
}

/** 获取当前语言的文案包 */
export function t(): typeof zh {
  return bundles[currentLang];
}
