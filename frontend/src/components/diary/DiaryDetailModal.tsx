import React, { useState } from 'react';
import type { TravelDiary, DiaryComment } from '../../types';
import { resolveMediaUrl } from '../../lib/media';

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
  onRetryAIVideo?: (diaryId: string, jobId: string) => void;
  retryingAIVideo?: boolean;
  canDelete?: boolean;
  deleting?: boolean;
  onDelete?: () => void;
}

const DiaryDetailModal: React.FC<DiaryDetailModalProps> = ({
  diary, onClose, onRate, onVote, rated, hoverRating, onHoverRating, onLeaveRating, tagStyle,
  comments, onAddComment, onLikeComment, onRetryAIVideo, retryingAIVideo = false, canDelete = false, deleting = false, onDelete
}) => {
  const [commentText, setCommentText] = useState('');
  const [replyingTo, setReplyingTo] = useState<{ id: string; name: string } | null>(null);
  const aiClipsRaw = diary.aiVideo?.clips ?? [];
  const aiClipBySeq = new Map<number, typeof aiClipsRaw[number]>();
  for (const clip of aiClipsRaw) {
    // If duplicated seq exists, keep the latest one from current payload order.
    aiClipBySeq.set(Number(clip.seq), clip);
  }
  const aiClips = Array.from(aiClipBySeq.values()).sort((a, b) => a.seq - b.seq);
  const aiDone = aiClips.filter((c) => c.status === 'succeeded').length;
  const aiTotal = aiClips.length;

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
            {diary.media[0].type === 'video' ? (
              <video src={resolveMediaUrl(diary.media[0].url)} className="w-full h-full object-cover" controls playsInline preload="metadata" />
            ) : (
              <img src={resolveMediaUrl(diary.media[0].url)} alt={diary.title} className="w-full h-full object-cover" />
            )}
            <div className="absolute inset-0 pointer-events-none bg-gradient-to-t from-black/40 to-transparent" />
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
            {diary.aiVideo && diary.aiVideo.status !== 'succeeded' && (
              <div className={`absolute top-3 left-20 text-white text-xs px-2 py-0.5 rounded-full backdrop-blur-sm ${
                diary.aiVideo.status === 'failed' ? 'bg-red-500/80' : 'bg-blue-500/80'
              }`}>
                {diary.aiVideo.status === 'queued'
                  ? 'AI排队中'
                  : diary.aiVideo.status === 'running'
                    ? `AI渲染中 ${diary.aiVideo.progress}%${aiTotal > 0 ? ` (${aiDone}/${aiTotal})` : ''}`
                    : `AI失败${aiTotal > 0 ? ` (${aiDone}/${aiTotal})` : ''}${diary.aiVideo.errorMessage ? `: ${diary.aiVideo.errorMessage}` : ''}`}
              </div>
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
              {canDelete && (
                <button
                  onClick={onDelete}
                  disabled={deleting}
                  className="ml-auto px-2.5 py-1 rounded-lg bg-red-50 border border-red-200/60 text-xs text-red-600 hover:bg-red-100 transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
                >
                  {deleting ? '删除中...' : '删除'}
                </button>
              )}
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

            {diary.aiVideo && aiTotal > 0 && (
              <div className="mb-4 rounded-xl border border-primary-100 bg-primary-50/60 p-3">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="text-xs font-semibold text-primary-800">
                    AI 片段进度：{aiDone}/{aiTotal}
                  </div>
                  {diary.aiVideo?.status === 'failed' && diary.aiVideo?.jobId && onRetryAIVideo && (
                    <button
                      onClick={() => onRetryAIVideo(diary.id, diary.aiVideo!.jobId)}
                      disabled={retryingAIVideo}
                      className="px-2.5 py-1 rounded-lg text-[11px] font-medium border border-primary-200 bg-white text-primary-600 hover:bg-primary-50 disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer transition-colors"
                    >
                      {retryingAIVideo ? '重试中...' : '重新生成AI视频'}
                    </button>
                  )}
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {aiClips.map((clip, idx) => (
                      <span
                        key={`clip-${clip.seq}-${idx}`}
                        className={`text-[11px] px-2 py-0.5 rounded-full border ${
                          clip.status === 'succeeded'
                            ? 'bg-green-50 text-green-700 border-green-200'
                            : clip.status === 'running'
                              ? 'bg-blue-50 text-blue-700 border-blue-200'
                              : clip.status === 'failed'
                                ? 'bg-red-50 text-red-700 border-red-200'
                                : 'bg-white text-text-secondary border-primary-200'
                        }`}
                      >
                        #{clip.seq} {clip.status}
                      </span>
                    ))}
                </div>
              </div>
            )}

            {/* 更多图片 */}
            {diary.media.length > 1 && (
              <div className="grid grid-cols-3 gap-2 mb-4">
                {diary.media.slice(1).map((m, idx) => (
                  m.type === 'video' ? (
                    <video key={idx} src={resolveMediaUrl(m.url)} className="w-full h-24 object-cover rounded-lg" controls playsInline preload="metadata" />
                  ) : (
                    <img key={idx} src={resolveMediaUrl(m.url)} alt="" className="w-full h-24 object-cover rounded-lg" />
                  )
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
                      fill={i <= (hoverRating || Math.round(diary.rating)) ? '#f97316' : 'none'}
                      stroke={i <= (hoverRating || Math.round(diary.rating)) ? '#f97316' : '#cbd5e1'}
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

            {/* 评论列表 */}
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

export default DiaryDetailModal;
