import React, { useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import TabBar from './components/layout/TabBar';
import Sidebar from './components/layout/Sidebar';
import FloatingBall from './components/common/FloatingBall';
import AuthGuard from './components/common/AuthGuard';
import LoginPage from './pages/LoginPage';
import SettingsPage from './pages/SettingsPage';
import HomePage from './pages/HomePage';
import DestinationDetailPage from './pages/DestinationDetailPage';
import DestinationListPage from './pages/DestinationListPage';
import MapPage from './pages/MapPage';
import DiaryHallPage from './pages/DiaryHallPage';
import TracePage from './pages/TracePage';
import FoodPage from './pages/FoodPage';
import FacilitySearchPage from './pages/FacilitySearchPage';
import DashboardPage from './pages/DashboardPage';
import DestAdminPage from './pages/admin/DestAdminPage';
import FoodAdminPage from './pages/admin/FoodAdminPage';
import DiaryAdminPage from './pages/admin/DiaryAdminPage';
import RoadAdminPage from './pages/admin/RoadAdminPage';
import RoadDrawPage from './pages/admin/RoadDrawPage';

const App: React.FC = () => {
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-bg">
      {/* 顶部选项卡栏 */}
      <TabBar />

      {/* 主体区域 */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* 侧边栏 - fixed 定位，不参与 flex 布局 */}
        <Sidebar collapsed={sidebarCollapsed} onToggle={() => setSidebarCollapsed(!sidebarCollapsed)} />

        {/* 内容区 - 始终占满宽度 */}
        <main className="flex-1 h-full overflow-hidden relative bg-bg/50">
          {/* 汉堡菜单按钮 - 竖向小长条，z-60 高于侧边栏 z-50 */}
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className={`absolute left-3 top-1/2 -translate-y-1/2 z-[60] shadow-md hover:shadow-lg cursor-pointer group transition-all duration-300
              ${sidebarCollapsed
                ? 'opacity-100 pointer-events-auto'
                : 'opacity-0 pointer-events-none'
              }
            `}
            style={{
              width: '36px',
              height: '54px',
              borderRadius: '9999px',
              background: 'rgba(255, 255, 255, 0.7)',
              backdropFilter: 'blur(12px)',
              WebkitBackdropFilter: 'blur(12px)',
              border: '1px solid rgba(255, 255, 255, 0.8)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <svg width="16" height="22" viewBox="0 0 16 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="text-primary-600 group-hover:text-primary-700 transition-colors">
              <line x1="2" y1="2" x2="14" y2="2"/>
              <line x1="2" y1="11" x2="14" y2="11"/>
              <line x1="2" y1="20" x2="14" y2="20"/>
            </svg>
          </button>

          <Routes>
            {/* 登录页（无需认证） */}
            <Route path="/login" element={<LoginPage />} />

            {/* 需要认证的页面 */}
            <Route path="/" element={<AuthGuard><HomePage /></AuthGuard>} />
            <Route path="/destinations" element={<AuthGuard><DestinationListPage /></AuthGuard>} />
            <Route path="/destination/:id" element={<AuthGuard><DestinationDetailPage /></AuthGuard>} />
            <Route path="/map" element={<AuthGuard><MapPage /></AuthGuard>} />
            <Route path="/diary" element={<AuthGuard><DiaryHallPage /></AuthGuard>} />
            <Route path="/trace" element={<AuthGuard><TracePage /></AuthGuard>} />
            <Route path="/food" element={<AuthGuard><FoodPage /></AuthGuard>} />
            <Route path="/facilities" element={<AuthGuard><FacilitySearchPage /></AuthGuard>} />
            <Route path="/dashboard" element={<AuthGuard><DashboardPage /></AuthGuard>} />
            <Route path="/settings" element={<AuthGuard><SettingsPage /></AuthGuard>} />

            {/* 管理员后台 */}
            <Route path="/admin/destinations" element={<AuthGuard requireAdmin><DestAdminPage /></AuthGuard>} />
            <Route path="/admin/foods" element={<AuthGuard requireAdmin><FoodAdminPage /></AuthGuard>} />
            <Route path="/admin/diaries" element={<AuthGuard requireAdmin><DiaryAdminPage /></AuthGuard>} />
            <Route path="/admin/roads" element={<AuthGuard requireAdmin><RoadAdminPage /></AuthGuard>} />
            <Route path="/admin/roads/draw" element={<AuthGuard requireAdmin><RoadDrawPage /></AuthGuard>} />

            {/* 兜底 */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </main>
      </div>

      {/* 全局悬浮球 */}
      <FloatingBall />
    </div>
  );
};

export default App;
