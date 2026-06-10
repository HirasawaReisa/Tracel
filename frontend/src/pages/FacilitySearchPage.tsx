import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdminStore, useSidePanelStore, useTabStore } from '@/store';
import type { Destination, Facility, FacilityCategory } from '../types';
import type { PaginatedResponse } from '../lib/api';
import { api } from '../lib/api';
import { haversineDistance } from '../utils/algorithms';
import { fuzzyMatchAny } from '../utils/fuzzyPinyinSearch';
import { isJunctionFacility } from '../utils/junction';

const PAGE_SIZE = 100;

type CategoryMeta = {
  value: string;
  categories: FacilityCategory[];
  label: string;
  emoji: string;
  color: string;
  aliases?: string[];
};

const CATEGORY_META: CategoryMeta[] = [
  { value: 'toilet-restroom', categories: ['toilet', 'restroom'], label: '卫生间', emoji: '🚻', color: 'bg-blue-50 border-blue-200', aliases: ['厕所', '洗手间', 'toilet', 'restroom'] },
  { value: 'spot-scenic', categories: ['spot', 'scenic_spot'], label: '景点', emoji: '🏞️', color: 'bg-yellow-50 border-yellow-200', aliases: ['景点/场所', '参观点', '游览点', 'spot'] },
  { value: 'dormitory', categories: ['dormitory'], label: '宿舍楼', emoji: '🏠', color: 'bg-slate-50 border-slate-200', aliases: ['宿舍', '寝室'] },
  { value: 'teaching', categories: ['teaching'], label: '教学楼', emoji: '🏫', color: 'bg-indigo-50 border-indigo-200', aliases: ['教学', '教室', '教学区'] },
  { value: 'building', categories: ['building'], label: '建筑物', emoji: '🏢', color: 'bg-indigo-50 border-indigo-200', aliases: ['建筑', '楼宇'] },
  { value: 'office', categories: ['office'], label: '办公楼', emoji: '🏛️', color: 'bg-sky-50 border-sky-200', aliases: ['办公室', '行政楼'] },
  { value: 'education', categories: ['education'], label: '教育设施', emoji: '🎓', color: 'bg-violet-50 border-violet-200', aliases: ['学校', '学院', '教育'] },
  { value: 'restaurant', categories: ['restaurant'], label: '饭店', emoji: '🍜', color: 'bg-orange-50 border-orange-200', aliases: ['餐厅', '餐馆', '吃饭'] },
  { value: 'canteen', categories: ['canteen'], label: '食堂', emoji: '🍽️', color: 'bg-orange-50 border-orange-200', aliases: ['餐厅', '饭堂'] },
  { value: 'cafe', categories: ['cafe'], label: '咖啡馆', emoji: '☕', color: 'bg-amber-50 border-amber-200', aliases: ['咖啡', '茶饮'] },
  { value: 'supermarket', categories: ['supermarket'], label: '超市/便利店', emoji: '🛒', color: 'bg-green-50 border-green-200', aliases: ['便利店', '超市', '卖场'] },
  { value: 'shop', categories: ['shop'], label: '商店', emoji: '🛍️', color: 'bg-purple-50 border-purple-200', aliases: ['店铺', '小卖部'] },
  { value: 'service', categories: ['service'], label: '服务设施', emoji: '🧭', color: 'bg-cyan-50 border-cyan-200', aliases: ['服务', '公共服务'] },
  { value: 'library', categories: ['library'], label: '图书馆', emoji: '📚', color: 'bg-violet-50 border-violet-200', aliases: ['阅览室', '书馆'] },
  { value: 'parking', categories: ['parking'], label: '停车场', emoji: '🅿️', color: 'bg-slate-50 border-slate-200', aliases: ['停车', '车位'] },
  { value: 'firstaid', categories: ['firstaid'], label: '急救点', emoji: '🏥', color: 'bg-red-50 border-red-200', aliases: ['医务室', '医疗', '急救'] },
  { value: 'other', categories: ['other'], label: '其他设施', emoji: '📍', color: 'bg-gray-50 border-gray-200', aliases: ['其他'] },
];

const CATEGORY_BY_VALUE = new Map(CATEGORY_META.flatMap((item) => item.categories.map((category) => [category, item] as const)));
const CATEGORY_BY_FILTER = new Map(CATEGORY_META.map((item) => [item.value, item]));

type SortMode = 'hot' | 'name' | 'distance';

function useDebouncedValue<T>(value: T, delayMs: number): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}

function getCategoryMeta(category: string | null | undefined) {
  return CATEGORY_BY_VALUE.get((category || 'other') as FacilityCategory) ?? CATEGORY_BY_VALUE.get('other')!;
}

function getCategoryParam(value: string | undefined): string | undefined {
  if (!value) return undefined;
  return CATEGORY_BY_FILTER.get(value)?.categories.join(',') ?? value;
}

function isDisplayableFacility(facility: Facility): boolean {
  return !isJunctionFacility(facility) && facility.category !== 'gate' && facility.category !== 'road';
}

function formatDistance(distance: number | undefined): string {
  if (!Number.isFinite(distance)) return '距离未知';
  if ((distance as number) < 1000) return `${Math.round(distance as number)} 米`;
  return `${((distance as number) / 1000).toFixed(1)} 公里`;
}

function mergeFacilities(primary: Facility[], secondary: Facility[]): Facility[] {
  const merged = new Map<string, Facility>();
  for (const item of primary) merged.set(item.id, item);
  for (const item of secondary) merged.set(item.id, item);
  return Array.from(merged.values());
}

function buildQueryPath(params: {
  page: number;
  destinationId?: string;
  category?: string;
  search?: string;
}): string {
  const query = new URLSearchParams();
  query.set('page', String(params.page));
  query.set('limit', String(PAGE_SIZE));
  if (params.destinationId) query.set('destinationId', params.destinationId);
  if (params.category) query.set('category', params.category);
  if (params.search) query.set('search', params.search);
  return `/facilities?${query.toString()}`;
}

function findCategoryHint(query: string): string | undefined {
  if (!query.trim()) return undefined;
  return CATEGORY_META.find((item) => fuzzyMatchAny(query, [item.label, item.value, ...(item.aliases ?? [])]))?.value;
}

function findDestinationHint(query: string, destinations: Destination[]): Destination | undefined {
  if (!query.trim()) return undefined;
  return destinations.find((item) => fuzzyMatchAny(query, [item.name, item.category, item.location?.city]));
}

const FacilitySearchPage: React.FC = () => {
  const navigate = useNavigate();
  const { addTab } = useTabStore();
  const { pushMessage } = useSidePanelStore();
  const {
    adminDestinations: destinations,
    ensureDestinationsLoaded,
    viewDestination,
  } = useAdminStore();

  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string | 'all'>('all');
  const [destFilter, setDestFilter] = useState('all');
  const [sortBy, setSortBy] = useState<SortMode>('hot');
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [facilities, setFacilities] = useState<Facility[]>([]);

  const debouncedQuery = useDebouncedValue(query.trim(), 300);
  const destinationMap = useMemo(
    () => new Map(destinations.map((item) => [item.id, item])),
    [destinations]
  );

  const categoryHint = useMemo(
    () => (categoryFilter === 'all' ? findCategoryHint(debouncedQuery) : undefined),
    [categoryFilter, debouncedQuery]
  );
  const destinationHint = useMemo(
    () => (destFilter === 'all' && !categoryHint ? findDestinationHint(debouncedQuery, destinations) : undefined),
    [categoryHint, debouncedQuery, destFilter, destinations]
  );

  const effectiveCategory = getCategoryParam(categoryFilter !== 'all' ? categoryFilter : categoryHint);
  const effectiveDestinationId = destFilter !== 'all' ? destFilter : destinationHint?.id;
  const backendSearch = debouncedQuery && !categoryHint && !destinationHint ? debouncedQuery : '';

  useEffect(() => {
    void ensureDestinationsLoaded();
  }, [ensureDestinationsLoaded]);

  useEffect(() => {
    let cancelled = false;

    queueMicrotask(() => {
      if (cancelled) return;
      setLoading(true);
      setError('');
    });

    void (async () => {
      try {
        const response = await api.get<PaginatedResponse<Facility>>(buildQueryPath({
          page,
          destinationId: effectiveDestinationId,
          category: effectiveCategory,
          search: backendSearch,
        }));
        const visible = response.data.filter(isDisplayableFacility);
        if (cancelled) return;
        setFacilities((prev) => (page === 1 ? visible : mergeFacilities(prev, visible)));
        setTotalPages(Math.max(1, response.pagination.totalPages));
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : '设施查询失败');
        setFacilities([]);
        setTotalPages(1);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [backendSearch, effectiveCategory, effectiveDestinationId, page]);

  const displayedFacilities = useMemo(() => {
    const distanceById = new Map<string, number>();
    if (userLocation) {
      for (const item of facilities) {
        distanceById.set(item.id, haversineDistance(userLocation.lat, userLocation.lng, item.lat, item.lng));
      }
    }

    return [...facilities].sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name, 'zh');
      if (sortBy === 'distance' && userLocation) {
        return (distanceById.get(a.id) ?? Number.POSITIVE_INFINITY) - (distanceById.get(b.id) ?? Number.POSITIVE_INFINITY);
      }
      return (b.hotScore ?? 0) - (a.hotScore ?? 0);
    });
  }, [facilities, sortBy, userLocation]);

  const resetPage = () => {
    setPage(1);
    setFacilities([]);
  };

  const handleQueryChange = (value: string) => {
    setQuery(value);
    resetPage();
  };

  const handleCategoryChange = (value: string | 'all') => {
    setCategoryFilter(value);
    resetPage();
  };

  const handleDestinationChange = (value: string) => {
    setDestFilter(value);
    resetPage();
  };

  const goToDestination = (destId: string) => {
    const destination = destinationMap.get(destId);
    void viewDestination(destId);
    addTab({
      title: destination?.name || '目的地',
      route: `/destination/${destId}`,
      icon: 'destination',
      closable: true,
    });
    navigate(`/destination/${destId}`);
  };

  const goToFacility = (facility: Facility) => {
    const destination = destinationMap.get(facility.destinationId);
    void viewDestination(facility.destinationId);
    addTab({
      title: `${destination?.name || '目的地'}-${facility.name}`,
      route: `/map?dest=${facility.destinationId}&facility=${facility.id}`,
      icon: 'map',
      closable: true,
    });
    navigate(`/map?dest=${facility.destinationId}&facility=${facility.id}`);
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
        if (sortBy !== 'distance') setSortBy('distance');
      },
      () => {
        setLocating(false);
        pushMessage({
          type: 'non-clickable',
          title: '定位失败',
          content: '请检查浏览器定位权限',
          source: 'location',
          recommendScore: 0.3,
        });
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="flex-shrink-0 px-6 py-4 glass border-b border-white/50">
        <div className="flex items-start justify-between gap-4 mb-3">
          <div>
            <h2 className="text-lg font-bold text-primary-900">设施查询</h2>
          </div>
        </div>

        <div className="flex items-center gap-2 bg-white/70 rounded-xl px-3 py-2 border border-primary-100 mb-3">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            value={query}
            onChange={(event) => handleQueryChange(event.target.value)}
            placeholder="搜索设施名称、类别、目的地或拼音，例如：卫生间、食堂、qinghua"
            className="flex-1 bg-transparent text-sm text-primary-900 placeholder-text-muted outline-none"
          />
          {query && (
            <button type="button" onClick={() => handleQueryChange('')} className="text-text-muted hover:text-primary-500 cursor-pointer">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          )}
        </div>

        <div className="flex gap-2 flex-wrap mb-3">
          <button
            type="button"
            onClick={() => handleCategoryChange('all')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer border ${categoryFilter === 'all' ? 'bg-primary-500 text-white border-primary-500 shadow-sm' : 'bg-white/60 text-text-secondary border-primary-100 hover:border-primary-300'}`}
          >
            全部类别
          </button>
          {CATEGORY_META.map((category) => (
            <button
              key={category.value}
              type="button"
              onClick={() => handleCategoryChange(category.value)}
              className={`flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer border ${categoryFilter === category.value ? 'bg-primary-500 text-white border-primary-500 shadow-sm' : `${category.color} text-text-secondary hover:border-primary-300`}`}
            >
              {category.emoji} {category.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={destFilter}
            onChange={(event) => handleDestinationChange(event.target.value)}
            className="px-3 py-1.5 rounded-xl text-xs bg-white/70 border border-primary-100 text-text-secondary outline-none cursor-pointer max-w-[260px]"
          >
            <option value="all">全部目的地</option>
            {destinations.map((destination) => (
              <option key={destination.id} value={destination.id}>{destination.name}</option>
            ))}
          </select>
          <select
            value={sortBy}
            onChange={(event) => setSortBy(event.target.value as SortMode)}
            className="px-3 py-1.5 rounded-xl text-xs bg-white/70 border border-primary-100 text-text-secondary outline-none cursor-pointer"
          >
            <option value="hot">按热度排序</option>
            <option value="name">按名称排序</option>
            <option value="distance" disabled={!userLocation}>按距离排序</option>
          </select>
          <button
            type="button"
            onClick={requestUserLocation}
            className="px-3 py-1.5 rounded-xl text-xs bg-white/70 border border-primary-100 text-primary-700 hover:bg-white transition-colors cursor-pointer"
          >
            {locating ? '定位中...' : userLocation ? '已定位，可按距离排序' : '获取定位'}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-6">
        {error && (
          <div className="mb-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        {loading && displayedFacilities.length === 0 ? (
          <div className="h-full flex items-center justify-center">
            <div className="flex items-center gap-2 text-sm text-text-muted">
              <span className="w-4 h-4 rounded-full border-2 border-primary-200 border-t-primary-500 animate-spin" />
              正在查询设施...
            </div>
          </div>
        ) : displayedFacilities.length === 0 ? (
          <div className="text-center py-16 text-text-muted">
            <div className="text-4xl mb-3">🔎</div>
            <div className="text-sm font-medium text-primary-900">未找到相关设施</div>
            <div className="text-xs mt-1">可以尝试减少关键词，或先选择目的地/类别再搜索。</div>
          </div>
        ) : (
          <div className="space-y-2">
            {displayedFacilities.map((facility) => (
              <FacilityCard
                key={facility.id}
                facility={facility}
                destination={destinationMap.get(facility.destinationId)}
                userLocation={userLocation}
                onGoToDestination={() => goToDestination(facility.destinationId)}
                onGoToFacility={() => goToFacility(facility)}
              />
            ))}
            {page < totalPages && (
              <button
                type="button"
                disabled={loading}
                onClick={() => setPage((value) => value + 1)}
                className="w-full rounded-xl border border-primary-100 bg-white/70 px-4 py-3 text-sm text-primary-700 hover:bg-white disabled:opacity-60 cursor-pointer"
              >
                {loading ? '加载中...' : `加载更多（第 ${page}/${totalPages} 页）`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

const FacilityCard: React.FC<{
  facility: Facility;
  destination?: Destination;
  userLocation: { lat: number; lng: number } | null;
  onGoToDestination: () => void;
  onGoToFacility: () => void;
}> = ({ facility, destination, userLocation, onGoToDestination, onGoToFacility }) => {
  const category = getCategoryMeta(facility.category);
  const distance = userLocation
    ? haversineDistance(userLocation.lat, userLocation.lng, facility.lat, facility.lng)
    : undefined;

  return (
    <button
      type="button"
      onClick={onGoToFacility}
      className={`w-full text-left glass rounded-xl px-4 py-3 flex items-center gap-3 border transition-colors hover:border-primary-300 cursor-pointer ${category.color}`}
    >
      <div className="w-9 h-9 rounded-lg bg-white/80 flex items-center justify-center flex-shrink-0 text-base shadow-sm">
        {category.emoji}
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium text-primary-900 truncate">{facility.name}</div>
        <div className="flex items-center gap-2 mt-0.5 flex-wrap">
          <span className="text-xs text-text-muted">{category.label}</span>
          {typeof facility.floor === 'number' && <span className="text-xs text-primary-400">{facility.floor} 层</span>}
          {destination && (
            <span
              role="button"
              tabIndex={0}
              onClick={(event) => {
                event.stopPropagation();
                onGoToDestination();
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  event.stopPropagation();
                  onGoToDestination();
                }
              }}
              className="text-xs text-primary-500 hover:underline cursor-pointer"
            >
              {destination.name} →
            </span>
          )}
        </div>
      </div>
      <div className="text-right flex-shrink-0">
        {typeof facility.hotScore === 'number' && (
          <div className="text-xs text-orange-500 font-medium">热度 {Math.round(facility.hotScore)}</div>
        )}
        {typeof facility.isOpen === 'boolean' && (
          <div className={`text-xs font-medium ${facility.isOpen ? 'text-green-500' : 'text-red-400'}`}>
            {facility.isOpen ? '开放' : '关闭'}
          </div>
        )}
        <div className="text-xs text-text-muted/70 mt-0.5">{formatDistance(distance)}</div>
      </div>
    </button>
  );
};

export default FacilitySearchPage;
