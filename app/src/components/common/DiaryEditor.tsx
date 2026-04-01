import React, { useState, useRef } from 'react';
import { useDiaryStore } from '../../store';
import { useSidePanelStore } from '../../store';
import { DESTINATIONS } from '../../data/mockData';

const DiaryEditor: React.FC = () => {
  const { draft, updateDraft, closeEditor, publishDiary, compressionStats } = useDiaryStore();
  const { pushMessage } = useSidePanelStore();
  const [publishing, setPublishing] = useState(false);
  const [published, setPublished] = useState(false);
  const [imageUrls, setImageUrls] = useState<string[]>([]);
  const [imageInput, setImageInput] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  if (!draft) return null;

  const handleDestChange = (id: string) => {
    const dest = DESTINATIONS.find(d => d.id === id);
    updateDraft({
      destinationId: id,
      destinationName: dest?.name || '',
    });
  };

  const addImageUrl = () => {
    const url = imageInput.trim();
    if (!url) return;
    const newMedia = [...draft.media, { type: 'image' as const, url }];
    updateDraft({ media: newMedia });
    setImageUrls(prev => [...prev, url]);
    setImageInput('');
  };

  const removeImage = (idx: number) => {
    const newMedia = draft.media.filter((_, i) => i !== idx);
    updateDraft({ media: newMedia });
  };

  const handlePublish = async () => {
    if (!draft.title.trim()) { alert('请填写标题'); return; }
    if (!draft.destinationId) { alert('请选择目的地'); return; }
    if (!draft.content.trim()) { alert('请填写正文内容'); return; }
    setPublishing(true);
    await new Promise(r => setTimeout(r, 600)); // 模拟上传延迟
    const diary = publishDiary();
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
              {DESTINATIONS.map(d => (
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
              {wordCount > 0 && (
                <span className="text-xs text-primary-400">
                  压缩预估：约节省 {Math.round(wordCount * 0.35)} 字节
                </span>
              )}
            </div>
          </div>

          {/* 图片 */}
          <div>
            <label className="text-xs font-semibold text-text-secondary mb-1.5 block">图片（可选）</label>
            {/* 已添加图片预览 */}
            {draft.media.length > 0 && (
              <div className="grid grid-cols-3 gap-2 mb-2">
                {draft.media.map((m, idx) => (
                  <div key={idx} className="relative group rounded-xl overflow-hidden h-20">
                    <img src={m.url} alt="" className="w-full h-full object-cover" onError={e => { (e.target as HTMLImageElement).src = 'https://images.unsplash.com/photo-1508804052814-cd3ba865a116?w=200'; }} />
                    <button
                      onClick={() => removeImage(idx)}
                      className="absolute top-1 right-1 w-5 h-5 bg-black/60 text-white rounded-full text-xs flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                    >×</button>
                  </div>
                ))}
              </div>
            )}
            {/* 添加图片URL */}
            <div className="flex gap-2">
              <input
                type="url" value={imageInput}
                onChange={e => setImageInput(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && addImageUrl()}
                placeholder="粘贴图片URL地址..."
                className="flex-1 px-3 py-2 rounded-xl bg-white/60 border border-primary-100 text-sm text-primary-900 placeholder-text-muted outline-none focus:border-primary-300 transition-colors"
              />
              <button onClick={addImageUrl}
                className="px-3 py-2 bg-primary-100 text-primary-600 text-sm rounded-xl hover:bg-primary-200 transition-colors cursor-pointer">
                添加
              </button>
              <button onClick={() => fileInputRef.current?.click()}
                className="px-3 py-2 bg-primary-50 text-primary-500 text-sm rounded-xl hover:bg-primary-100 transition-colors cursor-pointer border border-primary-200">
                本地图片
              </button>
              <input ref={fileInputRef} type="file" accept="image/*" multiple className="hidden"
                onChange={e => {
                  const files = Array.from(e.target.files || []);
                  files.forEach(file => {
                    const reader = new FileReader();
                    reader.onload = ev => {
                      const url = ev.target?.result as string;
                      updateDraft({ media: [...draft.media, { type: 'image', url }] });
                    };
                    reader.readAsDataURL(file);
                  });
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
        </div>

        {/* 底部操作 */}
        <div className="flex items-center justify-between px-6 py-4 border-t border-white/40 bg-white/20">
          <button onClick={closeEditor}
            className="px-4 py-2 text-sm text-text-secondary hover:text-primary-600 cursor-pointer transition-colors">
            取消
          </button>
          <button
            onClick={handlePublish}
            disabled={publishing || published}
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
