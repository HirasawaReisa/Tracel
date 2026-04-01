import React, { useState, useMemo } from 'react';
import { useDiaryStore } from '@/store';
import { DESTINATIONS } from '../data/mockData';
import type { TravelDiary, DiaryComment } from '../types';
import DiaryEditor from '../components/common/DiaryEditor';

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

  const tagStyle = (type: string) => {
    if (type === 'complaint') return 'bg-red-50/90 text-red-500 border border-red-200/50';
    if (type === 'highlight') return 'bg-green-50/90 text-green-600 border border-green-200/50';
    if (type === 'cost') return 'bg-amber-50/90 text-amber-600 border border-amber-200/50';
    if (type === 'weather') return 'bg-sky-50/90 text-sky-600 border border-sky-200/50';
    return 'bg-white/70 text-primary-600 border border-primary-200/50';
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

/* ========== 日记卡片 ========== */
interface DiaryCardProps {
  diary: TravelDiary;
  onClick: () => void;
  tagStyle: (type: string) => string;
  commentCount: number;
}

const DiaryCard: React.FC<DiaryCardProps> = ({ diary, onClick, tagStyle, commentCount }) => {
  const hasImage = diary.media.length > 0;

  return (
    <div
      onClick={onClick}
      className="group rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 cursor-pointer bg-white/70 backdrop-blur-sm border border-white/60 hover:scale-[1.02]"
    >
      {hasImage ? (
        <div className="relative aspect-[3/4] overflow-hidden">
          <img src={diary.media[0].url} alt={diary.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-60 group-hover:opacity-100 transition-opacity duration-300" />

          {diary.isAIGenerated && (
            <div className="absolute top-2 left-2 bg-violet-500/80 text-white text-[10px] px-2 py-0.5 rounded-full backdrop-blur-sm">AI生成</div>
          )}

          {diary.media.length > 1 && (
            <div className="absolute top-2 right-2 bg-black/50 text-white text-[10px] px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="2" ry="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>
              </svg>
              {diary.media.length}
            </div>
          )}

          {/* 底部信息 */}
          <div className="absolute bottom-0 left-0 right-0 p-4">
            <h3 className="text-lg font-bold text-white mb-1.5 line-clamp-2 drop-shadow-md">{diary.title}</h3>
            <span className="text-sm text-white/80 line-clamp-1 block mb-2">{diary.content}</span>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-white/30 backdrop-blur-sm flex items-center justify-center text-sm font-bold text-white">
                  {diary.authorName[0]}
                </div>
                <span className="text-sm text-white/80">{diary.authorName}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <span className="flex items-center gap-1 text-sm text-white/70">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>
                  </svg>
                  {diary.viewCount.toLocaleString()}
                </span>
                <span className="flex items-center gap-1 text-sm text-orange-300">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                  </svg>
                  {diary.rating.toFixed(1)}
                </span>
                <span className="flex items-center gap-1 text-sm text-white/70">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                  </svg>
                  {commentCount}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-4">
          <h3 className="text-sm font-bold text-primary-900 mb-2 line-clamp-2">{diary.title}</h3>
          <p className="text-xs text-text-secondary line-clamp-3 mb-3">{diary.content}</p>
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-full bg-gradient-to-br from-primary-200 to-primary-400 flex items-center justify-center text-[10px] font-bold text-white">{diary.authorName[0]}</div>
            <span className="text-[10px] text-text-muted">{diary.authorName}</span>
            <span className="text-[10px] text-text-muted ml-auto">{diary.viewCount} 浏览</span>
          </div>
        </div>
      )}
    </div>
  );
};

/* ========== 日记详情弹窗 ========== */
interface DiaryDetailModalProps {
  diary: TravelDiary;
  onClose: () => void;
  onRate: (id: string, score: number) => void;
  onVote: () => void;
  rated: boolean;
  hoverRating: number;
  onHoverRating: (r: number) => void;
  onLeaveRating: () => void;
  tagStyle: (type: string) => string;
  comments: DiaryComment[];
  onAddComment: (content: string, replyToId?: string, replyToName?: string) => void;
  onLikeComment: (commentId: string) => void;
}

const DiaryDetailModal: React.FC<DiaryDetailModalProps> = ({
  diary, onClose, onRate, onVote, rated, hoverRating, onHoverRating, onLeaveRating, tagStyle,
  comments, onAddComment, onLikeComment
}) => {
  const [commentText, setCommentText] = useState('');
  const [replyingTo, setReplyingTo] = useState<{ id: string; name: string } | null>(null);

  const handleSubmitComment = () => {
    const text = commentText.trim();
    if (!text) return;
    if (replyingTo) {
      onAddComment(text, replyingTo.id, replyingTo.name);
      setReplyingTo(null);
    } else {
      onAddComment(text);
    }
    setCommentText('');
  };

  const handleReply = (comment: DiaryComment) => {
    setReplyingTo({ id: comment.id, name: comment.authorName });
    setCommentText('');
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    const now = new Date();
    const diff = now.getTime() - date.getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 60) return `${minutes}分钟前`;
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return `${hours}小时前`;
    const days = Math.floor(hours / 24);
    if (days < 30) return `${days}天前`;
    return date.toLocaleDateString('zh-CN');
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-6" onClick={onClose}>
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" />
      <div
        className="relative w-full max-w-2xl max-h-[85vh] bg-white rounded-2xl shadow-2xl overflow-hidden flex flex-col animate-fade-in"
        onClick={e => e.stopPropagation()}
      >
        {/* 头部图片 */}
        {diary.media[0] && (
          <div className="relative h-52 flex-shrink-0 overflow-hidden">
            <img src={diary.media[0].url} alt={diary.title} className="w-full h-full object-cover" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent" />
            <button
              onClick={onClose}
              className="absolute top-3 right-3 w-8 h-8 rounded-full bg-black/40 text-white flex items-center justify-center hover:bg-black/60 transition-colors cursor-pointer backdrop-blur-sm"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
              </svg>
            </button>
            {diary.isAIGenerated && (
              <div className="absolute top-3 left-3 bg-violet-500/80 text-white text-xs px-2 py-0.5 rounded-full backdrop-blur-sm">AI生成</div>
            )}
          </div>
        )}

        {/* 内容区 - 可滚动 */}
        <div className="flex-1 overflow-y-auto">
          {/* 日记正文 */}
          <div className="p-6 pb-4">
            {/* 作者行 */}
            <div className="flex items-center gap-2 mb-4">
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-200 to-primary-400 flex items-center justify-center text-sm font-bold text-white flex-shrink-0">
                {diary.authorName[0]}
              </div>
              <div>
                <span className="text-sm font-medium text-primary-900">{diary.authorName}</span>
                <span className="text-xs text-text-muted ml-2">{new Date(diary.createdAt).toLocaleDateString('zh-CN')}</span>
              </div>
            </div>

            <h2 className="text-xl font-bold text-primary-900 mb-3">{diary.title}</h2>
            <p className="text-sm text-text-secondary leading-relaxed whitespace-pre-wrap mb-4">{diary.content}</p>

            {/* 标签 */}
            {diary.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mb-4">
                {diary.tags.map((tag, i) => (
                  <span key={i} className={`text-xs px-2 py-0.5 rounded-full ${tagStyle(tag.type)}`}>{tag.value}</span>
                ))}
              </div>
            )}

            {/* 更多图片 */}
            {diary.media.length > 1 && (
              <div className="grid grid-cols-3 gap-2 mb-4">
                {diary.media.slice(1).map((m, idx) => (
                  <img key={idx} src={m.url} alt="" className="w-full h-24 object-cover rounded-lg" />
                ))}
              </div>
            )}

            {/* 互动栏 */}
            <div className="flex items-center gap-3 pt-3 border-t border-primary-50">
              <span className="text-xs bg-primary-50 text-primary-600 px-2.5 py-1 rounded-full border border-primary-100">{diary.destinationName}</span>
              <span className="text-xs text-text-muted">{diary.viewCount.toLocaleString()} 浏览</span>
              <span className="text-xs text-orange-500 font-medium">{diary.rating.toFixed(1)} 分</span>

              <button onClick={onVote} className="ml-auto flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white/60 border border-primary-100 hover:border-primary-300 transition-all cursor-pointer group">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-primary-500 group-hover:text-primary-600 transition-colors">
                  <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/>
                </svg>
                <span className="text-xs text-primary-600">{diary.voteCount || 0}</span>
              </button>

              <div className="flex items-center gap-0.5">
                <span className="text-xs text-text-muted mr-1">{rated ? '已评' : '评分'}</span>
                {[1,2,3,4,5].map(i => (
                  <button key={i} disabled={rated}
                    onMouseEnter={() => !rated && onHoverRating(i)}
                    onMouseLeave={onLeaveRating}
                    onClick={() => onRate(diary.id, i)}
                    className={`cursor-pointer p-0.5 ${rated ? 'opacity-50' : 'hover:scale-125 transition-transform'}`}>
                    <svg width="14" height="14" viewBox="0 0 24 24"
                      fill={hoverRating >= i ? '#f97316' : 'none'}
                      stroke={hoverRating >= i ? '#f97316' : '#cbd5e1'}
                      strokeWidth="2">
                      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                    </svg>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* 评论区 */}
          <div className="border-t border-primary-50 px-6 pt-4 pb-6">
            <div className="flex items-center gap-2 mb-4">
              <h3 className="text-sm font-bold text-primary-900">评论</h3>
              <span className="text-xs bg-primary-50 text-primary-500 px-2 py-0.5 rounded-full">{comments.length}</span>
            </div>

            {/* 评论列表 - 跟随弹窗整体滚动 */}
            <div className="space-y-3 mb-4">
              {comments.length === 0 ? (
                <div className="text-center py-6 text-text-muted text-sm">暂无评论，来说点什么吧~</div>
              ) : (
                comments.map(comment => (
                  <div key={comment.id} className="group">
                    <div className="flex gap-2.5">
                      <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary-100 to-primary-300 flex items-center justify-center text-xs font-bold text-primary-700 flex-shrink-0 mt-0.5">
                        {comment.authorName[0]}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5">
                          <span className="text-xs font-medium text-primary-900">{comment.authorName}</span>
                          <span className="text-[10px] text-text-muted">{formatTime(comment.createdAt)}</span>
                        </div>
                        {/* 回复提示 */}
                        {comment.replyToId && comment.replyToName && (
                          <div className="text-[10px] text-primary-400 mb-0.5">
                            回复 <span className="font-medium">@{comment.replyToName}</span>
                          </div>
                        )}
                        <p className="text-xs text-text-secondary leading-relaxed">{comment.content}</p>
                        <div className="flex items-center gap-3 mt-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() => onLikeComment(comment.id)}
                            className="flex items-center gap-0.5 text-[10px] text-text-muted hover:text-primary-500 transition-colors cursor-pointer"
                          >
                            <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                              <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3"/>
                            </svg>
                            {comment.likeCount > 0 && comment.likeCount}
                          </button>
                          <button
                            onClick={() => handleReply(comment)}
                            className="text-[10px] text-text-muted hover:text-primary-500 transition-colors cursor-pointer"
                          >
                            回复
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* 评论输入框 - 固定在底部 */}
        <div className="flex-shrink-0 border-t border-primary-50 px-6 py-3 bg-white">
          {replyingTo && (
            <div className="flex items-center gap-2 mb-2 px-3 py-1.5 bg-primary-50 rounded-lg">
              <span className="text-xs text-primary-600">回复 <span className="font-medium">@{replyingTo.name}</span></span>
              <button onClick={() => { setReplyingTo(null); setCommentText(''); }} className="ml-auto text-text-muted hover:text-primary-500 cursor-pointer">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
                </svg>
              </button>
            </div>
          )}
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center text-xs font-bold text-white flex-shrink-0">我</div>
            <div className="flex-1 flex items-center gap-2 bg-gray-50 rounded-full px-4 py-2 border border-gray-200 focus-within:border-primary-300 focus-within:ring-1 focus-within:ring-primary-200 transition-all">
              <input
                type="text"
                value={commentText}
                onChange={e => setCommentText(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); handleSubmitComment(); } }}
                placeholder={replyingTo ? `回复 @${replyingTo.name}...` : '写下你的评论...'}
                className="flex-1 bg-transparent text-xs text-primary-900 placeholder-text-muted outline-none"
                autoFocus={!!replyingTo}
              />
              {commentText.trim() && (
                <button
                  onClick={handleSubmitComment}
                  className="text-xs text-primary-500 font-medium hover:text-primary-600 transition-colors cursor-pointer flex-shrink-0"
                >
                  发送
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DiaryHallPage;
