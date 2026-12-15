// 模型配置桥接：把 DB 层（snake_case，仅 sidepanel 可访问）同步到 chrome.storage，
// 供后台 Service Worker 为页内浮窗/快捷请求选择模型。
// 字段命名与 background 消费格式（handleChatRequest 的 modelConfig）对齐：驼峰。
import { STORAGE_KEYS } from './constants';
import type { ModelConfig } from './types';

/** 桥接存储中的模型配置形状（与 CHAT_REQUEST 消息里的 modelConfig 一致，外加选择用元数据） */
export interface BridgeModelConfig {
  id: number;
  name: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  maxTokens: number;
  temperature: number;
  fullUrl?: boolean;
  isDefault: number;
  isActive: number;
}

/** DB 模型配置 → 桥接格式 */
export function toBridgeModel(m: ModelConfig): BridgeModelConfig {
  return {
    id: m.id,
    name: m.name,
    baseUrl: m.base_url,
    apiKey: m.api_key,
    model: m.model_id,
    maxTokens: m.max_tokens,
    temperature: m.temperature,
    fullUrl: m.full_url === 1,
    isDefault: m.is_default,
    isActive: m.is_active,
  };
}

/** 全量同步模型配置到 storage（sidepanel 侧调用；后台只读） */
export async function syncModelsToStorage(models: ModelConfig[]): Promise<void> {
  try {
    await chrome.storage.local.set({
      [STORAGE_KEYS.MODELS_BRIDGE]: models.map(toBridgeModel),
    });
  } catch (err) {
    console.error('[PageLens] sync models to storage failed:', err);
  }
}
