import React, { useState, useMemo } from 'react';
import { useDiaryStore } from '@/store';
import { DESTINATIONS } from '../data/mockData';
import type { TravelDiary } from '../types';
import DiaryEditor from '../components/common/DiaryEditor';
import DiaryCard from '../components/diary/DiaryCard';
import DiaryDetailModal from '../components/diary/DiaryDetailModal';

const tagStyle = (type: string) => {
  if (type === 'complaint') return 'bg-red-50/90 text-red-500 border border-red-200/50';
  if (type === 'highlight') return 'bg-green-50/90 text-green-600 border border-green-200/50';
  if (type === 'cost') return 'bg-amber-50/90 text-amber-600 border border-amber-200/50';
  if (type === 'weather') return 'bg-sky-50/90 text-sky-600 border border-sky-200/50';
  return 'bg-white/70 text-primary-600 border border-primary-200/50';
};

const DiaryHallPage: React.FC = () => {
  const { diaries, incrementView, rateDiary, voteDiary, getComments, addComment, likeComment, openEditor, isEditorOpen } = useDiaryStore();

  // 查询状态
  const [query, setQuery] = useState('');
  const [destFilter, setDestFilter] = useState('all');
  const [sortMode, setSortMode] = useState<'hot' | 'rating' | 'newest'>('hot');
  const [hoverRatings, setHoverRatings] = useState<Record<string, number>>({});
  const [ratedIds, setRatedIds] = useState<Set<string>>(new Set());

  // 详情弹窗
  const [selectedDiary, setSelectedDiary] = useState<TravelDiary | null>(null);

  // 目的地下拉选项
  const destOptions = useMemo(() => {
    const ids = new Set(diaries.map(d => d.destinationId));
    return DESTINATIONS.filter(d => ids.has(d.id));
  }, [diaries]);

  // 过滤 + 排序
  const filtered = useMemo(() => {
    const lower = query.toLowerCase().trim();
    let result = diaries.filter(d => {
      const matchDest = destFilter === 'all' || d.destinationId === destFilter;
      if (!lower) return matchDest;
      return matchDest && (
        d.title.toLowerCase().includes(lower) ||
        d.content.toLowerCase().includes(lower) ||
        d.destinationName.toLowerCase().includes(lower) ||
        d.authorName.toLowerCase().includes(lower)
      );
    });
    if (sortMode === 'hot') result = [...result].sort((a, b) => b.hotScore - a.hotScore);
    else if (sortMode === 'rating') result = [...result].sort((a, b) => b.rating - a.rating);
    else result = [...result].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return result;
  }, [diaries, query, destFilter, sortMode]);

  // 将日记按3列分组，中间列（索引1）整体下移
  const columns = useMemo(() => {
    const col: TravelDiary[][] = [[], [], []];
    filtered.forEach((d, i) => col[i % 3].push(d));
    return col;
  }, [filtered]);

  // 获取选中日记的评论数（用于卡片显示）
  const commentCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    diaries.forEach(d => {
      counts[d.id] = getComments(d.id).length;
    });
    return counts;
  }, [diaries, getComments]);

  const handleCardClick = (diary: TravelDiary) => {
    incrementView(diary.id);
    setSelectedDiary(diary);
  };

  const handleRate = (id: string, score: number) => {
    if (ratedIds.has(id)) return;
    rateDiary(id, score);
    setRatedIds(prev => new Set(prev).add(id));
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* 头部 */}
      <div className="flex-shrink-0 px-6 py-4 glass border-b border-white/50">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-primary-900">旅游日记大厅</h2>
          <button
            onClick={() => openEditor()}
            className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-primary-500 to-primary-400 text-white text-sm font-medium rounded-xl hover:from-primary-600 hover:to-primary-500 transition-all shadow-sm cursor-pointer"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
              <line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>
            </svg>
            写日记
          </button>
        </div>

        {/* 搜索框 */}
        <div className="flex items-center gap-2 bg-white/60 rounded-xl px-3 py-2 border border-primary-100 mb-3">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2">
            <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
          </svg>
          <input
            type="text" value={query} onChange={e => setQuery(e.target.value)}
            placeholder="搜索目的地、标题或正文内容..."
            className="flex-1 bg-transparent text-sm text-primary-900 placeholder-text-muted outline-none"
          />
          {query && (
            <button onClick={() => setQuery('')} className="text-text-muted hover:text-primary-500 cursor-pointer">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          )}
        </div>

        {/* 过滤器行 */}
        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={destFilter} onChange={e => setDestFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl text-xs bg-white/60 border border-primary-100 text-text-secondary outline-none cursor-pointer"
          >
            <option value="all">全部目的地</option>
            {destOptions.map(d => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <div className="flex gap-1">
            {([
              { key: 'hot', label: '热度' },
              { key: 'rating', label: '评分' },
              { key: 'newest', label: '最新' },
            ] as const).map(s => (
              <button key={s.key} onClick={() => setSortMode(s.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${sortMode === s.key ? 'bg-primary-500 text-white shadow-sm' : 'bg-white/60 text-text-secondary border border-primary-100 hover:border-primary-300'}`}>
                {s.label}
              </button>
            ))}
          </div>
          <span className="ml-auto text-xs text-text-muted">{filtered.length} 篇日记</span>
        </div>
      </div>

      {/* 三列瀑布流布局 */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        <div className="flex gap-4">
          <div className="flex-1 space-y-4">
            {columns[0].map(diary => (
              <DiaryCard key={diary.id} diary={diary} onClick={() => handleCardClick(diary)} tagStyle={tagStyle} commentCount={commentCounts[diary.id] || 0} />
            ))}
          </div>
          <div className="flex-1 space-y-4 pt-8">
            {columns[1].map(diary => (
              <DiaryCard key={diary.id} diary={diary} onClick={() => handleCardClick(diary)} tagStyle={tagStyle} commentCount={commentCounts[diary.id] || 0} />
            ))}
          </div>
          <div className="flex-1 space-y-4">
            {columns[2].map(diary => (
              <DiaryCard key={diary.id} diary={diary} onClick={() => handleCardClick(diary)} tagStyle={tagStyle} commentCount={commentCounts[diary.id] || 0} />
            ))}
          </div>
        </div>

        {filtered.length === 0 && (
          <div className="flex flex-col items-center py-16 text-text-muted">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" className="mb-3 text-primary-200">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
              <polyline points="14 2 14 8 20 8"/>
              <line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>
              <polyline points="10 9 9 9 8 9"/>
            </svg>
            <div className="text-sm mb-2">暂无符合条件的日记</div>
            <button onClick={() => openEditor()} className="text-primary-500 text-sm hover:underline cursor-pointer">
              写第一篇日记 →
            </button>
          </div>
        )}
      </div>

      {/* 详情弹窗 */}
      {selectedDiary && (
        <DiaryDetailModal
          diary={selectedDiary}
          onClose={() => setSelectedDiary(null)}
          onRate={handleRate}
          onVote={() => voteDiary(selectedDiary.id, 'up')}
          rated={ratedIds.has(selectedDiary.id)}
          hoverRating={hoverRatings[selectedDiary.id] || 0}
          onHoverRating={(r) => setHoverRatings(prev => ({ ...prev, [selectedDiary.id]: r }))}
          onLeaveRating={() => setHoverRatings(prev => ({ ...prev, [selectedDiary.id]: 0 }))}
          tagStyle={tagStyle}
          comments={getComments(selectedDiary.id)}
          onAddComment={(content, replyToId, replyToName) => addComment(selectedDiary.id, content, replyToId, replyToName)}
          onLikeComment={(commentId) => likeComment(commentId)}
        />
      )}

      {isEditorOpen && <DiaryEditor />}
    </div>
  );
};

export default DiaryHallPage;
