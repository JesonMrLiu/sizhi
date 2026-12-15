// 拾知 SIZHI 页内 UI 图标（内联 SVG，stroke 风格与 sidepanel 的 lucide 一致）

const svg = (inner: string, viewBox = '0 0 24 24') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;

/** 悬浮球主图标：透镜 */
export const ICON_LENS = svg(
  '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/><circle cx="11" cy="11" r="3" fill="currentColor" stroke="none" opacity="0.5"/>',
);

/** 总结 */
export const ICON_SPARKLES = svg(
  '<path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z"/><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z"/><path d="M5 16l.7 1.6L7.3 18l-1.6.7L5 20.3 4.3 18.7 2.7 18l1.6-.4z"/>',
);

/** 翻译 */
export const ICON_LANGUAGES = svg(
  '<path d="m5 8 6 6"/><path d="m4 14 6-6 2-3"/><path d="M2 5h12"/><path d="M7 2h1"/><path d="m22 22-5-10-5 10"/><path d="M14 18h6"/>',
);

/** 侧边栏 */
export const ICON_PANEL = svg(
  '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/>',
);

/** 设置（齿轮） */
export const ICON_SETTINGS = svg(
  '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
);

/** 隐藏 */
export const ICON_EYE_OFF = svg(
  '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" x2="22" y1="2" y2="22"/>',
);

/** 复制 */
export const ICON_COPY = svg(
  '<rect width="14" height="14" x="8" y="8" rx="2" ry="2"/><path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>',
);

/** 已复制（对勾） */
export const ICON_CHECK = svg('<path d="M20 6 9 17l-5-5"/>');

/** 重试 */
export const ICON_REFRESH = svg(
  '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
);

/** 停止（方块） */
export const ICON_SQUARE = svg('<rect width="12" height="12" x="6" y="6" rx="1" fill="currentColor" stroke="none"/>');

/** 关闭 */
export const ICON_X = svg('<path d="M18 6 6 18"/><path d="m6 6 12 12"/>');

/** 送入侧边栏（箭头进入面板） */
export const ICON_SEND_TO_PANEL = svg(
  '<rect width="18" height="18" x="3" y="3" rx="2"/><path d="M15 3v18"/><path d="m10 9-3 3 3 3"/><path d="M7 12h7"/>',
);

/** 加载 spinner（配合 CSS 动画） */
export const ICON_LOADER = svg('<path d="M21 12a9 9 0 1 1-6.219-8.56"/>');

/** 拖拽手柄（六点 grip，工具条左侧移动区） */
export const ICON_GRIP = svg(
  '<circle cx="9" cy="6" r="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="6" r="1.4" fill="currentColor" stroke="none"/><circle cx="9" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="12" r="1.4" fill="currentColor" stroke="none"/><circle cx="9" cy="18" r="1.4" fill="currentColor" stroke="none"/><circle cx="15" cy="18" r="1.4" fill="currentColor" stroke="none"/>',
);

/** 发送（上箭头圆钮，输入框发送按钮） */
export const ICON_SEND = svg(
  '<path d="M12 19V5"/><path d="m5 12 7-7 7 7"/>',
);
