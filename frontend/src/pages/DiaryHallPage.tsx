import React, { useEffect, useMemo, useState } from 'react';
import { useDiaryStore, useAdminStore, useAuthStore } from '@/store';
import type { TravelDiary } from '../types';
import DiaryCard from '../components/diary/DiaryCard';
import DiaryDetailModal from '../components/diary/DiaryDetailModal';
import { api } from '../lib/api';

const tagStyle = (type: string) => {
  if (type === 'complaint') return 'bg-red-50/90 text-red-500 border border-red-200/50';
  if (type === 'highlight') return 'bg-green-50/90 text-green-600 border border-green-200/50';
  if (type === 'cost') return 'bg-amber-50/90 text-amber-600 border border-amber-200/50';
  if (type === 'weather') return 'bg-sky-50/90 text-sky-600 border border-sky-200/50';
  return 'bg-white/70 text-primary-600 border border-primary-200/50';
};

const DiaryHallPage: React.FC = () => {
  const {
    diaries,
    comments,
    initialized,
    initDiaryData,
    ensureCommentsLoaded,
    incrementView,
    rateDiary,
    voteDiary,
    getComments,
    addComment,
    likeComment,
    openEditor,
    patchDiaryLocal,
    deleteDiary,
  } = useDiaryStore();
  const { adminDestinations } = useAdminStore();
  const { currentUser } = useAuthStore();
  const [pageLoading, setPageLoading] = useState(!initialized);
  const [loadError, setLoadError] = useState<string | null>(null);

  const parseLoadError = (err: unknown) => {
    if (err instanceof Error && err.message.trim()) return err.message;
    return '加载旅游日记失败，请稍后重试';
  };

  const reloadDiaries = async () => {
    setLoadError(null);
    setPageLoading(true);
    try {
      await initDiaryData();
    } catch (err) {
      setLoadError(parseLoadError(err));
    } finally {
      setPageLoading(false);
    }
  };

  useEffect(() => {
    if (initialized) {
      setPageLoading(false);
      setLoadError(null);
      return;
    }
    let cancelled = false;
    setPageLoading(true);
    setLoadError(null);
    initDiaryData()
      .catch((err) => {
        if (!cancelled) setLoadError(parseLoadError(err));
      })
      .finally(() => {
        if (!cancelled) setPageLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [initialized, initDiaryData]);

  const [query, setQuery] = useState('');
  const [destFilter, setDestFilter] = useState('all');
  const [searchMode, setSearchMode] = useState<'fuzzy' | 'exact_title'>('fuzzy');
  const [sortMode, setSortMode] = useState<'hot' | 'rating' | 'newest'>('hot');
  const [hoverRatings, setHoverRatings] = useState<Record<string, number>>({});
  const [ratedIds, setRatedIds] = useState<Set<string>>(new Set());
  const [selectedDiaryId, setSelectedDiaryId] = useState<string | null>(null);
  const selectedDiary = selectedDiaryId ? (diaries.find((d) => d.id === selectedDiaryId) ?? null) : null;
  const [deletingDiaryId, setDeletingDiaryId] = useState<string | null>(null);
  const [retryingJobId, setRetryingJobId] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<TravelDiary[] | null>(null);

  const destOptions = useMemo(() => {
    const ids = new Set(diaries.map((d) => d.destinationId));
    return adminDestinations.filter((d) => ids.has(d.id));
  }, [diaries, adminDestinations]);

  useEffect(() => {
    const keyword = query.trim();
    const isDestAll = destFilter === 'all';
    if (!keyword && isDestAll) {
      setSearchResults(null);
      return;
    }

    let cancelled = false;
    const timer = setTimeout(() => {
      const params = new URLSearchParams();
      params.set('page', '1');
      params.set('limit', '100');
      if (!isDestAll) params.set('destinationId', destFilter);
      if (keyword) params.set('search', keyword);
      if (keyword && searchMode === 'exact_title') params.set('exactTitle', '1');

      api
        .get<{ data: TravelDiary[] }>(`/diaries?${params.toString()}`)
        .then((res) => {
          if (!cancelled) setSearchResults(res.data);
        })
        .catch(() => {
          if (!cancelled) setSearchResults([]);
        });
    }, 220);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, destFilter, searchMode]);

  const filtered = useMemo(() => {
    const baseList = searchResults ?? diaries;
    let result = baseList;
    // 后端已按 destinationId 过滤；当使用本地数据时仍保留目的地过滤。
    if (!searchResults && destFilter !== 'all') {
      result = result.filter((d) => d.destinationId === destFilter);
    }
    if (sortMode === 'hot') result = [...result].sort((a, b) => (b.hotScore ?? 0) - (a.hotScore ?? 0));
    else if (sortMode === 'rating') result = [...result].sort((a, b) => b.rating - a.rating);
    else result = [...result].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return result;
  }, [diaries, destFilter, sortMode, searchResults]);

  const columns = useMemo(() => {
    const col: TravelDiary[][] = [[], [], []];
    filtered.forEach((d, i) => col[i % 3].push(d));
    return col;
  }, [filtered]);

  const commentCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const d of diaries) {
      counts[d.id] = d.commentCount ?? 0;
    }
    for (const c of comments) {
      counts[c.diaryId] = (counts[c.diaryId] ?? 0) + 1;
    }
    return counts;
  }, [diaries, comments]);

  const handleCardClick = (diary: TravelDiary) => {
    void ensureCommentsLoaded(diary.id);
    void incrementView(diary.id);
    setSelectedDiaryId(diary.id);
  };

  const handleRate = (id: string, score: number) => {
    if (ratedIds.has(id)) return;
    void rateDiary(id, score);
    setRatedIds((prev) => new Set(prev).add(id));
  };

  const canDeleteDiary = (diary: TravelDiary): boolean => {
    if (!currentUser) return false;
    return currentUser.role === 'admin' || currentUser.id === diary.authorId;
  };

  const handleDeleteDiary = async (diary: TravelDiary) => {
    if (!canDeleteDiary(diary)) return;
    if (!confirm(`确定删除日记「${diary.title}」？`)) return;
    setDeletingDiaryId(diary.id);
    try {
      await deleteDiary(diary.id);
      setSelectedDiaryId((curr) => (curr === diary.id ? null : curr));
    } catch (err) {
      const msg = err instanceof Error ? err.message : '删除失败';
      alert(msg);
    } finally {
      setDeletingDiaryId((curr) => (curr === diary.id ? null : curr));
    }
  };

  const startAIVideoPolling = (diaryId: string, jobId: string) => {
    const poll = async () => {
      const job = await api.get<{
        status: 'queued' | 'running' | 'succeeded' | 'failed';
        progress: number;
        finalVideoUrl: string | null;
        coverUrl: string | null;
        errorMessage: string | null;
        clips?: Array<{
          seq: number;
          status: 'queued' | 'running' | 'succeeded' | 'failed';
          clipUrl: string | null;
          errorMessage: string | null;
        }>;
      }>(`/ai/videos/${jobId}`);

      const clips = Array.isArray(job.clips) ? job.clips : [];
      patchDiaryLocal(diaryId, {
        aiVideo: {
          jobId,
          status: job.status,
          progress: job.progress ?? 0,
          errorMessage: job.errorMessage || undefined,
          finalVideoUrl: job.finalVideoUrl || undefined,
          coverUrl: job.coverUrl || undefined,
          clips: clips.map((c) => ({
            seq: c.seq,
            status: c.status,
            clipUrl: c.clipUrl || undefined,
            errorMessage: c.errorMessage || undefined,
          })),
        },
      });

      if (job.status === 'succeeded' || job.status === 'failed') {
        setRetryingJobId((curr) => (curr === jobId ? null : curr));
        return;
      }
      setTimeout(() => { void poll(); }, 8000);
    };

    void poll().catch(() => {
      setRetryingJobId((curr) => (curr === jobId ? null : curr));
    });
  };

  const handleRetryAIVideo = async (diaryId: string, jobId: string) => {
    if (retryingJobId === jobId) return;
    setRetryingJobId(jobId);
    try {
      await api.post(`/ai/videos/${jobId}/retry`, {});
      patchDiaryLocal(diaryId, {
        aiVideo: {
          jobId,
          status: 'queued',
          progress: 0,
          errorMessage: undefined,
          finalVideoUrl: undefined,
          coverUrl: undefined,
          clips: [],
        },
      });
      startAIVideoPolling(diaryId, jobId);
    } catch (err) {
      setRetryingJobId(null);
      const msg = err instanceof Error ? err.message : '重试失败';
      alert(msg);
    }
  };

  if (pageLoading) {
    return (
      <div className="h-full flex flex-col overflow-hidden">
        <div className="flex-shrink-0 px-6 py-4 glass border-b border-white/50">
          <div className="h-7 w-40 bg-primary-100 rounded animate-pulse mb-3" />
          <div className="h-10 w-full bg-white/60 rounded-xl border border-primary-100 animate-pulse mb-3" />
          <div className="h-8 w-72 bg-white/60 rounded-xl border border-primary-100 animate-pulse" />
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-4">
          <div className="flex gap-4">
            {Array.from({ length: 3 }).map((_, colIdx) => (
              <div key={`diary-col-skeleton-${colIdx}`} className={`flex-1 space-y-4 ${colIdx === 1 ? 'pt-8' : ''}`}>
                {Array.from({ length: 3 }).map((__, idx) => (
                  <div key={`diary-card-skeleton-${colIdx}-${idx}`} className="glass rounded-2xl p-4 border border-white/60 animate-pulse">
                    <div className="h-5 w-2/3 bg-primary-100 rounded mb-3" />
                    <div className="h-3 w-full bg-primary-100 rounded mb-2" />
                    <div className="h-3 w-5/6 bg-primary-100 rounded mb-4" />
                    <div className="h-3 w-1/3 bg-primary-100 rounded" />
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="h-full flex items-center justify-center px-6">
        <div className="max-w-md w-full glass border border-rose-200/60 rounded-2xl p-6 text-center">
          <div className="text-base font-semibold text-rose-600 mb-2">日记加载失败</div>
          <div className="text-sm text-text-secondary break-all mb-4">{loadError}</div>
          <button
            onClick={() => void reloadDiaries()}
            className="px-4 py-2 rounded-xl bg-primary-500 text-white text-sm font-medium hover:bg-primary-600 transition-colors cursor-pointer"
          >
            重试
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="flex-shrink-0 px-6 py-4 glass border-b border-white/50">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-lg font-bold text-primary-900">旅游日记大厅</h2>
          <button
            onClick={() => openEditor()}
            className="flex items-center gap-1.5 px-4 py-2 bg-gradient-to-r from-primary-500 to-primary-400 text-white text-sm font-medium rounded-xl hover:from-primary-600 hover:to-primary-500 transition-all shadow-sm cursor-pointer"
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5">
              <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            写日记
          </button>
        </div>

        <div className="flex items-center gap-2 bg-white/60 rounded-xl px-3 py-2 border border-primary-100 mb-3">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2">
            <circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text" value={query} onChange={(e) => setQuery(e.target.value)}
            placeholder={searchMode === 'exact_title' ? '输入日记标题（精确匹配）...' : '搜索目的地、标题或正文内容...'}
            className="flex-1 bg-transparent text-sm text-primary-900 placeholder-text-muted outline-none"
          />
          {query && (
            <button onClick={() => setQuery('')} className="text-text-muted hover:text-primary-500 cursor-pointer">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <select
            value={destFilter} onChange={(e) => setDestFilter(e.target.value)}
            className="px-3 py-1.5 rounded-xl text-xs bg-white/60 border border-primary-100 text-text-secondary outline-none cursor-pointer"
          >
            <option value="all">全部目的地</option>
            {destOptions.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </select>
          <div className="flex gap-1">
            {([
              { key: 'fuzzy', label: '模糊检索' },
              { key: 'exact_title', label: '标题精确' },
            ] as const).map((m) => (
              <button key={m.key} onClick={() => setSearchMode(m.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${searchMode === m.key ? 'bg-primary-500 text-white shadow-sm' : 'bg-white/60 text-text-secondary border border-primary-100 hover:border-primary-300'}`}>
                {m.label}
              </button>
            ))}
          </div>
          <div className="flex gap-1">
            {([
              { key: 'hot', label: '热度' },
              { key: 'rating', label: '评分' },
              { key: 'newest', label: '最新' },
            ] as const).map((s) => (
              <button key={s.key} onClick={() => setSortMode(s.key)}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${sortMode === s.key ? 'bg-primary-500 text-white shadow-sm' : 'bg-white/60 text-text-secondary border border-primary-100 hover:border-primary-300'}`}>
                {s.label}
              </button>
            ))}
          </div>
          <span className="ml-auto text-xs text-text-muted">{filtered.length} 篇日记</span>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-6 py-4">
        <div className="flex gap-4">
          <div className="flex-1 space-y-4">
            {columns[0].map((diary) => (
              <DiaryCard key={diary.id} diary={diary} onClick={() => handleCardClick(diary)} tagStyle={tagStyle} commentCount={commentCounts[diary.id] || 0} />
            ))}
          </div>
          <div className="flex-1 space-y-4 pt-8">
            {columns[1].map((diary) => (
              <DiaryCard key={diary.id} diary={diary} onClick={() => handleCardClick(diary)} tagStyle={tagStyle} commentCount={commentCounts[diary.id] || 0} />
            ))}
          </div>
          <div className="flex-1 space-y-4">
            {columns[2].map((diary) => (
              <DiaryCard key={diary.id} diary={diary} onClick={() => handleCardClick(diary)} tagStyle={tagStyle} commentCount={commentCounts[diary.id] || 0} />
            ))}
          </div>
        </div>

        {filtered.length === 0 && (
          <div className="flex flex-col items-center py-16 text-text-muted">
            <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" className="mb-3 text-primary-200">
              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
              <polyline points="14 2 14 8 20 8" />
              <line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" />
              <polyline points="10 9 9 9 8 9" />
            </svg>
            <div className="text-sm mb-2">暂无符合条件的日记</div>
            <button onClick={() => openEditor()} className="text-primary-500 text-sm hover:underline cursor-pointer">
              写第一篇日记 →
            </button>
          </div>
        )}
      </div>

      {selectedDiary && (
        <DiaryDetailModal
          diary={selectedDiary}
          onClose={() => setSelectedDiaryId(null)}
          onRate={handleRate}
          onVote={() => void voteDiary(selectedDiary.id, 'up')}
          rated={ratedIds.has(selectedDiary.id)}
          hoverRating={hoverRatings[selectedDiary.id] || 0}
          onHoverRating={(r) => setHoverRatings((prev) => ({ ...prev, [selectedDiary.id]: r }))}
          onLeaveRating={() => setHoverRatings((prev) => ({ ...prev, [selectedDiary.id]: 0 }))}
          tagStyle={tagStyle}
          comments={getComments(selectedDiary.id)}
          onAddComment={(content, replyToId, replyToName) => void addComment(selectedDiary.id, content, replyToId, replyToName)}
          onLikeComment={(commentId) => void likeComment(commentId)}
          onRetryAIVideo={handleRetryAIVideo}
          retryingAIVideo={retryingJobId === selectedDiary.aiVideo?.jobId}
          canDelete={canDeleteDiary(selectedDiary)}
          deleting={deletingDiaryId === selectedDiary.id}
          onDelete={() => { void handleDeleteDiary(selectedDiary); }}
        />
      )}
    </div>
  );
};

export default DiaryHallPage;
