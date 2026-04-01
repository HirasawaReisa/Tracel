import React, { useState, useMemo } from 'react';
import { useDiaryStore, useAdminStore } from '../../store';
import type { TravelDiary } from '../../types';

const DiaryAdminPage: React.FC = () => {
  const { diaries, deleteDiary, updateDiary } = useDiaryStore();
  const { adminDestinations } = useAdminStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterDest, setFilterDest] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingDiary, setEditingDiary] = useState<TravelDiary | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const [form, setForm] = useState({
    title: '', content: '', destinationId: '', destinationName: '',
    hotScore: '0', rating: '4.0', ratingCount: '0', viewCount: '0', isAIGenerated: false,
  });

  const filteredDiaries = useMemo(() =>
    diaries.filter(d => {
      const matchSearch = !searchQuery ||
        d.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        d.authorName.toLowerCase().includes(searchQuery.toLowerCase());
      const matchDest = !filterDest || d.destinationId === filterDest;
      return matchSearch && matchDest;
    }), [diaries, searchQuery, filterDest]);

  const getDestName = (id: string) => adminDestinations.find(d => d.id === id)?.name || '未知';

  const openEdit = (diary: TravelDiary) => {
    setEditingDiary(diary);
    setForm({
      title: diary.title,
      content: diary.content,
      destinationId: diary.destinationId,
      destinationName: diary.destinationName,
      hotScore: String(diary.hotScore),
      rating: String(diary.rating),
      ratingCount: String(diary.ratingCount),
      viewCount: String(diary.viewCount),
      isAIGenerated: diary.isAIGenerated,
    });
    setShowForm(true);
  };

  const saveDiary = () => {
    if (!editingDiary || !form.title.trim()) return;
    const dest = adminDestinations.find(d => d.id === form.destinationId);
    updateDiary(editingDiary.id, {
      title: form.title,
      content: form.content,
      destinationId: form.destinationId,
      destinationName: dest?.name || form.destinationName,
      hotScore: parseInt(form.hotScore) || 0,
      rating: parseFloat(form.rating) || 4.0,
      ratingCount: parseInt(form.ratingCount) || 0,
      viewCount: parseInt(form.viewCount) || 0,
      isAIGenerated: form.isAIGenerated,
    });
    setShowForm(false);
  };

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* 顶栏 */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-sky-100/60">
        <div>
          <h1 className="text-lg font-bold text-sky-900">旅游日记管理</h1>
          <p className="text-xs text-sky-400 mt-0.5">共 {diaries.length} 篇日记</p>
        </div>
      </div>

      {/* 筛选栏 */}
      <div className="flex items-center gap-3 px-6 py-3 border-b border-sky-100/40">
        <div className="flex items-center gap-2 flex-1 px-3 py-2 rounded-lg bg-white/60 border border-sky-100">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="搜索日记标题/作者..." className="flex-1 bg-transparent text-sm text-sky-900 placeholder-sky-300 outline-none" />
        </div>
        <select value={filterDest} onChange={e => setFilterDest(e.target.value)} className="px-3 py-2 rounded-lg bg-white/60 border border-sky-100 text-sm text-sky-700 outline-none cursor-pointer">
          <option value="">全部目的地</option>
          {adminDestinations.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
      </div>

      {/* 表格 */}
      <div className="flex-1 overflow-y-auto px-6 py-4">
        <div className="glass rounded-2xl overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-sky-100/60">
                <th className="text-left px-4 py-3 text-xs font-semibold text-sky-500 uppercase tracking-wider">标题</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-sky-500 uppercase tracking-wider">作者</th>
                <th className="text-left px-4 py-3 text-xs font-semibold text-sky-500 uppercase tracking-wider">目的地</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-sky-500 uppercase tracking-wider">AI</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-sky-500 uppercase tracking-wider">评分</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-sky-500 uppercase tracking-wider">浏览</th>
                <th className="text-right px-4 py-3 text-xs font-semibold text-sky-500 uppercase tracking-wider">热度</th>
                <th className="text-center px-4 py-3 text-xs font-semibold text-sky-500 uppercase tracking-wider">操作</th>
              </tr>
            </thead>
            <tbody>
              {filteredDiaries.length === 0 ? (
                <tr><td colSpan={8} className="text-center py-12 text-sky-300">暂无日记数据</td></tr>
              ) : (
                filteredDiaries.map(diary => (
                  <tr key={diary.id} className="border-b border-sky-50 hover:bg-sky-50/50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="font-medium text-sky-900 truncate max-w-[200px]">{diary.title}</div>
                      <div className="text-[10px] text-sky-400 mt-0.5">{new Date(diary.createdAt).toLocaleDateString('zh-CN')}</div>
                    </td>
                    <td className="px-4 py-3 text-sky-600">{diary.authorName}</td>
                    <td className="px-4 py-3 text-sky-500 text-xs">{getDestName(diary.destinationId)}</td>
                    <td className="px-4 py-3 text-center">
                      {diary.isAIGenerated ? (
                        <span className="px-2 py-0.5 rounded-md bg-purple-100 text-purple-700 text-[10px]">AI</span>
                      ) : (
                        <span className="text-sky-300 text-xs">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="inline-flex items-center gap-1 text-orange-500">
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                        {diary.rating}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-sky-400">{diary.viewCount}</td>
                    <td className="px-4 py-3 text-right text-sky-400">{diary.hotScore}</td>
                    <td className="px-4 py-3 text-center">
                      {deleteConfirm === diary.id ? (
                        <div className="flex justify-center gap-1">
                          <button onClick={() => { deleteDiary(diary.id); setDeleteConfirm(null); }} className="px-2 py-1 rounded bg-red-500 text-white text-xs cursor-pointer">确认</button>
                          <button onClick={() => setDeleteConfirm(null)} className="px-2 py-1 rounded bg-gray-200 text-xs cursor-pointer">取消</button>
                        </div>
                      ) : (
                        <div className="flex justify-center gap-1.5">
                          <button onClick={() => openEdit(diary)} className="px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200/60 text-xs text-sky-600 hover:bg-sky-100 cursor-pointer">编辑</button>
                          <button onClick={() => setDeleteConfirm(diary.id)} className="px-2.5 py-1 rounded-lg bg-red-50 border border-red-200/60 text-xs text-red-600 hover:bg-red-100 cursor-pointer">删除</button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 编辑弹窗 */}
      {showForm && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto glass rounded-2xl p-6 shadow-xl">
            <h3 className="text-base font-bold text-sky-900 mb-4">编辑日记</h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-sky-700 mb-1">标题 *</label>
                <input value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none focus:ring-2 focus:ring-sky-500/20" placeholder="日记标题" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-sky-700 mb-1">正文</label>
                <textarea value={form.content} onChange={e => setForm(f => ({ ...f, content: e.target.value }))} rows={5} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none resize-none" placeholder="日记内容" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-sky-700 mb-1">所属目的地</label>
                  <select value={form.destinationId} onChange={e => setForm(f => ({ ...f, destinationId: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none">
                    <option value="">无</option>
                    {adminDestinations.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                  </select>
                </div>
                <div className="flex items-end pb-1">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input type="checkbox" checked={form.isAIGenerated} onChange={e => setForm(f => ({ ...f, isAIGenerated: e.target.checked }))} className="w-4 h-4 rounded border-sky-300 text-sky-500 focus:ring-sky-500" />
                    <span className="text-sm text-sky-700">AI 生成</span>
                  </label>
                </div>
              </div>
              <div className="grid grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-sky-700 mb-1">评分</label>
                  <input type="number" step="0.1" min="0" max="5" value={form.rating} onChange={e => setForm(f => ({ ...f, rating: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-sky-700 mb-1">评分人数</label>
                  <input type="number" min="0" value={form.ratingCount} onChange={e => setForm(f => ({ ...f, ratingCount: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-sky-700 mb-1">浏览量</label>
                  <input type="number" min="0" value={form.viewCount} onChange={e => setForm(f => ({ ...f, viewCount: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-sky-700 mb-1">热度</label>
                  <input type="number" min="0" value={form.hotScore} onChange={e => setForm(f => ({ ...f, hotScore: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" />
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => setShowForm(false)} className="px-4 py-2 rounded-xl bg-gray-100 text-sm text-gray-600 cursor-pointer hover:bg-gray-200">取消</button>
              <button onClick={saveDiary} className="px-4 py-2 rounded-xl bg-sky-500 text-white text-sm font-semibold cursor-pointer hover:bg-sky-600">保存</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DiaryAdminPage;
