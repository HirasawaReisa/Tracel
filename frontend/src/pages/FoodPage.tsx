import React, { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdminStore } from '@/store';
import { useTabStore, useSidePanelStore } from '@/store';
import { recordBehavior } from '../utils/recommendation';
import { topKBy } from '../utils/algorithms';
import { haversineDistance } from '../utils/algorithms';
import { fuzzyMatchAny } from '../utils/fuzzyPinyinSearch';
import { resolveAssetUrl } from '../lib/api';

const CUISINE_LABELS: Record<string, string> = {
  american: '美式', arab: '阿拉伯', asian: '亚洲', bagel: '贝果', baozi: '包子',
  barbecue: '烧烤', bavarian: '巴伐利亚', beef_bowl: '牛肉饭', breakfast: '早餐',
  bubble_tea: '奶茶', burger: '汉堡', cake: '蛋糕', canadian: '加拿大',
  cantonese: '粤菜', chicken: '鸡肉', chicken_steak: '鸡排', chinese: '中餐',
  coffee_shop: '咖啡', curry: '咖喱', dessert: '甜品', drinks: '饮品',
  duck: '烤鸭', dumplings: '饺子', european: '欧洲菜', fine_dining: '精致餐饮',
  fish: '鱼鲜', french: '法式', fried_bun: '煎包', fries: '薯条',
  german: '德式', grill: '烧烤', hot_pot: '火锅', hotpot: '火锅',
  ice_cream: '冰淇淋', indian: '印度菜', international: '国际', italian: '意大利',
  italian_pizza: '意大利披萨', japanese: '日料', jiaozi: '饺子', juice: '果汁',
  kebab: '烤肉', korean: '韩餐', local: '本地菜', malatang: '麻辣烫',
  malaysian: '马来西亚', mediterranean: '地中海', mexican: '墨西哥',
  muslim: '清真', mutton: '羊肉', noodle: '面食', noodles: '面食',
  oriental: '东方菜', pancake: '煎饼', pasta: '意面', pizza: '披萨',
  ramen: '拉面', regional: '地方菜', russian: '俄式', salad: '沙拉',
  sandwich: '三明治', seafood: '海鲜', shanxi: '山西菜', spanish: '西班牙',
  steak: '牛排', steak_house: '牛排馆', sushi: '寿司', szechuan: '川菜',
  taiwanese: '台湾菜', tea: '茶饮', tex_mex: '墨西哥风味', thai: '泰式',
  vietnamese: '越南菜', western: '西餐', хлеб: '面包',
  Iberian: '伊比利亚', iberian: '伊比利亚',
  // 以下已是中文，保持原样
  刀削面: '刀削面', 包子: '包子', 咖啡轻食: '咖啡轻食',
  川菜: '川菜', 快餐: '快餐', 本地餐饮: '本地餐饮',
  湘菜: '湘菜', 综合餐饮: '综合餐饮',
};

function cuisineLabel(c: string): string {
  if (c.includes(';')) {
    return c.split(';').map(part => CUISINE_LABELS[part.trim()] || part.trim()).join(' / ');
  }
  return CUISINE_LABELS[c] || c;
}

const FoodPage: React.FC = () => {
  const { adminFoods: FOODS, adminDestinations: DESTINATIONS, adminFacilities: FACILITIES, rateFood, viewFood } = useAdminStore();
  const navigate = useNavigate();
  const { addTab } = useTabStore();
  const { pushMessage } = useSidePanelStore();
  const [query, setQuery] = useState('');
  const [cuisine, setCuisine] = useState('全部');
  const [destFilter, setDestFilter] = useState('all');
  const [sortMode, setSortMode] = useState<'hot' | 'rating' | 'distance'>('hot');
  const [activeView, setActiveView] = useState<'all' | 'top10'>('top10');
  const [visibleCount, setVisibleCount] = useState(80);
  const [filtersExpanded, setFiltersExpanded] = useState(false);
  const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);
  const [locating, setLocating] = useState(false);
  const [hoverRatingByFoodId, setHoverRatingByFoodId] = useState<Record<string, number>>({});
  const [ratingPendingFoodId, setRatingPendingFoodId] = useState<string | null>(null);
  const [listScrollTop, setListScrollTop] = useState(0);
  const deferredQuery = useDeferredValue(query);
  const deferredCuisine = useDeferredValue(cuisine);
  const deferredDestFilter = useDeferredValue(destFilter);
  const deferredSortMode = useDeferredValue(sortMode);

  useEffect(() => {
    void useAdminStore.getState().ensureFoodsLoaded();
    void useAdminStore.getState().ensureDestinationsLoaded();
  }, []);

  // Defensive dedup: avoid duplicate React keys and repeated cards.
  const foods = useMemo(() => {
    const byId = new Map<string, typeof FOODS[number]>();
    for (const f of FOODS) byId.set(f.id, f);
    return Array.from(byId.values());
  }, [FOODS]);

  // 菜系 & 目的地选项
  const cuisines = useMemo(() => ['全部', ...Array.from(new Set(foods.map(f => f.cuisine)))], [foods]);
  const destOptions = useMemo(() => {
    const ids = new Set(foods.map(f => f.destinationId));
    return DESTINATIONS.filter(d => ids.has(d.id));
  }, [foods, DESTINATIONS]);

  const facilityPointMap = useMemo(() => {
    const map = new Map<string, { lat: number; lng: number }>();
    for (const fac of FACILITIES) {
      map.set(fac.id, { lat: fac.lat, lng: fac.lng });
    }
    return map;
  }, [FACILITIES]);

  const distanceByFoodId = useMemo(() => {
    const map = new Map<string, number>();
    if (!userLocation) return map;

    for (const food of foods) {
      let target: { lat: number; lng: number } | null = null;

      if (food.facilityId) {
        const facPoint = facilityPointMap.get(food.facilityId);
        if (facPoint) target = facPoint;
      }

      if (!target) {
        const dest = DESTINATIONS.find((d) => d.id === food.destinationId);
        if (dest) {
          const lat = typeof dest.lat === 'number' ? dest.lat : dest.location.lat;
          const lng = typeof dest.lng === 'number' ? dest.lng : dest.location.lng;
          target = { lat, lng };
        }
      }

      if (target) {
        map.set(food.id, haversineDistance(userLocation.lat, userLocation.lng, target.lat, target.lng));
      }
    }

    return map;
  }, [userLocation, foods, facilityPointMap, DESTINATIONS]);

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

  const filteredBase = useMemo(() => {
    return foods.filter(f => {
      const matchCuisine = deferredCuisine === '全部' || f.cuisine === deferredCuisine;
      const matchDest = deferredDestFilter === 'all' || f.destinationId === deferredDestFilter;
      const matchQ = !deferredQuery || fuzzyMatchAny(deferredQuery, [f.name, f.cuisine, f.restaurant]);
      return matchCuisine && matchDest && matchQ;
    });
  }, [deferredQuery, deferredCuisine, deferredDestFilter, foods]);

  const compareBySortMode = useMemo(() => {
    if (deferredSortMode === 'hot') {
      return (a: typeof foods[number], b: typeof foods[number]) =>
        (a.hotScore ?? -1) - (b.hotScore ?? -1);
    }
    if (deferredSortMode === 'rating') {
      return (a: typeof foods[number], b: typeof foods[number]) => {
        const ar = a.rating ?? -1;
        const br = b.rating ?? -1;
        if (ar !== br) return ar - br;
        return (a.ratingCount ?? 0) - (b.ratingCount ?? 0);
      };
    }
    return (a: typeof foods[number], b: typeof foods[number]) => {
      const da = distanceByFoodId.get(a.id) ?? Number.POSITIVE_INFINITY;
      const db = distanceByFoodId.get(b.id) ?? Number.POSITIVE_INFINITY;
      return db - da;
    };
  }, [deferredSortMode, distanceByFoodId, foods]);

  const top10 = useMemo(
    () => topKBy(filteredBase, compareBySortMode, 10),
    [filteredBase, compareBySortMode]
  );

  // 全部视图：保留完整排序
  const filtered = useMemo(
    () => [...filteredBase].sort((a, b) => compareBySortMode(b, a)),
    [filteredBase, compareBySortMode]
  );

  const displayList = activeView === 'top10' ? top10 : filtered;
  const visibleList = activeView === 'top10' ? displayList : displayList.slice(0, visibleCount);
  const sortModeLabel = sortMode === 'hot'
    ? '按热度'
    : sortMode === 'rating'
      ? '按评分'
      : '按距离';
  const currentDestLabel = destFilter === 'all'
    ? '全部目的地'
    : (destOptions.find((d) => d.id === destFilter)?.name || '全部目的地');

  const goNavigateFood = (foodId: string) => {
    const food = foods.find(f => f.id === foodId);
    if (!food) return;
    const dest = DESTINATIONS.find(d => d.id === food.destinationId);
    if (!dest) return;
    void viewFood(foodId);
    recordBehavior({
      type: 'navigation',
      itemId: food.id,
      itemType: 'food',
      destinationId: dest.id,
      category: dest.category,
      tags: [food.cuisine, dest.type, ...dest.tags].filter(Boolean),
      timestamp: new Date().toISOString(),
    });

    const mapRoute = food.facilityId
      ? `/map?dest=${dest.id}&facility=${food.facilityId}`
      : `/map?dest=${dest.id}`;
    addTab({ title: `导航 ${dest.name}`, route: mapRoute, icon: 'map', closable: true });
    navigate(mapRoute);
    pushMessage({
      type: 'non-clickable',
      title: '美食导航',
      content: `正在规划前往 ${food.name}`,
      source: 'navigation',
      recommendScore: 0.9,
    });
  };

  const handleRateFood = async (foodId: string, score: number, event: React.MouseEvent<HTMLButtonElement>, hasRated: boolean) => {
    event.stopPropagation();
    if (hasRated || ratingPendingFoodId === foodId) return;
    try {
      setRatingPendingFoodId(foodId);
      await rateFood(foodId, score);
      setHoverRatingByFoodId((prev) => ({ ...prev, [foodId]: 0 }));
      pushMessage({
        type: 'non-clickable',
        title: '评分成功',
        content: '感谢你的评分反馈',
        source: 'food',
        recommendScore: 0.7,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '评分失败';
      pushMessage({
        type: 'non-clickable',
        title: '评分失败',
        content: msg,
        source: 'food',
        recommendScore: 0.5,
      });
    } finally {
      setRatingPendingFoodId(null);
    }
  };

  const StarRow = ({ foodId, rating, ratingCount, hasRated }: { foodId: string; rating: number | null; ratingCount?: number; hasRated?: boolean }) => (
    <div className="flex items-center gap-0.5">
      {[1,2,3,4,5].map(i => (
        <button
          key={i}
          type="button"
          onClick={(e) => { void handleRateFood(foodId, i, e, Boolean(hasRated)); }}
          onMouseEnter={(e) => {
            e.stopPropagation();
            if (hasRated) return;
            setHoverRatingByFoodId((prev) => ({ ...prev, [foodId]: i }));
          }}
          onMouseLeave={(e) => {
            e.stopPropagation();
            setHoverRatingByFoodId((prev) => ({ ...prev, [foodId]: 0 }));
          }}
          className={`cursor-pointer p-0.5 ${(hasRated || ratingPendingFoodId === foodId) ? 'opacity-50 cursor-not-allowed' : 'hover:scale-125 transition-transform'}`}
        >
          <svg width="10" height="10" viewBox="0 0 24 24"
            fill={i <= (hoverRatingByFoodId[foodId] || Math.round(rating ?? 0)) ? '#f97316' : 'none'}
            stroke={i <= (hoverRatingByFoodId[foodId] || Math.round(rating ?? 0)) ? '#f97316' : '#cbd5e1'}
            strokeWidth="2">
            <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
          </svg>
        </button>
      ))}
      <span className="text-xs text-text-muted ml-1">
        {typeof rating === 'number'
          ? `${rating.toFixed(1)}（${ratingCount ?? 0}人）`
          : ((ratingCount ?? 0) === 0 ? '暂无' : `暂无（${ratingCount ?? 0}人）`)}
      </span>
      {hasRated && <span className="text-[10px] text-orange-500 ml-1">已评</span>}
    </div>
  );

  React.useEffect(() => {
    setVisibleCount(80);
  }, [activeView, query, cuisine, destFilter, sortMode]);

  const VIRTUAL_ITEM_HEIGHT = 104;
  const VIRTUAL_OVERSCAN = 8;
  const virtualEnabled = activeView === 'all';
  const virtualTotal = visibleList.length;
  const virtualStart = virtualEnabled ? Math.max(0, Math.floor(listScrollTop / VIRTUAL_ITEM_HEIGHT) - VIRTUAL_OVERSCAN) : 0;
  const virtualEnd = virtualEnabled ? Math.min(virtualTotal, Math.ceil((listScrollTop + 800) / VIRTUAL_ITEM_HEIGHT) + VIRTUAL_OVERSCAN) : virtualTotal;
  const renderList = virtualEnabled ? visibleList.slice(virtualStart, virtualEnd) : visibleList;
  const padTop = virtualEnabled ? virtualStart * VIRTUAL_ITEM_HEIGHT : 0;
  const padBottom = virtualEnabled ? Math.max(0, (virtualTotal - virtualEnd) * VIRTUAL_ITEM_HEIGHT) : 0;

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* 头部 */}
      <div className="flex-shrink-0 px-6 py-4 glass border-b border-white/50">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-primary-900">美食推荐</h2>
          {/* 切换 全部 / Top10 */}
          <div className="flex bg-white/60 rounded-xl border border-primary-100 p-0.5">
            <button onClick={() => setActiveView('all')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${activeView === 'all' ? 'bg-primary-500 text-white shadow-sm' : 'text-text-secondary hover:text-primary-600'}`}>
              全部
            </button>
            <button onClick={() => setActiveView('top10')}
              className={`px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${activeView === 'top10' ? 'bg-orange-400 text-white shadow-sm' : 'text-text-secondary hover:text-orange-500'}`}>
              Top10
            </button>
          </div>
        </div>

        {/* 搜索框 */}
        <div className="flex items-center gap-2 bg-white/60 rounded-xl px-3 py-2 border border-primary-100 mb-3">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input
            type="text" value={query} onChange={e => setQuery(e.target.value)}
            placeholder="美食名称、菜系、餐厅名称..."
            className="flex-1 bg-transparent text-sm text-primary-900 placeholder-text-muted outline-none"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => setFiltersExpanded((v) => !v)}
            className="px-3 py-1.5 rounded-xl text-xs bg-white/70 border border-primary-100 text-primary-700 hover:bg-white transition-colors cursor-pointer flex items-center gap-1.5"
          >
            <span>{filtersExpanded ? '收起筛选' : '展开筛选'}</span>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              {filtersExpanded
                ? <polyline points="18 15 12 9 6 15" />
                : <polyline points="6 9 12 15 18 9" />}
            </svg>
          </button>
          <select value={sortMode} onChange={e => setSortMode(e.target.value as typeof sortMode)}
            className="px-3 py-1.5 rounded-xl text-xs bg-white/70 border border-primary-100 text-text-secondary outline-none cursor-pointer">
            <option value="hot">按热度</option>
            <option value="rating">按评分</option>
            <option value="distance">按距离</option>
          </select>
          <select value={destFilter} onChange={e => setDestFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl text-xs bg-white/70 border border-primary-100 text-text-secondary outline-none cursor-pointer">
            <option value="all">全部目的地</option>
            {destOptions.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <button
            type="button"
            onClick={requestUserLocation}
            className="px-3 py-1.5 rounded-xl text-xs bg-white/70 border border-primary-100 text-primary-700 hover:bg-white transition-colors cursor-pointer"
          >
            {locating ? '定位中...' : userLocation ? '已定位' : '获取定位'}
          </button>
          <span className="text-xs text-text-muted truncate">
            {cuisine === '全部' ? '全部菜系' : cuisineLabel(cuisine)} · {currentDestLabel} · {sortModeLabel}
          </span>
          <span className="ml-auto text-xs text-text-muted">
            {activeView === 'top10' ? displayList.length : `${visibleList.length}/${displayList.length}`} 道
          </span>
        </div>

        <div className={`transition-all duration-300 ${filtersExpanded ? 'max-h-80 opacity-100 mt-3 overflow-y-auto pr-1' : 'max-h-0 opacity-0 overflow-hidden'}`}>
          {/* 菜系过滤 */}
          <div className="flex gap-1.5 flex-wrap">
            {cuisines.map(c => (
              <button key={c} onClick={() => setCuisine(c)}
                className={`px-2.5 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${cuisine === c ? 'bg-orange-400 text-white shadow-sm' : 'bg-white/60 text-text-secondary border border-orange-100 hover:border-orange-300'}`}>
                {cuisineLabel(c)}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 列表 */}
      <div className="flex-1 overflow-y-auto p-6" onScroll={(e) => setListScrollTop(e.currentTarget.scrollTop)}>
        {/* Top10 瀑布流视图 */}
        {activeView === 'top10' && (
          <>
            <div className="flex items-center gap-2 mb-4">
              <span className="text-sm font-bold text-orange-500">美食 Top10</span>
            </div>
            {top10.length === 0 ? (
              <div className="text-center py-16 text-text-muted">
                <div className="text-sm">未找到相关美食</div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3">
                {top10.map((food, index) => {
                  const dest = DESTINATIONS.find(d => d.id === food.destinationId);
                  const distanceLabel = formatDistance(distanceByFoodId.get(food.id));
                  const hasImage = food.image?.trim();
                  // 排名决定尺寸：第1名跨两列最大，第2名次之，第3名再次之，4-10等大
                  const imgHeight = index === 0
                    ? 'h-56'
                    : index === 1
                      ? 'h-44'
                      : index === 2
                        ? 'h-36'
                        : 'h-28';
                  const badgeScale = index === 0 ? 'w-9 h-9 text-base' : index === 1 ? 'w-8 h-8 text-sm' : index === 2 ? 'w-7 h-7 text-xs' : 'w-6 h-6 text-xs';
                  const nameSize = index === 0 ? 'text-lg' : index === 1 ? 'text-base' : index === 2 ? 'text-sm' : 'text-sm';
                  const rankGradient = index === 0
                    ? 'from-yellow-400 to-orange-500'
                    : index === 1
                      ? 'from-slate-300 to-slate-500'
                      : index === 2
                        ? 'from-amber-400 to-orange-400'
                        : 'from-orange-200 to-orange-300';

                  return (
                    <button
                      key={food.id}
                      onClick={() => goNavigateFood(food.id)}
                      className={`w-full text-left glass rounded-2xl overflow-hidden transition-all cursor-pointer hover:shadow-xl hover:-translate-y-0.5 group ${index === 0 ? 'col-span-2' : ''}`}
                    >
                      {/* 图片区域 */}
                      <div className={`relative ${imgHeight} overflow-hidden bg-gradient-to-br from-orange-50 to-sky-50`}>
                        {hasImage ? (
                          <img
                            src={resolveAssetUrl(food.image!)}
                            alt={food.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                          />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fdba74" strokeWidth="1.5" className="opacity-40">
                              <path d="M18 8h1a4 4 0 0 1 0 8h-1"/>
                              <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/>
                            </svg>
                          </div>
                        )}
                        {/* 渐变遮罩 */}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
                        {/* 排名徽章 */}
                        <div className={`absolute top-2.5 left-2.5 bg-gradient-to-br ${rankGradient} ${badgeScale} rounded-xl flex items-center justify-center text-white font-bold shadow-md`}>
                          {index + 1}
                        </div>
                        {/* 底部叠加信息 */}
                        <div className="absolute bottom-0 left-0 right-0 px-3 pb-2.5 pt-6">
                          <div className="flex items-center gap-1.5">
                            <span className={`${nameSize} font-bold text-white truncate drop-shadow-sm`}>{food.name}</span>
                            <span className="text-[10px] bg-white/25 backdrop-blur-sm text-white px-1.5 py-0.5 rounded-full border border-white/30 flex-shrink-0">{cuisineLabel(food.cuisine)}</span>
                          </div>
                        </div>
                      </div>

                      {/* 信息区域 */}
                      <div className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5 mb-1">
                          <span className="text-xs text-text-muted truncate">{food.restaurant}</span>
                          {dest && (
                            <>
                              <span className="text-[10px] text-text-muted">·</span>
                              <span className="text-xs text-primary-400 truncate">{dest.name}</span>
                            </>
                          )}
                        </div>
                        <div className="flex items-center justify-between">
                          <StarRow foodId={food.id} rating={food.rating} ratingCount={food.ratingCount} hasRated={food.hasRated} />
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <span className="text-xs text-orange-500 font-medium inline-flex items-center gap-0.5">
                              <svg width="10" height="10" viewBox="0 0 24 24" fill="#f97316" stroke="none">
                                <path d="M12 2C10 6 7 8.5 7 13a5 5 0 0 0 10 0c0-2.5-1.5-4.5-3-6 0 2-1 3-2 3.5C13 9 12 5.5 12 2Z"/>
                              </svg>
                              {food.hotScore ?? '暂无'}
                            </span>
                            <span className="text-[10px] text-text-muted">{distanceLabel}</span>
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </>
        )}

        {/* 全部列表视图 */}
        {activeView === 'all' && (
        <>
        {virtualEnabled && padTop > 0 && <div style={{ height: padTop }} />}
        {renderList.map((food, innerIndex) => {
          const index = virtualEnabled ? virtualStart + innerIndex : innerIndex;
          const dest = DESTINATIONS.find(d => d.id === food.destinationId);
          const distanceLabel = formatDistance(distanceByFoodId.get(food.id));
          return (
            <div
              key={food.id}
              onClick={() => goNavigateFood(food.id)}
              className="w-full text-left glass rounded-2xl px-4 py-3 flex items-center gap-3 transition-all cursor-pointer hover:shadow-md space-y-0">
              {/* 排名/图标 */}
              <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 bg-orange-50">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f97316" strokeWidth="2">
                  <path d="M18 8h1a4 4 0 0 1 0 8h-1"/>
                  <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/>
                </svg>
              </div>

              {/* 信息 */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-sm font-semibold text-primary-900 truncate">{food.name}</span>
                  <span className="text-xs bg-orange-50 text-orange-500 px-1.5 py-0.5 rounded-full border border-orange-100 flex-shrink-0">{cuisineLabel(food.cuisine)}</span>
                </div>
                <div className="text-xs text-text-muted truncate">{food.restaurant}</div>
                {dest && (
                  <div className="text-xs text-primary-400 truncate">{dest.name}</div>
                )}
                <StarRow foodId={food.id} rating={food.rating} ratingCount={food.ratingCount} hasRated={food.hasRated} />
              </div>

              {/* 热度 */}
              <div className="text-right flex-shrink-0">
                <div className="text-xs text-orange-500 font-medium mt-0.5 inline-flex items-center gap-1">
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="#f97316" stroke="none">
                    <path d="M12 2C10 6 7 8.5 7 13a5 5 0 0 0 10 0c0-2.5-1.5-4.5-3-6 0 2-1 3-2 3.5C13 9 12 5.5 12 2Z"/>
                  </svg>
                  <span>{food.hotScore ?? '暂无'}</span>
                </div>
                <div className="text-[10px] text-text-muted mt-0.5">{distanceLabel}</div>
              </div>
            </div>
          );
        })}

        {virtualEnabled && padBottom > 0 && <div style={{ height: padBottom }} />}

        {displayList.length === 0 && (
          <div className="text-center py-16 text-text-muted">
            <div className="text-sm">未找到相关美食</div>
          </div>
        )}

        {visibleList.length < displayList.length && (
          <div className="pt-2 pb-8 flex justify-center">
            <button
              type="button"
              onClick={() => setVisibleCount((n) => n + 80)}
              className="px-4 py-2 rounded-xl bg-white/70 border border-primary-100 text-sm text-primary-700 hover:bg-white transition-colors cursor-pointer"
            >
              加载更多
            </button>
          </div>
        )}
        </>
        )}
      </div>
    </div>
  );
};

export default FoodPage;
