import React from 'react';
import type { TravelDiary } from '../../types';
import { resolveMediaUrl } from '../../lib/media';

interface DiaryCardProps {
  diary: TravelDiary;
  onClick: () => void;
  tagStyle?: (type: string) => string;
  commentCount: number;
}

const DiaryCard: React.FC<DiaryCardProps> = ({ diary, onClick, commentCount }) => {
  const hasMedia = diary.media.length > 0;
  const firstMedia = diary.media[0];
  const ai = diary.aiVideo;
  const clipTotal = ai?.clips?.length ?? 0;
  const clipDone = ai?.clips?.filter((c) => c.status === 'succeeded').length ?? 0;
  const clipSummary = clipTotal > 0 ? `${clipDone}/${clipTotal}` : null;

  return (
    <div
      onClick={onClick}
      className="group rounded-2xl overflow-hidden shadow-sm hover:shadow-xl transition-all duration-300 cursor-pointer bg-white/70 backdrop-blur-sm border border-white/60 hover:scale-[1.02]"
    >
      {hasMedia ? (
        <div className="relative aspect-[3/4] overflow-hidden">
          {firstMedia.type === 'video' ? (
            <video src={resolveMediaUrl(firstMedia.url)} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" muted playsInline preload="metadata" />
          ) : (
            <img src={resolveMediaUrl(firstMedia.url)} alt={diary.title} className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent opacity-60 group-hover:opacity-100 transition-opacity duration-300" />
          {firstMedia.type === 'video' && (
            <div className="absolute bottom-2 left-2 bg-black/55 text-white text-[10px] px-1.5 py-0.5 rounded-full">视频</div>
          )}

          {diary.isAIGenerated && (
            <div className="absolute top-2 left-2 bg-violet-500/80 text-white text-[10px] px-2 py-0.5 rounded-full backdrop-blur-sm">AI生成</div>
          )}
          {ai && ai.status !== 'succeeded' && (
            <div className={`absolute top-2 left-20 text-white text-[10px] px-2 py-0.5 rounded-full backdrop-blur-sm ${
              ai.status === 'failed' ? 'bg-red-500/80' : 'bg-blue-500/80'
            }`}>
              {ai.status === 'queued'
                ? 'AI排队中'
                : ai.status === 'running'
                  ? `AI渲染中 ${ai.progress}%${clipSummary ? ` (${clipSummary})` : ''}`
                  : `AI失败${clipSummary ? ` (${clipSummary})` : ''}`}
            </div>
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

export default DiaryCard;
