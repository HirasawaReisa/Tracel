import React, { useState, useMemo } from 'react';
import { useAdminStore, useAuthStore } from '../../store';
import { usePreloadMapData } from '../../hooks/usePreloadMapData';
import type { Destination, DestinationType, Facility, FacilityCategory } from '../../types';
import { FACILITY_CATEGORY_LABELS } from '../../utils/constants';

const CATEGORY_OPTIONS = ['自然风光', '历史文化', '综合大学', '理工大学', '人文艺术', '主题乐园'];
const FACILITY_CATEGORIES: FacilityCategory[] = ['restroom', 'supermarket', 'restaurant', 'parking', 'firstaid', 'scenic_spot', 'building', 'other'];

const DestAdminPage: React.FC = () => {
  const loading = usePreloadMapData();
  const { currentUser } = useAuthStore();
  const { adminDestinations, adminFacilities, addDestination, updateDestination, deleteDestination, addFacility, updateFacility, deleteFacility } = useAdminStore();
  const [searchQuery, setSearchQuery] = useState('');
  const [editingDest, setEditingDest] = useState<Destination | null>(null);
  const [showDestForm, setShowDestForm] = useState(false);
  const [showFacForm, setShowFacForm] = useState(false);
  const [selectedDestId, setSelectedDestId] = useState<string | null>(null);
  const [editingFac, setEditingFac] = useState<Facility | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  // 目的地表单状态
  const [destForm, setDestForm] = useState({
    name: '', type: 'scenic' as DestinationType, category: '', tags: [], description: '',
    coverImage: '', lat: '', lng: '', address: '', city: '', hotScore: '0', rating: '4.0', ratingCount: '0', visitCount: '0',
  });
  const [tagInput, setTagInput] = useState('');

  // 设施表单状态
  const [facForm, setFacForm] = useState({
    name: '', category: 'restroom' as FacilityCategory, lat: '', lng: '', hotScore: '0', isOpen: true,
  });

  const filteredDests = useMemo(() =>
    adminDestinations.filter(d =>
      d.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.city.toLowerCase().includes(searchQuery.toLowerCase()) ||
      d.category.toLowerCase().includes(searchQuery.toLowerCase())
    ), [adminDestinations, searchQuery]);

  const destFacilities = useMemo(() =>
    adminFacilities.filter(f => f.destinationId === selectedDestId), [adminFacilities, selectedDestId]);

  const selectedDest = adminDestinations.find(d => d.id === selectedDestId);

  // 目的地表单操作
  const openDestCreate = () => {
    setEditingDest(null);
    setDestForm({ name: '', type: 'scenic', category: '', tags: [], description: '', coverImage: '', lat: '', lng: '', address: '', city: '', hotScore: '0', rating: '4.0', ratingCount: '0', visitCount: '0' });
    setTagInput('');
    setShowDestForm(true);
  };

  const openDestEdit = (dest: Destination) => {
    setEditingDest(dest);
    setDestForm({
      name: dest.name, type: dest.type, category: dest.category, tags: dest.tags,
      description: dest.description, coverImage: dest.coverImage,
      lat: String(dest.location.lat), lng: String(dest.location.lng),
      address: dest.location.address, city: dest.location.city,
      hotScore: String(dest.hotScore), rating: String(dest.rating),
      ratingCount: String(dest.ratingCount), visitCount: String(dest.visitCount),
    });
    setTagInput('');
    setShowDestForm(true);
  };

  const saveDest = () => {
    if (!destForm.name.trim() || !destForm.city.trim()) return;
    const data = {
      name: destForm.name, type: destForm.type, category: destForm.category,
      tags: destForm.tags, description: destForm.description, coverImage: destForm.coverImage || 'https://images.unsplash.com/photo-1508804052814-cd3ba865a116?w=400',
      location: { lat: parseFloat(destForm.lat) || 39.9, lng: parseFloat(destForm.lng) || 116.4, address: destForm.address || destForm.city, city: destForm.city },
      hotScore: parseInt(destForm.hotScore) || 0, rating: parseFloat(destForm.rating) || 4.0,
      ratingCount: parseInt(destForm.ratingCount) || 0, visitCount: parseInt(destForm.visitCount) || 0,
    };
    if (editingDest) {
      updateDestination(editingDest.id, data);
    } else {
      addDestination(data);
    }
    setShowDestForm(false);
  };

  const handleDeleteDest = (id: string) => {
    deleteDestination(id);
    if (selectedDestId === id) setSelectedDestId(null);
    setDeleteConfirm(null);
  };

  // 设施表单操作
  const openFacCreate = () => {
    if (!selectedDestId) return;
    setEditingFac(null);
    const dest = adminDestinations.find(d => d.id === selectedDestId);
    setFacForm({ name: '', category: 'restroom', lat: dest ? String(dest.location.lat + 0.001) : '', lng: dest ? String(dest.location.lng + 0.001) : '', hotScore: '0', isOpen: true });
    setShowFacForm(true);
  };

  const openFacEdit = (fac: Facility) => {
    setEditingFac(fac);
    setFacForm({ name: fac.name, category: fac.category, lat: String(fac.lat), lng: String(fac.lng), hotScore: String(fac.hotScore || 0), isOpen: fac.isOpen ?? true });
    setShowFacForm(true);
  };

  const saveFac = () => {
    if (!selectedDestId || !facForm.name.trim()) return;
    const data = {
      destinationId: selectedDestId, name: facForm.name, category: facForm.category,
      lat: parseFloat(facForm.lat) || 0, lng: parseFloat(facForm.lng) || 0,
      hotScore: parseInt(facForm.hotScore) || 0, isOpen: facForm.isOpen,
    };
    if (editingFac) {
      updateFacility(editingFac.id, data);
    } else {
      addFacility(data);
    }
    setShowFacForm(false);
  };

  const addTag = () => {
    const tag = tagInput.trim();
    if (tag && !destForm.tags.includes(tag)) {
      setDestForm(f => ({ ...f, tags: [...f.tags, tag] }));
      setTagInput('');
    }
  };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-primary-200 border-t-primary-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* 顶栏 */}
      <div className="flex items-center justify-between px-6 py-4 border-b border-sky-100/60">
        <div>
          <h1 className="text-lg font-bold text-sky-900">目的地管理</h1>
          <p className="text-xs text-sky-400 mt-0.5">共 {adminDestinations.length} 个目的地</p>
        </div>
        <button onClick={openDestCreate} className="px-4 py-2 rounded-xl bg-sky-500 text-white text-sm font-semibold hover:bg-sky-600 transition-colors shadow-sm cursor-pointer flex items-center gap-1.5">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          新增目的地
        </button>
      </div>

      {/* 主内容 */}
      <div className="flex-1 flex overflow-hidden">
        {/* 左侧列表 */}
        <div className="w-80 flex-shrink-0 flex flex-col border-r border-sky-100/60">
          <div className="px-3 py-2">
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/60 border border-sky-100">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
              <input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="搜索目的地..." className="flex-1 bg-transparent text-sm text-sky-900 placeholder-sky-300 outline-none" />
            </div>
          </div>
          <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5">
            {filteredDests.map(dest => (
              <div key={dest.id} onClick={() => setSelectedDestId(dest.id)} className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl cursor-pointer transition-all ${selectedDestId === dest.id ? 'bg-sky-100 text-sky-800' : 'hover:bg-sky-50'}`}>
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white flex-shrink-0 ${dest.type === 'scenic' ? 'bg-gradient-to-br from-sky-400 to-sky-600' : 'bg-gradient-to-br from-violet-400 to-violet-600'}`}>
                  {dest.name.charAt(0)}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium truncate">{dest.name}</div>
                  <div className="text-[10px] text-sky-400">{dest.city} · {dest.category}</div>
                </div>
                <span className={dest.type === 'scenic' ? 'badge-scenic' : 'badge-campus'}>{dest.type === 'scenic' ? '景区' : '校园'}</span>
              </div>
            ))}
          </div>
        </div>

        {/* 右侧详情 */}
        <div className="flex-1 overflow-y-auto p-6">
          {!selectedDest ? (
            <div className="h-full flex items-center justify-center text-sky-300 text-sm">请从左侧选择一个目的地</div>
          ) : (
            <div className="space-y-6">
              {/* 目的地信息 */}
              <div className="glass rounded-2xl p-5">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-white font-bold ${selectedDest.type === 'scenic' ? 'bg-gradient-to-br from-sky-400 to-sky-600' : 'bg-gradient-to-br from-violet-400 to-violet-600'}`}>
                      {selectedDest.name.charAt(0)}
                    </div>
                    <div>
                      <h2 className="text-base font-bold text-sky-900">{selectedDest.name}</h2>
                      <span className={selectedDest.type === 'scenic' ? 'badge-scenic' : 'badge-campus'}>{selectedDest.type === 'scenic' ? '景区' : '校园'}</span>
                    </div>
                  </div>
                  <div className="flex gap-1.5">
                    <button onClick={() => openDestEdit(selectedDest)} className="px-3 py-1.5 rounded-lg bg-sky-50 border border-sky-200/60 text-xs text-sky-700 hover:bg-sky-100 transition-colors cursor-pointer">编辑</button>
                    {deleteConfirm === selectedDest.id ? (
                      <div className="flex gap-1">
                        <button onClick={() => handleDeleteDest(selectedDest.id)} className="px-2 py-1.5 rounded-lg bg-red-500 text-white text-xs cursor-pointer">确认</button>
                        <button onClick={() => setDeleteConfirm(null)} className="px-2 py-1.5 rounded-lg bg-gray-100 text-xs cursor-pointer">取消</button>
                      </div>
                    ) : (
                      <button onClick={() => setDeleteConfirm(selectedDest.id)} className="px-3 py-1.5 rounded-lg bg-red-50 border border-red-200/60 text-xs text-red-600 hover:bg-red-100 transition-colors cursor-pointer">删除</button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="px-3 py-2 rounded-lg bg-white/60 border border-sky-100"><span className="text-sky-400">城市</span><div className="font-medium text-sky-800 mt-0.5">{selectedDest.location.city}</div></div>
                  <div className="px-3 py-2 rounded-lg bg-white/60 border border-sky-100"><span className="text-sky-400">分类</span><div className="font-medium text-sky-800 mt-0.5">{selectedDest.category}</div></div>
                  <div className="px-3 py-2 rounded-lg bg-white/60 border border-sky-100"><span className="text-sky-400">热度</span><div className="font-medium text-sky-800 mt-0.5">{selectedDest.hotScore}</div></div>
                  <div className="px-3 py-2 rounded-lg bg-white/60 border border-sky-100"><span className="text-sky-400">评分</span><div className="font-medium text-orange-500 mt-0.5">{selectedDest.rating} ({selectedDest.ratingCount}人)</div></div>
                  <div className="px-3 py-2 rounded-lg bg-white/60 border border-sky-100 col-span-2"><span className="text-sky-400">标签</span><div className="flex flex-wrap gap-1 mt-1">{selectedDest.tags.map(t => <span key={t} className="px-2 py-0.5 rounded-md bg-sky-100 text-sky-700 text-[10px]">{t}</span>)}</div></div>
                  <div className="px-3 py-2 rounded-lg bg-white/60 border border-sky-100 col-span-2"><span className="text-sky-400">描述</span><div className="text-sky-700 mt-0.5 line-clamp-2">{selectedDest.description}</div></div>
                </div>
              </div>

              {/* 场所列表 */}
              <div className="glass rounded-2xl p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-sky-900">场所管理 ({destFacilities.length})</h3>
                  <button onClick={openFacCreate} className="px-3 py-1.5 rounded-lg bg-sky-500 text-white text-xs font-medium hover:bg-sky-600 transition-colors cursor-pointer flex items-center gap-1">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                    新增场所
                  </button>
                </div>
                {destFacilities.length === 0 ? (
                  <div className="text-center py-8 text-sky-300 text-sm">暂无场所数据</div>
                ) : (
                  <div className="space-y-1.5 max-h-80 overflow-y-auto">
                    {destFacilities.map(fac => (
                      <div key={fac.id} className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-white/60 border border-sky-100 hover:bg-sky-50 transition-colors">
                        <div>
                          <div className="text-sm font-medium text-sky-800">{fac.name}</div>
                          <div className="text-[10px] text-sky-400">{FACILITY_CATEGORY_LABELS[fac.category] || fac.category} · 坐标({fac.lat.toFixed(4)}, {fac.lng.toFixed(4)})</div>
                        </div>
                        <div className="flex gap-1.5">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] ${fac.isOpen ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>{fac.isOpen ? '营业中' : '已关闭'}</span>
                          <button onClick={() => openFacEdit(fac)} className="px-2 py-1 rounded-lg text-xs text-sky-600 hover:bg-sky-100 cursor-pointer">编辑</button>
                          <button onClick={() => deleteFacility(fac.id)} className="px-2 py-1 rounded-lg text-xs text-red-600 hover:bg-red-100 cursor-pointer">删除</button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 目的地表单弹窗 */}
      {showDestForm && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto glass rounded-2xl p-6 shadow-xl">
            <h3 className="text-base font-bold text-sky-900 mb-4">{editingDest ? '编辑目的地' : '新增目的地'}</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><label className="block text-xs font-semibold text-sky-700 mb-1">名称 *</label><input value={destForm.name} onChange={e => setDestForm(f => ({ ...f, name: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none focus:ring-2 focus:ring-sky-500/20" placeholder="目的地名称" /></div>
              <div><label className="block text-xs font-semibold text-sky-700 mb-1">类型</label><select value={destForm.type} onChange={e => setDestForm(f => ({ ...f, type: e.target.value as DestinationType }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none"><option value="scenic">景区</option><option value="campus">校园</option></select></div>
              <div><label className="block text-xs font-semibold text-sky-700 mb-1">分类</label><select value={destForm.category} onChange={e => setDestForm(f => ({ ...f, category: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none">{CATEGORY_OPTIONS.map(c => <option key={c} value={c}>{c}</option>)}</select></div>
              <div className="col-span-2"><label className="block text-xs font-semibold text-sky-700 mb-1">城市 *</label><input value={destForm.city} onChange={e => setDestForm(f => ({ ...f, city: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none focus:ring-2 focus:ring-sky-500/20" placeholder="如：北京" /></div>
              <div><label className="block text-xs font-semibold text-sky-700 mb-1">纬度</label><input type="number" step="0.0001" value={destForm.lat} onChange={e => setDestForm(f => ({ ...f, lat: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" /></div>
              <div><label className="block text-xs font-semibold text-sky-700 mb-1">经度</label><input type="number" step="0.0001" value={destForm.lng} onChange={e => setDestForm(f => ({ ...f, lng: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" /></div>
              <div className="col-span-2"><label className="block text-xs font-semibold text-sky-700 mb-1">地址</label><input value={destForm.address} onChange={e => setDestForm(f => ({ ...f, address: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" placeholder="详细地址" /></div>
              <div><label className="block text-xs font-semibold text-sky-700 mb-1">热度</label><input type="number" value={destForm.hotScore} onChange={e => setDestForm(f => ({ ...f, hotScore: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" /></div>
              <div><label className="block text-xs font-semibold text-sky-700 mb-1">评分</label><input type="number" step="0.1" min="0" max="5" value={destForm.rating} onChange={e => setDestForm(f => ({ ...f, rating: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" /></div>
              <div className="col-span-2"><label className="block text-xs font-semibold text-sky-700 mb-1">标签</label>
                <div className="flex gap-1.5 mb-1.5 flex-wrap">{destForm.tags.map((t, i) => <span key={i} className="px-2 py-0.5 rounded-md bg-sky-100 text-sky-700 text-xs flex items-center gap-1">{t}<button onClick={() => setDestForm(f => ({ ...f, tags: f.tags.filter((_, idx) => idx !== i) }))} className="text-sky-400 hover:text-red-500 cursor-pointer">&times;</button></span>)}</div>
                <div className="flex gap-1.5"><input value={tagInput} onChange={e => setTagInput(e.target.value)} onKeyDown={e => e.key === 'Enter' && (e.preventDefault(), addTag())} className="flex-1 px-3 py-1.5 rounded-lg bg-white/80 border border-sky-200/60 text-xs outline-none" placeholder="输入标签按回车添加" /><button onClick={addTag} className="px-3 py-1.5 rounded-lg bg-sky-100 text-sky-700 text-xs cursor-pointer hover:bg-sky-200">添加</button></div>
              </div>
              <div className="col-span-2"><label className="block text-xs font-semibold text-sky-700 mb-1">描述</label><textarea value={destForm.description} onChange={e => setDestForm(f => ({ ...f, description: e.target.value }))} rows={3} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none resize-none" placeholder="目的地描述" /></div>
              <div className="col-span-2">
                <label className="block text-xs font-semibold text-sky-700 mb-1">背景图片</label>
                {destForm.coverImage && (
                  <div className="mb-2 relative rounded-xl overflow-hidden h-32">
                    <img src={destForm.coverImage} alt="封面预览" className="w-full h-full object-cover" onError={e => (e.currentTarget.style.display = 'none')} />
                    <button onClick={() => setDestForm(f => ({ ...f, coverImage: '' }))} className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-black/40 flex items-center justify-center hover:bg-black/60 transition-colors cursor-pointer">
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                    </button>
                  </div>
                )}
                <input value={destForm.coverImage} onChange={e => setDestForm(f => ({ ...f, coverImage: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none focus:ring-2 focus:ring-sky-500/20" placeholder="输入图片URL，留空使用默认封面" />
                <div className="text-[10px] text-sky-400 mt-1">支持 jpg/png/webp 格式的图片链接</div>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => setShowDestForm(false)} className="px-4 py-2 rounded-xl bg-gray-100 text-sm text-gray-600 cursor-pointer hover:bg-gray-200">取消</button>
              <button onClick={saveDest} className="px-4 py-2 rounded-xl bg-sky-500 text-white text-sm font-semibold cursor-pointer hover:bg-sky-600">保存</button>
            </div>
          </div>
        </div>
      )}

      {/* 设施表单弹窗 */}
      {showFacForm && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-md glass rounded-2xl p-6 shadow-xl">
            <h3 className="text-base font-bold text-sky-900 mb-4">{editingFac ? '编辑场所' : '新增场所'}</h3>
            <div className="space-y-3">
              <div><label className="block text-xs font-semibold text-sky-700 mb-1">名称 *</label><input value={facForm.name} onChange={e => setFacForm(f => ({ ...f, name: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none focus:ring-2 focus:ring-sky-500/20" placeholder="场所名称" /></div>
              <div><label className="block text-xs font-semibold text-sky-700 mb-1">类别</label><select value={facForm.category} onChange={e => setFacForm(f => ({ ...f, category: e.target.value as FacilityCategory }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none">{FACILITY_CATEGORIES.map(c => <option key={c} value={c}>{FACILITY_LABELS[c]}</option>)}</select></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-semibold text-sky-700 mb-1">纬度</label><input type="number" step="0.0001" value={facForm.lat} onChange={e => setFacForm(f => ({ ...f, lat: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" /></div>
                <div><label className="block text-xs font-semibold text-sky-700 mb-1">经度</label><input type="number" step="0.0001" value={facForm.lng} onChange={e => setFacForm(f => ({ ...f, lng: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" /></div>
              </div>
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-white/60 border border-sky-100">
                <span className="text-sm text-sky-700">营业状态</span>
                <button onClick={() => setFacForm(f => ({ ...f, isOpen: !f.isOpen }))} className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer ${facForm.isOpen ? 'bg-sky-500' : 'bg-gray-300'}`}>
                  <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${facForm.isOpen ? 'translate-x-5' : 'translate-x-0.5'}`} />
                </button>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => setShowFacForm(false)} className="px-4 py-2 rounded-xl bg-gray-100 text-sm text-gray-600 cursor-pointer hover:bg-gray-200">取消</button>
              <button onClick={saveFac} className="px-4 py-2 rounded-xl bg-sky-500 text-white text-sm font-semibold cursor-pointer hover:bg-sky-600">保存</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DestAdminPage;
