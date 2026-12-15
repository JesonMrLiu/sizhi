import { defineManifest } from '@crxjs/vite-plugin';

export default defineManifest({
  manifest_version: 3,
  name: '拾知 SIZHI',
  description: '拾知 SIZHI — 个人 AI 超级助手：划词总结/翻译、整页解读、多轮追问与知识沉淀，让每一次信息获取都成为知识积累',
  version: '1.3.0',
  permissions: [
    'sidePanel',
    'activeTab',
    'storage',
    'tabs',
    'scripting',
    'contextMenus',
  ],
  host_permissions: [
    'https://*/*',
    'http://*/*',
  ],
  side_panel: {
    default_path: 'index.html',
  },
  background: {
    service_worker: 'src/background/index.ts',
    type: 'module',
  },
  // content script 不在此声明：单文件 IIFE 产物（public/content-script.js）
  // 由 background 通过 chrome.scripting.registerContentScripts 动态注册，
  // 绕开 crxjs 动态 import loader 被严格 CSP 页面拦截的问题。
  web_accessible_resources: [
    {
      // 页内悬浮球显示插件 logo 需要页面可访问图标资源
      resources: ['icons/*'],
      matches: ['https://*/*', 'http://*/*'],
    },
  ],
  action: {
    default_icon: {
      '16': 'icons/icon-16.png',
      '32': 'icons/icon-32.png',
      '48': 'icons/icon-48.png',
      '128': 'icons/icon-128.png',
    },
    default_title: '拾知 SIZHI',
  },
  icons: {
    '16': 'icons/icon-16.png',
    '32': 'icons/icon-32.png',
    '48': 'icons/icon-48.png',
    '128': 'icons/icon-128.png',
  },
});
