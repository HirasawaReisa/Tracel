import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { DESTINATIONS } from '../data/mockData';
import { useTabStore } from '@/store';
import type { Destination } from '../types';

const CARDS_PER_PAGE = 5;

const DestinationListPage: React.FC = () => {
  const navigate = useNavigate();
  const { addTab } = useTabStore();
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'scenic' | 'campus'>('all');
  const [sortBy, setSortBy] = useState<'hot' | 'rating'>('hot');
  const [currentPage, setCurrentPage] = useState(1);

  const filtered = useMemo(() =>
    DESTINATIONS
      .filter(d => {
        const matchType = typeFilter === 'all' || d.type === typeFilter;
        const matchQuery = !query || d.name.includes(query) || d.category.includes(query) || d.tags.some(t => t.includes(query)) || d.location.city.includes(query);
        return matchType && matchQuery;
      })
      .sort((a, b) => sortBy === 'hot' ? b.hotScore - a.hotScore : b.rating - a.rating),
    [typeFilter, query, sortBy]
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / CARDS_PER_PAGE));

  // 筛选/排序变化时重置到第 1 页
  React.useEffect(() => { setCurrentPage(1); }, [filtered.length]);

  const pageCards = filtered.slice((currentPage - 1) * CARDS_PER_PAGE, currentPage * CARDS_PER_PAGE);

  const handleSelect = (dest: Destination) => {
    addTab({ title: dest.name, route: `/destination/${dest.id}`, icon: 'destination', closable: true });
    navigate(`/destination/${dest.id}`);
  };

  const goPage = (p: number) => {
    if (p < 1 || p > totalPages) return;
    setCurrentPage(p);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* 头部工具栏 */}
      <div className="flex-shrink-0 px-6 py-4 glass border-b border-white/50">
        <h2 className="text-lg font-bold text-primary-900 mb-3">目的地库</h2>
        <div className="flex items-center gap-3">
          {/* 搜索框 */}
          <div className="flex-1 flex items-center gap-2 bg-white/60 rounded-xl px-3 py-2 border border-primary-100">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" value={query} onChange={e => setQuery(e.target.value)} placeholder="名称、类别、关键字..." className="flex-1 bg-transparent text-sm text-primary-900 placeholder-text-muted outline-none" />
          </div>
          {/* 类型筛选 */}
          {(['all', 'scenic', 'campus'] as const).map(t => (
            <button key={t} onClick={() => setTypeFilter(t)}
              className={`px-3 py-1.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${typeFilter === t ? 'bg-primary-500 text-white shadow-sm' : 'bg-white/60 text-text-secondary hover:bg-primary-50 border border-primary-100'}`}>
              {t === 'all' ? '全部' : t === 'scenic' ? '景区' : '校园'}
            </button>
          ))}
          {/* 排序 */}
          <select value={sortBy} onChange={e => setSortBy(e.target.value as 'hot' | 'rating')} className="px-3 py-1.5 rounded-xl text-sm bg-white/60 border border-primary-100 text-text-secondary outline-none cursor-pointer">
            <option value="hot">按热度</option>
            <option value="rating">按评分</option>
          </select>
        </div>
      </div>

      {/* 卡片展示区 */}
      <div className="flex-1 flex flex-col items-center overflow-hidden px-4 py-3">
        {filtered.length === 0 ? (
          <div className="text-center text-text-muted">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="mx-auto mb-3 text-primary-200"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
            <div className="text-sm">未找到相关目的地</div>
          </div>
        ) : (
          <>
            {/* 卡片容器 */}
            <div className="flex items-stretch gap-4 flex-1 w-full min-h-0">
              {/* 左翻页按钮 */}
              {totalPages > 1 && (
                <button
                  onClick={() => goPage(currentPage - 1)}
                  disabled={currentPage <= 1}
                  className="flex-shrink-0 w-9 h-9 rounded-full glass flex items-center justify-center shadow-sm hover:shadow-md transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:shadow-sm"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"/></svg>
                </button>
              )}

              {/* 卡片网格 */}
              <div className="flex items-stretch gap-4 flex-1 min-h-0">
                {pageCards.map(dest => (
                  <button
                    key={dest.id}
                    onClick={() => handleSelect(dest)}
                    className="group flex flex-col flex-1 min-w-0 rounded-2xl overflow-hidden glass shadow-sm hover:shadow-xl hover:-translate-y-1 transition-all duration-300 cursor-pointer text-left"
                  >
                    {/* 图片区域 - 占主要部分 */}
                    <div className="relative flex-1 min-h-0 overflow-hidden">
                      <img
                        src={dest.coverImage}
                        alt={dest.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-transparent" />
                      {/* 标签 */}
                      <div className="absolute top-2.5 left-2.5">
                        <span className={dest.type === 'scenic' ? 'badge-scenic' : 'badge-campus'}>
                          {dest.type === 'scenic' ? '景区' : '校园'}
                        </span>
                      </div>
                    </div>

                    {/* 底部信息 */}
                    <div className="flex-shrink-0 p-4 bg-white/80 backdrop-blur-sm border-t border-white/60">
                      <div className="text-base font-bold text-primary-900 truncate">{dest.name}</div>
                      <div className="flex items-center gap-2 mt-1.5">
                        <span className="text-sm text-orange-500 font-medium">{(dest.hotScore / 1000).toFixed(1)}k</span>
                        <span className="text-text-muted text-sm">·</span>
                        <span className="text-sm text-primary-600">{dest.rating.toFixed(1)}分</span>
                        <span className="text-sm text-text-muted">{dest.location.city}</span>
                      </div>
                      <p className="text-sm text-text-muted mt-2 line-clamp-2 leading-relaxed">{dest.description}</p>
                    </div>
                  </button>
                ))}

                {/* 不足5张时用空白占位保持布局稳定 */}
                {pageCards.length < CARDS_PER_PAGE && Array.from({ length: CARDS_PER_PAGE - pageCards.length }).map((_, i) => (
                  <div key={`empty-${i}`} className="flex-1 min-w-0" />
                ))}
              </div>

              {/* 右翻页按钮 */}
              {totalPages > 1 && (
                <button
                  onClick={() => goPage(currentPage + 1)}
                  disabled={currentPage >= totalPages}
                  className="flex-shrink-0 w-9 h-9 rounded-full glass flex items-center justify-center shadow-sm hover:shadow-md transition-all cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:shadow-sm"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"/></svg>
                </button>
              )}
            </div>

            {/* 分页指示器 */}
            {totalPages > 1 && (
              <div className="flex-shrink-0 flex items-center gap-2 mt-4">
                {Array.from({ length: totalPages }).map((_, i) => (
                  <button
                    key={i}
                    onClick={() => goPage(i + 1)}
                    className={`w-2 h-2 rounded-full transition-all duration-300 cursor-pointer ${
                      currentPage === i + 1
                        ? 'bg-primary-500 w-6'
                        : 'bg-primary-200 hover:bg-primary-300'
                    }`}
                  />
                ))}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default DestinationListPage;
