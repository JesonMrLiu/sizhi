// PageLens 页内 UI 根节点：Shadow DOM 挂载，样式与宿主页面完全隔离
import cssText from './content-ui.css?inline';

const HOST_ID = 'pagelens-floating-ui';

let cachedShadow: ShadowRoot | null = null;

/**
 * 获取页内 UI 宿主元素。
 * closed Shadow DOM 内部元素的事件对外 retarget 为该 host，
 * 页面级监听用「e.target === getUiHost()」即可判定点击发生在 PageLens UI 内。
 */
export function getUiHost(): HTMLElement | null {
  return document.getElementById(HOST_ID);
}

/**
 * 确保页内 UI 根节点存在并返回其 ShadowRoot。
 * 根节点挂在 documentElement 下（部分页面会重写 body，挂 html 更稳）。
 */
export function ensureUiRoot(): ShadowRoot {
  if (cachedShadow && cachedShadow.isConnected) return cachedShadow;

  let host = document.getElementById(HOST_ID) as HTMLDivElement | null;
  if (!host) {
    host = document.createElement('div');
    host.id = HOST_ID;
    // host 不参与宿主页面布局与继承
    host.style.cssText = 'all: initial; position: static; display: contents;';
    (document.documentElement || document.body).appendChild(host);
  }
  const shadow = host.shadowRoot ?? host.attachShadow({ mode: 'closed' });

  // 样式只注入一次
  if (!shadow.querySelector('style[data-pl-styles]')) {
    const style = document.createElement('style');
    style.dataset.plStyles = 'true';
    style.textContent = cssText as string;
    shadow.appendChild(style);
  }

  cachedShadow = shadow;
  return shadow;
}

/** 在指定父节点下创建带 class 的元素（content 环境无 JSX，统一用此 helper） */
export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  html?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (html !== undefined) node.innerHTML = html;
  return node;
}
