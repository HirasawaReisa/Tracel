import React, { useMemo, useRef, useState } from 'react';
import { useAdminStore } from '../../store';
import { usePreloadMapData } from '../../hooks/usePreloadMapData';
import type { Destination, DestinationType, Facility, FacilityCategory } from '../../types';
import { ALL_FACILITY_CATEGORIES, FACILITY_CATEGORY_LABELS } from '../../utils/constants';

const SCENIC_CATEGORIES = ['历史文化', '自然风光', '城市地标', '主题乐园', '人文艺术', '宗教寺庙'];
const CAMPUS_CATEGORIES = ['综合大学', '理工大学', '师范大学', '财经政法', '医科大学', '特色院校'];
const FACILITY_CATEGORIES: string[] = ALL_FACILITY_CATEGORIES;
const API_BASE_URL = import.meta.env.VITE_API_URL ?? 'http://localhost:3000/api';
const COVER_UPLOAD_URL = `${API_BASE_URL}/uploads/destination-cover`;
const DEFAULT_COVER = 'https://images.unsplash.com/photo-1508804052814-cd3ba865a116?w=400';

function getCategoriesByType(type: DestinationType): string[] {
  return type === 'campus' ? CAMPUS_CATEGORIES : SCENIC_CATEGORIES;
}

function asNumber(value: unknown, fallback = 0): number {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function parseNullableNumberInput(value: string): number | null {
  const t = value.trim();
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

const DestAdminPage: React.FC = () => {
  const loading = usePreloadMapData();
  const {
    adminDestinations,
    adminFacilities,
    adminRoads,
    addDestination,
    updateDestination,
    deleteDestination,
    addFacility,
    updateFacility,
    deleteFacility,
  } = useAdminStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [editingDest, setEditingDest] = useState<Destination | null>(null);
  const [showDestForm, setShowDestForm] = useState(false);
  const [showFacForm, setShowFacForm] = useState(false);
  const [selectedDestId, setSelectedDestId] = useState<string | null>(null);
  const [editingFac, setEditingFac] = useState<Facility | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  const [destForm, setDestForm] = useState({
    name: '',
    type: 'scenic' as DestinationType,
    category: SCENIC_CATEGORIES[0],
    tags: [] as string[],
    description: '',
    coverImage: '',
    lat: '',
    lng: '',
    address: '',
    city: '',
    visitCount: '0',
  });
  const [tagInput, setTagInput] = useState('');

  const [facForm, setFacForm] = useState({
    name: '',
    category: 'restroom' as FacilityCategory,
    lat: '',
    lng: '',
    hotScore: '0',
    isOpen: true,
    isGate: false,
  });

  const [uploadingCover, setUploadingCover] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [coverDragOver, setCoverDragOver] = useState(false);
  const coverFileInputRef = useRef<HTMLInputElement>(null);

  const filteredDests = useMemo(
    () =>
      adminDestinations.filter((d) => {
        const q = searchQuery.trim().toLowerCase();
        if (!q) return true;
        const city = (d.location?.city ?? d.city ?? '').toLowerCase();
        return d.name.toLowerCase().includes(q) || city.includes(q) || d.category.toLowerCase().includes(q);
      }),
    [adminDestinations, searchQuery]
  );

  const selectedDest = useMemo(
    () => adminDestinations.find((d) => d.id === selectedDestId) ?? null,
    [adminDestinations, selectedDestId]
  );

  const destFacilities = useMemo(
    () => adminFacilities.filter((f) => f.destinationId === selectedDestId),
    [adminFacilities, selectedDestId]
  );

  const openDestCreate = () => {
    setEditingDest(null);
    setDestForm({
      name: '',
      type: 'scenic',
      category: SCENIC_CATEGORIES[0],
      tags: [],
      description: '',
      coverImage: '',
      lat: '',
      lng: '',
      address: '',
      city: '',
      visitCount: '0',
    });
    setTagInput('');
    setUploadError('');
    setShowDestForm(true);
  };

  const openDestEdit = (dest: Destination) => {
    const categories = getCategoriesByType(dest.type);
    setEditingDest(dest);
    setDestForm({
      name: dest.name,
      type: dest.type,
      category: categories.includes(dest.category) ? dest.category : categories[0],
      tags: [...dest.tags],
      description: dest.description,
      coverImage: dest.coverImage ?? '',
      lat: String(dest.location?.lat ?? dest.lat ?? ''),
      lng: String(dest.location?.lng ?? dest.lng ?? ''),
      address: dest.location?.address ?? dest.address ?? '',
      city: dest.location?.city ?? dest.city ?? '',
      visitCount: dest.visitCount == null ? '' : String(dest.visitCount),
    });
    setTagInput('');
    setUploadError('');
    setShowDestForm(true);
  };

  const saveDest = async () => {
    if (uploadingCover) return;
    if (!destForm.name.trim() || !destForm.city.trim()) return;

    const data = {
      name: destForm.name.trim(),
      type: destForm.type,
      category: destForm.category,
      tags: destForm.tags,
      description: destForm.description.trim(),
      coverImage: destForm.coverImage.trim() || DEFAULT_COVER,
      location: {
        lat: asNumber(destForm.lat, 39.9),
        lng: asNumber(destForm.lng, 116.4),
        address: destForm.address.trim() || destForm.city.trim(),
        city: destForm.city.trim(),
      },
      visitCount: parseNullableNumberInput(destForm.visitCount) == null ? null : Math.round(parseNullableNumberInput(destForm.visitCount)!),
    };

    if (editingDest) {
      await updateDestination(editingDest.id, data);
    } else {
      await addDestination(data);
    }
    setShowDestForm(false);
  };

  const handleDeleteDest = async (id: string) => {
    await deleteDestination(id);
    if (selectedDestId === id) setSelectedDestId(null);
    setDeleteConfirm(null);
  };

  const openFacCreate = () => {
    if (!selectedDestId) return;
    setEditingFac(null);
    const dest = adminDestinations.find((d) => d.id === selectedDestId);
    const baseLat = dest?.location?.lat ?? 0;
    const baseLng = dest?.location?.lng ?? 0;
    setFacForm({
      name: '',
      category: 'restroom',
      lat: String(baseLat + 0.001),
      lng: String(baseLng + 0.001),
      hotScore: '0',
      isOpen: true,
      isGate: false,
    });
    setShowFacForm(true);
  };

  const openFacEdit = (fac: Facility) => {
    setEditingFac(fac);
    setFacForm({
      name: fac.name,
      category: fac.category,
      lat: String(fac.lat),
      lng: String(fac.lng),
      hotScore: fac.hotScore == null ? '' : String(fac.hotScore),
      isOpen: fac.isOpen ?? true,
      isGate: Boolean(fac.is_gate),
    });
    setShowFacForm(true);
  };

  const saveFac = async () => {
    if (!selectedDestId || !facForm.name.trim()) return;

    const data = {
      destinationId: selectedDestId,
      name: facForm.name.trim(),
      category: facForm.category,
      lat: asNumber(facForm.lat),
      lng: asNumber(facForm.lng),
      hotScore: parseNullableNumberInput(facForm.hotScore) == null ? null : Math.round(parseNullableNumberInput(facForm.hotScore)!),
      isOpen: facForm.isOpen,
      is_gate: facForm.isGate,
    };

    if (editingFac) {
      await updateFacility(editingFac.id, data);
    } else {
      await addFacility(data);
    }
    setShowFacForm(false);
  };

  const addTag = () => {
    const tag = tagInput.trim();
    if (!tag || destForm.tags.includes(tag)) return;
    setDestForm((f) => ({ ...f, tags: [...f.tags, tag] }));
    setTagInput('');
  };

  const removeTag = (idx: number) => {
    setDestForm((f) => ({ ...f, tags: f.tags.filter((_, i) => i !== idx) }));
  };

  const uploadCoverFile = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setUploadError('仅支持图片文件');
      return;
    }

    setUploadingCover(true);
    setUploadError('');
    try {
      const formData = new FormData();
      formData.append('file', file);

      const res = await fetch(COVER_UPLOAD_URL, { method: 'POST', body: formData });
      if (!res.ok) {
        const parsed = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(parsed.error || `上传失败: ${res.status}`);
      }

      const body = (await res.json()) as { url?: string };
      if (!body.url) throw new Error('上传返回缺少 url');
      setDestForm((f) => ({ ...f, coverImage: body.url! }));
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : '上传失败');
    } finally {
      setUploadingCover(false);
    }
  };

  const onCoverDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setCoverDragOver(false);
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    await uploadCoverFile(file);
  };

  const coverImage = destForm.coverImage.trim();

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-primary-200 border-t-primary-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col overflow-hidden">
      <div className="flex items-center justify-between px-6 py-4 border-b border-sky-100/60">
        <div>
          <h1 className="text-lg font-bold text-sky-900">目的地管理</h1>
          <p className="text-xs text-sky-400 mt-0.5">共 {adminDestinations.length} 个目的地</p>
        </div>
        <button
          onClick={openDestCreate}
          className="px-4 py-2 rounded-xl bg-sky-500 text-white text-sm font-semibold hover:bg-sky-600 transition-colors shadow-sm cursor-pointer flex items-center gap-1.5"
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
          新增目的地
        </button>
      </div>

      <div className="flex-1 flex overflow-hidden">
        <div className="w-80 flex-shrink-0 flex flex-col border-r border-sky-100/60">
          <div className="px-3 py-2">
            <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-white/60 border border-sky-100">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><circle cx="11" cy="11" r="8" /><line x1="21" y1="21" x2="16.65" y2="16.65" /></svg>
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="搜索目的地..."
                className="flex-1 bg-transparent text-sm text-sky-900 placeholder-sky-300 outline-none"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5">
            {filteredDests.map((dest) => {
              const city = dest.location?.city ?? dest.city ?? '-';
              return (
                <div
                  key={dest.id}
                  onClick={() => setSelectedDestId(dest.id)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl cursor-pointer transition-all ${
                    selectedDestId === dest.id ? 'bg-sky-100 text-sky-800' : 'hover:bg-sky-50'
                  }`}
                >
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold text-white flex-shrink-0 ${dest.type === 'scenic' ? 'bg-gradient-to-br from-sky-400 to-sky-600' : 'bg-gradient-to-br from-violet-400 to-violet-600'}`}>
                    {dest.name.charAt(0)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{dest.name}</div>
                    <div className="text-[10px] text-sky-400">{city} · {dest.category}</div>
                  </div>
                  <span className={dest.type === 'scenic' ? 'badge-scenic' : 'badge-campus'}>{dest.type === 'scenic' ? '景区' : '校园'}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {!selectedDest ? (
            <div className="h-full flex items-center justify-center text-sky-300 text-sm">请从左侧选择一个目的地</div>
          ) : (
            <div className="space-y-6">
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
                        <button onClick={() => void handleDeleteDest(selectedDest.id)} className="px-2 py-1.5 rounded-lg bg-red-500 text-white text-xs cursor-pointer">确认</button>
                        <button onClick={() => setDeleteConfirm(null)} className="px-2 py-1.5 rounded-lg bg-gray-100 text-xs cursor-pointer">取消</button>
                      </div>
                    ) : (
                      <button onClick={() => setDeleteConfirm(selectedDest.id)} className="px-3 py-1.5 rounded-lg bg-red-50 border border-red-200/60 text-xs text-red-600 hover:bg-red-100 transition-colors cursor-pointer">删除</button>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="px-3 py-2 rounded-lg bg-white/60 border border-sky-100"><span className="text-sky-400">城市</span><div className="font-medium text-sky-800 mt-0.5">{selectedDest.location?.city ?? selectedDest.city}</div></div>
                  <div className="px-3 py-2 rounded-lg bg-white/60 border border-sky-100"><span className="text-sky-400">分类</span><div className="font-medium text-sky-800 mt-0.5">{selectedDest.category}</div></div>
                  <div className="px-3 py-2 rounded-lg bg-white/60 border border-sky-100"><span className="text-sky-400">热度</span><div className="font-medium text-sky-800 mt-0.5">{selectedDest.hotScore ?? '暂无'}</div></div>
                  <div className="px-3 py-2 rounded-lg bg-white/60 border border-sky-100"><span className="text-sky-400">评分</span><div className="font-medium text-orange-500 mt-0.5">{typeof selectedDest.rating === 'number' ? selectedDest.rating.toFixed(1) : '暂无'} ({selectedDest.ratingCount ?? '暂无'}人)</div></div>
                  <div className="px-3 py-2 rounded-lg bg-white/60 border border-sky-100 col-span-2"><span className="text-sky-400">标签</span><div className="flex flex-wrap gap-1 mt-1">{selectedDest.tags.map((t) => <span key={t} className="px-2 py-0.5 rounded-md bg-sky-100 text-sky-700 text-[10px]">{t}</span>)}</div></div>
                  <div className="px-3 py-2 rounded-lg bg-white/60 border border-sky-100 col-span-2"><span className="text-sky-400">描述</span><div className="text-sky-700 mt-0.5 line-clamp-2">{selectedDest.description}</div></div>
                </div>
              </div>

              <div className="glass rounded-2xl p-5">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-bold text-sky-900">场所管理 ({destFacilities.length})</h3>
                  <button onClick={openFacCreate} className="px-3 py-1.5 rounded-lg bg-sky-500 text-white text-xs font-medium hover:bg-sky-600 transition-colors cursor-pointer flex items-center gap-1">
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                    新增场所
                  </button>
                </div>

                {destFacilities.length === 0 ? (
                  <div className="text-center py-8 text-sky-300 text-sm">暂无场所数据</div>
                ) : (
                  <div className="space-y-1.5 max-h-80 overflow-y-auto">
                    {destFacilities.map((fac) => (
                      <div key={fac.id} className="flex items-center justify-between px-3 py-2.5 rounded-xl bg-white/60 border border-sky-100 hover:bg-sky-50 transition-colors">
                        <div>
                          <div className="text-sm font-medium text-sky-800 flex items-center gap-1.5">
                            {Boolean(fac.is_gate) && <span className="text-orange-500">🚪</span>}
                            {fac.name}
                          </div>
                          <div className="text-[10px] text-sky-400">{FACILITY_CATEGORY_LABELS[fac.category] || fac.category} · 坐标({asNumber(fac.lat).toFixed(4)}, {asNumber(fac.lng).toFixed(4)})</div>
                        </div>
                        <div className="flex gap-1.5 items-center">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] ${fac.isOpen ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>{fac.isOpen ? '营业中' : '已关闭'}</span>
                          {Boolean(fac.is_gate) && <span className="px-2 py-0.5 rounded-md text-[10px] bg-orange-100 text-orange-700">大门</span>}
                          <button onClick={() => openFacEdit(fac)} className="px-2 py-1 rounded-lg text-xs text-sky-600 hover:bg-sky-100 cursor-pointer">编辑</button>
                          <button
                            onClick={() => {
                              const affectedRoads = adminRoads.filter((r) => r.fromFacilityId === fac.id || r.toFacilityId === fac.id).length;
                              const warning = affectedRoads > 0 ? `，并删除关联道路 ${affectedRoads} 条` : '';
                              if (!confirm(`确定删除场所「${fac.name}」${warning}？`)) return;
                              void deleteFacility(fac.id);
                            }}
                            className="px-2 py-1 rounded-lg text-xs text-red-600 hover:bg-red-100 cursor-pointer"
                          >
                            删除
                          </button>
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

      {showDestForm && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto glass rounded-2xl p-6 shadow-xl">
            <h3 className="text-base font-bold text-sky-900 mb-4">{editingDest ? '编辑目的地' : '新增目的地'}</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2"><label className="block text-xs font-semibold text-sky-700 mb-1">名称 *</label><input value={destForm.name} onChange={(e) => setDestForm((f) => ({ ...f, name: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none focus:ring-2 focus:ring-sky-500/20" placeholder="目的地名称" /></div>
              <div><label className="block text-xs font-semibold text-sky-700 mb-1">类型</label><select value={destForm.type} onChange={(e) => setDestForm((f) => {
                const newType = e.target.value as DestinationType;
                return { ...f, type: newType, category: getCategoriesByType(newType)[0] };
              })} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none"><option value="scenic">景区</option><option value="campus">校园</option></select></div>
              <div><label className="block text-xs font-semibold text-sky-700 mb-1">分类</label><select value={destForm.category} onChange={(e) => setDestForm((f) => ({ ...f, category: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none">{getCategoriesByType(destForm.type).map((c) => <option key={c} value={c}>{c}</option>)}</select></div>
              <div className="col-span-2"><label className="block text-xs font-semibold text-sky-700 mb-1">城市 *</label><input value={destForm.city} onChange={(e) => setDestForm((f) => ({ ...f, city: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none focus:ring-2 focus:ring-sky-500/20" placeholder="如：北京" /></div>
              <div><label className="block text-xs font-semibold text-sky-700 mb-1">纬度</label><input type="number" step="0.0001" value={destForm.lat} onChange={(e) => setDestForm((f) => ({ ...f, lat: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" /></div>
              <div><label className="block text-xs font-semibold text-sky-700 mb-1">经度</label><input type="number" step="0.0001" value={destForm.lng} onChange={(e) => setDestForm((f) => ({ ...f, lng: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" /></div>
              <div className="col-span-2"><label className="block text-xs font-semibold text-sky-700 mb-1">地址</label><input value={destForm.address} onChange={(e) => setDestForm((f) => ({ ...f, address: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" placeholder="详细地址" /></div>
              <div className="text-xs text-sky-500 self-end pb-1">
                评分：{editingDest?.rating != null ? editingDest.rating.toFixed(1) : '暂无'}（由用户评分生成）
              </div>

              <div className="col-span-2">
                <label className="block text-xs font-semibold text-sky-700 mb-1">标签</label>
                <div className="flex gap-1.5 mb-1.5 flex-wrap">
                  {destForm.tags.map((t, i) => (
                    <span key={`${t}-${i}`} className="px-2 py-0.5 rounded-md bg-sky-100 text-sky-700 text-xs flex items-center gap-1">
                      {t}
                      <button onClick={() => removeTag(i)} className="text-sky-400 hover:text-red-500 cursor-pointer">&times;</button>
                    </span>
                  ))}
                </div>
                <div className="flex gap-1.5">
                  <input
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addTag();
                      }
                    }}
                    className="flex-1 px-3 py-1.5 rounded-lg bg-white/80 border border-sky-200/60 text-xs outline-none"
                    placeholder="输入标签按回车添加"
                  />
                  <button onClick={addTag} className="px-3 py-1.5 rounded-lg bg-sky-100 text-sky-700 text-xs cursor-pointer hover:bg-sky-200">添加</button>
                </div>
              </div>

              <div className="col-span-2"><label className="block text-xs font-semibold text-sky-700 mb-1">描述</label><textarea value={destForm.description} onChange={(e) => setDestForm((f) => ({ ...f, description: e.target.value }))} rows={3} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none resize-none" placeholder="目的地描述" /></div>

              <div className="col-span-2">
                <label className="block text-xs font-semibold text-sky-700 mb-1">背景图片</label>

                {coverImage && (
                  <div className="mb-2 relative rounded-xl overflow-hidden h-32">
                    <img src={coverImage} alt="封面预览" className="w-full h-full object-cover" onError={(e) => (e.currentTarget.style.display = 'none')} />
                    <button onClick={() => setDestForm((f) => ({ ...f, coverImage: '' }))} className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-black/40 flex items-center justify-center hover:bg-black/60 transition-colors cursor-pointer">
                      <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                    </button>
                  </div>
                )}

                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setCoverDragOver(true);
                  }}
                  onDragLeave={() => setCoverDragOver(false)}
                  onDrop={(e) => void onCoverDrop(e)}
                  className={`rounded-xl border-2 border-dashed p-4 text-center transition-colors ${coverDragOver ? 'border-sky-400 bg-sky-50' : 'border-sky-200 bg-white/70'}`}
                >
                  <input
                    ref={coverFileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) void uploadCoverFile(file);
                      e.currentTarget.value = '';
                    }}
                  />
                  <div className="text-xs text-sky-700">拖拽图片到这里上传，或</div>
                  <button
                    type="button"
                    onClick={() => coverFileInputRef.current?.click()}
                    disabled={uploadingCover}
                    className="mt-2 px-3 py-1.5 rounded-lg bg-sky-500 text-white text-xs font-semibold disabled:opacity-60 cursor-pointer"
                  >
                    {uploadingCover ? '上传中...' : '选择图片'}
                  </button>
                  <div className="text-[10px] text-sky-400 mt-2">支持 jpg/png/webp，最大 5MB</div>
                </div>

                {uploadError && <div className="text-[11px] text-red-500 mt-1.5">{uploadError}</div>}

                <input
                  value={destForm.coverImage}
                  onChange={(e) => setDestForm((f) => ({ ...f, coverImage: e.target.value }))}
                  className="w-full mt-2 px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none focus:ring-2 focus:ring-sky-500/20"
                  placeholder="也可手动输入图片 URL"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => setShowDestForm(false)} className="px-4 py-2 rounded-xl bg-gray-100 text-sm text-gray-600 cursor-pointer hover:bg-gray-200">取消</button>
              <button onClick={() => void saveDest()} disabled={uploadingCover} className="px-4 py-2 rounded-xl bg-sky-500 text-white text-sm font-semibold cursor-pointer hover:bg-sky-600 disabled:opacity-60">保存</button>
            </div>
          </div>
        </div>
      )}

      {showFacForm && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-50 p-4">
          <div className="w-full max-w-md glass rounded-2xl p-6 shadow-xl">
            <h3 className="text-base font-bold text-sky-900 mb-4">{editingFac ? '编辑场所' : '新增场所'}</h3>
            <div className="space-y-3">
              <div><label className="block text-xs font-semibold text-sky-700 mb-1">名称 *</label><input value={facForm.name} onChange={(e) => setFacForm((f) => ({ ...f, name: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none focus:ring-2 focus:ring-sky-500/20" placeholder="场所名称" /></div>
              <div><label className="block text-xs font-semibold text-sky-700 mb-1">类别</label><select value={facForm.category} onChange={(e) => setFacForm((f) => ({ ...f, category: e.target.value as FacilityCategory }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none">{FACILITY_CATEGORIES.map((c) => <option key={c} value={c}>{FACILITY_CATEGORY_LABELS[c] || c}</option>)}</select></div>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="block text-xs font-semibold text-sky-700 mb-1">纬度</label><input type="number" step="0.0001" value={facForm.lat} onChange={(e) => setFacForm((f) => ({ ...f, lat: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" /></div>
                <div><label className="block text-xs font-semibold text-sky-700 mb-1">经度</label><input type="number" step="0.0001" value={facForm.lng} onChange={(e) => setFacForm((f) => ({ ...f, lng: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" /></div>
              </div>
              <div><label className="block text-xs font-semibold text-sky-700 mb-1">热度</label><input type="number" value={facForm.hotScore} onChange={(e) => setFacForm((f) => ({ ...f, hotScore: e.target.value }))} className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none" /></div>
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-white/60 border border-sky-100">
                <span className="text-sm text-sky-700">设为大门节点</span>
                <button onClick={() => setFacForm((f) => ({ ...f, isGate: !f.isGate }))} className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer ${facForm.isGate ? 'bg-orange-500' : 'bg-gray-300'}`}>
                  <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${facForm.isGate ? 'translate-x-5' : 'translate-x-0.5'}`} />
                </button>
              </div>
              <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-white/60 border border-sky-100">
                <span className="text-sm text-sky-700">营业状态</span>
                <button onClick={() => setFacForm((f) => ({ ...f, isOpen: !f.isOpen }))} className={`relative w-10 h-5 rounded-full transition-colors cursor-pointer ${facForm.isOpen ? 'bg-sky-500' : 'bg-gray-300'}`}>
                  <div className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${facForm.isOpen ? 'translate-x-5' : 'translate-x-0.5'}`} />
                </button>
              </div>
            </div>
            <div className="flex justify-end gap-2 mt-5">
              <button onClick={() => setShowFacForm(false)} className="px-4 py-2 rounded-xl bg-gray-100 text-sm text-gray-600 cursor-pointer hover:bg-gray-200">取消</button>
              <button onClick={() => void saveFac()} className="px-4 py-2 rounded-xl bg-sky-500 text-white text-sm font-semibold cursor-pointer hover:bg-sky-600">保存</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DestAdminPage;
