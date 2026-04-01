import React, { useState, useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSearchStore, useTabStore, getHotDestinations, getHighRatedDestinations } from '@/store';
import type { Destination } from '../types';

// 类型标签
const TypeBadge: React.FC<{ type: Destination['type'] }> = ({ type }) => (
  <span className={type === 'scenic' ? 'badge-scenic' : 'badge-campus'}>
    {type === 'scenic' ? '景区' : '校园'}
  </span>
);

// 评分星星
const StarRating: React.FC<{ rating: number }> = ({ rating }) => {
  const stars = Math.round(rating);
  return (
    <div className="flex items-center gap-0.5">
      {[1,2,3,4,5].map(i => (
        <svg key={i} width="10" height="10" viewBox="0 0 24 24"
          fill={i <= stars ? '#f97316' : 'none'}
          stroke={i <= stars ? '#f97316' : '#cbd5e1'}
          strokeWidth="2">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
        </svg>
      ))}
      <span className="text-xs text-text-secondary ml-1">{rating.toFixed(1)}</span>
    </div>
  );
};

interface SearchBoxProps {
  onSelect: (dest: Destination) => void;
}

const SearchBox: React.FC<SearchBoxProps> = ({ onSelect }) => {
  const { query, suggestions, guessYouLike, aiRecommendations, useAIRecommendation, setQuery, getSuggestions, refreshGuessYouLike, refreshAIRecommendations, toggleAIRecommendation } = useSearchStore();
  const [isFocused, setIsFocused] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (useAIRecommendation) {
      refreshAIRecommendations();
    } else {
      refreshGuessYouLike();
    }
  }, [useAIRecommendation]);

  const handleFocus = () => {
    setIsFocused(true);
    if (!query) {
      if (useAIRecommendation) refreshAIRecommendations();
      else refreshGuessYouLike();
    }
  };

  const handleBlur = (e: React.FocusEvent) => {
    if (dropdownRef.current?.contains(e.relatedTarget as Node)) return;
    setTimeout(() => setIsFocused(false), 150);
  };

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    getSuggestions(val);
  }, [setQuery, getSuggestions]);

  const handleSelect = (dest: Destination) => {
    setIsFocused(false);
    setQuery('');
    onSelect(dest);
  };

  const showDropdown = isFocused;

  return (
    <div className="relative w-full max-w-2xl mx-auto">
      {/* 搜索框 - 更大更醒目的设计 */}
      <div className={`flex items-center gap-3 glass rounded-2xl px-6 py-4 shadow-lg transition-all duration-300 ${isFocused ? 'shadow-2xl ring-2 ring-primary-300/50 scale-[1.02]' : 'hover:shadow-xl'}`}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0">
          <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
        </svg>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={handleChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          placeholder="搜索景区、校园、城市..."
          className="flex-1 bg-transparent text-primary-900 placeholder-text-muted text-lg font-medium outline-none search-input"
        />
        {query && (
          <button
            onClick={() => { setQuery(''); getSuggestions(''); inputRef.current?.focus(); }}
            className="p-1.5 rounded-full hover:bg-primary-100 text-text-muted hover:text-primary-600 transition-colors cursor-pointer"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        )}
        <button
          onClick={() => { if (suggestions[0]) handleSelect(suggestions[0]); }}
          className="px-5 py-2 bg-gradient-to-r from-primary-500 to-primary-400 text-white text-sm font-medium rounded-xl hover:from-primary-600 hover:to-primary-500 transition-all shadow-md hover:shadow-lg cursor-pointer"
        >
          搜索
        </button>
      </div>

      {/* 下拉面板 */}
      {showDropdown && (
        <div ref={dropdownRef} className="absolute top-full left-0 right-0 mt-3 glass rounded-2xl shadow-2xl border border-white/80 overflow-hidden z-50 animate-fade-in">
          {query ? (
            // 搜索建议
            <>
              <div className="px-4 py-2 border-b border-primary-50">
                <span className="text-xs font-semibold text-text-muted uppercase tracking-wide">搜索建议</span>
              </div>
              {suggestions.length === 0 ? (
                <div className="px-4 py-4 text-sm text-text-muted text-center">未找到相关结果</div>
              ) : (
                suggestions.map(dest => (
                  <button
                    key={dest.id}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-primary-50/50 transition-colors cursor-pointer text-left"
                    onClick={() => handleSelect(dest)}
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
                    <span className="flex-1 text-sm text-primary-900">{dest.name}</span>
                    <TypeBadge type={dest.type} />
                    <span className="text-xs text-text-muted">{dest.location.city}</span>
                  </button>
                ))
              )}
            </>
          ) : (
            // AI推荐 / 猜你喜欢
            <>
              <div className="px-4 py-2.5 border-b border-primary-50 flex items-center gap-2">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke={useAIRecommendation ? '#8b5cf6' : '#0ea5e9'} strokeWidth="2"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
                <span className="text-xs font-semibold text-primary-700">{useAIRecommendation ? 'AI推荐' : '猜你喜欢'}</span>
                <button
                  onClick={(e) => { e.stopPropagation(); toggleAIRecommendation(); }}
                  className="ml-auto text-xs px-2 py-0.5 rounded-lg transition-colors cursor-pointer flex items-center gap-1 border border-primary-200 hover:border-primary-300"
                >
                  <span className="text-text-muted">{useAIRecommendation ? '随机' : 'AI'}</span>
                </button>
                <button
                  onClick={(e) => { e.stopPropagation(); useAIRecommendation ? refreshAIRecommendations() : refreshGuessYouLike(); }}
                  className="text-xs text-text-muted hover:text-primary-500 transition-colors cursor-pointer flex items-center gap-1"
                >
                  <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-.08-4.97"/></svg>
                  换一批
                </button>
              </div>
              {guessYouLike.map((dest, idx) => (
                <button
                  key={dest.id}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-primary-50/50 transition-colors cursor-pointer text-left"
                  onClick={() => handleSelect(dest)}
                >
                  <div className="w-8 h-8 rounded-lg bg-primary-100 overflow-hidden flex-shrink-0">
                    <img src={dest.coverImage} alt={dest.name} className="w-full h-full object-cover" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium text-primary-900 truncate">{dest.name}</span>
                      <TypeBadge type={dest.type} />
                      {useAIRecommendation && aiRecommendations[idx]?.reason && (
                        <span className="text-[10px] bg-violet-50 text-violet-500 px-1.5 py-0.5 rounded-full">
                          {aiRecommendations[idx].reason}
                        </span>
                      )}
                    </div>
                    <StarRating rating={dest.rating} />
                  </div>
                  <span className="text-xs text-text-muted">{dest.location.city}</span>
                </button>
              ))}
            </>
          )}
        </div>
      )}
    </div>
  );
};

// 推荐卡片组件
interface RecommendCardProps {
  dest: Destination;
  rank: number;
  onSelect: (dest: Destination) => void;
}

const RecommendCard: React.FC<RecommendCardProps> = ({ dest, rank, onSelect }) => {
  const rankColors = [
    'from-orange-400 to-red-400',
    'from-amber-400 to-orange-400',
    'from-sky-400 to-primary-400',
  ];

  return (
    <button
      onClick={() => onSelect(dest)}
      className="flex items-center gap-4 glass rounded-2xl p-4 shadow-md hover:shadow-xl transition-all duration-300 hover:scale-[1.02] cursor-pointer text-left group border border-white/60 w-full"
    >
      {/* 排名 */}
      <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${rankColors[rank - 1] || rankColors[2]} flex items-center justify-center text-white font-bold text-lg shadow-sm flex-shrink-0`}>
        {rank}
      </div>
      {/* 封面 */}
      <div className="w-14 h-14 rounded-xl bg-primary-100 overflow-hidden flex-shrink-0 shadow-sm">
        <img src={dest.coverImage} alt={dest.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300" onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; }} />
      </div>
      {/* 信息 */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-base font-semibold text-primary-900 truncate group-hover:text-primary-600 transition-colors">{dest.name}</span>
          <TypeBadge type={dest.type} />
        </div>
        <div className="flex items-center gap-3">
          <StarRating rating={dest.rating} />
          <span className="text-xs text-text-muted">{dest.location.city}</span>
          <span className="text-xs text-orange-500 font-medium">{(dest.hotScore / 1000).toFixed(1)}k 热度</span>
        </div>
      </div>
      {/* 箭头 */}
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0 group-hover:stroke-primary-500 group-hover:translate-x-1 transition-all">
        <polyline points="9 18 15 12 9 6"/>
      </svg>
    </button>
  );
};

// 主页面
const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { addTab } = useTabStore();
  const [page, setPage] = useState(0);
  const [animClass, setAnimClass] = useState('book-page-enter-right');
  const [animKey, setAnimKey] = useState(0);

  // 取热度前9作为推荐
  const allDestinations = [...getHotDestinations(9)].sort((a, b) => b.hotScore - a.hotScore);
  const totalPages = Math.ceil(allDestinations.length / 3);
  const currentPageDestinations = allDestinations.slice(page * 3, page * 3 + 3);

  const handlePrev = () => {
    setAnimClass('book-page-enter-left');
    setAnimKey(k => k + 1);
    setPage(p => Math.max(0, p - 1));
  };
  const handleNext = () => {
    setAnimClass('book-page-enter-right');
    setAnimKey(k => k + 1);
    setPage(p => Math.min(totalPages - 1, p + 1));
  };

  const handleDestSelect = (dest: Destination) => {
    addTab({ title: dest.name, route: `/destination/${dest.id}`, icon: dest.type === 'scenic' ? 'destination' : 'destination', closable: true });
    navigate(`/destination/${dest.id}`);
  };

  return (
    <div className="h-full relative overflow-hidden">
      {/* 毛玻璃背景层 */}
      <div className="absolute inset-0 bg-gradient-to-br from-sky-50/80 via-white/60 to-blue-50/80 backdrop-blur-xl" />
      
      {/* 顶部装饰光晕 */}
      <div className="absolute -top-32 -right-32 w-96 h-96 bg-gradient-to-br from-primary-200/30 to-sky-300/20 rounded-full blur-3xl" />
      <div className="absolute -top-20 -left-20 w-72 h-72 bg-gradient-to-br from-violet-200/20 to-primary-200/10 rounded-full blur-3xl" />
      
      {/* 中间装饰光晕 */}
      <div className="absolute top-1/3 left-1/4 w-64 h-64 bg-gradient-to-br from-blue-100/20 to-cyan-100/10 rounded-full blur-3xl" />

      {/* 主内容区 - 垂直居中 */}
      <div className="relative z-10 h-full flex flex-col items-center justify-center px-8 -mt-12">
        {/* 标题 */}
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-primary-900 mb-3 tracking-tight">
            探索世界，留下<span className="bg-gradient-to-r from-primary-500 to-primary-400 bg-clip-text text-transparent">足迹</span>
          </h1>
          <p className="text-text-secondary text-base">发现最美的景区与校园，开启你的智能旅途</p>
        </div>

        {/* 搜索框 */}
        <SearchBox onSelect={handleDestSelect} />

        {/* 精选推荐 */}
        <div className="mt-10 w-full max-w-2xl">
          <div className="flex items-center gap-2 mb-4 justify-center">
            <div className="h-px flex-1 max-w-16 bg-gradient-to-r from-transparent to-primary-200" />
            <span className="text-xs font-semibold text-text-muted tracking-widest uppercase">精选推荐</span>
            <div className="h-px flex-1 max-w-16 bg-gradient-to-l from-transparent to-primary-200" />
          </div>

          <div className="relative flex items-center justify-center gap-4">
            {/* 左翻页按钮 */}
            <button
              onClick={handlePrev}
              disabled={page === 0}
              className="flex-shrink-0 w-9 h-9 rounded-lg glass shadow-md hover:shadow-lg transition-all cursor-pointer group disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:shadow-md flex items-center justify-center"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-primary-500 group-hover:text-primary-600 transition-colors">
                <polyline points="15 18 9 12 15 6"/>
              </svg>
            </button>

            {/* 书页卡片区域 */}
            <div
              key={animKey}
              className={`flex-1 max-w-xl ${animClass}`}
              style={{ transformStyle: 'preserve-3d' }}
            >
              <div className="flex flex-col gap-3">
                {currentPageDestinations.map((dest, idx) => (
                  <RecommendCard key={dest.id} dest={dest} rank={page * 3 + idx + 1} onSelect={handleDestSelect} />
                ))}
              </div>
            </div>

            {/* 右翻页按钮 */}
            <button
              onClick={handleNext}
              disabled={page >= totalPages - 1}
              className="flex-shrink-0 w-9 h-9 rounded-lg glass shadow-md hover:shadow-lg transition-all cursor-pointer group disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:shadow-md flex items-center justify-center"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-primary-500 group-hover:text-primary-600 transition-colors">
                <polyline points="9 18 15 12 9 6"/>
              </svg>
            </button>
          </div>

          {/* 分页指示器 */}
          <div className="flex items-center justify-center gap-2 mt-4">
            {Array.from({ length: totalPages }).map((_, i) => (
              <button
                key={i}
                onClick={() => setPage(i)}
                className={`transition-all duration-300 rounded-full cursor-pointer ${
                  i === page
                    ? 'w-6 h-2 bg-primary-500'
                    : 'w-2 h-2 bg-primary-200 hover:bg-primary-300'
                }`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* 底部蓝色喷枪圆形 */}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 z-0">
        <div className="relative">
          {/* 主体蓝色圆形 */}
          <div className="w-[600px] h-[300px] rounded-t-full bg-gradient-to-t from-primary-400/40 via-primary-300/20 to-transparent spray-circle" />
          {/* 喷枪散射粒子 */}
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[500px] h-[200px]">
            <div className="spray-particle" style={{ '--delay': '0s', '--x': '-120px', '--y': '-40px', '--size': '6px', '--opacity': '0.3' } as React.CSSProperties} />
            <div className="spray-particle" style={{ '--delay': '0.3s', '--x': '80px', '--y': '-60px', '--size': '4px', '--opacity': '0.25' } as React.CSSProperties} />
            <div className="spray-particle" style={{ '--delay': '0.6s', '--x': '-60px', '--y': '-80px', '--size': '8px', '--opacity': '0.2' } as React.CSSProperties} />
            <div className="spray-particle" style={{ '--delay': '0.2s', '--x': '140px', '--y': '-30px', '--size': '5px', '--opacity': '0.35' } as React.CSSProperties} />
            <div className="spray-particle" style={{ '--delay': '0.8s', '--x': '-180px', '--y': '-50px', '--size': '3px', '--opacity': '0.2' } as React.CSSProperties} />
            <div className="spray-particle" style={{ '--delay': '0.1s', '--x': '200px', '--y': '-70px', '--size': '7px', '--opacity': '0.15' } as React.CSSProperties} />
            <div className="spray-particle" style={{ '--delay': '0.5s', '--x': '-30px', '--y': '-100px', '--size': '4px', '--opacity': '0.3' } as React.CSSProperties} />
            <div className="spray-particle" style={{ '--delay': '0.7s', '--x': '40px', '--y': '-20px', '--size': '9px', '--opacity': '0.18' } as React.CSSProperties} />
            <div className="spray-particle" style={{ '--delay': '0.4s', '--x': '-150px', '--y': '-90px', '--size': '5px', '--opacity': '0.22' } as React.CSSProperties} />
            <div className="spray-particle" style={{ '--delay': '0.9s', '--x': '160px', '--y': '-55px', '--size': '6px', '--opacity': '0.28' } as React.CSSProperties} />
            <div className="spray-particle" style={{ '--delay': '0.15s', '--x': '100px', '--y': '-95px', '--size': '3px', '--opacity': '0.2' } as React.CSSProperties} />
            <div className="spray-particle" style={{ '--delay': '0.55s', '--x': '-90px', '--y': '-25px', '--size': '7px', '--opacity': '0.25' } as React.CSSProperties} />
          </div>
        </div>
      </div>
    </div>
  );
};

export default HomePage;
