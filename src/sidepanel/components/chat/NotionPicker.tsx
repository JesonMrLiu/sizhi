import { useState, useEffect, useCallback, useRef } from 'react';
import { Search, X, BookOpen, Loader2, Check, AlertCircle } from 'lucide-react';
import { useNotion } from '@/sidepanel/hooks/useNotion';
import { useTranslation } from '@/sidepanel/contexts/LanguageContext';
import { useToast } from '@/sidepanel/components/shared/Toast';
import type { NotionContextItem } from '@/shared/types';

interface NotionPickerProps {
  open: boolean;
  /** 已选中的页面 id（用于回显勾选状态） */
  selectedIds: string[];
  onClose: () => void;
  onConfirm: (items: NotionContextItem[]) => void;
}

interface PageMeta {
  id: string;
  title: string;
  url: string;
}

export function NotionPicker({ open, selectedIds, onClose, onConfirm }: NotionPickerProps) {
  const { listPages, readPage, activeConfig } = useNotion();
  const { t } = useTranslation();
  const { showToast } = useToast();

  const [pages, setPages] = useState<PageMeta[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<Map<string, PageMeta>>(new Map());
  const [confirming, setConfirming] = useState(false);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const configured = !!(activeConfig?.token && activeConfig?.parent_page_id);

  const doSearch = useCallback(async (q: string) => {
    setLoading(true);
    setError(null);
    const result = await listPages(q.trim() || undefined);
    if (result.success) {
      setPages(result.pages || []);
    } else {
      setError(result.error || t('notionPicker.loadFailed'));
      setPages([]);
    }
    setLoading(false);
  }, [listPages, t]);

  // 打开时初始化：回显已选项 + 拉取列表
  useEffect(() => {
    if (!open) return;
    setSelected(new Map());
    setQuery('');
    if (!configured) {
      setError(t('notionPicker.notConfigured'));
      setPages([]);
      return;
    }
    doSearch('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // 搜索防抖
  const handleQueryChange = (value: string) => {
    setQuery(value);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => doSearch(value), 350);
  };

  const toggle = (page: PageMeta) => {
    setSelected((prev) => {
      const next = new Map(prev);
      if (next.has(page.id)) {
        next.delete(page.id);
      } else {
        next.set(page.id, page);
      }
      return next;
    });
  };

  const handleConfirm = async () => {
    if (selected.size === 0) {
      onClose();
      return;
    }
    setConfirming(true);
    const items: NotionContextItem[] = [];
    let failed = 0;
    for (const page of selected.values()) {
      const result = await readPage(page.id);
      if (result.success && result.markdown) {
        items.push({
          id: page.id,
          title: result.title || page.title,
          url: result.url || page.url,
          markdown: result.markdown,
        });
      } else {
        failed += 1;
      }
    }
    setConfirming(false);
    if (items.length === 0) {
      showToast('error', t('notionPicker.allReadFailed'));
      return;
    }
    if (failed > 0) {
      showToast('error', t('notionPicker.someReadFailed', { count: failed }));
    }
    onConfirm(items);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md max-h-[80vh] flex flex-col bg-white dark:bg-gray-800 rounded-xl shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 dark:border-gray-700">
          <div className="flex items-center gap-2">
            <BookOpen size={16} className="text-primary-600 dark:text-primary-400" />
            <h3 className="text-sm font-medium text-gray-800 dark:text-gray-100">
              {t('notionPicker.title')}
            </h3>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300"
          >
            <X size={16} />
          </button>
        </div>

        {/* Search */}
        <div className="p-3 border-b border-gray-100 dark:border-gray-700">
          <div className="relative">
            <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500" />
            <input
              type="text"
              className="input-field pl-8"
              placeholder={t('notionPicker.searchPlaceholder')}
              value={query}
              onChange={(e) => handleQueryChange(e.target.value)}
              disabled={!configured}
            />
          </div>
          <p className="text-[10px] text-gray-400 dark:text-gray-500 mt-1">
            {t('notionPicker.scopeHint')}
          </p>
        </div>

        {/* List */}
        <div className="flex-1 overflow-y-auto min-h-[120px]">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 size={20} className="animate-spin text-primary-500" />
            </div>
          ) : error ? (
            <div className="flex items-start gap-1.5 p-4 text-xs text-red-600 dark:text-red-400">
              <AlertCircle size={14} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          ) : pages.length === 0 ? (
            <div className="text-center py-8 text-xs text-gray-400 dark:text-gray-500">
              {t('notionPicker.empty')}
            </div>
          ) : (
            <ul className="divide-y divide-gray-50 dark:divide-gray-700/50">
              {pages.map((page) => {
                const checked = selected.has(page.id);
                const preselected = selectedIds.includes(page.id);
                return (
                  <li key={page.id}>
                    <button
                      onClick={() => toggle(page)}
                      className={`w-full flex items-center gap-2 px-4 py-2.5 text-left text-sm transition-colors ${
                        checked
                          ? 'bg-primary-50 dark:bg-primary-900/20 text-primary-700 dark:text-primary-300'
                          : 'hover:bg-gray-50 dark:hover:bg-gray-700/50 text-gray-700 dark:text-gray-200'
                      }`}
                    >
                      <span
                        className={`shrink-0 w-4 h-4 rounded border flex items-center justify-center ${
                          checked
                            ? 'bg-primary-600 border-primary-600 text-white'
                            : 'border-gray-300 dark:border-gray-600'
                        }`}
                      >
                        {checked && <Check size={11} />}
                      </span>
                      <span className="truncate">{page.title || t('notionPicker.untitled')}</span>
                      {preselected && (
                        <span className="ml-auto text-[10px] text-gray-400 dark:text-gray-500 shrink-0">
                          {t('notionPicker.added')}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 dark:border-gray-700">
          <span className="text-xs text-gray-400 dark:text-gray-500">
            {t('notionPicker.selectedCount', { count: selected.size })}
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              className="px-3 py-1.5 text-xs text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg"
            >
              {t('notionPicker.cancel')}
            </button>
            <button
              onClick={handleConfirm}
              disabled={confirming || selected.size === 0}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium bg-primary-600 hover:bg-primary-700 text-white rounded-lg disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {confirming && <Loader2 size={12} className="animate-spin" />}
              {t('notionPicker.confirm')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
