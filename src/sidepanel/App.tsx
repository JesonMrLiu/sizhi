import { useEffect } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { Header } from './components/shared/Header';
import { ToastProvider } from './components/shared/Toast';
import { ChatPage } from './routes/ChatPage';
import { SettingsPage } from './routes/SettingsPage';
import { NotesPage } from './routes/NotesPage';
import { useDatabase } from './hooks/useDatabase';
import { LoadingSpinner } from './components/shared/LoadingSpinner';
import { useTranslation } from './contexts/LanguageContext';
import { MSG_TYPES } from '@/shared/constants';

export default function App() {
  const { isReady, isLoading, error, retry } = useDatabase();
  const { t } = useTranslation();
  const navigate = useNavigate();

  // App 级远程命令兜底：悬浮球「设置」等动作在任意路由下都能响应
  // （ChatPage 未挂载时 ChatPage 内的监听不存在，这里只处理不依赖会话的动作）
  useEffect(() => {
    const listener = (message: any) => {
      if (message?.type === MSG_TYPES.SIDEPANEL_RUN_ACTION && message.action === 'settings') {
        navigate('/settings');
      }
      return false;
    };
    chrome.runtime.onMessage.addListener(listener);
    return () => chrome.runtime.onMessage.removeListener(listener);
  }, [navigate]);

  // 侧边栏存活心跳：页内悬浮球据此隐藏/显示（侧边栏打开时悬浮球隐藏）
  // 挂载即发心跳；卸载（面板关闭）时立即通知，心跳超时作为兜底
  useEffect(() => {
    const beat = () => chrome.runtime.sendMessage({ type: MSG_TYPES.SIDEPANEL_HEARTBEAT }).catch(() => {});
    beat();
    const timer = setInterval(beat, 2000);
    const notifyClosed = () => chrome.runtime.sendMessage({ type: MSG_TYPES.SIDEPANEL_CLOSED }).catch(() => {});
    window.addEventListener('beforeunload', notifyClosed);
    return () => {
      clearInterval(timer);
      window.removeEventListener('beforeunload', notifyClosed);
      notifyClosed();
    };
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-screen bg-gray-50 dark:bg-gray-900">
        <LoadingSpinner text={t('app.initDatabase')} />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center h-screen bg-gray-50 dark:bg-gray-900 p-6 text-center">
        <p className="text-sm text-red-600 dark:text-red-400 mb-3">{t('app.databaseInitFailed')}</p>
        <p className="text-xs text-gray-500 dark:text-gray-400 mb-4">{error}</p>
        <button onClick={retry} className="btn-primary text-sm">
          {t('app.retry')}
        </button>
      </div>
    );
  }

  if (!isReady) return null;

  return (
    <ToastProvider>
      <div className="flex flex-col h-screen bg-gray-50 dark:bg-gray-900">
        <Header />
        <main className="flex-1 overflow-hidden flex flex-col min-h-0">
          <Routes>
            <Route path="/" element={<Navigate to="/chat" replace />} />
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/notes" element={<NotesPage />} />
          </Routes>
        </main>
      </div>
    </ToastProvider>
  );
}
