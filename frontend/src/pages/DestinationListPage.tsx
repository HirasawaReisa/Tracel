import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTabStore, useAdminStore } from '@/store';
import type { Destination } from '../types';
import DestinationAvatar from '../components/common/DestinationAvatar';
import { recordBehavior } from '../utils/recommendation';
import { resolveAssetUrl } from '../lib/api';

const CARDS_PER_PAGE = 5;
const SCENIC_CATEGORIES = ['历史文化', '自然风光', '城市地标', '主题乐园', '人文艺术', '宗教寺庙'];
const CAMPUS_CATEGORIES = ['综合大学', '理工大学', '师范大学', '财经政法', '医科大学', '特色院校'];

function asNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function formatHotScore(value: number | null): string {
  if (typeof value !== 'number') return '暂无';
  if (value < 1000) return `${Math.max(0, Math.round(value))}`;
  return `${(value / 1000).toFixed(1)}k`;
}

function getCategoryOptions(type: 'all' | 'scenic' | 'campus'): string[] {
  if (type === 'scenic') return SCENIC_CATEGORIES;
  if (type === 'campus') return CAMPUS_CATEGORIES;
  return [...SCENIC_CATEGORIES, ...CAMPUS_CATEGORIES];
}

const DestinationListPage: React.FC = () => {
  const navigate = useNavigate();
  const { addTab } = useTabStore();
  const { adminDestinations: destinations, viewDestination } = useAdminStore();
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'scenic' | 'campus'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'all' | string>('all');
  const [sortBy, setSortBy] = useState<'hot' | 'rating'>('hot');
  const [currentPage, setCurrentPage] = useState(1);
  const categoryOptions = useMemo(() => getCategoryOptions(typeFilter), [typeFilter]);

  const filtered = useMemo(
    () =>
      destinations
        .filter((d) => {
          const matchType = typeFilter === 'all' || d.type === typeFilter;
          const matchCategory = categoryFilter === 'all' || d.category === categoryFilter;
          const matchQuery =
            !query ||
            d.name.includes(query) ||
            d.category.includes(query) ||
            d.tags.some((t) => t.includes(query)) ||
            d.location.city.includes(query);
          return matchType && matchCategory && matchQuery;
        })
        .sort((a, b) => {
          if (sortBy === 'hot') return asNumber(b.hotScore) - asNumber(a.hotScore);
          return asNumber(b.rating) - asNumber(a.rating);
        }),
    [categoryFilter, destinations, query, sortBy, typeFilter]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / CARDS_PER_PAGE));
  const safeCurrentPage = Math.min(currentPage, totalPages);
  const pageCards = filtered.slice((safeCurrentPage - 1) * CARDS_PER_PAGE, safeCurrentPage * CARDS_PER_PAGE);

  const handleSelect = (dest: Destination) => {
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

  const goPage = (p: number) => {
    if (p < 1 || p > totalPages) return;
    setCurrentPage(p);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="flex-shrink-0 px-6 py-4 glass border-b border-white/50">
        <h2 className="text-lg font-bold text-primary-900 mb-3">目的地库</h2>
        <div className="flex items-center gap-3">
          <div className="flex-1 flex items-center gap-2 bg-white/60 rounded-xl px-3 py-2 border border-primary-100">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="名称、类别、关键字..."
              className="flex-1 bg-transparent text-sm text-primary-900 placeholder-text-muted outline-none"
            />
          </div>

          {(['all', 'scenic', 'campus'] as const).map((t) => (
            <button
              key={t}
              onClick={() => {
                setTypeFilter(t);
                setCategoryFilter('all');
                setCurrentPage(1);
              }}
              className={`px-3 py-1.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                typeFilter === t
                  ? 'bg-primary-500 text-white shadow-sm'
                  : 'bg-white/60 text-text-secondary hover:bg-primary-50 border border-primary-100'
              }`}
            >
              {t === 'all' ? '全部' : t === 'scenic' ? '景区' : '校园'}
            </button>
          ))}

          <select
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setCurrentPage(1);
            }}
            className="px-3 py-1.5 rounded-xl text-sm bg-white/60 border border-primary-100 text-text-secondary outline-none cursor-pointer"
          >
            <option value="all">全部分类</option>
            {categoryOptions.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          <select
            value={sortBy}
            onChange={(e) => {
              setSortBy(e.target.value as 'hot' | 'rating');
              setCurrentPage(1);
            }}
            className="px-3 py-1.5 rounded-xl text-sm bg-white/60 border border-primary-100 text-text-secondary outline-none cursor-pointer"
          >
            <option value="hot">按热度</option>
            <option value="rating">按评分</option>
          </select>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center overflow-hidden px-4 py-3">
        {filtered.length === 0 ? (
          <div className="text-center text-text-muted">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mx-auto mb-3 text-primary-200"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>
            <div className="text-sm">未找到相关目的地</div>
          </div>
        ) : (
          <>
            <div className="flex items-stretch gap-4 flex-1 w-full min-h-0">
              {totalPages > 1 && (
                <button
                  onClick={() => goPage(safeCurrentPage - 1)}
                  disabled={safeCurrentPage <= 1}
                  className="flex-shrink-0 w-9 h-9 rounded-full glass flex items-center justify-center shadow-sm hover:shadow-md transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:shadow-sm"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
                </button>
              )}

              <div className="flex items-stretch gap-4 flex-1 min-h-0">
                {pageCards.map((dest) => {
                  const rating = asNumber(dest.rating);
                  const hotText = formatHotScore(dest.hotScore);
                  const ratingText = typeof dest.rating === 'number' ? `${rating.toFixed(1)}分` : '暂无';
                  const coverImage = (dest.coverImageLandscape?.trim() || dest.coverImage?.trim() || null);

                  return (
                    <button
                      key={dest.id}
                      onClick={() => handleSelect(dest)}
                      className="group flex flex-col flex-1 min-w-0 rounded-2xl overflow-hidden glass shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer text-left"
                    >
                      <div className="relative flex-1 min-h-0 overflow-hidden">
                        {coverImage ? (
                          <img src={resolveAssetUrl(coverImage)} alt={dest.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                        ) : (
                          <DestinationAvatar type={dest.type} fill className="w-full h-full group-hover:scale-105 transition-transform duration-500" />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                        <div className="absolute top-2.5 left-2.5">
                          <span className={dest.type === 'scenic' ? 'badge-scenic' : 'badge-campus'}>
                            {dest.type === 'scenic' ? '景区' : '校园'}
                          </span>
                        </div>
                      </div>

                      <div className="flex-shrink-0 p-4 bg-white/80 backdrop-blur-sm border-t border-white/60">
                        <div className="text-base font-bold text-primary-900 truncate">{dest.name}</div>
                        <div className="flex items-center gap-2 mt-1.5">
                          <span className="text-sm text-orange-500 font-medium">{hotText}</span>
                          <span className="text-text-muted text-sm">•</span>
                          <span className="text-sm text-primary-600">{ratingText}</span>
                          <span className="text-sm text-text-muted">{dest.location.city}</span>
                        </div>
                        <p className="text-sm text-text-muted mt-2 line-clamp-2 leading-relaxed">{dest.description}</p>
                      </div>
                    </button>
                  );
                })}

                {pageCards.length < CARDS_PER_PAGE &&
                  Array.from({ length: CARDS_PER_PAGE - pageCards.length }).map((_, i) => (
                    <div key={`empty-${i}`} className="flex-1 min-w-0" />
                  ))}
              </div>

              {totalPages > 1 && (
                <button
                  onClick={() => goPage(safeCurrentPage + 1)}
                  disabled={safeCurrentPage >= totalPages}
                  className="flex-shrink-0 w-9 h-9 rounded-full glass flex items-center justify-center shadow-sm hover:shadow-md transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:shadow-sm"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
                </button>
              )}
            </div>

            {totalPages > 1 && (
              <div className="flex-shrink-0 flex items-center gap-3 mt-4">
                <button
                  onClick={() => goPage(safeCurrentPage - 1)}
                  disabled={safeCurrentPage <= 1}
                  className="w-8 h-8 rounded-lg glass flex items-center justify-center shadow-sm hover:shadow-md transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6" /></svg>
                </button>
                <span className="text-sm font-medium text-primary-700 min-w-[60px] text-center select-none">
                  {safeCurrentPage} / {totalPages}
                </span>
                <button
                  onClick={() => goPage(safeCurrentPage + 1)}
                  disabled={safeCurrentPage >= totalPages}
                  className="w-8 h-8 rounded-lg glass flex items-center justify-center shadow-sm hover:shadow-md transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6" /></svg>
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default DestinationListPage;
