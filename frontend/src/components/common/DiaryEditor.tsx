import React, { useState, useRef } from 'react';
import { useDiaryStore, useSidePanelStore, useAdminStore } from '../../store';
import { api } from '../../lib/api';
import { resolveMediaUrl } from '../../lib/media';

const AI_VIDEO_STYLES = [
  { value: 'cinematic', label: '电影感', desc: '光影叙事、镜头语言强' },
  { value: 'travel-vlog', label: '旅行Vlog', desc: '轻快真实、生活化记录' },
  { value: 'campus-youth', label: '校园青春', desc: '清新明亮、青春氛围' },
  { value: 'documentary', label: '纪录片', desc: '客观稳重、纪实表达' },
  { value: 'aerial-epic', label: '航拍史诗', desc: '大场景、震撼气势' },
  { value: 'retro-film', label: '复古胶片', desc: '颗粒质感、怀旧色调' },
  { value: 'anime-dream', label: '动漫梦幻', desc: '风格化强、梦幻氛围' },
  { value: 'night-neon', label: '夜景霓虹', desc: '高对比、赛博夜色' },
] as const;

type AIVideoStyle = (typeof AI_VIDEO_STYLES)[number]['value'];

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (ev) => resolve(String(ev.target?.result || ''));
    reader.onerror = () => reject(new Error('文件读取失败'));
    reader.readAsDataURL(file);
  });
}

async function ensureImageMinResolutionDataUrl(dataUrl: string, minSize = 240): Promise<string> {
  if (!/^data:image\//i.test(dataUrl)) return dataUrl;
  return new Promise<string>((resolve) => {
    const img = new Image();
    img.onload = () => {
      const srcW = img.naturalWidth || img.width;
      const srcH = img.naturalHeight || img.height;
      if (srcW >= minSize && srcH >= minSize) {
        resolve(dataUrl);
        return;
      }

      const outW = Math.max(minSize, srcW);
      const outH = Math.max(minSize, srcH);
      const canvas = document.createElement('canvas');
      canvas.width = outW;
      canvas.height = outH;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.fillStyle = '#000000';
      ctx.fillRect(0, 0, outW, outH);
      const x = Math.floor((outW - srcW) / 2);
      const y = Math.floor((outH - srcH) / 2);
      ctx.drawImage(img, x, y, srcW, srcH);
      resolve(canvas.toDataURL('image/jpeg', 0.95));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

const DiaryEditor: React.FC = () => {
  const { draft, updateDraft, closeEditor, publishDiary, patchDiaryLocal, compressionStats } = useDiaryStore();
  const { pushMessage } = useSidePanelStore();
  const { adminDestinations } = useAdminStore();
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState(false);
  const [aiGenerating, setAiGenerating] = useState(false);
  const [aiProgress, setAiProgress] = useState<number | null>(null);
  const [aiStatus, setAiStatus] = useState<string>('');
  const [aiStyle, setAiStyle] = useState<AIVideoStyle>('cinematic');
  const [aiClipStats, setAiClipStats] = useState<{
    done: number;
    total: number;
    clips: Array<{ seq: number; status: string }>;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!draft) return null;

  const handleDestChange = (id: string) => {
    const dest = adminDestinations.find(d => d.id === id);
    updateDraft({
      destinationId: id,
      destinationName: dest?.name || '',
    });
  };

  const removeMedia = (idx: number) => {
    const newMedia = draft.media.filter((_, i) => i !== idx);
    updateDraft({ media: newMedia });
  };

  const handlePublish = async () => {
    if (!draft.title.trim()) { alert('请填写标题'); return; }
    if (!draft.destinationId) { alert('请选择目的地'); return; }
    if (!draft.content.trim()) { alert('请填写正文内容'); return; }
    setPublishing(true);
    const diary = await publishDiary();
    setPublishing(false);
    if (diary) {
      setPublished(true);
      pushMessage({
        type: 'non-clickable',
        title: '日记已发布！',
        content: `《${diary.title}》已成功发布到旅游日记大厅`,
        source: 'diary',
        recommendScore: 0.8,
      });
      setTimeout(() => closeEditor(), 800);
    }
  };

  const handleGenerateAIVideo = async () => {
    const rawImageMedia = draft.media
      .filter((m) => m.type === 'image' && typeof m.url === 'string' && m.url.length > 0)
      .map((m) => ({ type: 'image' as const, url: m.url }));
    if (!draft.title.trim()) { alert('请先填写标题'); return; }
    if (!draft.content.trim()) { alert('请先填写正文'); return; }
    if (!draft.destinationId || !draft.destinationName) { alert('请先选择目的地'); return; }
    if (rawImageMedia.length === 0) { alert('请至少上传一张图片用于 AI 视频渲染'); return; }

    setAiGenerating(true);
    setAiProgress(0);
    setAiStatus('正在发布日记...');
    try {
      const imageMedia = await Promise.all(
        rawImageMedia.map(async (m) => ({
          type: 'image' as const,
          url: await ensureImageMinResolutionDataUrl(m.url, 240),
        }))
      );

      const diary = await publishDiary();
      if (!diary) throw new Error('日记发布失败，请检查必填项');

      setAiStatus('已发布，正在创建 AI 渲染任务...');
      const created = await api.post<{ jobId: string }>('/ai/videos', {
        diaryId: diary.id,
        title: diary.title,
        content: diary.content,
        destinationName: diary.destinationName,
        style: aiStyle,
        media: imageMedia,
      });
      patchDiaryLocal(diary.id, {
        aiVideo: {
          jobId: created.jobId,
          status: 'queued',
          progress: 0,
        },
      });

      const poll = async () => {
        const job = await api.get<{
          status: string;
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
        }>(`/ai/videos/${created.jobId}`);

        setAiProgress(job.progress ?? 0);
        const clips = Array.isArray(job.clips) ? job.clips : [];
        const done = clips.filter((c) => c.status === 'succeeded').length;
        setAiClipStats({
          done,
          total: clips.length,
          clips: clips.map((c) => ({ seq: c.seq, status: c.status })),
        });
        patchDiaryLocal(diary.id, {
          aiVideo: {
            jobId: created.jobId,
            status: (job.status as 'queued' | 'running' | 'succeeded' | 'failed') || 'running',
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
        if (job.status === 'succeeded') {
          setAiStatus('AI 视频生成完成');
          if (job.finalVideoUrl) {
            const aiVideoMedia = {
              type: 'video' as const,
              url: job.finalVideoUrl,
              thumbnail: job.coverUrl || undefined,
              source: 'ai' as const,
              aiJobId: created.jobId,
            };
            patchDiaryLocal(diary.id, {
              media: [aiVideoMedia, ...diary.media],
              isAIGenerated: true,
            });
          }
          pushMessage({
            type: 'non-clickable',
            title: 'AI 视频已生成',
            content: `《${diary.title}》已生成真实 AI 旅游视频`,
            source: 'ai-video',
            recommendScore: 0.92,
          });
          setAiGenerating(false);
          setPublished(true);
          setTimeout(() => closeEditor(), 800);
          return;
        }
        if (job.status === 'failed') {
          throw new Error(job.errorMessage || 'AI 视频生成失败');
        }

        setAiStatus(`AI 渲染中`);
        setTimeout(() => { void poll(); }, 8000);
      };
      void poll();
    } catch (err) {
      setAiGenerating(false);
      const msg = err instanceof Error ? err.message : 'AI 视频生成失败';
      setAiStatus(msg);
      alert(msg);
    }
  };

  const wordCount = draft.content.length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/30 backdrop-blur-sm">
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col glass rounded-3xl shadow-2xl border border-white/60 overflow-hidden">
        {/* 顶部栏 */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/40">
          <h2 className="text-base font-bold text-primary-900">写旅游日记</h2>
          <button onClick={closeEditor} className="w-8 h-8 rounded-full hover:bg-primary-100 flex items-center justify-center cursor-pointer transition-colors">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
        </div>

        {/* 表单内容 */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {/* 目的地选择 */}
          <div>
            <label className="text-xs font-semibold text-text-secondary mb-1.5 block">目的地 *</label>
            <select
              value={draft.destinationId} onChange={e => handleDestChange(e.target.value)}
              className="w-full px-3 py-2 rounded-xl bg-white/60 border border-primary-100 text-sm text-primary-900 outline-none cursor-pointer"
            >
              <option value="">请选择目的地...</option>
              {adminDestinations.map(d => (
                <option key={d.id} value={d.id}>{d.name} ({d.type === 'scenic' ? '景区' : '校园'})</option>
              ))}
            </select>
          </div>

          {/* 标题 */}
          <div>
            <label className="text-xs font-semibold text-text-secondary mb-1.5 block">标题 *</label>
            <input
              type="text" value={draft.title}
              onChange={e => updateDraft({ title: e.target.value })}
              placeholder="给日记起一个吸引人的标题..."
              maxLength={60}
              className="w-full px-3 py-2.5 rounded-xl bg-white/60 border border-primary-100 text-sm text-primary-900 placeholder-text-muted outline-none focus:border-primary-300 transition-colors"
            />
            <div className="text-xs text-text-muted text-right mt-0.5">{draft.title.length}/60</div>
          </div>

          {/* 正文 */}
          <div>
            <label className="text-xs font-semibold text-text-secondary mb-1.5 block">正文 *</label>
            <textarea
              value={draft.content}
              onChange={e => updateDraft({ content: e.target.value })}
              placeholder="分享你的旅游故事、心得、推荐..."
              rows={6}
              className="w-full px-3 py-2.5 rounded-xl bg-white/60 border border-primary-100 text-sm text-primary-900 placeholder-text-muted outline-none focus:border-primary-300 transition-colors resize-none leading-relaxed"
            />
            <div className="flex items-center justify-between mt-0.5">
              <span className="text-xs text-text-muted">字数：{wordCount}</span>
            </div>
          </div>

          {/* 媒体 */}
          <div>
            <label className="text-xs font-semibold text-text-secondary mb-1.5 block">视频/图片</label>
            {/* 已添加媒体预览 */}
            {draft.media.length > 0 && (
              <div className="grid grid-cols-3 gap-2 mb-2">
                {draft.media.map((m, idx) => (
                  <div key={idx} className="relative group rounded-xl overflow-hidden h-20">
                    {m.type === 'video' ? (
                      <video src={resolveMediaUrl(m.url)} className="w-full h-full object-cover" muted playsInline preload="metadata" />
                    ) : (
                      <img src={resolveMediaUrl(m.url)} alt="" className="w-full h-full object-cover" onError={e => { (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1508804052814-cd3ba865a116?w=200'; }} />
                    )}
                    {m.type === 'video' && (
                      <span className="absolute left-1 top-1 px-1 py-0.5 rounded bg-black/55 text-[10px] text-white">视频</span>
                    )}
                    <button
                      onClick={() => removeMedia(idx)}
                      className="absolute top-1 right-1 w-5 h-5 bg-black/60 text-white rounded-full text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >×</button>
                  </div>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <button onClick={() => fileInputRef.current?.click()}
                className="px-3 py-2 bg-primary-50 text-primary-500 text-sm rounded-xl hover:bg-primary-100 transition-colors cursor-pointer border border-primary-200">
                浏览
              </button>
              <input ref={fileInputRef} type="file" accept="image/*,video/*" multiple className="hidden"
                onChange={async e => {
                  const files = Array.from(e.target.files || []);
                  if (files.length === 0) return;
                  const addedMedia = await Promise.all(
                    files.map(
                      async (file) => {
                        const type: 'image' | 'video' = file.type.startsWith('video/') ? 'video' : 'image';
                        const raw = await fileToDataUrl(file);
                        const url = type === 'image' ? await ensureImageMinResolutionDataUrl(raw, 240) : raw;
                        return { type, url };
                      }
                    )
                  );
                  updateDraft({ media: [...draft.media, ...addedMedia] });
                  e.target.value = '';
                }}
              />
            </div>
          </div>

          {/* 评分 */}
          <div>
            <label className="text-xs font-semibold text-text-secondary mb-1.5 block">
              你的评分 *  <span className="font-normal text-text-muted">（此次旅游体验）</span>
            </label>
            <div className="flex items-center gap-2">
              {[1,2,3,4,5].map(i => (
                <button key={i}
                  onClick={() => updateDraft({ rating: i })}
                  className="cursor-pointer p-1 hover:scale-110 transition-transform">
                  <svg width="28" height="28" viewBox="0 0 24 24"
                    fill={draft.rating >= i ? '#f97316' : 'none'}
                    stroke={draft.rating >= i ? '#f97316' : '#cbd5e1'}
                    strokeWidth="1.5">
                    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/>
                  </svg>
                </button>
              ))}
              <span className="text-sm font-semibold text-orange-500 ml-1">{draft.rating} 分</span>
            </div>
          </div>

          {/* 压缩信息展示 */}
          {compressionStats && (
            <div className="bg-green-50 rounded-xl p-3 border border-green-100 text-xs text-green-700">
              上次压缩：{compressionStats.originalSize} → {compressionStats.compressedSize} bytes，
              压缩率 {(compressionStats.ratio * 100).toFixed(0)}%
            </div>
          )}

          {/* AI视频风格 */}
          <div>
            <label className="text-xs font-semibold text-text-secondary mb-1.5 block">
              AI 视频风格
            </label>
            <select
              value={aiStyle}
              onChange={(e) => setAiStyle(e.target.value as AIVideoStyle)}
              className="w-full px-3 py-2 rounded-xl bg-white/60 border border-primary-100 text-sm text-primary-900 outline-none cursor-pointer"
            >
              {AI_VIDEO_STYLES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label} · {s.desc}
                </option>
              ))}
            </select>
          </div>
        </div>

          {/* 底部操作 */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-white/40 bg-white/20">
          <button onClick={closeEditor}
            className="px-4 py-2 text-sm text-text-secondary hover:text-primary-600 cursor-pointer transition-colors">
            取消
          </button>
          <div className="flex items-center gap-2">
            <button
              onClick={handleGenerateAIVideo}
              disabled={aiGenerating || publishing || published}
              className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer shadow-sm ${
                aiGenerating
                  ? 'bg-indigo-300 text-white'
                  : 'bg-indigo-500 text-white hover:bg-indigo-600'
              }`}
            >
              {aiGenerating ? 'AI 渲染中...' : '生成 AI 视频'}
            </button>
            {aiGenerating && (
              <div className="text-xs text-indigo-700 min-w-[220px] space-y-1">
                <div>{aiStatus} {aiProgress !== null ? `(${aiProgress}%)` : ''}</div>
                {aiClipStats && aiClipStats.total > 0 && (
                  <div className="text-indigo-800/90">
                    片段进度：{aiClipStats.done}/{aiClipStats.total}
                    <span className="ml-2">
                      {aiClipStats.clips
                        .sort((a, b) => a.seq - b.seq)
                        .map((c) => `#${c.seq}:${c.status}`)
                        .join(' | ')}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>
          <button
            onClick={handlePublish}
            disabled={publishing || published || aiGenerating}
            className={`flex items-center gap-2 px-6 py-2 rounded-xl text-sm font-semibold transition-all cursor-pointer shadow-sm ${
              published
                ? 'bg-green-500 text-white'
                : publishing
                  ? 'bg-primary-300 text-white'
                  : 'bg-gradient-to-r from-primary-500 to-primary-400 text-white hover:from-primary-600 hover:to-primary-500'
            }`}
          >
            {published ? (
              <>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
                已发布
              </>
            ) : publishing ? (
              <>
                <svg className="animate-spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                  <circle cx="12" cy="12" r="10" strokeDasharray="31.4" strokeDashoffset="10"/>
                </svg>
                发布中...
              </>
            ) : (
              <>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
                发布日记
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};

export default DiaryEditor;
