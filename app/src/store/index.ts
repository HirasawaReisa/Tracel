// ===== Store barrel export =====
// 所有 store 从独立文件导出，外部统一从 '@/store' 导入

export { preloadMapData, loadRoadsByDestination } from './preloadMapData';

export { useUIStore, useTabStore, useSidePanelStore } from './uiStore';
export { useNavigationStore } from './navigationStore';
export { useTraceStore } from './traceStore';
export { useSearchStore, getHotDestinations, getHighRatedDestinations } from './searchStore';
export { useDiaryStore } from './diaryStore';
export { useAuthStore } from './authStore';
export { useAdminStore } from './adminStore';
