import React, { useState, useMemo } from 'react';
import { FOODS, DESTINATIONS } from '../data/mockData';

const FoodPage: React.FC = () => {
  const [query, setQuery] = useState('');
  const [cuisine, setCuisine] = useState('全部');
  const [destFilter, setDestFilter] = useState('all');
  const [sortMode, setSortMode] = useState<'hot' | 'rating' | 'price_asc' | 'price_desc'>('hot');
  const [activeView, setActiveView] = useState<'all' | 'top10'>('all');

  // 菜系 & 目的地选项
  const cuisines = useMemo(() => ['全部', ...Array.from(new Set(FOODS.map(f => f.cuisine)))], []);
  const destOptions = useMemo(() => {
    const ids = new Set(FOODS.map(f => f.destinationId));
    return DESTINATIONS.filter(d => ids.has(d.id));
  }, []);

  // 热度 Top10
  const top10 = useMemo(() =>
    [...FOODS].sort((a, b) => b.hotScore - a.hotScore).slice(0, 10),
    []
  );

  // 过滤 + 排序
  const filtered = useMemo(() => {
    let result = FOODS.filter(f => {
      const matchCuisine = cuisine === '全部' || f.cuisine === cuisine;
      const matchDest = destFilter === 'all' || f.destinationId === destFilter;
      const matchQ = !query || f.name.includes(query) || f.cuisine.includes(query) || f.restaurant.includes(query);
      return matchCuisine && matchDest && matchQ;
    });
    if (sortMode === 'hot') result = [...result].sort((a, b) => b.hotScore - a.hotScore);
    else if (sortMode === 'rating') result = [...result].sort((a, b) => b.rating - a.rating);
    else if (sortMode === 'price_asc') result = [...result].sort((a, b) => a.price - b.price);
    else if (sortMode === 'price_desc') result = [...result].sort((a, b) => b.price - a.price);
    return result;
  }, [query, cuisine, destFilter, sortMode]);

  const displayList = activeView === 'top10' ? top10 : filtered;

  const StarRow = ({ rating }: { rating: number }) => (
    <div className="flex items-center gap-0.5">
      {[1,2,3,4,5].map(i => (
        <svg key={i} width="10" height="10" viewBox="0 0 24 24"
          fill={i <= Math.round(rating) ? '#f97316' : 'none'}
          stroke={i <= Math.round(rating) ? '#f97316' : '#cbd5e1'}
          strokeWidth="2">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
        </svg>
      ))}
      <span className="text-xs text-text-muted ml-1">{rating.toFixed(1)}</span>
    </div>
  );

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
              热度 Top10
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

        {/* 菜系过滤 */}
        <div className="flex gap-1.5 flex-wrap mb-2">
          {cuisines.map(c => (
            <button key={c} onClick={() => setCuisine(c)}
              className={`px-2.5 py-1 rounded-full text-xs font-medium transition-all cursor-pointer ${cuisine === c ? 'bg-orange-400 text-white shadow-sm' : 'bg-white/60 text-text-secondary border border-orange-100 hover:border-orange-300'}`}>
              {c}
            </button>
          ))}
        </div>

        {/* 目的地 + 排序 */}
        <div className="flex items-center gap-2">
          <select value={destFilter} onChange={e => setDestFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl text-xs bg-white/60 border border-primary-100 text-text-secondary outline-none cursor-pointer">
            <option value="all">全部目的地</option>
            {destOptions.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
          </select>
          <select value={sortMode} onChange={e => setSortMode(e.target.value as typeof sortMode)}
            className="px-3 py-1.5 rounded-xl text-xs bg-white/60 border border-primary-100 text-text-secondary outline-none cursor-pointer">
            <option value="hot">按热度</option>
            <option value="rating">按评分</option>
            <option value="price_asc">价格从低到高</option>
            <option value="price_desc">价格从高到低</option>
          </select>
          <span className="ml-auto text-xs text-text-muted">{displayList.length} 道</span>
        </div>
      </div>

      {/* 列表 */}
      <div className="flex-1 overflow-y-auto p-6 space-y-2">
        {/* Top10 榜单标题 */}
        {activeView === 'top10' && (
          <div className="flex items-center gap-2 mb-3">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f97316" strokeWidth="2">
              <path d="M12 2c0 0-7 7-7 13a7 7 0 0 0 14 0c0-6-7-13-7-13z"/>
            </svg>
            <span className="text-sm font-bold text-orange-500">美食热度榜 Top 10</span>
          </div>
        )}

        {displayList.map((food, index) => {
          const dest = DESTINATIONS.find(d => d.id === food.destinationId);
          const isTop3 = activeView === 'top10' && index < 3;
          return (
            <div key={food.id}
              className={`glass rounded-2xl px-4 py-3 flex items-center gap-3 transition-all ${isTop3 ? 'border border-orange-200 shadow-sm' : ''}`}>
              {/* 排名/图标 */}
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 ${
                activeView === 'top10'
                  ? index === 0 ? 'bg-gradient-to-br from-yellow-400 to-orange-400'
                    : index === 1 ? 'bg-gradient-to-br from-slate-300 to-slate-400'
                    : index === 2 ? 'bg-gradient-to-br from-orange-300 to-amber-500'
                    : 'bg-orange-50'
                  : 'bg-orange-50'
              }`}>
                {activeView === 'top10' && index < 3 ? (
                  <span className="text-white font-bold text-sm">{index + 1}</span>
                ) : (
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#f97316" strokeWidth="2">
                    <path d="M18 8h1a4 4 0 0 1 0 8h-1"/>
                    <path d="M2 8h16v9a4 4 0 0 1-4 4H6a4 4 0 0 1-4-4V8z"/>
                  </svg>
                )}
              </div>

              {/* 信息 */}
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-0.5">
                  <span className="text-sm font-semibold text-primary-900 truncate">{food.name}</span>
                  <span className="text-xs bg-orange-50 text-orange-500 px-1.5 py-0.5 rounded-full border border-orange-100 flex-shrink-0">{food.cuisine}</span>
                </div>
                <div className="text-xs text-text-muted truncate">{food.restaurant}</div>
                {dest && (
                  <div className="text-xs text-primary-400 truncate">{dest.name}</div>
                )}
                <StarRow rating={food.rating} />
              </div>

              {/* 价格 + 热度 */}
              <div className="text-right flex-shrink-0">
                <div className="text-base font-bold text-primary-600">¥{food.price}</div>
                <div className="text-[10px] text-text-muted">人均</div>
                <div className="text-xs text-orange-400 font-medium mt-0.5">{food.hotScore}</div>
              </div>
            </div>
          );
        })}

        {displayList.length === 0 && (
          <div className="text-center py-16 text-text-muted">
            <div className="text-sm">未找到相关美食</div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FoodPage;
