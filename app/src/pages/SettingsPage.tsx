import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store';

const SettingsPage: React.FC = () => {
  const navigate = useNavigate();
  const { currentUser, isLoggedIn, logout } = useAuthStore();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  if (!isLoggedIn || !currentUser) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="text-center text-text-muted">
          <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mx-auto mb-3 text-sky-300">
            <circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
          </svg>
          <div className="text-sm">请先登录</div>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex items-center justify-center p-6">
      <div className="w-full max-w-lg">
        {/* 用户信息卡片 */}
        <div className="glass rounded-2xl p-6 mb-6">
          <div className="flex items-center gap-4 mb-6">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-sky-400 to-sky-600 flex items-center justify-center shadow-lg shadow-sky-500/20 text-white text-lg font-bold">
              {currentUser.nickname.charAt(0)}
            </div>
            <div>
              <div className="text-base font-bold text-sky-900">{currentUser.nickname}</div>
              <div className="flex items-center gap-2 mt-0.5">
                <span className={`px-2 py-0.5 rounded-md text-xs font-medium ${
                  currentUser.role === 'admin'
                    ? 'bg-orange-100 text-orange-700'
                    : 'bg-sky-100 text-sky-700'
                }`}>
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

        {/* 管理员入口 */}
        {currentUser.role === 'admin' && (
          <div className="glass rounded-2xl p-6 mb-6">
            <div className="text-sm font-bold text-sky-900 mb-3 flex items-center gap-2">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
              </svg>
              后台管理
            </div>
            <div className="space-y-2">
              <button
                onClick={() => navigate('/admin/destinations')}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white/60 border border-sky-100 hover:bg-sky-50 hover:border-sky-200 transition-all cursor-pointer text-left"
              >
                <span className="text-sm text-sky-800">目的地管理</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
              </button>
              <button
                onClick={() => navigate('/admin/foods')}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white/60 border border-sky-100 hover:bg-sky-50 hover:border-sky-200 transition-all cursor-pointer text-left"
              >
                <span className="text-sm text-sky-800">美食推荐管理</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
              </button>
              <button
                onClick={() => navigate('/admin/diaries')}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white/60 border border-sky-100 hover:bg-sky-50 hover:border-sky-200 transition-all cursor-pointer text-left"
              >
                <span className="text-sm text-sky-800">旅游日记管理</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
              </button>
              <button
                onClick={() => navigate('/admin/roads')}
                className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-white/60 border border-sky-100 hover:bg-sky-50 hover:border-sky-200 transition-all cursor-pointer text-left"
              >
                <span className="text-sm text-sky-800">道路管理</span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><polyline points="9 18 15 12 9 6"/></svg>
              </button>
            </div>
          </div>
        )}

        {/* 退出登录 */}
        <button
          onClick={handleLogout}
          className="w-full py-3 rounded-xl bg-red-50 border border-red-200/60 text-red-600 text-sm font-semibold hover:bg-red-100 hover:border-red-300 transition-all cursor-pointer flex items-center justify-center gap-2"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
            <polyline points="16 17 21 12 16 7"/>
            <line x1="21" y1="12" x2="9" y2="12"/>
          </svg>
          退出登录
        </button>
      </div>
    </div>
  );
};

export default SettingsPage;
