import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTabStore, useAdminStore, useSidePanelStore } from '@/store';
import { usePreloadMapData } from '../hooks/usePreloadMapData';
import type { FacilityCategory } from '../types';
import { FACILITY_CATEGORY_LABELS, FACILITY_CATEGORY_EMOJIS, FACILITY_CATEGORY_TW_COLORS } from '../utils/constants';
import { haversineDistance } from '../utils/algorithms';

const FacilitySearchPage: React.FC = () => {
  const loading = usePreloadMapData();
  const navigate = useNavigate();
  const { addTab } = useTabStore();
  const { pushMessage } = useSidePanelStore();
  const { adminFacilities, adminDestinations: DESTINATIONS, viewDestination } = useAdminStore();
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<FacilityCategory | 'all'>('all');
  const [destFilter, setDestFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'hot' | 'name'>('hot');
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [listScrollTop, setListScrollTop] = useState(0);
  const deferredQuery = useDeferredValue(query);
  const deferredCategoryFilter = useDeferredValue(categoryFilter);
  const deferredDestFilter = useDeferredValue(destFilter);
  const deferredSortBy = useDeferredValue(sortBy);

  useEffect(() => {
    void useAdminStore.getState().ensureDestinationsLoaded();
  }, []);

  // 所有已有的类别
  const availableCategories = useMemo(() => {
    const cats = new Set(adminFacilities.map(f => f.category));
    return Array.from(cats);
  }, [adminFacilities]);

  const distanceByFacilityId = useMemo(() => {
    const map = new Map<string, number>();
    if (!userLocation) return map;
    for (const fac of adminFacilities) {
      map.set(fac.id, haversineDistance(userLocation.lat, userLocation.lng, fac.lat, fac.lng));
    }
    return map;
  }, [userLocation, adminFacilities]);

  // 过滤 + 排序
  const filtered = useMemo(() => {
    let result = adminFacilities.filter(f => {
      const matchCat = deferredCategoryFilter === 'all' || f.category === deferredCategoryFilter;
      const matchDest = deferredDestFilter === 'all' || f.destinationId === deferredDestFilter;
      const matchQ = !deferredQuery || f.name.includes(deferredQuery);
      return matchCat && matchDest && matchQ;
    });
    if (deferredSortBy === 'hot') result = [...result].sort((a, b) => (b.hotScore || 0) - (a.hotScore || 0));
    else result = [...result].sort((a, b) => a.name.localeCompare(b.name, 'zh'));
    return result;
  }, [adminFacilities, deferredQuery, deferredCategoryFilter, deferredDestFilter, deferredSortBy]);

  // 按类别统计数量（用于快捷过滤卡）
  const categoryStats = useMemo(() => {
    const stats: Record<string, number> = { all: adminFacilities.length };
    adminFacilities.forEach(f => {
      stats[f.category] = (stats[f.category] || 0) + 1;
    });
    return stats;
  }, [adminFacilities]);

  const goToDestination = (destId: string) => {
    void viewDestination(destId);
    addTab({
      title: DESTINATIONS.find(d => d.id === destId)?.name || '目的地',
      route: `/destination/${destId}`,
      icon: 'destination',
      closable: true,
    });
    navigate(`/destination/${destId}`);
  };

  const goToFacility = (destId: string, facilityId: string, facilityName: string) => {
    const destName = DESTINATIONS.find(d => d.id === destId)?.name || '目的地';
    void viewDestination(destId);
    addTab({
      title: `${destName}-${facilityName}`,
      route: `/map?dest=${destId}&facility=${facilityId}`,
      icon: 'map',
      closable: true,
    });
    navigate(`/map?dest=${destId}&facility=${facilityId}`);
  };

  const requestUserLocation = () => {
    if (!navigator.geolocation) {
      pushMessage({
        type: 'non-clickable',
        title: '定位失败',
        content: '当前设备不支持定位',
        source: 'location',
        recommendScore: 0.2,
      });
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating(false);
      },
      () => {
        setLocating(false);
        pushMessage({
          type: 'non-clickable',
          title: '定位失败',
          content: '请检查定位权限',
          source: 'location',
          recommendScore: 0.3,
        });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  };

  const formatDistance = (distance: number | undefined): string => {
    if (!Number.isFinite(distance)) return '距离未知';
    if ((distance as number) < 1000) return `${Math.round(distance as number)}m`;
    return `${((distance as number) / 1000).toFixed(1)}km`;
  };

  const VIRTUAL_ITEM_HEIGHT = 92;
  const VIRTUAL_OVERSCAN = 8;
  const virtualEnabled = !(destFilter === 'all' && !query && categoryFilter === 'all');
  const virtualTotal = filtered.length;
  const virtualStart = virtualEnabled ? Math.max(0, Math.floor(listScrollTop / VIRTUAL_ITEM_HEIGHT) - VIRTUAL_OVERSCAN) : 0;
  const virtualEnd = virtualEnabled ? Math.min(virtualTotal, Math.ceil((listScrollTop + 800) / VIRTUAL_ITEM_HEIGHT) + VIRTUAL_OVERSCAN) : virtualTotal;
  const renderList = virtualEnabled ? filtered.slice(virtualStart, virtualEnd) : filtered;
  const padTop = virtualEnabled ? virtualStart * VIRTUAL_ITEM_HEIGHT : 0;
  const padBottom = virtualEnabled ? Math.max(0, (virtualTotal - virtualEnd) * VIRTUAL_ITEM_HEIGHT) : 0;

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-primary-200 border-t-primary-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* 头部 */}
      <div className="flex-shrink-0 px-6 py-4 glass border-b border-white/50">
        <h2 className="text-lg font-bold text-primary-900 mb-3">设施查询</h2>

        {/* 搜索框 */}
        <div className="flex items-center gap-2 bg-white/60 rounded-xl px-3 py-2 border border-primary-100 mb-3">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input
            type="text" value={query} onChange={e => setQuery(e.target.value)}
            placeholder="搜索设施名称（如：卫生间、食堂...）"
            className="flex-1 bg-transparent text-sm text-primary-900 placeholder-text-muted outline-none"
          />
          {query && (
            <button onClick={() => setQuery('')} className="text-text-muted hover:text-primary-500 cursor-pointer">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          )}
        </div>

        {/* 快捷类别卡片 */}
        <div className="flex gap-2 flex-wrap mb-3">
          <button onClick={() => setCategoryFilter('all')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer border ${categoryFilter === 'all' ? 'bg-primary-500 text-white border-primary-500 shadow-sm' : 'bg-white/60 text-text-secondary border-primary-100 hover:border-primary-300'}`}>
            全部 <span className="font-bold">{categoryStats.all}</span>
          </button>
          {availableCategories.map(cat => (
            <button key={cat} onClick={() => setCategoryFilter(cat)}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer border ${categoryFilter === cat ? 'bg-primary-500 text-white border-primary-500 shadow-sm' : `${FACILITY_CATEGORY_TW_COLORS[cat]} text-text-secondary hover:border-primary-300`}`}>
              {FACILITY_CATEGORY_EMOJIS[cat]} {FACILITY_CATEGORY_LABELS[cat]}
              <span className="font-bold ml-0.5">{categoryStats[cat] || 0}</span>
            </button>
          ))}
        </div>

        {/* 目的地 + 排序 */}
        <div className="flex items-center gap-2">
          <select value={destFilter} onChange={e => setDestFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl text-xs bg-white/60 border border-primary-100 text-text-secondary outline-none cursor-pointer">
            <option value="all">全部目的地</option>
            {DESTINATIONS.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select value={sortBy} onChange={e => setSortBy(e.target.value as 'hot' | 'name')}
            className="px-3 py-1.5 rounded-xl text-xs bg-white/60 border border-primary-100 text-text-secondary outline-none cursor-pointer">
            <option value="hot">按热度</option>
            <option value="name">按名称</option>
          </select>
          <button
            type="button"
            onClick={requestUserLocation}
            className="px-3 py-1.5 rounded-xl text-xs bg-white/60 border border-primary-100 text-primary-700 hover:bg-white transition-colors cursor-pointer"
          >
            {locating ? '定位中...' : userLocation ? '已定位' : '获取定位'}
          </button>
          <span className="ml-auto text-xs text-text-muted">{filtered.length} 个设施</span>
        </div>
      </div>

      {/* 设施列表 */}
      <div className="flex-1 overflow-y-auto p-6" onScroll={(e) => setListScrollTop(e.currentTarget.scrollTop)}>
        {/* 按目的地分组（仅在"全部目的地"时） */}
        {destFilter === 'all' && !query && categoryFilter === 'all' ? (
          // 分组展示
          <div className="space-y-5">
            {DESTINATIONS.filter(d => adminFacilities.some(f => f.destinationId === d.id)).map(dest => {
              const destFacs = filtered.filter(f => f.destinationId === dest.id);
              if (destFacs.length === 0) return null;
              return (
                <div key={dest.id}>
                  <div className="flex items-center gap-2 mb-2">
                    <span className={dest.type === 'scenic' ? 'badge-scenic' : 'badge-campus'}>
                      {dest.type === 'scenic' ? '景区' : '校园'}
                    </span>
                    <button onClick={() => goToDestination(dest.id)}
                      className="text-sm font-semibold text-primary-900 hover:text-primary-600 cursor-pointer transition-colors">
                      {dest.name}
                    </button>
                    <span className="text-xs text-text-muted">({destFacs.length} 个设施)</span>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {destFacs.map(fac => (
                      <FacilityCard
                        key={fac.id}
                        fac={fac}
                        destName={dest.name}
                        distanceText={userLocation ? formatDistance(distanceByFacilityId.get(fac.id)) : '~距离待计算'}
                        onGoToDest={() => goToDestination(dest.id)}
                        onGoToFacility={() => goToFacility(dest.id, fac.id, fac.name)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          // 平铺列表
          <div className="space-y-2">
            {virtualEnabled && padTop > 0 && <div style={{ height: padTop }} />}
            {renderList.map(fac => {
              const dest = DESTINATIONS.find(d => d.id === fac.destinationId);
              return (
                <FacilityCard
                  key={fac.id}
                  fac={fac}
                  destName={dest?.name || ''}
                  distanceText={userLocation ? formatDistance(distanceByFacilityId.get(fac.id)) : '~距离待计算'}
                  onGoToDest={() => dest && goToDestination(dest.id)}
                  onGoToFacility={() => dest && goToFacility(dest.id, fac.id, fac.name)}
                />
              );
            })}
            {virtualEnabled && padBottom > 0 && <div style={{ height: padBottom }} />}
            {filtered.length === 0 && (
              <div className="text-center py-16 text-text-muted">
                <div className="text-4xl mb-3">🔍</div>
                <div className="text-sm">未找到相关设施</div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// 设施卡片子组件
const FacilityCard: React.FC<{
  fac: { id: string; name: string; category: FacilityCategory; hotScore?: number; floor?: number; isOpen?: boolean };
  destName: string;
  distanceText: string;
  onGoToDest: () => void;
  onGoToFacility: () => void;
}> = ({ fac, destName, distanceText, onGoToDest, onGoToFacility }) => (
  <button
    type="button"
    onClick={onGoToFacility}
    className={`w-full text-left glass rounded-xl px-4 py-3 flex items-center gap-3 border transition-colors hover:border-primary-300 cursor-pointer ${FACILITY_CATEGORY_TW_COLORS[fac.category]}`}
  >
    <div className="w-9 h-9 rounded-lg bg-white/80 flex items-center justify-center flex-shrink-0 text-base shadow-sm">
      {FACILITY_CATEGORY_EMOJIS[fac.category]}
    </div>
    <div className="flex-1 min-w-0">
      <div className="text-sm font-medium text-primary-900">{fac.name}</div>
      <div className="flex items-center gap-2 mt-0.5">
        <span className="text-xs text-text-muted">{FACILITY_CATEGORY_LABELS[fac.category]}</span>
        {fac.floor !== undefined && (
          <span className="text-xs text-primary-400">· {fac.floor}楼</span>
        )}
        {destName && (
          <span
            role="button"
            tabIndex={0}
            onClick={(e) => {
              e.stopPropagation();
              onGoToDest();
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                e.stopPropagation();
                onGoToDest();
              }
            }}
            className="text-xs text-primary-500 hover:underline cursor-pointer"
          >
            · {destName} →
          </span>
        )}
      </div>
    </div>
    <div className="text-right flex-shrink-0">
      {fac.hotScore ? (
        <div className="text-xs text-orange-500 font-medium">{fac.hotScore}</div>
      ) : null}
      {fac.isOpen !== undefined && (
        <div className={`text-xs font-medium ${fac.isOpen ? 'text-green-500' : 'text-red-400'}`}>
          {fac.isOpen ? '开放' : '关闭'}
        </div>
      )}
      <div className="text-xs text-text-muted/60 mt-0.5">
        {distanceText}
      </div>
    </div>
  </button>
);

export default FacilitySearchPage;
