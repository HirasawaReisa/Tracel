import { useEffect, useState, useRef } from 'react';
import { preloadMapData, useAdminStore } from '@/store';

/**
 * 预加载大数据（FACILITIES + ROADS）的 hook
 * 在 MapPage / admin 页面等需要设施数据的地方调用
 * 返回 loading 状态，数据加载完成后组件即可使用 adminStore 中的数据
 */
export function usePreloadMapData(): boolean {
  const [loading, setLoading] = useState(true);
  const initialized = useRef(false);

  useEffect(() => {
    // 已初始化过则跳过
    if (initialized.current) return;

    // 检查 store 是否已有数据（可能是上次 preload 填充的）
    const { adminFacilities, adminRoads } = useAdminStore.getState();
    if (adminFacilities.length > 0 && adminRoads.length > 0) {
      setLoading(false);
      initialized.current = true;
      return;
    }

    preloadMapData().then(({ facilities, roads }) => {
      useAdminStore.setState({
        adminFacilities: facilities,
        adminRoads: roads,
      });
      setLoading(false);
      initialized.current = true;
    });
  }, []);

  return loading;
}
