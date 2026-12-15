// PageLens 页内悬浮球：常驻图标 + 快捷菜单 + 拖动换位 + 位置记忆
import { MSG_TYPES, STORAGE_KEYS } from '@/shared/constants';
import { ensureUiRoot, getUiHost, el } from './root';
import { t } from './labels';
import {
  ICON_LENS,
  ICON_SPARKLES,
  ICON_LANGUAGES,
  ICON_PANEL,
  ICON_SETTINGS,
  ICON_EYE_OFF,
} from './icons';

const BALL_SIZE = 40;
const EDGE_MARGIN = 6;

interface BallPosition {
  xRatio: number;
  yRatio: number;
}

const DEFAULT_POS: BallPosition = { xRatio: 1, yRatio: 0.5 };

let ballEl: HTMLElement | null = null;
let menuEl: HTMLElement | null = null;
let currentPos: BallPosition = { ...DEFAULT_POS };
let visible = false;

/** 通知上层打开侧边栏并执行动作 */
function openSidePanel(action: 'summarize' | 'translate-zh' | 'translate-en' | 'settings' | 'none') {
  chrome.runtime.sendMessage({
    type: MSG_TYPES.OPEN_SIDEPANEL_ACTION,
    action,
  }).catch(() => {});
}

/** 按比例坐标计算球心像素位置（并 clamp 到视口内） */
function clampPos(pos: BallPosition): { left: number; top: number } {
  const half = BALL_SIZE / 2;
  const x = pos.xRatio * window.innerWidth;
  const y = pos.yRatio * window.innerHeight;
  return {
    left: Math.min(Math.max(x, half + EDGE_MARGIN), window.innerWidth - half - EDGE_MARGIN),
    top: Math.min(Math.max(y, half + EDGE_MARGIN), window.innerHeight - half - EDGE_MARGIN),
  };
}

function applyPosition() {
  if (!ballEl) return;
  const { left, top } = clampPos(currentPos);
  ballEl.style.left = `${left - BALL_SIZE / 2}px`;
  ballEl.style.top = `${top - BALL_SIZE / 2}px`;
}

async function savePosition() {
  try {
    await chrome.storage.local.set({ [STORAGE_KEYS.FLOATING_BALL_POS]: currentPos });
  } catch {
    // 存储失败不影响使用
  }
}

function closeMenu() {
  menuEl?.remove();
  menuEl = null;
}

function showMenu() {
  if (!ballEl) return;
  closeMenu();
  const shadow = ensureUiRoot();
  const labels = t().menu;
  menuEl = el('div', 'pl-menu');

  const items: Array<{ icon: string; label: string; danger?: boolean; onClick: () => void }> = [
    { icon: ICON_SPARKLES, label: labels.summarizePage, onClick: () => openSidePanel('summarize') },
    { icon: ICON_LANGUAGES, label: labels.translateZhPage, onClick: () => openSidePanel('translate-zh') },
    { icon: ICON_LANGUAGES, label: labels.translateEnPage, onClick: () => openSidePanel('translate-en') },
    { icon: ICON_PANEL, label: labels.openPanel, onClick: () => openSidePanel('none') },
    { icon: ICON_SETTINGS, label: labels.settings, onClick: () => openSidePanel('settings') },
    { icon: ICON_EYE_OFF, label: labels.hideBall, danger: true, onClick: hideBall },
  ];

  for (const item of items) {
    const node = el('div', 'pl-menu-item' + (item.danger ? ' pl-menu-item-danger' : ''));
    node.innerHTML = `${item.icon}<span></span>`;
    (node.querySelector('span') as HTMLElement).textContent = item.label;
    node.addEventListener('click', (e) => {
      e.stopPropagation();
      closeMenu();
      item.onClick();
    });
    menuEl.appendChild(node);
  }

  shadow.appendChild(menuEl);
  // 菜单显示在球体旁（优先左侧；左侧放不下则贴屏幕右缘，避免与球体重叠）
  const rect = ballEl.getBoundingClientRect();
  const menuRect = menuEl.getBoundingClientRect();
  let left = rect.left - menuRect.width - 8;
  if (left < EDGE_MARGIN) {
    left = window.innerWidth - menuRect.width - EDGE_MARGIN;
  }
  let top = rect.top;
  if (top + menuRect.height > window.innerHeight - EDGE_MARGIN) {
    top = window.innerHeight - menuRect.height - EDGE_MARGIN;
  }
  menuEl.style.left = `${Math.max(left, EDGE_MARGIN)}px`;
  menuEl.style.top = `${Math.max(top, EDGE_MARGIN)}px`;
}

function hideBall() {
  visible = false;
  userDisabled = true;
  if (ballEl) ballEl.style.display = 'none';
  closeMenu();
  chrome.storage.local.set({ [STORAGE_KEYS.FLOATING_BALL_ENABLED]: '0' }).catch(() => {});
}

// ===================== 侧边栏存活检测 =====================
// Chrome 无侧边栏开关事件：侧边栏存活时发心跳，content 定期询问 + 接收即时通知，
// 侧边栏打开期间隐藏悬浮球，关闭后恢复（用户在设置里永久关闭的不受影响）
let hiddenBySidePanel = false;
let userDisabled = false;

function applyVisibility() {
  if (!ballEl) return;
  // 用户永久隐藏（enabled='0'）优先；其次侧边栏可见时隐藏
  const shouldShow = visible && !hiddenBySidePanel;
  ballEl.style.display = shouldShow ? '' : 'none';
}

async function pollSidePanelAlive(): Promise<void> {
  try {
    const res: any = await chrome.runtime.sendMessage({ type: MSG_TYPES.IS_SIDEPANEL_ALIVE });
    const alive = !!res?.alive;
    if (alive !== hiddenBySidePanel) {
      hiddenBySidePanel = alive;
      applyVisibility();
    }
  } catch {
    // SW 休眠等场景，忽略本轮
  }
}

function setupSidePanelWatcher() {
  // 即时通知：侧边栏打开（bg 主动广播）与关闭（面板卸载广播）
  chrome.runtime.onMessage.addListener((msg: any) => {
    if (msg?.type === MSG_TYPES.SIDEPANEL_VISIBILITY) {
      hiddenBySidePanel = !!msg.visible;
      applyVisibility();
    }
    return false;
  });
  // 轮询兜底（2s 粒度）
  setInterval(pollSidePanelAlive, 2000);
  pollSidePanelAlive();
}

function createBall(): HTMLElement {
  const shadow = ensureUiRoot();
  const ball = el('div', 'pl-ball');
  // 显示插件 logo 图片（icons 已列入 web_accessible_resources）；加载失败回退内联透镜图标
  const logo = document.createElement('img');
  logo.src = chrome.runtime.getURL('icons/icon-48.png');
  logo.alt = 'PageLens';
  // logo 撑满整个圆形（白描边环在最外圈）
  logo.style.cssText =
    'width: 100%; height: 100%; border-radius: 50%; object-fit: cover; pointer-events: none; display: block;';
  logo.addEventListener('error', () => {
    logo.remove();
    if (ballEl) {
      ballEl.innerHTML = ICON_LENS;
    }
  });
  ball.appendChild(logo);
  shadow.appendChild(ball);

  // 拖动 + 点击（位移阈值区分）
  let dragging = false;
  let moved = false;
  let startX = 0;
  let startY = 0;

  ball.addEventListener('pointerdown', (e: PointerEvent) => {
    if (e.button !== 0) return;
    dragging = true;
    moved = false;
    startX = e.clientX;
    startY = e.clientY;
    ball.setPointerCapture(e.pointerId);
    ball.classList.add('pl-dragging');
  });

  ball.addEventListener('pointermove', (e: PointerEvent) => {
    if (!dragging) return;
    const dx = e.clientX - startX;
    const dy = e.clientY - startY;
    if (!moved && Math.hypot(dx, dy) < 4) return; // 未超阈值视为点击预备
    moved = true;
    // 球心跟随指针
    currentPos = { xRatio: e.clientX / window.innerWidth, yRatio: e.clientY / window.innerHeight };
    applyPosition();
  });

  ball.addEventListener('pointerup', (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    ball.classList.remove('pl-dragging');
    ball.releasePointerCapture(e.pointerId);
    if (moved) {
      savePosition();
    } else {
      // 点击：切换菜单
      if (menuEl) {
        closeMenu();
      } else {
        showMenu();
      }
    }
  });

  return ball;
}

/** 全局点击空白处关闭菜单 */
function setupOutsideClose() {
  document.addEventListener('pointerdown', (e) => {
    if (!menuEl) return;
    // closed Shadow DOM 下我方 UI 内部点击的 target 对外重定向为 host，
    // composedPath 判断不可靠，改用 host 比对
    if (e.target === getUiHost()) return;
    closeMenu();
  }, true);

  window.addEventListener('resize', () => {
    applyPosition();
    if (menuEl) {
      closeMenu();
    }
  });
}

/** 初始化悬浮球（读取开关与位置，注册 storage 监听） */
export async function initFloatingBall(): Promise<void> {
  if (ballEl) return; // 幂等

  try {
    const result = await chrome.storage.local.get([
      STORAGE_KEYS.FLOATING_BALL_ENABLED,
      STORAGE_KEYS.FLOATING_BALL_POS,
    ]);
    const enabled = result[STORAGE_KEYS.FLOATING_BALL_ENABLED];
    const pos = result[STORAGE_KEYS.FLOATING_BALL_POS] as BallPosition | undefined;
    if (pos && typeof pos.xRatio === 'number' && typeof pos.yRatio === 'number') {
      currentPos = pos;
    }
    userDisabled = enabled === '0';
    visible = !userDisabled; // 缺省显示
  } catch {
    visible = true;
  }

  ballEl = createBall();
  applyPosition();
  applyVisibility();
  setupOutsideClose();
  setupSidePanelWatcher();

  // 设置页开关实时生效
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    if (changes[STORAGE_KEYS.FLOATING_BALL_ENABLED]) {
      const v = changes[STORAGE_KEYS.FLOATING_BALL_ENABLED].newValue;
      userDisabled = v === '0';
      visible = !userDisabled;
      closeMenu();
      applyVisibility();
    }
    if (changes[STORAGE_KEYS.FLOATING_BALL_POS]) {
      const pos = changes[STORAGE_KEYS.FLOATING_BALL_POS].newValue as BallPosition | undefined;
      if (pos && typeof pos.xRatio === 'number') {
        currentPos = pos;
        applyPosition();
      }
    }
  });
}
