// 快捷提示词读取：实时读 storage，缺失/清空时回退默认值
// 供 QuickActions 组件与「悬浮球/右键 → 侧边栏自动执行」命令链路共用
import { DEFAULT_QUICK_PROMPTS, STORAGE_KEYS, type QuickActionKey } from '@/shared/constants';

export async function getQuickPrompt(action: QuickActionKey): Promise<string> {
  const stored = await new Promise<Record<string, string>>((resolve) => {
    chrome.storage.local.get([STORAGE_KEYS.QUICK_PROMPTS], (result) => {
      resolve((result[STORAGE_KEYS.QUICK_PROMPTS] as Record<string, string>) || {});
    });
  });
  return stored[action]?.trim() || DEFAULT_QUICK_PROMPTS[action];
}
