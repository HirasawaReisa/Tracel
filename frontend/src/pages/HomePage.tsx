import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdminStore, useSearchStore, useTabStore } from '@/store';
import { getTopKByHotScore, getTopKByRating } from '../utils/algorithms';
import type { Destination } from '../types';
import DestinationAvatar from '../components/common/DestinationAvatar';
import { recordBehavior } from '../utils/recommendation';
import { resolveAssetUrl } from '../lib/api';

const TypeBadge: React.FC<{ type: Destination['type'] }> = ({ type }) => (
  <span className={type === 'scenic' ? 'badge-scenic' : 'badge-campus'}>
    {type === 'scenic' ? '景区' : '校园'}
  </span>
);

const StarRating: React.FC<{ rating: number | string | null | undefined }> = ({ rating }) => {
  const safe = Number.isFinite(Number(rating)) ? Number(rating) : 0;
  const stars = Math.round(safe);
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <svg key={i} width="10" height="10" viewBox="0 0 24 24" fill={i <= stars ? '#f97316' : 'none'} stroke={i <= stars ? '#f97316' : '#cbd5e1'} strokeWidth="2">
          <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
        </svg>
      ))}
      <span className="text-xs text-text-secondary ml-1">{safe.toFixed(1)}</span>
    </div>
  );
};

function formatHotScore(value: number | null): string {
  if (typeof value !== 'number') return '热度暂无';
  if (value < 1000) return `${Math.max(0, Math.round(value))} 热度`;
  return `${(value / 1000).toFixed(1)}k 热度`;
}

function seededUnit(index: number, salt: number): number {
  const value = Math.sin(index * 12.9898 + salt * 78.233) * 43758.5453;
  return value - Math.floor(value);
}

interface SearchBoxProps {
  onSelect: (dest: Destination) => void;
}

const SearchBox: React.FC<SearchBoxProps> = ({ onSelect }) => {
  const {
    query,
    suggestions,
    aiDestinations,
    aiRecommendations,
    setQuery,
    getSuggestions,
    refreshAIRecommendations,
  } = useSearchStore();

  const [focused, setFocused] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    refreshAIRecommendations();
  }, [refreshAIRecommendations]);

  const onInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setQuery(value);
    getSuggestions(value);
  }, [setQuery, getSuggestions]);

  const selectDest = (dest: Destination) => {
    setFocused(false);
    setQuery('');
    onSelect(dest);
  };

  return (
    <div className="relative w-full max-w-2xl mx-auto">
      <div className={`flex items-center gap-3 glass rounded-2xl px-6 py-4 shadow-lg transition-all duration-300 ${focused ? 'shadow-2xl ring-2 ring-primary-300/50' : 'hover:shadow-xl'}`}>
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="flex-shrink-0">
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={onInputChange}
          onFocus={() => {
            setFocused(true);
            if (!query) {
              refreshAIRecommendations();
            }
          }}
          onBlur={(e) => {
            if (dropdownRef.current?.contains(e.relatedTarget as Node)) return;
            setTimeout(() => setFocused(false), 150);
          }}
          placeholder="搜索景区、校园、城市..."
          className="flex-1 bg-transparent text-primary-900 placeholder-text-muted text-lg font-medium outline-none"
        />
        {query && (
          <button
            onClick={() => {
              setQuery('');
              getSuggestions('');
              inputRef.current?.focus();
            }}
            className="p-1.5 rounded-full hover:bg-primary-100 text-text-muted hover:text-primary-600 transition-colors cursor-pointer"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        )}
      </div>

      {focused && (
        <div ref={dropdownRef} className="absolute top-full left-0 right-0 mt-3 glass rounded-2xl shadow-2xl border border-white/80 overflow-hidden z-50">
          {query ? (
            <>
              <div className="px-4 py-2 border-b border-primary-50">
                <span className="text-xs font-semibold text-text-muted uppercase tracking-wide">搜索建议</span>
              </div>
              {suggestions.length === 0 ? (
                <div className="px-4 py-4 text-sm text-text-muted text-center">未找到相关结果</div>
              ) : (
                suggestions.map((dest) => (
                  <button
                    key={dest.id}
                    onClick={() => selectDest(dest)}
                    className="w-full flex items-center gap-3 px-4 py-3 hover:bg-primary-50/50 transition-colors cursor-pointer text-left"
                  >
                    <span className="flex-1 text-sm text-primary-900">{dest.name}</span>
                    <TypeBadge type={dest.type} />
                    <span className="text-xs text-text-muted">{dest.location.city}</span>
                  </button>
                ))
              )}
            </>
          ) : (
            <>
              <div className="px-4 py-2.5 border-b border-primary-50 flex items-center gap-2">
                <span className="text-xs font-semibold text-primary-700">AI 推荐</span>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    refreshAIRecommendations(true);
                  }}
                  className="ml-auto text-xs text-text-muted hover:text-primary-500"
                >
                  换一批
                </button>
              </div>
              {aiDestinations.map((dest, idx) => (
                <button
                  key={dest.id}
                  onClick={() => selectDest(dest)}
                  className="w-full flex items-center gap-3 px-4 py-3 hover:bg-primary-50/50 transition-colors cursor-pointer text-left"
                >
                  {dest.coverImage?.trim() ? (
                    <div className="w-8 h-8 rounded-lg overflow-hidden flex-shrink-0">
                      <img src={resolveAssetUrl(dest.coverImage)} alt={dest.name} className="w-full h-full object-cover" />
                    </div>
                  ) : (
                    <DestinationAvatar type={dest.type} size={32} className="rounded-lg" />
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium text-primary-900 truncate">{dest.name}</span>
                      <TypeBadge type={dest.type} />
                      {aiRecommendations[idx]?.reason && (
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

const RecommendCard: React.FC<{ dest: Destination; rank: number; onSelect: (dest: Destination) => void }> = ({ dest, rank, onSelect }) => {
  const rankColors = ['from-orange-400 to-red-400', 'from-amber-400 to-orange-400', 'from-sky-400 to-primary-400'];
  const squareCover = (dest.coverImageSquare?.trim() || dest.coverImage?.trim() || '');
  return (
    <button
      onClick={() => onSelect(dest)}
      className="flex items-center gap-4 glass rounded-2xl p-4 shadow-md hover:shadow-xl transition-all duration-300 hover:scale-[1.02] cursor-pointer text-left group border border-white/60 w-full"
    >
      <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${rankColors[rank - 1] || rankColors[2]} flex items-center justify-center text-white font-bold text-lg shadow-sm flex-shrink-0`}>
        {rank}
      </div>
      {squareCover ? (
        <div className="w-14 h-14 rounded-xl overflow-hidden flex-shrink-0 shadow-sm">
          <img src={resolveAssetUrl(squareCover)} alt={dest.name} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300" />
        </div>
      ) : (
        <DestinationAvatar type={dest.type} size={56} className="rounded-xl shadow-sm" />
      )}
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2 mb-1">
          <span className="text-base font-semibold text-primary-900 truncate group-hover:text-primary-600 transition-colors">{dest.name}</span>
          <TypeBadge type={dest.type} />
        </div>
        <div className="flex items-center gap-3">
          <StarRating rating={dest.rating} />
          <span className="text-xs text-text-muted">{dest.location.city}</span>
          <span className="text-xs text-orange-500 font-medium">
            {formatHotScore(dest.hotScore)}
          </span>
        </div>
      </div>
    </button>
  );
};

const RecommendCardSkeleton: React.FC = () => (
  <div className="flex items-center gap-4 glass rounded-2xl p-4 shadow-md border border-white/60 w-full animate-pulse">
    <div className="w-10 h-10 rounded-xl bg-primary-100 flex-shrink-0" />
    <div className="w-14 h-14 rounded-xl bg-primary-100 flex-shrink-0" />
    <div className="flex-1 min-w-0">
      <div className="h-4 w-2/5 bg-primary-100 rounded mb-2" />
      <div className="h-3 w-1/3 bg-primary-100 rounded" />
    </div>
  </div>
);

const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { addTab } = useTabStore();
  const { viewDestination, adminDestinations, initialized } = useAdminStore();
  const [recLoading, setRecLoading] = useState(!initialized);

  useEffect(() => {
    if (initialized) {
      queueMicrotask(() => setRecLoading(false));
      return;
    }
    useAdminStore.getState().ensureDestinationsLoaded().finally(() => setRecLoading(false));
  }, [initialized]);

  const hotDestinations = useMemo(() => getTopKByHotScore(adminDestinations, 10), [adminDestinations]);
  const ratingDestinations = useMemo(() => getTopKByRating(adminDestinations, 10), [adminDestinations]);

  const [rankMode, setRankMode] = useState<'hot' | 'rating'>('hot');
  const displayedDestinations = rankMode === 'hot' ? hotDestinations : ratingDestinations;

  const handleDestSelect = (dest: Destination) => {
    void viewDestination(dest.id);
    recordBehavior({
      type: 'view',
      itemId: dest.id,
      itemType: 'destination',
      destinationId: dest.id,
      category: dest.category,
      tags: dest.tags,
      timestamp: new Date().toISOString(),
    });
    addTab({ title: dest.name, route: `/destination/${dest.id}`, icon: 'destination', closable: true });
    navigate(`/destination/${dest.id}`);
  };

  return (
    <div className="h-full relative overflow-y-auto overflow-x-hidden">
      {/* 毛玻璃背景层 */}
      <div className="absolute inset-0 bg-gradient-to-br from-sky-50/90 via-white/70 to-blue-50/90 backdrop-blur-2xl" />

      {/* 底部蓝色喷枪圆形 — 半圆露出 */}
      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 pointer-events-none" style={{ width: '120vw', maxWidth: '900px', height: '60vw', maxHeight: '450px' }}>
        <div
          className="w-full h-full rounded-full"
          style={{
            background: 'radial-gradient(circle at 50% 50%, rgba(14,165,233,0.38) 0%, rgba(56,189,248,0.2) 30%, rgba(125,211,252,0.08) 55%, transparent 75%)',
            filter: 'blur(2px)',
          }}
        />
        {/* 圆形周围散射粒子 */}
        {Array.from({ length: 36 }).map((_, i) => {
          const angle = (i / 36) * Math.PI * 2;
          const radius = 38 + seededUnit(i, 1) * 12;
          const x = Math.cos(angle) * radius;
          const y = Math.sin(angle) * radius - 50;
          const size = 2 + seededUnit(i, 2) * 5;
          const opacity = 0.15 + seededUnit(i, 3) * 0.25;
          const delay = seededUnit(i, 4) * 5;
          const duration = 3 + seededUnit(i, 5) * 3;
          return (
            <div
              key={`spray-${i}`}
              className="absolute rounded-full"
              style={{
                left: '50%',
                top: '50%',
                width: `${size}px`,
                height: `${size}px`,
                background: `radial-gradient(circle, rgba(14,165,233,${opacity}), transparent)`,
                transform: `translate(calc(-50% + ${x}%), calc(-50% + ${y}%))`,
                animation: `sprayFloat ${duration}s ease-in-out infinite`,
                animationDelay: `${delay}s`,
                filter: 'blur(1px)',
              }}
            />
          );
        })}
      </div>

      <div className="relative z-10 min-h-full flex flex-col items-center px-8 pt-10 pb-10">
        <div className="text-center mb-8">
          <h1 className="text-4xl font-bold text-primary-900 mb-3 tracking-tight">
            探索世界，留下 <span className="bg-gradient-to-r from-primary-500 to-primary-400 bg-clip-text text-transparent">足迹</span>
          </h1>
          <p className="text-text-secondary text-base">发现高质量景区与校园，智能生成推荐和导航路线。</p>
        </div>

        <SearchBox onSelect={handleDestSelect} />

        <div className="mt-10 w-full max-w-3xl">
          <div className="flex items-center gap-2 mb-4 justify-center">
            <div className="h-px flex-1 max-w-16 bg-gradient-to-r from-transparent to-primary-200" />
            <span className="text-xs font-semibold text-text-muted tracking-widest uppercase">推荐排行</span>
            <div className="h-px flex-1 max-w-16 bg-gradient-to-l from-transparent to-primary-200" />
          </div>

          <div className="max-h-[50vh] overflow-y-auto overflow-x-hidden pr-1">
            <div className="flex flex-col gap-3">
            {recLoading && Array.from({ length: 10 }).map((_, idx) => (
              <RecommendCardSkeleton key={`rec-skeleton-${idx}`} />
            ))}
            {!recLoading && displayedDestinations.map((dest, idx) => (
              <RecommendCard key={`${rankMode}-${dest.id}`} dest={dest} rank={idx + 1} onSelect={handleDestSelect} />
            ))}
            {!recLoading && displayedDestinations.length === 0 && (
              <div className="glass rounded-2xl p-6 text-center text-sm text-text-muted border border-white/60">
                暂无推荐内容
              </div>
            )}
            </div>
          </div>

          <div className="flex items-center justify-center mt-5">
            <button
              onClick={() => setRankMode(prev => prev === 'hot' ? 'rating' : 'hot')}
              className="relative w-44 h-10 rounded-full bg-primary-100/80 backdrop-blur-sm border border-white/60 transition-all duration-300 cursor-pointer focus:outline-none flex items-center p-1 shadow-sm hover:shadow-md"
              aria-label="切换排行模式"
            >
              <span
                className="absolute top-1 bottom-1 w-[calc(50%-4px)] rounded-full transition-all duration-300 shadow-md"
                style={{
                  left: rankMode === 'hot' ? '4px' : 'calc(50% + 0px)',
                  background: rankMode === 'hot'
                    ? 'linear-gradient(135deg, #fb923c, #ef4444)'
                    : 'linear-gradient(135deg, #fbbf24, #f97316)',
                }}
              />
              <span className={`relative z-10 w-1/2 text-center text-sm font-semibold transition-colors duration-300 ${rankMode === 'hot' ? 'text-white' : 'text-text-muted'}`}>
                🔥 热度
              </span>
              <span className={`relative z-10 w-1/2 text-center text-sm font-semibold transition-colors duration-300 ${rankMode === 'rating' ? 'text-white' : 'text-text-muted'}`}>
                ⭐ 评分
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HomePage;
