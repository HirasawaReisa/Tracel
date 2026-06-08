import React, { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store';
import { useDiaryStore } from '@/store';
import { api } from '../lib/api';

const SettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser, isLoggedIn, logout } = useAuthStore();
  const { clearAllDiariesLocal } = useDiaryStore();

  const [showClearPanel, setShowClearPanel] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [confirmText, setConfirmText] = useState('');
  const [clearing, setClearing] = useState(false);
  const [clearResult, setClearResult] = useState('');
  const [clearError, setClearError] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [apiKeyConfigured, setApiKeyConfigured] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [apiKeyLoading, setApiKeyLoading] = useState(false);
  const [apiKeySaving, setApiKeySaving] = useState(false);
  const [apiKeyMessage, setApiKeyMessage] = useState('');
  const [apiKeyError, setApiKeyError] = useState('');

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleClearAllDiaries = async () => {
    if (!currentUser) return;
    setClearError('');
    setClearResult('');
    setClearing(true);
    try {
      const result = await api.post<{ deletedCount: number; message: string }>('/diaries/clear-all', {
        username: currentUser.username,
        password: adminPassword,
        confirmText,
      });
      clearAllDiariesLocal();
      setClearResult(`清空成功，已删除 ${result.deletedCount} 篇日记`);
      setAdminPassword('');
      setConfirmText('');
      setShowClearPanel(false);
    } catch (err) {
      setClearError(err instanceof Error ? err.message : '清空失败');
    } finally {
      setClearing(false);
    }
  };

  const loadApiKeyStatus = useCallback(async () => {
    if (currentUser?.role !== 'admin') return;
    setApiKeyLoading(true);
    setApiKeyError('');
    try {
      const result = await api.get<{ configured: boolean; apiKey?: string; maskedKey: string }>('/settings/ai-api-key');
      setApiKeyConfigured(result.configured);
      setApiKey(result.apiKey || '');
    } catch (err) {
      setApiKeyError(err instanceof Error ? err.message : '读取 AI Key 状态失败');
    } finally {
      setApiKeyLoading(false);
    }
  }, [currentUser?.role]);

  const handleSaveApiKey = async () => {
    if (!apiKey.trim()) {
      setApiKeyError('请输入有效的 API Key');
      return;
    }
    setApiKeySaving(true);
    setApiKeyMessage('');
    setApiKeyError('');
    try {
      await api.put<{ message: string }>('/settings/ai-api-key', { apiKey: apiKey.trim() });
      setApiKeyMessage('保存成功');
      setApiKey('');
      await loadApiKeyStatus();
    } catch (err) {
      setApiKeyError(err instanceof Error ? err.message : '保存失败');
    } finally {
      setApiKeySaving(false);
    }
  };

  React.useEffect(() => {
    void loadApiKeyStatus();
  }, [loadApiKeyStatus]);

  if (!isLoggedIn || !currentUser) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center text-text-muted">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mx-auto mb-3 text-sky-300">
            <circle cx="12" cy="12" r="3" />
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
          </svg>
          <div className="text-sm">请先登录</div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex items-center justify-center p-6">
      <div className="w-full max-w-lg">
        <div className="glass rounded-2xl p-6 mb-6">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-400 to-sky-600 flex items-center justify-center shadow-lg shadow-sky-500/20 text-white text-lg font-bold">
              {currentUser.nickname.charAt(0)}
            </div>
            <div>
              <div className="text-base font-bold text-sky-900">{currentUser.nickname}</div>
              <div className="flex items-center gap-2 mt-0.5">
                <span
                  className={`px-2 py-0.5 rounded-md text-xs font-medium ${
                    currentUser.role === 'admin' ? 'bg-orange-100 text-orange-700' : 'bg-sky-100 text-sky-700'
                  }`}
                >
                  {currentUser.role === 'admin' ? '管理员' : '普通用户'}
                </span>
                <span className="text-xs text-sky-400">@{currentUser.username}</span>
              </div>
            </div>
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-white/60 border border-sky-100">
              <span className="text-sm text-sky-700">用户 ID</span>
              <span className="text-xs text-sky-400 font-mono">{currentUser.id}</span>
            </div>
            <div className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-white/60 border border-sky-100">
              <span className="text-sm text-sky-700">注册时间</span>
              <span className="text-xs text-sky-400">{new Date(currentUser.createdAt).toLocaleDateString('zh-CN')}</span>
            </div>
          </div>
        </div>

        {currentUser.role === 'admin' && (
          <div className="glass rounded-2xl p-6 mb-6">
            <div className="text-sm font-bold text-sky-900 mb-3 flex items-center gap-2">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                <path d="M7 11V7a5 5 0 0 1 10 0v4" />
              </svg>
              后台管理
            </div>
            <div className="space-y-2">
              <button
                onClick={() => navigate('/admin/destinations')}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white/60 border border-sky-100 hover:bg-sky-50 hover:border-sky-200 transition-all cursor-pointer text-left"
              >
                <span className="text-sm text-sky-800">目的地管理</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
              <button
                onClick={() => navigate('/admin/foods')}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white/60 border border-sky-100 hover:bg-sky-50 hover:border-sky-200 transition-all cursor-pointer text-left"
              >
                <span className="text-sm text-sky-800">美食推荐管理</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
              <button
                onClick={() => navigate('/admin/diaries')}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white/60 border border-sky-100 hover:bg-sky-50 hover:border-sky-200 transition-all cursor-pointer text-left"
              >
                <span className="text-sm text-sky-800">旅游日记管理</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
              <button
                onClick={() => navigate('/admin/roads')}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white/60 border border-sky-100 hover:bg-sky-50 hover:border-sky-200 transition-all cursor-pointer text-left"
              >
                <span className="text-sm text-sky-800">道路管理</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            </div>

            <div className="mt-5 pt-4 border-t border-indigo-100">
              <div className="text-sm font-bold text-indigo-700 mb-2">API Key 用于万相视频渲染</div>
              <div className="p-3 rounded-xl bg-white/70 border border-indigo-200 space-y-2">
                <div className="text-xs text-indigo-500">
                  {apiKeyLoading ? '正在读取 API Key 状态...' : apiKeyConfigured ? '已配置 API Key' : '尚未配置 API Key'}
                </div>
                <div className="relative">
                  <input
                    type={showApiKey ? 'text' : 'password'}
                    value={apiKey}
                    onChange={(e) => setApiKey(e.target.value)}
                    placeholder="输入 DASHSCOPE_API_KEY"
                    className="w-full px-3 py-2 pr-10 rounded-lg border border-indigo-200 bg-white text-sm outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowApiKey((v) => !v)}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-indigo-500 hover:text-indigo-700 transition-colors cursor-pointer"
                    aria-label={showApiKey ? '隐藏 API Key' : '显示 API Key'}
                    title={showApiKey ? '隐藏 API Key' : '显示 API Key'}
                  >
                    {showApiKey ? (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M17.94 17.94A10.94 10.94 0 0 1 12 20C7 20 2.73 16.11 1 12c.86-2.04 2.23-3.86 3.95-5.3M9.9 4.24A10.94 10.94 0 0 1 12 4c5 0 9.27 3.89 11 8a11.67 11.67 0 0 1-4.08 5.94M1 1l22 22" />
                        <path d="M9.53 9.53a3 3 0 0 0 4.24 4.24" />
                      </svg>
                    ) : (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
                {apiKeyError && <div className="text-xs text-red-500">{apiKeyError}</div>}
                {apiKeyMessage && <div className="text-xs text-green-600">{apiKeyMessage}</div>}
                <div className="flex gap-2">
                  <button
                    onClick={handleSaveApiKey}
                    disabled={apiKeySaving}
                    className="flex-1 px-4 py-2 rounded-lg bg-indigo-500 text-white text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-indigo-600 transition-colors cursor-pointer"
                  >
                    {apiKeySaving ? '保存中...' : '保存 API Key'}
                  </button>
                </div>
              </div>
            </div>

            <div className="mt-5 pt-4 border-t border-red-100">
              <button
                onClick={() => {
                  setShowClearPanel((v) => !v);
                  setClearError('');
                  setClearResult('');
                }}
                className="w-full px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm font-semibold hover:bg-red-100 transition-all cursor-pointer"
              >
                一键清空全部旅游日记
              </button>

              {showClearPanel && (
                <div className="mt-3 p-3 rounded-xl bg-white/70 border border-red-200 space-y-2">
                  <div>
                    <label className="block text-xs text-red-600 mb-1">管理员密码</label>
                    <input
                      type="password"
                      value={adminPassword}
                      onChange={(e) => setAdminPassword(e.target.value)}
                      placeholder="输入当前管理员密码"
                      className="w-full px-3 py-2 rounded-lg border border-red-200 bg-white text-sm outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-red-600 mb-1">确认词</label>
                    <input
                      type="text"
                      value={confirmText}
                      onChange={(e) => setConfirmText(e.target.value)}
                      placeholder="输入 CLEAR"
                      className="w-full px-3 py-2 rounded-lg border border-red-200 bg-white text-sm outline-none uppercase"
                    />
                  </div>
                  {clearError && <div className="text-xs text-red-500">{clearError}</div>}
                  {clearResult && <div className="text-xs text-green-600">{clearResult}</div>}
                  <button
                    onClick={handleClearAllDiaries}
                    disabled={clearing || !adminPassword || confirmText !== 'CLEAR'}
                    className="w-full px-4 py-2 rounded-lg bg-red-500 text-white text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-red-600 transition-colors cursor-pointer"
                  >
                    {clearing ? '清空中...' : '确认清空'}
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        <button
          onClick={handleLogout}
          className="w-full py-3 rounded-xl bg-red-50 border border-red-200/60 text-red-600 text-sm font-semibold hover:bg-red-100 hover:border-red-300 transition-all cursor-pointer flex items-center justify-center gap-2"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
          </svg>
          退出登录
        </button>
      </div>
    </div>
  );
};

export default SettingsPage;
