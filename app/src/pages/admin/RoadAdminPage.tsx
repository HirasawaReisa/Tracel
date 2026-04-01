import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAdminStore } from '@/store';
import type { Road, RoadTransportType } from '../../types';

const TRANSPORT_OPTIONS: { value: RoadTransportType; label: string }[] = [
  { value: 'walk', label: '步行' },
  { value: 'bicycle', label: '自行车' },
  { value: 'shuttle', label: '电瓶车' },
  { value: 'car', label: '汽车' },
  { value: 'bus', label: '公交车' },
];

export default function RoadAdminPage() {
  const navigate = useNavigate();
  const { adminDestinations, adminFacilities, adminRoads, addRoad, deleteRoad } = useAdminStore();

  const [selectedDestId, setSelectedDestId] = useState('');
  const [fromId, setFromId] = useState('');
  const [toId, setToId] = useState('');
  const [roadName, setRoadName] = useState('');
  const [roadDistance, setRoadDistance] = useState('');
  const [transportTypes, setTransportTypes] = useState<RoadTransportType[]>(['walk']);
  const [isBidirectional, setIsBidirectional] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const selectedDest = adminDestinations.find(d => d.id === selectedDestId);

  const destFacilities = useMemo(() => {
    if (!selectedDestId) return [];
    return adminFacilities
      .filter(f => f.destinationId === selectedDestId)
      .sort((a, b) => {
        // 大门排在最前面
        const aIsGate = a.id.startsWith('gate-') ? 0 : 1;
        const bIsGate = b.id.startsWith('gate-') ? 0 : 1;
        return aIsGate - bIsGate || a.name.localeCompare(b.name);
      });
  }, [selectedDestId, adminFacilities]);

  const destRoads = useMemo(() => {
    if (!selectedDestId) return [];
    return adminRoads.filter(r => r.destinationId === selectedDestId);
  }, [selectedDestId, adminRoads]);

  const filteredRoads = useMemo(() => {
    if (!searchQuery) return destRoads;
    const q = searchQuery.toLowerCase();
    return destRoads.filter(r =>
      r.name.toLowerCase().includes(q) ||
      r.id.includes(q) ||
      r.fromFacilityId.includes(q) ||
      r.toFacilityId.includes(q)
    );
  }, [destRoads, searchQuery]);

  // 连通性分析
  const connectivity = useMemo(() => {
    if (!selectedDestId || destFacilities.length === 0 || destRoads.length === 0) return null;

    const facilityMap = new Map(destFacilities.map(f => [f.id, f]));
    const adj = new Map<string, Set<string>>();
    for (const f of destFacilities) adj.set(f.id, new Set());

    for (const road of destRoads) {
      if (!adj.has(road.fromFacilityId) || !adj.has(road.toFacilityId)) continue;
      adj.get(road.fromFacilityId)!.add(road.toFacilityId);
      if (road.isBidirectional) adj.get(road.toFacilityId)!.add(road.fromFacilityId);
    }

    // BFS 从第一个有道路的节点出发
    const visited = new Set<string>();
    const startNode = destRoads[0].fromFacilityId;
    const queue = [startNode];
    visited.add(startNode);

    while (queue.length > 0) {
      const current = queue.shift()!;
      for (const neighbor of adj.get(current) || []) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          queue.push(neighbor);
        }
      }
    }

    const connectedIds = new Set(visited);
    const isolatedFacilities = destFacilities.filter(f => !connectedIds.has(f.id));

    return { total: destFacilities.length, connected: connectedIds.size, isolated: isolatedFacilities };
  }, [selectedDestId, destFacilities, destRoads]);

  const getFacilityName = (id: string) => {
    const f = adminFacilities.find(f => f.id === id);
    return f ? f.name : id;
  };

  const isGate = (id: string) => id.startsWith('gate-');

  const handleAddRoad = () => {
    if (!selectedDestId || !fromId || !toId) {
      alert('请选择起点和终点设施');
      return;
    }
    if (fromId === toId) {
      alert('起点和终点不能相同');
      return;
    }
    const dist = parseFloat(roadDistance);
    if (!dist || dist <= 0) {
      alert('请输入有效的道路长度');
      return;
    }
    if (transportTypes.length === 0) {
      alert('请至少选择一种交通方式');
      return;
    }

    const name = roadName || `${getFacilityName(fromId)}—${getFacilityName(toId)}`;
    addRoad({
      destinationId: selectedDestId,
      name,
      fromFacilityId: fromId,
      toFacilityId: toId,
      distance: dist,
      transportTypes,
      isBidirectional,
    });

    // 重置表单
    setFromId('');
    setToId('');
    setRoadName('');
    setRoadDistance('');
    setTransportTypes(['walk']);
    setIsBidirectional(true);
  };

  const toggleTransport = (t: RoadTransportType) => {
    setTransportTypes(prev =>
      prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t]
    );
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-orange-50/30">
      {/* 顶栏 */}
      <div className="sticky top-0 z-10 glass border-b border-white/40 px-6 py-3 flex items-center gap-4">
        <button
          onClick={() => navigate('/settings')}
          className="w-8 h-8 rounded-lg bg-white/60 flex items-center justify-center hover:bg-sky-100 transition-colors cursor-pointer"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" strokeWidth="2.5"><path d="M19 12H5M12 5l-7 7 7 7"/></svg>
        </button>
        <h1 className="text-lg font-bold text-sky-900">道路管理</h1>
        <span className="text-xs text-sky-400 ml-auto">管理员可编辑景区/校园内部道路网络</span>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-6">
        {/* 目的地选择 */}
        <div className="glass rounded-2xl p-5 mb-6">
          <label className="block text-sm font-semibold text-sky-800 mb-2">选择目的地</label>
          <div className="flex flex-wrap gap-2">
            {adminDestinations.map(dest => (
              <button
                key={dest.id}
                onClick={() => { setSelectedDestId(dest.id); setSearchQuery(''); setFromId(''); setToId(''); }}
                className={`px-3 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer border ${
                  selectedDestId === dest.id
                    ? dest.type === 'scenic'
                      ? 'bg-gradient-to-r from-sky-500 to-sky-400 text-white border-sky-500 shadow-md'
                      : 'bg-gradient-to-r from-violet-500 to-violet-400 text-white border-violet-500 shadow-md'
                    : 'bg-white/60 text-sky-700 border-sky-100 hover:bg-sky-50'
                }`}
              >
                {dest.name}
                <span className="ml-1 opacity-60">
                  ({adminRoads.filter(r => r.destinationId === dest.id).length}条路)
                </span>
              </button>
            ))}
          </div>
        </div>

        {selectedDestId && (
          <>
            {/* 连通性分析 */}
            {connectivity && (
              <div className={`glass rounded-2xl p-4 mb-6 border ${
                connectivity.isolated.length > 0
                  ? 'border-orange-200 bg-orange-50/30'
                  : 'border-green-200 bg-green-50/30'
              }`}>
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-xl flex items-center justify-center ${
                    connectivity.isolated.length > 0
                      ? 'bg-orange-100'
                      : 'bg-green-100'
                  }`}>
                    {connectivity.isolated.length > 0 ? (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#f97316" strokeWidth="2.5"><path d="M12 9v4M12 17h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/></svg>
                    ) : (
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5"><path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>
                    )}
                  </div>
                  <div>
                    <div className="text-sm font-semibold text-sky-900">
                      连通性：{connectivity.connected}/{connectivity.total} 个设施可达
                    </div>
                    {connectivity.isolated.length > 0 ? (
                      <div className="text-xs text-orange-600 mt-0.5">
                        未连通：{connectivity.isolated.map(f => f.name).join('、')}
                      </div>
                    ) : (
                      <div className="text-xs text-green-600 mt-0.5">所有设施均已连通</div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 新增道路表单 */}
            <div className="glass rounded-2xl p-5 mb-6">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-7 h-7 rounded-lg bg-gradient-to-r from-sky-500 to-sky-400 flex items-center justify-center">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                </div>
                <h2 className="text-sm font-bold text-sky-900">添加新道路</h2>
                <button
                  onClick={() => {
                    if (!fromId || !toId) {
                      alert('请先选择起点和终点设施');
                      return;
                    }
                    navigate(`/admin/roads/draw?dest=${selectedDestId}&from=${fromId}&to=${toId}`);
                  }}
                  className="ml-auto flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-orange-400 to-orange-500 text-white text-xs font-semibold shadow-md hover:shadow-lg transition-all cursor-pointer"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2">
                    <path d="M12 19l7-7 3 3-7 7-3-3z"/>
                    <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/>
                    <path d="M2 2l7.586 7.586"/>
                    <circle cx="11" cy="11" r="2"/>
                  </svg>
                  地图绘制道路
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* 道路名称 */}
                <div>
                  <label className="block text-xs font-semibold text-sky-700 mb-1">道路名称（选填）</label>
                  <input
                    value={roadName}
                    onChange={e => setRoadName(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none focus:ring-2 focus:ring-sky-500/20"
                    placeholder="如：午门—太和殿大道"
                  />
                </div>

                {/* 道路长度 */}
                <div>
                  <label className="block text-xs font-semibold text-sky-700 mb-1">道路长度（米）</label>
                  <input
                    type="number"
                    value={roadDistance}
                    onChange={e => setRoadDistance(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none focus:ring-2 focus:ring-sky-500/20"
                    placeholder="实际步行距离"
                    min="1"
                  />
                </div>

                {/* 起点 */}
                <div>
                  <label className="block text-xs font-semibold text-sky-700 mb-1">起点设施</label>
                  <select
                    value={fromId}
                    onChange={e => setFromId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none focus:ring-2 focus:ring-sky-500/20"
                  >
                    <option value="">-- 选择起点 --</option>
                    {destFacilities.map(f => (
                      <option key={f.id} value={f.id}>
                        {isGate(f.id) ? '🚪 ' : ''}{f.name} ({f.id})
                      </option>
                    ))}
                  </select>
                </div>

                {/* 终点 */}
                <div>
                  <label className="block text-xs font-semibold text-sky-700 mb-1">终点设施</label>
                  <select
                    value={toId}
                    onChange={e => setToId(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none focus:ring-2 focus:ring-sky-500/20"
                  >
                    <option value="">-- 选择终点 --</option>
                    {destFacilities
                      .filter(f => f.id !== fromId)
                      .map(f => (
                        <option key={f.id} value={f.id}>
                          {isGate(f.id) ? '🚪 ' : ''}{f.name} ({f.id})
                        </option>
                      ))}
                  </select>
                </div>

                {/* 交通方式 */}
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-sky-700 mb-1.5">允许的交通方式</label>
                  <div className="flex flex-wrap gap-2">
                    {TRANSPORT_OPTIONS.map(opt => (
                      <button
                        key={opt.value}
                        onClick={() => toggleTransport(opt.value)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all cursor-pointer border ${
                          transportTypes.includes(opt.value)
                            ? 'bg-sky-500 text-white border-sky-500'
                            : 'bg-white/60 text-sky-600 border-sky-100 hover:bg-sky-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 方向 */}
                <div className="md:col-span-2">
                  <label className="flex items-center gap-2 cursor-pointer select-none">
                    <div
                      className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-colors ${
                        isBidirectional ? 'bg-sky-500 border-sky-500' : 'bg-white border-sky-200'
                      }`}
                      onClick={() => setIsBidirectional(!isBidirectional)}
                    >
                      {isBidirectional && (
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg>
                      )}
                    </div>
                    <span className="text-sm text-sky-800">双向通行</span>
                    <span className="text-[10px] text-sky-400">（取消则仅可从起点→终点）</span>
                  </label>
                </div>
              </div>

              <button
                onClick={handleAddRoad}
                className="mt-4 px-6 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-sky-400 text-white text-sm font-semibold shadow-md hover:shadow-lg transition-all cursor-pointer"
              >
                添加道路
              </button>
            </div>

            {/* 道路列表 */}
            <div className="glass rounded-2xl p-5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-lg bg-gradient-to-r from-violet-500 to-violet-400 flex items-center justify-center">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><path d="M4 19.5A2.5 2.5 0 016.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 014 19.5v-15A2.5 2.5 0 016.5 2z"/></svg>
                  </div>
                  <h2 className="text-sm font-bold text-sky-900">
                    道路列表（{filteredRoads.length}条）
                  </h2>
                </div>
                <input
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  className="px-3 py-1.5 rounded-lg bg-white/80 border border-sky-200/60 text-xs outline-none w-48 focus:ring-2 focus:ring-sky-500/20"
                  placeholder="搜索道路..."
                />
              </div>

              {filteredRoads.length === 0 ? (
                <div className="text-center py-12 text-sm text-sky-400">
                  {searchQuery ? '未找到匹配的道路' : '该目的地暂无道路，请添加'}
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredRoads.map(road => (
                    <div
                      key={road.id}
                      className="flex items-center gap-3 px-4 py-3 rounded-xl bg-white/50 border border-sky-100/60 hover:bg-sky-50/50 transition-colors group"
                    >
                      {/* 方向图标 */}
                      <div className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 ${
                        isGate(road.fromFacilityId) || isGate(road.toFacilityId)
                          ? 'bg-orange-50'
                          : 'bg-sky-50'
                      }`}>
                        {road.isBidirectional ? (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" strokeWidth="2"><path d="M7 16l-4-4 4-4M17 8l4 4-4 4"/></svg>
                        ) : (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" strokeWidth="2"><path d="M5 12h14M12 5l7 7-7 7"/></svg>
                        )}
                      </div>

                      {/* 道路信息 */}
                      <div className="flex-1 min-w-0">
                        <div className="text-sm font-medium text-sky-900 truncate">
                          {road.name}
                        </div>
                        <div className="text-[11px] text-sky-500 mt-0.5">
                          <span className={isGate(road.fromFacilityId) ? 'text-orange-500' : ''}>
                            {getFacilityName(road.fromFacilityId)}
                          </span>
                          <span className="mx-1">→</span>
                          <span className={isGate(road.toFacilityId) ? 'text-orange-500' : ''}>
                            {getFacilityName(road.toFacilityId)}
                          </span>
                          <span className="mx-2 text-sky-300">|</span>
                          {road.distance}m
                          <span className="mx-2 text-sky-300">|</span>
                          {road.transportTypes.map(t => {
                            const opt = TRANSPORT_OPTIONS.find(o => o.value === t);
                            return opt?.label || t;
                          }).join('+')}
                          {!road.isBidirectional && <span className="ml-1 text-orange-500">（单向）</span>}
                          {road.polyline && road.polyline.length > 2 && <span className="ml-1 text-sky-500">（已绘制）</span>}
                        </div>
                      </div>

                      {/* 删除按钮 */}
                      <button
                        onClick={() => {
                          if (confirm(`确定删除「${road.name}」？`)) {
                            deleteRoad(road.id);
                          }
                        }}
                        className="w-7 h-7 rounded-lg bg-red-50 flex items-center justify-center opacity-0 group-hover:opacity-100 hover:bg-red-100 transition-all cursor-pointer flex-shrink-0"
                        title="删除道路"
                      >
                        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* 设施节点一览 */}
            <div className="glass rounded-2xl p-5 mt-6">
              <h2 className="text-sm font-bold text-sky-900 mb-3">设施节点一览（{destFacilities.length}个）</h2>
              <div className="flex flex-wrap gap-2">
                {destFacilities.map(f => {
                  // 检查该设施是否有道路连接
                  const isConnected = destRoads.some(r => r.fromFacilityId === f.id || r.toFacilityId === f.id);
                  return (
                    <div
                      key={f.id}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border ${
                        isGate(f.id)
                          ? 'bg-orange-50 text-orange-700 border-orange-200'
                          : isConnected
                            ? 'bg-green-50 text-green-700 border-green-200'
                            : 'bg-gray-50 text-gray-500 border-gray-200'
                      }`}
                    >
                      {isGate(f.id) ? '🚪 ' : isConnected ? '✓ ' : '⚠ '}
                      {f.name}
                      <span className="ml-1 opacity-50 text-[10px]">{f.id}</span>
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-4 mt-3 text-[10px] text-sky-400">
                <span>🚪 大门节点</span>
                <span>✓ 已连接道路</span>
                <span>⚠ 未连接道路（不可导航）</span>
              </div>
            </div>
          </>
        )}

        {!selectedDestId && (
          <div className="text-center py-20 text-sm text-sky-400">
            请先选择一个目的地
          </div>
        )}
      </div>
    </div>
  );
}
