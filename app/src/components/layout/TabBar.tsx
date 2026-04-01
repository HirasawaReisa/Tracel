import React from 'react';
import { useTabStore, useNavigationStore } from '../../store';
import { useNavigate } from 'react-router-dom';

// SVG图标组件
const HomeIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
    <polyline points="9 22 9 12 15 12 15 22"/>
  </svg>
);

const MapIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="3 11 22 2 13 21 11 13 3 11"/>
  </svg>
);

const CloseIcon = () => (
  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18"/>
    <line x1="6" y1="6" x2="18" y2="18"/>
  </svg>
);

const PlusIcon = () => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <line x1="12" y1="5" x2="12" y2="19"/>
    <line x1="5" y1="12" x2="19" y2="12"/>
  </svg>
);

const getTabIcon = (icon?: string) => {
  switch (icon) {
    case 'home': return <HomeIcon />;
    case 'map': return <MapIcon />;
    default: return null;
  }
};

const TabBar: React.FC = () => {
  const { tabs, activeTabId, setActiveTab, removeTab, addTab } = useTabStore();
  const navigate = useNavigate();
  const { isNavigating } = useNavigationStore();

  const handleTabClick = (tab: typeof tabs[0]) => {
    setActiveTab(tab.id);
    navigate(tab.route);
  };

  const handleClose = (e: React.MouseEvent, tabId: string) => {
    e.stopPropagation();
    removeTab(tabId);
    // 如果关闭的是当前tab，导航到新active tab
    const remaining = tabs.filter(t => t.id !== tabId);
    if (remaining.length > 0) {
      navigate(remaining[remaining.length - 1].route);
    }
  };

  return (
    <div className="tab-bar h-11 flex-shrink-0">
      {/* 窗口控制按钮（装饰）*/}
      <div className="flex items-center gap-1.5 mr-3 pl-1">
        <div className="w-3 h-3 rounded-full bg-red-400 opacity-70" />
        <div className="w-3 h-3 rounded-full bg-yellow-400 opacity-70" />
        <div className="w-3 h-3 rounded-full bg-green-400 opacity-70" />
      </div>

      {/* 选项卡列表 */}
      <div className="flex items-center gap-0.5 flex-1 overflow-x-auto">
        {tabs.map(tab => (
          <div
            key={tab.id}
            className={`tab-item group ${activeTabId === tab.id ? 'active' : ''}`}
            onClick={() => handleTabClick(tab)}
          >
            <span className="text-inherit opacity-70">{getTabIcon(tab.icon)}</span>
            <span className="truncate max-w-[120px] text-xs">{tab.title}</span>
            {tab.closable && (
              <button
                onClick={(e) => handleClose(e, tab.id)}
                className="opacity-0 group-hover:opacity-60 hover:!opacity-100 transition-opacity ml-0.5 p-0.5 rounded hover:bg-red-100 hover:text-red-500"
              >
                <CloseIcon />
              </button>
            )}
          </div>
        ))}
      </div>

      {/* 导航状态指示 */}
      {isNavigating && (
        <div className="flex items-center gap-1.5 px-3 py-1 bg-green-50 border border-green-200 rounded-lg mr-2">
          <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
          <span className="text-xs text-green-600 font-medium">导航中</span>
        </div>
      )}

      {/* 新建标签按钮 */}
      <button
        onClick={() => { addTab({ title: '首页', route: '/', icon: 'home', closable: true }); navigate('/'); }}
        className="p-1.5 rounded-md hover:bg-primary-100 text-text-secondary hover:text-primary-600 transition-colors cursor-pointer"
      >
        <PlusIcon />
      </button>
    </div>
  );
};

export default TabBar;
