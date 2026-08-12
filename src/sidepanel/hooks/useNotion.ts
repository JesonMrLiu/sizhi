import { useState, useCallback, useEffect } from 'react';
import { notionConfigRepo } from '@/db/repositories/notion-config.repo';
import type { NotionConfig, CreateNotionConfig } from '@/shared/types';
import { MSG_TYPES } from '@/shared/constants';

interface UseNotionReturn {
  configs: NotionConfig[];
  activeConfig: NotionConfig | null;
  isLoading: boolean;
  refresh: () => void;
  saveConfig: (config: CreateNotionConfig) => Promise<NotionConfig>;
  updateConfig: (id: number, config: Partial<CreateNotionConfig>) => Promise<NotionConfig | null>;
  deleteConfig: (id: number) => Promise<boolean>;
  testConnection: (token: string, parentPageId?: string) => Promise<{ success: boolean; error?: string }>;
  listPages: (query?: string) => Promise<{ success: boolean; pages?: Array<{ id: string; title: string; url: string }>; error?: string }>;
  readPage: (pageId: string) => Promise<{ success: boolean; title?: string; url?: string; markdown?: string; error?: string }>;
}

export function useNotion(): UseNotionReturn {
  const [configs, setConfigs] = useState<NotionConfig[]>([]);
  const [activeConfig, setActiveConfig] = useState<NotionConfig | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  const refresh = useCallback(() => {
    try {
      const allConfigs = notionConfigRepo.getAll();
      setConfigs(allConfigs);
      setActiveConfig(notionConfigRepo.getActive());
    } catch (err) {
      console.error('[PageLens] Failed to load Notion config:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  const saveConfig = useCallback(async (config: CreateNotionConfig): Promise<NotionConfig> => {
    const result = await notionConfigRepo.create(config);
    refresh();
    return result;
  }, [refresh]);

  const updateConfig = useCallback(async (id: number, config: Partial<CreateNotionConfig>): Promise<NotionConfig | null> => {
    const result = await notionConfigRepo.update(id, config);
    refresh();
    return result;
  }, [refresh]);

  const deleteConfig = useCallback(async (id: number): Promise<boolean> => {
    const result = await notionConfigRepo.delete(id);
    refresh();
    return result;
  }, [refresh]);

  const testConnection = useCallback(async (token: string, parentPageId?: string) => {
    const response = await chrome.runtime.sendMessage({
      type: MSG_TYPES.TEST_NOTION_CONNECTION,
      token,
      parentPageId,
    });
    return { success: response.success, error: response.error };
  }, []);

  const listPages = useCallback(async (query?: string) => {
    const cfg = notionConfigRepo.getActive();
    if (!cfg?.token || !cfg?.parent_page_id) {
      return { success: false, error: 'Notion 未配置 Token 或目标页面' };
    }
    const response = await chrome.runtime.sendMessage({
      type: MSG_TYPES.NOTION_LIST_PAGES,
      token: cfg.token,
      parentPageId: cfg.parent_page_id,
      query,
    });
    return { success: response.success, pages: response.pages, error: response.error };
  }, []);

  const readPage = useCallback(async (pageId: string) => {
    const cfg = notionConfigRepo.getActive();
    if (!cfg?.token) {
      return { success: false, error: 'Notion 未配置 Token' };
    }
    const response = await chrome.runtime.sendMessage({
      type: MSG_TYPES.NOTION_READ_PAGE,
      token: cfg.token,
      pageId,
    });
    return {
      success: response.success,
      title: response.title,
      url: response.url,
      markdown: response.markdown,
      error: response.error,
    };
  }, []);

  return {
    configs,
    activeConfig,
    isLoading,
    refresh,
    saveConfig,
    updateConfig,
    deleteConfig,
    testConnection,
    listPages,
    readPage,
  };
}
