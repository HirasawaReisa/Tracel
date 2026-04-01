import React from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useTabStore, useAuthStore } from '../../store';

// SVG 图标
const icons: Record<string, React.ReactNode> = {
  home: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
      <polyline points="9 22 9 12 15 12 15 22"/>
    </svg>
  ),
  explore: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
    </svg>
  ),
  diary: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
    </svg>
  ),
  trace: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/>
    </svg>
  ),
  map: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <polygon points="3 11 22 2 13 21 11 13 3 11"/>
    </svg>
  ),
  food: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 8h1a4 4 0 0 1 0 8h-1"/><path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/><line x1="6" y1="1" x2="6" y2="4"/><line x1="10" y1="1" x2="10" y2="4"/><line x1="14" y1="1" x2="14" y2="4"/>
    </svg>
  ),
  destination: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
    </svg>
  ),
  facilities: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="7" width="20" height="14" rx="2" ry="2"/>
      <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>
    </svg>
  ),
  settings: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
    </svg>
  ),
  admin: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
      <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
    </svg>
  ),
  dashboard: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/>
    </svg>
  ),
};

const navItems = [
  { key: 'home', label: '首页', route: '/', icon: 'home' },
  { key: 'destination', label: '目的地库', route: '/destinations', icon: 'destination' },
  { key: 'food', label: '美食推荐', route: '/food', icon: 'food' },
  { key: 'facilities', label: '设施查询', route: '/facilities', icon: 'facilities' },
  { key: 'diary', label: '旅游日记', route: '/diary', icon: 'diary' },
  { key: 'trace', label: '旅游行迹', route: '/trace', icon: 'trace' },
  { key: 'map', label: '地图导航', route: '/map', icon: 'map' },
];

interface SidebarProps {
  collapsed: boolean;
  onToggle: () => void;
}

const Sidebar: React.FC<SidebarProps> = ({ collapsed, onToggle }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const { addTab, setActiveTab, tabs } = useTabStore();
  const { currentUser, isAdmin } = useAuthStore();

  const handleNavClick = (item: { key: string; label: string; route: string; icon: string }) => {
    const existingTab = tabs.find(t => t.route === item.route);
    if (existingTab) {
      setActiveTab(existingTab.id);
    } else {
      addTab({ title: item.label, route: item.route, icon: item.key, closable: true });
    }
    navigate(item.route);
    // 点击导航项后自动收起侧边栏
    onToggle();
  };

  const isActive = (route: string) => {
    if (route === '/') return location.pathname === '/';
    return location.pathname.startsWith(route);
  };

  return (
    <>
      {/* 遮罩层（侧边栏展开时显示，点击可关闭） */}
      {!collapsed && (
        <div
          className="fixed inset-0 bg-black/10 z-40"
          onClick={onToggle}
        />
      )}

      {/* 侧边栏主体 - 始终 fixed 覆盖，不占文档流，不影响内容区布局 */}
      {!collapsed && (
        <aside
          className="fixed z-50 top-0 left-0 h-full w-56 flex flex-col animate-sidebar-in"
          style={{
            background: 'rgba(255, 255, 255, 0.85)',
            backdropFilter: 'blur(16px)',
            WebkitBackdropFilter: 'blur(16px)',
            borderRight: '1px solid rgba(255, 255, 255, 0.6)',
            boxShadow: '4px 0 32px rgba(0, 0, 0, 0.08)',
          }}
        >
        {/* Logo */}
        <div className="px-4 pt-5 pb-4 border-b border-primary-100/50 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center shadow-sm">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="10" r="3"/>
                <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 14 8 14s8-8.75 8-14a8 8 0 0 0-8-8z"/>
              </svg>
            </div>
            <div>
              <div className="text-sm font-700 text-primary-900 tracking-wide font-bold">Tracel</div>
              <div className="text-xs text-primary-400 -mt-0.5">智能旅游助手</div>
            </div>
          </div>
          {/* 关闭按钮 */}
          <button
            onClick={onToggle}
            className="p-1.5 rounded-lg hover:bg-primary-100 text-text-muted hover:text-primary-600 transition-colors cursor-pointer"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        {/* 导航项 */}
        <nav className="flex-1 px-3 py-3 space-y-0.5 overflow-y-auto min-w-[14rem]">
          <div className="text-xs font-semibold text-text-muted uppercase tracking-wider px-3 py-2">发现</div>
          {navItems.slice(0, 4).map(item => (
            <div
              key={item.key}
              className={`nav-item ${isActive(item.route) ? 'active' : ''}`}
              onClick={() => handleNavClick(item)}
            >
              <span className="text-inherit">{icons[item.icon]}</span>
              <span>{item.label}</span>
            </div>
          ))}

          <div className="text-xs font-semibold text-text-muted uppercase tracking-wider px-3 py-2 mt-3">旅途</div>
          {navItems.slice(4, 7).map(item => (
            <div
              key={item.key}
              className={`nav-item ${isActive(item.route) ? 'active' : ''}`}
              onClick={() => handleNavClick(item)}
            >
              <span className="text-inherit">{icons[item.icon]}</span>
              <span>{item.label}</span>
            </div>
          ))}

          {/* 管理员专属菜单 */}
          {isAdmin() && (
            <>
              <div className="text-xs font-semibold text-text-muted uppercase tracking-wider px-3 py-2 mt-3">管理</div>
              <div className={`nav-item ${isActive('/admin/destinations') ? 'active' : ''}`} onClick={() => handleNavClick({ key: 'admin-dest', label: '目的地管理', route: '/admin/destinations', icon: 'admin' })}>
                <span className="text-inherit">{icons.admin}</span>
                <span>目的地管理</span>
              </div>
              <div className={`nav-item ${isActive('/admin/foods') ? 'active' : ''}`} onClick={() => handleNavClick({ key: 'admin-food', label: '美食管理', route: '/admin/foods', icon: 'admin' })}>
                <span className="text-inherit">{icons.admin}</span>
                <span>美食管理</span>
              </div>
              <div className={`nav-item ${isActive('/admin/diaries') ? 'active' : ''}`} onClick={() => handleNavClick({ key: 'admin-diary', label: '日记管理', route: '/admin/diaries', icon: 'admin' })}>
                <span className="text-inherit">{icons.admin}</span>
                <span>日记管理</span>
              </div>
              <div className={`nav-item ${isActive('/admin/roads') ? 'active' : ''}`} onClick={() => handleNavClick({ key: 'admin-road', label: '道路管理', route: '/admin/roads', icon: 'admin' })}>
                <span className="text-inherit">{icons.admin}</span>
                <span>道路管理</span>
              </div>
              <div className={`nav-item ${isActive('/dashboard') ? 'active' : ''}`} onClick={() => handleNavClick({ key: 'dashboard', label: '风控监控', route: '/dashboard', icon: 'dashboard' })}>
                <span className="text-inherit">{icons.dashboard}</span>
                <span>风控监控</span>
              </div>
            </>
          )}
        </nav>

        {/* 底部设置 */}
        <div className="px-3 pb-4 border-t border-primary-100/50 pt-3 flex-shrink-0 min-w-[14rem]">
          <div className="nav-item" onClick={() => handleNavClick({ key: 'settings', label: '设置', route: '/settings', icon: 'settings' })}>
            <span>{icons.settings}</span>
            <span>设置</span>
          </div>
          {/* 版本信息 */}
          <div className="px-3 pt-2">
            <div className="text-xs text-text-muted">v6.0.0 · Phase 6</div>
          </div>
        </div>
      </aside>
      )}
    </>
  );
};

export default Sidebar;
