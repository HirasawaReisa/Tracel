import React, { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Polyline, Popup, useMap, useMapEvents } from 'react-leaflet';
import L from 'leaflet';
import { useAdminStore } from '@/store';
import { usePreloadMapData } from '../../hooks/usePreloadMapData';
import { simpleDistance } from '../../utils/algorithms';
import type { RoadTransportType } from '../../types';
import { toGcj02Array, gcj02ToWgs84 } from '../../utils/coordTransform';

// === 终点吸附阈（米）===
const SNAP_THRESHOLD = 50;

// === 自定义图标 ===
const startIcon = L.divIcon({
  html: `<div style="
    width:30px;height:30px;border-radius:50%;background:#22c55e;border:3px solid white;
    box-shadow:0 2px 10px rgba(34,197,94,0.5);display:flex;align-items:center;justify-content:center;
    color:white;font-size:14px;font-weight:bold;
  ">A</div>`,
  className: '',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

const endIcon = L.divIcon({
  html: `<div style="
    width:30px;height:30px;border-radius:50%;background:#ef4444;border:3px solid white;
    box-shadow:0 2px 10px rgba(239,68,68,0.5);display:flex;align-items:center;justify-content:center;
    color:white;font-size:14px;font-weight:bold;
  ">B</div>`,
  className: '',
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

const waypointIcon = L.divIcon({
  html: `<div style="
    width:14px;height:14px;border-radius:50%;background:#f59e0b;border:2px solid white;
    box-shadow:0 1px 6px rgba(0,0,0,0.3);
  "></div>`,
  className: '',
  iconSize: [14, 14],
  iconAnchor: [7, 7],
});

// === 地图飞定位 ===
const MapFlyTo: React.FC<{ center: [number, number]; zoom: number }> = ({ center, zoom }) => {
  const map = useMap();
  const [lat, lng] = center;
  useEffect(() => {
    const gcj = toGcj02Array(lat, lng);
    map.flyTo(gcj, zoom, { duration: 1.2 });
  }, [map, lat, lng, zoom]);
  return null;
};

// === 地图点击事件（高德瓦片上获取的是 GCJ-02，需转 WGS-84 存储） ===
const MapClickHandler: React.FC<{
  onMapClick: (lat: number, lng: number) => void;
  isDrawing: boolean;
}> = ({ onMapClick, isDrawing }) => {
  useMapEvents({
    click(e) {
      if (isDrawing) {
        const [wgsLat, wgsLng] = gcj02ToWgs84(e.latlng.lat, e.latlng.lng);
        onMapClick(wgsLat, wgsLng);
      }
    },
  });
  return null;
};

// === 鼠标预览线（从最后一个点到鼠标位置） ===
function PreviewLine({ from, isDrawing, isConnected }: {
  from: { lat: number; lng: number } | undefined;
  isDrawing: boolean;
  isConnected: boolean;
}) {
  const [mousePos, setMousePos] = useState<{ lat: number; lng: number } | null>(null);
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    const handler = (e: L.LeafletMouseEvent) => {
      if (isDrawing && !isConnected) {
        setMousePos({ lat: e.latlng.lat, lng: e.latlng.lng });
      } else {
        setMousePos(null);
      }
    };
    map.on('mousemove', handler);
    return () => { map.off('mousemove', handler); };
  }, [map, isDrawing, isConnected]);

  if (!from || !mousePos || !isDrawing || isConnected) return null;

  // from 是 WGS-84 数据，需转 GCJ-02；mousePos 来自地图事件，已经是 GCJ-02
  const positions: [number, number][] = [toGcj02Array(from.lat, from.lng), [mousePos.lat, mousePos.lng]];
  return <Polyline positions={positions} color="#0ea5e9" weight={2} opacity={0.5} dashArray="6,6" />;
}

// === 计算折线总长度（米） ===
function calcPolylineLength(points: Array<{ lat: number; lng: number }>): number {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += simpleDistance(points[i - 1].lat, points[i - 1].lng, points[i].lat, points[i].lng);
  }
  return total;
}

const EXTRA_TRANSPORT_OPTIONS: { value: Exclude<RoadTransportType, 'walk'>; label: string }[] = [
  { value: 'bicycle', label: '自行车' },
  { value: 'shuttle', label: '电瓶车' },
];

export default function RoadDrawPage() {
  const loading = usePreloadMapData();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { adminFacilities, adminRoads, addRoad } = useAdminStore();

  const destId = searchParams.get('dest');
  const fromId = searchParams.get('from');
  const toId = searchParams.get('to');

  // 表单状态
  const [roadName, setRoadName] = useState('');
  const [congestionFactor, setCongestionFactor] = useState('0.85');
  const [extraTransportTypes, setExtraTransportTypes] = useState<Array<Exclude<RoadTransportType, 'walk'>>>([]);
  const [isBidirectional, setIsBidirectional] = useState(true);

  // 绘制状态：waypoints 存放用户点击的折点，polyline = [起点, ...waypoints]
  const [waypoints, setWaypoints] = useState<Array<{ lat: number; lng: number }>>([]);
  const [isDrawing, setIsDrawing] = useState(true);
  const [isConnected, setIsConnected] = useState(false); // 标记已连接到终点

  // 验证参数
  const fromFacility = useMemo(() => adminFacilities.find(f => f.id === fromId), [fromId, adminFacilities]);
  const toFacility = useMemo(() => adminFacilities.find(f => f.id === toId), [toId, adminFacilities]);

  const { mapCenter, mapZoom } = useMemo(() => {
    if (fromFacility && toFacility) {
      const centerLat = (fromFacility.lat + toFacility.lat) / 2;
      const centerLng = (fromFacility.lng + toFacility.lng) / 2;
      const dist = simpleDistance(fromFacility.lat, fromFacility.lng, toFacility.lat, toFacility.lng);
      const zoom = dist < 300 ? 18 : dist < 800 ? 17 : dist < 2000 ? 16 : 15;
      return { mapCenter: [centerLat, centerLng] as [number, number], mapZoom: zoom };
    }
    if (fromFacility) {
      return { mapCenter: [fromFacility.lat, fromFacility.lng] as [number, number], mapZoom: 17 };
    }
    return { mapCenter: [39.9163, 116.3972] as [number, number], mapZoom: 17 };
  }, [fromFacility, toFacility]);
  // 连接到终点时触发脉冲动画
  const [showPulse, setShowPulse] = useState(false);
  const pulseTimerRef = useRef<number | null>(null);
  const triggerConnectedPulse = useCallback(() => {
    if (pulseTimerRef.current) {
      window.clearTimeout(pulseTimerRef.current);
    }
    setShowPulse(true);
    pulseTimerRef.current = window.setTimeout(() => {
      setShowPulse(false);
      pulseTimerRef.current = null;
    }, 2000);
  }, []);
  useEffect(() => () => {
    if (pulseTimerRef.current) {
      window.clearTimeout(pulseTimerRef.current);
    }
  }, []);

  // === 处理地图点击 ===
  const handleMapClick = useCallback((lat: number, lng: number) => {
    if (!isDrawing || !toFacility) return;

    // 检查点击位置是否在终点附近（吸附）
    const distToEnd = simpleDistance(lat, lng, toFacility.lat, toFacility.lng);
    if (distToEnd <= SNAP_THRESHOLD) {
      // 吸附到终点——道路连接完成
      setIsConnected(true);
      setIsDrawing(false);
      triggerConnectedPulse();
      return;
    }

    // Prevent adding a point too close to the start node.
    if (fromFacility) {
      const distToStart = simpleDistance(lat, lng, fromFacility.lat, fromFacility.lng);
      if (distToStart <= 20) return;
    }

    // 添加折点
    setWaypoints(prev => [...prev, { lat, lng }]);
  }, [isDrawing, toFacility, fromFacility, triggerConnectedPulse]);

  // 撤销后一个点
  const handleUndo = useCallback(() => {
    setWaypoints(prev => prev.slice(0, -1));
    // 如果已连接到终点，撤销会断开连接
    if (isConnected) {
      setIsConnected(false);
      setIsDrawing(true);
    }
  }, [isConnected]);

  // 清除已有折点
  const handleClearWaypoints = useCallback(() => {
    setWaypoints([]);
    setIsConnected(false);
    setIsDrawing(true);
  }, []);

  // 完整路径坐标序列：起点 + 折点 + 终点（仅已连接时包含终点）
  const fullPolyline = useMemo(() => {
    const points: Array<{ lat: number; lng: number }> = [];
    if (fromFacility) points.push({ lat: fromFacility.lat, lng: fromFacility.lng });
    points.push(...waypoints);
    if (isConnected && toFacility) {
      points.push({ lat: toFacility.lat, lng: toFacility.lng });
    }
    return points;
  }, [fromFacility, toFacility, waypoints, isConnected]);

  // 总距离
  const polylineDistance = useMemo(() => calcPolylineLength(fullPolyline), [fullPolyline]);

  // 地图折线坐标
  const polylinePositions: [number, number][] = useMemo(
    () => fullPolyline.map(p => [p.lat, p.lng] as [number, number]),
    [fullPolyline]
  );

  // 切换交通方式
  const toggleExtraTransport = (t: Exclude<RoadTransportType, 'walk'>) => {
    setExtraTransportTypes(prev =>
      prev.includes(t) ? prev.filter(x => x !== t) : [...prev, t]
    );
  };

  // 直线距离（信息提示用）
  const directDistance = useMemo(() => {
    if (!fromFacility || !toFacility) return 0;
    return simpleDistance(fromFacility.lat, fromFacility.lng, toFacility.lat, toFacility.lng);
  }, [fromFacility, toFacility]);

  // 最后一个点的位置（用于预览线）
  const lastPoint = useMemo(() => {
    if (waypoints.length > 0) return waypoints[waypoints.length - 1];
    return fromFacility ? { lat: fromFacility.lat, lng: fromFacility.lng } : undefined;
  }, [waypoints, fromFacility]);

  // === 提交 ===
  const handleSubmit = () => {
    if (!destId || !fromId || !toId) {
      alert('参数错：缺少目的地/起点/终点');
      return;
    }
    if (waypoints.length === 0 && !isConnected) {
      alert('请在地图上点击添加路径折点来定义道路走向');
      return;
    }
    if (!isConnected) {
      alert('道路尚未连接到终点B，请点击终点B附近完成连接');
      return;
    }
    const congestionValue = Number(congestionFactor);
    if (!Number.isFinite(congestionValue) || congestionValue <= 0 || congestionValue > 1) {
      alert('拥挤度请输入 (0, 1] 的数字');
      return;
    }

    const transportTypes: RoadTransportType[] = ['walk', ...extraTransportTypes];
    const name = roadName || `${fromFacility?.name || fromId} → ${toFacility?.name || toId}`;

    addRoad({
      destinationId: destId,
      name,
      fromFacilityId: fromId,
      toFacilityId: toId,
      distance: Math.round(polylineDistance),
      congestionFactor: congestionValue,
      transportTypes,
      isBidirectional,
      polyline: fullPolyline,
    });

    alert(`道路「${name}」已创建，长度：${Math.round(polylineDistance)}米`);
    navigate(`/admin/roads?dest=${destId}`);
  };

  // 取消
  const handleCancel = () => {
    navigate(`/admin/roads${destId ? `?dest=${destId}` : ''}`);
  };

  // === 参数缺失 ===
  if (!destId || !fromId || !toId) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-sky-50 via-white to-orange-50/30 flex items-center justify-center">
        <div className="glass rounded-2xl p-8 text-center max-w-md">
          <div className="w-16 h-16 rounded-2xl bg-red-100 flex items-center justify-center mx-auto mb-4">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2.5">
              <path d="M12 9v4M12 17h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
            </svg>
          </div>
          <h2 className="text-lg font-bold text-sky-900 mb-2">参数错</h2>
          <p className="text-sm text-sky-500 mb-4">缺少目的地/起点/终点参数，请从道路管理页面打开</p>
          <button
            onClick={() => navigate('/admin/roads')}
            className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-sky-500 to-sky-400 text-white text-sm font-semibold shadow-md hover:shadow-lg transition-all cursor-pointer"
          >
            返回道路管理
          </button>
        </div>
      </div>
    );
  }

  // === 状态指示 ===
  const statusConfig = isConnected
    ? { text: '已连接到终点', color: 'text-green-600', bg: 'bg-green-50', dot: 'bg-green-500' }
    : waypoints.length === 0
    ? { text: '点击地图从起点 A 开始添加路径点', color: 'text-sky-600', bg: 'bg-sky-50', dot: 'bg-sky-500' }
    : { text: `已添加 ${waypoints.length} 个点，点击终点 B 附近完成连接`, color: 'text-orange-600', bg: 'bg-orange-50', dot: 'bg-orange-500' };

  if (loading) {
    return (
      <div className="h-full flex items-center justify-center">
        <div className="w-8 h-8 border-3 border-primary-200 border-t-primary-500 rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      {/* === 顶部工具栏 === */}
      <div className="flex-shrink-0 glass border-b border-white/40 px-4 py-3 flex items-center gap-3 z-10">
        <button
          onClick={handleCancel}
          className="w-8 h-8 rounded-lg bg-white/60 flex items-center justify-center hover:bg-sky-100 transition-colors cursor-pointer"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" strokeWidth="2.5">
            <path d="M19 12H5M12 5l-7 7 7 7" />
          </svg>
        </button>

        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-full bg-green-500 flex items-center justify-center text-white text-[10px] font-bold">A</div>
          <span className="text-sm font-medium text-sky-900">{fromFacility?.name || fromId}</span>
        </div>

        <div className="flex items-center gap-1">
          {isConnected ? (
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5">
              <polyline points="20 6 9 17 4 12" />
            </svg>
          ) : (
            <div className="flex items-center">
              <div className="w-4 h-0.5 bg-gray-300" />
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2">
                <path d="M5 12h14M12 5l7 7-7 7" />
              </svg>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <div className={`w-6 h-6 rounded-full flex items-center justify-center text-white text-[10px] font-bold transition-all ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}>
            B
          </div>
          <span className="text-sm font-medium text-sky-900">{toFacility?.name || toId}</span>
        </div>

        <div className="flex-1" />

        {/* 统计 */}
        <div className="flex items-center gap-3 text-xs">
          {waypoints.length > 0 && (
            <span className="text-sky-400">{waypoints.length} 个点</span>
          )}
          {fullPolyline.length > 1 && (
            <span className="text-sky-900 font-semibold">路径 {Math.round(polylineDistance)}米</span>
          )}
          <span className="text-sky-400">直线 {Math.round(directDistance)}米</span>
        </div>
      </div>

      {/* === 地图区域 === */}
      <div className="flex-1 relative">
        <MapContainer
          center={mapCenter}
          zoom={mapZoom}
          className="w-full h-full"
          zoomControl={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}"
            subdomains="1234"
          />
          <MapFlyTo center={mapCenter} zoom={mapZoom} />
          <MapClickHandler onMapClick={handleMapClick} isDrawing={isDrawing} />

          {/* 起点 A */}
          {fromFacility && (
            <Marker position={toGcj02Array(fromFacility.lat, fromFacility.lng)} icon={startIcon}>
              <Popup>
                <div className="text-sm font-bold text-green-700">{fromFacility.name}</div>
                <div className="text-xs text-gray-500">起点</div>
              </Popup>
            </Marker>
          )}

          {/* 终点 B ——脉冲高亮提示连接 */}
          {toFacility && (
            <Marker position={toGcj02Array(toFacility.lat, toFacility.lng)} icon={endIcon}>
              <Popup>
                <div className="text-sm font-bold text-red-700">{toFacility.name}</div>
                <div className="text-xs text-gray-500">{isConnected ? '已连接' : '终点 B - 点击附近完成连接'}</div>
              </Popup>
            </Marker>
          )}

          {/* 终点吸附范围圈（绘制末期接近时显示） */}
          {toFacility && isDrawing && !isConnected && (
            <CircleComponent center={toGcj02Array(toFacility.lat, toFacility.lng)} radius={SNAP_THRESHOLD} />
          )}

          {/* 折点标 */}
          {waypoints.map((wp, idx) => (
            <Marker key={idx} position={toGcj02Array(wp.lat, wp.lng)} icon={waypointIcon} />
          ))}

          {/* 已绘制的路径线（仅实际点击折点之间的线） */}
          {polylinePositions.length > 1 && (
            <Polyline
              positions={polylinePositions}
              color="#0ea5e9"
              weight={5}
              opacity={0.9}
              lineCap="round"
              lineJoin="round"
            />
          )}

          {/* 鼠标预虚线 */}
          <PreviewLine
            from={lastPoint}
            isDrawing={isDrawing}
            isConnected={isConnected}
          />

          {/* 终点到鼠标的引虚线（提示靠近终点） */}
          {toFacility && isDrawing && !isConnected && lastPoint && (
            <GuideLineToEnd lastPoint={lastPoint} endPoint={{ lat: toFacility.lat, lng: toFacility.lng }} />
          )}

          {/* 该目的地其他已有道路（灰色半透明背景） */}
          {destId && adminRoads
            .filter(r => r.destinationId === destId && r.id !== searchParams.get('edit'))
            .map(road => {
              const from = adminFacilities.find(f => f.id === road.fromFacilityId);
              const to = adminFacilities.find(f => f.id === road.toFacilityId);
              if (!from || !to) return null;
              const positions: [number, number][] = road.polyline && road.polyline.length > 0
                ? road.polyline.map(p => [p.lat, p.lng] as [number, number])
                : [[from.lat, from.lng], [to.lat, to.lng]];
              return (
                <Polyline
                  key={road.id}
                  positions={positions}
                  color="#cbd5e1"
                  weight={3}
                  opacity={0.4}
                  dashArray="6,4"
                />
              );
            })}
        </MapContainer>

        {/* 地图上的操作按钮 */}
        <div className="absolute top-4 right-4 flex flex-col gap-2 z-[400]">
          {/* 绘制/暂停 */}
          {isConnected ? (
            <div className={`px-4 py-2 rounded-xl text-sm font-medium shadow-lg flex items-center gap-2 bg-green-500 text-white`}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              已连接终点            </div>
          ) : (
            <button
              onClick={() => setIsDrawing(!isDrawing)}
              className={`px-4 py-2 rounded-xl text-sm font-medium shadow-lg transition-all cursor-pointer flex items-center gap-2 ${
                isDrawing
                  ? 'bg-sky-500 text-white shadow-sky-200'
                  : 'glass text-sky-700 hover:bg-sky-50'
              }`}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M12 19l7-7 3 3-7 7-3-3z" />
                <path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z" />
                <path d="M2 2l7.586 7.586" />
                <circle cx="11" cy="11" r="2" />
              </svg>
              {isDrawing ? '绘制中...' : '暂停绘制'}
            </button>
          )}

          {/* 撤销 */}
          <button
            onClick={handleUndo}
            className="px-4 py-2 rounded-xl glass text-sm font-medium text-sky-700 shadow-lg hover:bg-sky-50 transition-all cursor-pointer flex items-center gap-2"
            disabled={waypoints.length === 0 && !isConnected}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 7v6h6" />
              <path d="M21 17a9 9 0 00-9-9 9 9 0 00-6.69 3L3 13" />
            </svg>
            撤销
          </button>

          {/* 清除 */}
          <button
            onClick={handleClearWaypoints}
            className="px-4 py-2 rounded-xl glass text-sm font-medium text-red-600 shadow-lg hover:bg-red-50 transition-all cursor-pointer flex items-center gap-2"
            disabled={waypoints.length === 0 && !isConnected}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M3 6h18M19 6v14a2 2 0 01-2 2H7a2 2 0 01-2-2V6m3 0V4a2 2 0 012-2h4a2 2 0 012 2v2" />
            </svg>
            全部清除
          </button>
        </div>

        {/* 绘制提示栏 */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[400]">
          <div className={`rounded-2xl px-5 py-2.5 shadow-xl flex items-center gap-2 transition-all ${statusConfig.bg}`}>
            <div className={`w-2 h-2 rounded-full ${statusConfig.dot} ${!isConnected && isDrawing ? 'animate-pulse' : ''}`} />
            <span className={`text-sm font-medium ${statusConfig.color}`}>{statusConfig.text}</span>
          </div>
        </div>

        {/* 连接成功动画 */}
        {showPulse && (
          <div className="absolute bottom-32 left-1/2 -translate-x-1/2 z-[400] animate-bounce">
            <div className="bg-green-500 text-white px-6 py-2.5 rounded-2xl shadow-lg text-sm font-semibold flex items-center gap-2">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <polyline points="20 6 9 17 4 12" />
              </svg>
              道路已连接到终点，配置属性后提交
            </div>
          </div>
        )}
      </div>

      {/* === 底部配置面板 === */}
      <div className="flex-shrink-0 glass border-t border-white/40 px-6 py-4 z-10">
        <div className="max-w-4xl mx-auto">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
            {/* 道路名称 */}
            <div>
              <label className="block text-xs font-semibold text-sky-700 mb-1">道路名称（选填）</label>
              <input
                value={roadName}
                onChange={e => setRoadName(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none focus:ring-2 focus:ring-sky-500/20"
                placeholder="如：午门—太和大道"
              />
            </div>

            {/* 交通方式 */}
            <div>
              <label className="block text-xs font-semibold text-sky-700 mb-1">附加交通方式（步行默认支持）</label>
              <div className="flex flex-wrap gap-1.5">
                {EXTRA_TRANSPORT_OPTIONS.map(opt => (
                  <button
                    key={opt.value}
                    onClick={() => toggleExtraTransport(opt.value)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer border ${
                      extraTransportTypes.includes(opt.value)
                        ? 'bg-sky-500 text-white border-sky-500'
                        : 'bg-white/60 text-sky-600 border-sky-100 hover:bg-sky-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-sky-700 mb-1">拥挤度 (0, 1]</label>
              <input
                type="number"
                min={0.001}
                max={1}
                step={0.01}
                value={congestionFactor}
                onChange={e => setCongestionFactor(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-white/80 border border-sky-200/60 text-sm outline-none focus:ring-2 focus:ring-sky-500/20"
              />
            </div>

            {/* 双向通行 */}
            <div className="flex items-end">
              <label className="flex items-center gap-2 cursor-pointer select-none pb-2">
                <div
                  className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-colors ${
                    isBidirectional ? 'bg-sky-500 border-sky-500' : 'bg-white border-sky-200'
                  }`}
                  onClick={() => setIsBidirectional(!isBidirectional)}
                >
                  {isBidirectional && (
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </div>
                <span className="text-sm text-sky-800">双向通行</span>
              </label>
            </div>

            {/* 操作按钮 */}
            <div className="flex gap-2">
              <button
                onClick={handleCancel}
                className="flex-1 px-4 py-2.5 rounded-xl glass text-sm font-medium text-sky-700 hover:bg-sky-50 transition-all cursor-pointer border border-sky-200"
              >
                取消
              </button>
              <button
                onClick={handleSubmit}
                disabled={!isConnected}
                className={`flex-1 px-4 py-2.5 rounded-xl text-sm font-semibold shadow-md transition-all cursor-pointer ${
                  isConnected
                    ? 'bg-gradient-to-r from-green-500 to-green-400 text-white hover:shadow-lg'
                    : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                }`}
              >
                {isConnected ? `创建道路 (${Math.round(polylineDistance)}米)` : '尚未连接'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// === 终点吸附范围 ===
function CircleComponent({ center, radius }: { center: [number, number]; radius: number }) {
  const map = useMap();
  const circleRef = useRef<L.Circle | null>(null);

  useEffect(() => {
    if (!map) return;
    if (circleRef.current) {
      map.removeLayer(circleRef.current);
    }
    const circle = L.circle(center, {
      radius,
      color: '#ef4444',
      fillColor: '#ef4444',
      fillOpacity: 0.08,
      weight: 1.5,
      dashArray: '4,4',
    }).addTo(map);
    circleRef.current = circle;
    return () => {
      if (circleRef.current) {
        map.removeLayer(circleRef.current);
      }
    };
  }, [map, center, radius]);

  return null;
}

// === 终点引导虚线（从最后一个点到终点） ===
function GuideLineToEnd({ lastPoint, endPoint }: {
  lastPoint: { lat: number; lng: number };
  endPoint: { lat: number; lng: number };
}) {
  const positions: [number, number][] = [
    [lastPoint.lat, lastPoint.lng],
    [endPoint.lat, endPoint.lng],
  ];
  return (
    <Polyline
      positions={positions}
      color="#ef4444"
      weight={2}
      opacity={0.35}
      dashArray="4,8"
    />
  );
}
