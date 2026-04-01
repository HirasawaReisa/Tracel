import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, Polyline, useMap } from 'react-leaflet';
import L from 'leaflet';
import { DESTINATIONS } from '../data/mockData';
import { useNavigationStore, useSidePanelStore, useAdminStore } from '@/store';
import { planRoute, getGraphForDestination, getGatesForDestination, buildDetailedPolyline, isFarNavigation, planFarNavigation } from '../services/routeService';
import type { FarNavigationResult } from '../services/routeService';
import { estimateTransportTime, simpleDistance } from '../utils/algorithms';
import CameraButton from '../components/common/CameraButton';
import type { TransportType } from '../utils/algorithms';
import { tipGenerator } from '../utils/tips';
import type { Tip, TipContext } from '../utils/tips';
import { riskControlSystem, CrowdLevel } from '../utils/riskControl';

// 修复 Leaflet 默认图标问题
delete (L.Icon.Default.prototype as any)._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon-2x.png',
  iconUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-icon.png',
  shadowUrl: 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/images/marker-shadow.png',
});

// 自定义图标
const createIcon = (color: string, size: number = 32) => L.divIcon({
  html: `<div style="
    width:${size}px; height:${size}px; border-radius:50% 50% 50% 0;
    background:${color}; border:3px solid white;
    box-shadow:0 2px 8px rgba(0,0,0,0.25);
    transform:rotate(-45deg);
  "></div>`,
  className: '',
  iconSize: [size, size],
  iconAnchor: [size/2, size],
  popupAnchor: [0, -size],
});

const destIcon = createIcon('#0ea5e9');
const userIcon = createIcon('#f97316', 24);
const facilityIcon = createIcon('#8b5cf6', 20);
const startIcon = createIcon('#22c55e', 28);
const endIcon = createIcon('#ef4444', 28);

// 地图自动定位组件
const MapFlyTo: React.FC<{ center: [number, number]; zoom: number }> = ({ center, zoom }) => {
  const map = useMap();
  useEffect(() => {
    map.flyTo(center, zoom, { duration: 1.2 });
  }, [center[0], center[1], zoom]);
  return null;
};

const MapPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const destId = searchParams.get('dest');
  const { currentDestination, setCurrentDestination, userLocation, setUserLocation, isNavigating, stopNavigation } = useNavigationStore();
  const { pushMessage } = useSidePanelStore();

  // ===== 搜索 & 导航面板状态 =====
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [navTarget, setNavTarget] = useState<{ id: string; name: string } | null>(null);

  // ===== 地图状态 =====
  const [mapCenter, setMapCenter] = useState<[number, number]>([39.9163, 116.3972]);
  const [mapZoom, setMapZoom] = useState(13);
  const [routePolyline, setRoutePolyline] = useState<[number, number][]>([]);
  const [selectedFacility, setSelectedFacility] = useState<string | null>(null);
  const [routeInfo, setRouteInfo] = useState<{ time: number; distance: number } | null>(null);
  const [transportType, setTransportType] = useState<TransportType>('walk');
  const [farNavResult, setFarNavResult] = useState<FarNavigationResult | null>(null);

  // ===== 设施间导航状态 =====
  const [isFacilityNavMode, setIsFacilityNavMode] = useState(false);
  const [facilityNavStart, setFacilityNavStart] = useState<string | null>(null);
  const [facilityNavEnd, setFacilityNavEnd] = useState<string | null>(null);
  const [facilityNavPolyline, setFacilityNavPolyline] = useState<[number, number][]>([]);
  const [facilityNavInfo, setFacilityNavInfo] = useState<{ time: number; distance: number; startName: string; endName: string } | null>(null);

  // ===== 小贴士状态 =====
  const [activeTips, setActiveTips] = useState<Tip[]>([]);
  const [showTips, setShowTips] = useState(true);
  const [tipsPos, setTipsPos] = useState({ x: 16, y: 200 });
  const [isDraggingTips, setIsDraggingTips] = useState(false);
  const dragStartRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const { adminFacilities, adminRoads } = useAdminStore();

  const facilities = currentDestination
    ? adminFacilities.filter(f => f.destinationId === currentDestination.id)
    : [];

  // 初始化目的地
  useEffect(() => {
    if (destId) {
      const dest = DESTINATIONS.find(d => d.id === destId);
      if (dest) {
        setCurrentDestination(dest);
        setMapCenter([dest.location.lat, dest.location.lng]);
        setMapZoom(16);
      }
    }
  }, [destId]);

  // 外部触发导航时自动显示卡片（从目的地详情页等跳转过来）
  useEffect(() => {
    if (isNavigating && currentDestination && !navTarget) {
      setNavTarget({ id: `dest-${currentDestination.id}`, name: currentDestination.name });
      stopNavigation();
    }
  }, [isNavigating, currentDestination]);

  // 模拟用户位置
  useEffect(() => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          setUserLocation({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        },
        () => {
          // 定位失败时使用默认模拟位置（故宫附近）
          setUserLocation({ lat: 39.9163, lng: 116.3972 });
        }
      );
    } else {
      // 浏览器不支持 geolocation
      setUserLocation({ lat: 39.9163, lng: 116.3972 });
    }
  }, []);

  // 模拟实时风控数据更新和小贴士生成
  useEffect(() => {
    if (!currentDestination) return;

    const interval = setInterval(() => {
      riskControlSystem.simulateRealTimeData();
      generateTips();
    }, 30000);

    generateTips();
    return () => clearInterval(interval);
  }, [currentDestination, userLocation]);

  // 生成智能小贴士
  const generateTips = () => {
    if (!currentDestination) return;

    const selectedFacilityData = selectedFacility
      ? facilities.find(f => f.id === selectedFacility)
      : undefined;

    const context: TipContext = {
      user: { id: 'user-1', behaviors: [], interests: [] },
      currentLocation: userLocation,
      currentDestination,
      currentFacility: selectedFacilityData,
      time: new Date(),
      weather: { temperature: 25, condition: Math.random() > 0.7 ? 'rainy' : 'sunny' },
      crowdLevel: {
        destinationId: currentDestination.id,
        level: riskControlSystem.getCurrentCrowdLevel(currentDestination.id),
      },
    };

    const tips = tipGenerator.generateTips(context);
    setActiveTips(tips);
  };

  // 使用Dijkstra/A*规划路径
  const handleNavigateTo = (facilityId: string, name: string) => {
    // 先设置导航目标，确保卡片能立即显示
    setNavTarget({ id: facilityId, name });

    if (!currentDestination || !userLocation) {
      // 无目的地或位置时只显示卡片，不规划路线
      return;
    }

    const farCheck = isFarNavigation(
      userLocation.lat, userLocation.lng,
      currentDestination, adminFacilities
    );

    if (farCheck.far && farCheck.gate) {
      const farResult = planFarNavigation(
        userLocation.lat, userLocation.lng,
        currentDestination, facilityId,
        adminFacilities, adminRoads
      );

      if (farResult) {
        setFarNavResult(farResult);
        setRoutePolyline(farResult.polyline.map(p => [p.lat, p.lng] as [number, number]));
        setRouteInfo({
          time: farResult.externalTime + farResult.internalTime,
          distance: farResult.externalDistance + farResult.internalDistance,
        });

        const extKm = (farResult.externalDistance / 1000).toFixed(1);
        const extMinutes = Math.round(farResult.externalTime / 60);
        const intMinutes = Math.round(farResult.internalTime / 60);

        if (farResult.hasInternalRoute) {
          pushMessage({
            type: 'non-clickable', title: '远距离导航已规划',
            content: `目的地「${currentDestination.name}」，外部路程约${extKm}km（约${extMinutes}分钟），建议使用第三方导航前往「${farResult.gateName}」→ 入园后${intMinutes}分钟到达「${name}」`,
            source: 'navigation', recommendScore: 0.9,
          });
        } else {
          pushMessage({
            type: 'non-clickable', title: '远距离导航已规划',
            content: `目的地「${currentDestination.name}」，外部路程约${extKm}km（约${extMinutes}分钟），请导航至「${farResult.gateName}」入园`,
            source: 'navigation', recommendScore: 0.9,
          });
        }
      } else {
        pushMessage({
          type: 'non-clickable', title: '导航失败',
          content: `「${currentDestination.name}」暂无大门信息，无法规划远距离路线。`,
          source: 'navigation', recommendScore: 0.1,
        });
      }
      return;
    }

    // 近距离导航
    setFarNavResult(null);

    const graph = getGraphForDestination(currentDestination.id, adminFacilities, adminRoads);
    const gates = getGatesForDestination(currentDestination.id, adminFacilities);

    let startNodeId: string;
    let startCoords: [number, number];

    const nearGate = gates
      .map(gate => ({ gate, dist: simpleDistance(userLocation.lat, userLocation.lng, gate.lat, gate.lng) }))
      .filter(g => g.dist <= 300)
      .sort((a, b) => a.dist - b.dist)[0];

    if (nearGate) {
      startNodeId = nearGate.gate.id;
      startCoords = [nearGate.gate.lat, nearGate.gate.lng];
    } else {
      graph.addNode({ id: 'user-virtual', name: '我的位置', lat: userLocation.lat, lng: userLocation.lng });
      const allNodes = graph.getAllNodes().filter(n => n.id !== 'user-virtual');
      const nodeDists = allNodes
        .map(node => ({ node, dist: simpleDistance(userLocation.lat, userLocation.lng, node.lat, node.lng) }))
        .sort((a, b) => a.dist - b.dist);
      for (const { node, dist } of nodeDists.slice(0, 3)) {
        const time = estimateTransportTime(dist, transportType);
        graph.addEdge({ from: 'user-virtual', to: node.id, distance: dist, time, transportType });
      }
      startNodeId = 'user-virtual';
      startCoords = [userLocation.lat, userLocation.lng];
    }

    const result = planRoute(currentDestination.id, startNodeId, facilityId, adminFacilities, adminRoads, true);

    if (result) {
      const detailedPolyline = buildDetailedPolyline(result, adminRoads, adminFacilities);
      const coords: [number, number][] = nearGate
        ? detailedPolyline.map(p => [p.lat, p.lng] as [number, number])
        : [[userLocation.lat, userLocation.lng], ...detailedPolyline.map(p => [p.lat, p.lng] as [number, number])];
      setRoutePolyline(coords);
      setRouteInfo({ time: result.totalTime, distance: result.totalDistance });

      const TRANSPORT_LABELS: Record<string, string> = { walk: '步行', bicycle: '自行车', shuttle: '电瓶车', car: '汽车', bus: '公交车' };
      const transportLabel = TRANSPORT_LABELS[transportType] || transportType;
      const gateHint = nearGate ? `（从「${nearGate.gate.name}」出发）` : '';
      pushMessage({
        type: 'non-clickable', title: '路线已规划',
        content: `已规划到「${name}」的路线${gateHint}，${transportLabel}约${Math.round(result.totalTime / 60)}分钟，距离${Math.round(result.totalDistance)}米`,
        source: 'navigation', recommendScore: 0.9,
      });
    } else {
      const targetInGraph = graph.getNode(facilityId);
      if (!targetInGraph) {
        pushMessage({
          type: 'non-clickable', title: '无法到达',
          content: `「${name}」暂无可用道路连接，无法导航。请联系管理员在后台添加道路。`,
          source: 'navigation', recommendScore: 0.1,
        });
      } else {
        pushMessage({
          type: 'non-clickable', title: '规划失败',
          content: '无法规划路线，可能由于道路不连通。请尝试选择其他设施。',
          source: 'navigation', recommendScore: 0.3,
        });
      }
    }
  };

  const FACILITY_CATEGORY_LABELS: Record<string, string> = {
    restroom: '卫生间', supermarket: '超市', restaurant: '餐厅', parking: '停车场',
    firstaid: '急救站', scenic_spot: '景点', building: '建筑', other: '其他',
  };
  const FACILITY_CATEGORY_ICONS: Record<string, string> = {
    restroom: 'M12 5C9.24 5 7 7.24 7 10c0 3.75 5 9 5 9s5-5.25 5-9c0-2.76-2.24-5-5-5zm0 7.5a2.5 2.5 0 110-5 2.5 2.5 0 010 5z',
    supermarket: 'M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2 4h12m-5-4v4m-2-4v4m4-4v4',
    restaurant: 'M3 2v7c0 1.1.9 2 2 2h4a2 2 0 002-2V2M7 2v20M21 15V2v0a5 5 0 00-5 5v6c0 1.1.9 2 2 2h3zm0 0v7',
    parking: 'M5 17h2m10 0h2M3 9l1.5 4h15L21 9M3 9h18M3 9L4 5h16l1 4',
    firstaid: 'M4.5 12.75l6 6 9-13.5',
    scenic_spot: 'M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5',
    building: 'M3 21h18M3 7v14M21 7v14M6 11h0M10 11h0M14 11h0M18 11h0M6 15h0M10 15h0M14 15h0M18 15h0',
    other: 'M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10zm1-15h-2v4H7v2h4v4h2v-4h4v-2h-4V7z',
  };

  // 点击设施
  const handleFacilityClick = (facilityId: string) => {
    const fac = facilities.find(f => f.id === facilityId);
    if (!fac) return;

    // 设施间导航模式
    if (isFacilityNavMode) {
      if (!facilityNavStart || (facilityNavStart && facilityNavEnd)) {
        setFacilityNavStart(facilityId);
        setFacilityNavEnd(null);
        setFacilityNavPolyline([]);
        setFacilityNavInfo(null);
        setSelectedFacility(facilityId);
        setMapCenter([fac.lat, fac.lng]);
        setMapZoom(18);
      } else if (facilityId === facilityNavStart) {
        return;
      } else {
        setFacilityNavEnd(facilityId);
        setSelectedFacility(facilityId);
        setMapCenter([fac.lat, fac.lng]);
        setMapZoom(18);

        const startFac = facilities.find(f => f.id === facilityNavStart);
        const result = planRoute(currentDestination!.id, facilityNavStart, facilityId, adminFacilities, adminRoads, true);

        if (result && startFac) {
          const detailed = buildDetailedPolyline(result, adminRoads, adminFacilities);
          setFacilityNavPolyline(detailed.map(p => [p.lat, p.lng] as [number, number]));
          setFacilityNavInfo({
            time: result.totalTime, distance: result.totalDistance,
            startName: startFac.name, endName: fac.name,
          });

          const TRANSPORT_LABELS: Record<string, string> = { walk: '步行', bicycle: '自行车', shuttle: '电瓶车', car: '汽车', bus: '公交车' };
          pushMessage({
            type: 'non-clickable', title: '设施间路线已规划',
            content: `「${startFac.name}」→「${fac.name}」，${TRANSPORT_LABELS[transportType] || transportType}约${Math.round(result.totalTime / 60)}分钟，距离${Math.round(result.totalDistance)}米`,
            source: 'navigation', recommendScore: 0.9,
          });
        } else {
          pushMessage({
            type: 'non-clickable', title: '规划失败',
            content: '无法规划这两点之间的路线，请确认道路已连通。',
            source: 'navigation', recommendScore: 0.3,
          });
        }
      }
      return;
    }

    // 正常导航模式
    setSelectedFacility(facilityId);
    setMapCenter([fac.lat, fac.lng]);
    setMapZoom(18);
    handleNavigateTo(facilityId, fac.name);
    setSearchQuery('');
    setSearchFocused(false);
  };

  // 退出设施间导航模式
  const exitFacilityNavMode = () => {
    setIsFacilityNavMode(false);
    setFacilityNavStart(null);
    setFacilityNavEnd(null);
    setFacilityNavPolyline([]);
    setFacilityNavInfo(null);
  };

  // 清除导航
  const clearNavigation = () => {
    setNavTarget(null);
    setRoutePolyline([]);
    setRouteInfo(null);
    setFarNavResult(null);
    setSelectedFacility(null);
    exitFacilityNavMode();
    setCurrentDestination(null);
    setMapCenter([39.9163, 116.3972]);
    setMapZoom(13);
    setSearchQuery('');
    searchInputRef.current?.focus();
  };

  // 搜索过滤（搜索设施 + 搜索全局目的地）
  const filteredFacilities = searchQuery
    ? facilities.filter(f => f.name.toLowerCase().includes(searchQuery.toLowerCase()))
    : [];

  const filteredDestinations = searchQuery
    ? DESTINATIONS.filter(d => d.name.toLowerCase().includes(searchQuery.toLowerCase()) && d.id !== currentDestination?.id)
    : [];

  // 处理小贴士操作
  const handleTipAction = (tip: Tip) => {
    if (tip.action?.type === 'navigate' && tip.facilityId) {
      handleFacilityClick(tip.facilityId);
    } else if (tip.action?.type === 'view') {
      pushMessage({ type: 'non-clickable', title: '查看详情', content: tip.action.text, source: 'tip', recommendScore: 0.8 });
    }
  };

  // 小贴士拖拽
  const handleTipsDragStart = (e: React.MouseEvent) => {
    setIsDraggingTips(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, px: tipsPos.x, py: tipsPos.y };
    e.preventDefault();
  };

  useEffect(() => {
    if (!isDraggingTips) return;
    const handleMove = (e: MouseEvent) => {
      if (!dragStartRef.current) return;
      const dx = e.clientX - dragStartRef.current.x;
      const dy = e.clientY - dragStartRef.current.y;
      // right 定位，水平方向取反
      setTipsPos({ x: dragStartRef.current.px - dx, y: dragStartRef.current.py + dy });
    };
    const handleUp = () => { setIsDraggingTips(false); dragStartRef.current = null; };
    window.addEventListener('mousemove', handleMove);
    window.addEventListener('mouseup', handleUp);
    return () => { window.removeEventListener('mousemove', handleMove); window.removeEventListener('mouseup', handleUp); };
  }, [isDraggingTips]);

  // 点击地图空白关闭搜索下拉
  const handleMapClickOutside = () => {
    setSearchFocused(false);
  };

  // 有导航目标时面板内容
  const hasNav = navTarget !== null || isFacilityNavMode; // 保留用于地图点击判断

  return (
    <div className="h-full relative overflow-hidden">
      {/* 全屏地图 */}
      <div className="absolute inset-0" onClick={handleMapClickOutside}>
        <MapContainer
          center={mapCenter}
          zoom={mapZoom}
          className="w-full h-full"
          zoomControl={false}
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://gaode.com">高德地图</a>'
            url="https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}"
            subdomains="1234"
          />
          <MapFlyTo center={mapCenter} zoom={mapZoom} />

          {/* 目的地标记 */}
          {currentDestination && (
            <Marker position={[currentDestination.location.lat, currentDestination.location.lng]} icon={destIcon}>
              <Popup>
                <div className="text-sm font-medium">{currentDestination.name}</div>
                <div className="text-xs text-gray-500">{currentDestination.type === 'scenic' ? '景区' : '校园'}</div>
              </Popup>
            </Marker>
          )}

          {/* 用户位置 */}
          {userLocation && (
            <Marker position={[userLocation.lat, userLocation.lng]} icon={userIcon}>
              <Popup><div className="text-sm font-medium">我的位置</div></Popup>
            </Marker>
          )}

          {/* 设施标记 */}
          {facilities.map(fac => (
            <Marker
              key={fac.id}
              position={[fac.lat, fac.lng]}
              icon={facilityIcon}
              eventHandlers={{
                click: () => {
                  handleFacilityClick(fac.id);
                  setSearchFocused(false);
                },
              }}
            >
              <Popup>
                <div className="glass rounded-xl p-3 min-w-[140px] -m-1">
                  <div className="text-sm font-bold text-sky-900 mb-1">{fac.name}</div>
                  <div className="inline-block px-2 py-0.5 rounded-md bg-gradient-to-r from-violet-400 to-violet-500 text-white text-[11px] font-medium">
                    {FACILITY_CATEGORY_LABELS[fac.category] || fac.category}
                  </div>
                  {fac.hotScore !== undefined && (
                    <div className="text-[11px] text-orange-500 mt-1.5 flex items-center gap-1">
                      <svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>
                      热度 {fac.hotScore}
                    </div>
                  )}
                  {fac.isOpen !== undefined && (
                    <div className={`text-[11px] mt-1 ${fac.isOpen ? 'text-green-600' : 'text-red-500'}`}>
                      {fac.isOpen ? '营业中' : '已关闭'}
                    </div>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleFacilityClick(fac.id);
                      setSearchFocused(false);
                    }}
                    className="mt-2 w-full py-1.5 rounded-lg bg-sky-500 text-white text-xs font-medium hover:bg-sky-600 transition-colors cursor-pointer"
                  >
                    导航到此
                  </button>
                </div>
              </Popup>
            </Marker>
          ))}

          {/* 道路网络（静态背景线） */}
          {currentDestination && adminRoads
            .filter(r => r.destinationId === currentDestination.id)
            .map(road => {
              const from = facilities.find(f => f.id === road.fromFacilityId);
              const to = facilities.find(f => f.id === road.toFacilityId);
              if (!from || !to) return null;
              const positions: [number, number][] = road.polyline && road.polyline.length > 0
                ? road.polyline.map(p => [p.lat, p.lng] as [number, number])
                : [[from.lat, from.lng], [to.lat, to.lng]];
              return (
                <Polyline key={road.id} positions={positions}
                  color={road.isBidirectional ? '#94a3b8' : '#f97316'}
                  weight={2.5} opacity={0.4} dashArray={road.isBidirectional ? '' : '6,4'} />
              );
            })}

          {/* 路径线 */}
          {routePolyline.length > 1 && !farNavResult && (
            <Polyline positions={routePolyline} color="#0ea5e9" weight={4} opacity={0.8} dashArray="8,4" />
          )}
          {/* 远距离导航 - 外部路径 */}
          {farNavResult && farNavResult.externalLine.length > 1 && (
            <Polyline positions={farNavResult.externalLine.map(p => [p.lat, p.lng] as [number, number])}
              color="#3b82f6" weight={5} opacity={0.6} dashArray="12,8" />
          )}
          {/* 远距离导航 - 内部路径 */}
          {farNavResult && farNavResult.hasInternalRoute && farNavResult.internalLine.length > 1 && (
            <Polyline positions={farNavResult.internalLine.map(p => [p.lat, p.lng] as [number, number])}
              color="#22c55e" weight={4} opacity={0.8} dashArray="8,4" />
          )}
          {/* 远距离导航 - 大门标记 */}
          {farNavResult && farNavResult.gate && (
            <Marker
              position={[farNavResult.externalLine[farNavResult.externalLine.length - 1].lat, farNavResult.externalLine[farNavResult.externalLine.length - 1].lng]}
              icon={L.divIcon({
                html: `<div style="width:28px;height:28px;border-radius:50%;background:#f97316;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:bold;color:white;">G</div>`,
                className: '', iconSize: [28, 28], iconAnchor: [14, 14],
              })}
            >
              <Popup>
                <div className="text-center">
                  <div className="font-bold text-sm">{farNavResult.gateName}</div>
                  <div className="text-xs text-gray-500 mt-1">请从此大门进入</div>
                </div>
              </Popup>
            </Marker>
          )}
          {/* 设施间导航 - 路线 */}
          {facilityNavPolyline.length > 1 && (
            <Polyline positions={facilityNavPolyline} color="#22c55e" weight={5} opacity={0.85} />
          )}
          {/* 设施间导航 - 起点标记 */}
          {isFacilityNavMode && facilityNavStart && (() => {
            const sf = facilities.find(f => f.id === facilityNavStart);
            return sf ? (
              <Marker position={[sf.lat, sf.lng]} icon={startIcon}>
                <Popup>
                  <div className="text-center">
                    <div className="inline-block px-2 py-0.5 rounded bg-green-500 text-white text-xs font-bold mb-1">起点 A</div>
                    <div className="text-sm font-bold text-sky-900">{sf.name}</div>
                  </div>
                </Popup>
              </Marker>
            ) : null;
          })()}
          {/* 设施间导航 - 终点标记 */}
          {isFacilityNavMode && facilityNavEnd && (() => {
            const ef = facilities.find(f => f.id === facilityNavEnd);
            return ef ? (
              <Marker position={[ef.lat, ef.lng]} icon={endIcon}>
                <Popup>
                  <div className="text-center">
                    <div className="inline-block px-2 py-0.5 rounded bg-red-500 text-white text-xs font-bold mb-1">终点 B</div>
                    <div className="text-sm font-bold text-sky-900">{ef.name}</div>
                  </div>
                </Popup>
              </Marker>
            ) : null;
          })()}
        </MapContainer>
      </div>

      {/* ===== 左上角搜索/导航面板 ===== */}
      <div className="absolute top-4 left-4 z-[30] w-[400px]" onClick={e => e.stopPropagation()}>
        {/* === 搜索模式（无导航目标） === */}
        {!navTarget && !isFacilityNavMode && (
          <div className="relative">
            {/* 搜索输入框 */}
            <div className="bg-white rounded-2xl shadow-lg border border-gray-200/80 px-5 py-4 flex items-center gap-3">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2">
                <circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>
              </svg>
              <input
                ref={searchInputRef}
                type="text"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                onFocus={() => setSearchFocused(true)}
                placeholder="搜索景点、设施..."
                className="flex-1 bg-transparent text-base text-primary-900 placeholder-text-muted outline-none"
              />
              {searchQuery && (
                <button onClick={() => setSearchQuery('')} className="text-text-muted hover:text-primary-500 cursor-pointer">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                </button>
              )}
            </div>

            {/* 搜索下拉结果 */}
            {searchFocused && searchQuery && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-xl border border-gray-200/80 overflow-hidden max-h-[50vh] overflow-y-auto">
                {/* 设施搜索结果 */}
                {filteredFacilities.length > 0 && (
                  <div>
                    <div className="px-4 pt-3 pb-1.5 text-[10px] font-semibold text-text-muted uppercase tracking-wider">
                      景区设施 ({filteredFacilities.length})
                    </div>
                    {filteredFacilities.map(fac => (
                      <button
                        key={fac.id}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 hover:bg-primary-50 transition-colors cursor-pointer text-left"
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          // 直接设置导航目标，确保卡片立即显示
                          setNavTarget({ id: fac.id, name: fac.name });
                          setSelectedFacility(fac.id);
                          setMapCenter([fac.lat, fac.lng]);
                          setMapZoom(18);
                          setSearchQuery('');
                          setSearchFocused(false);
                          // 异步执行路径规划（不阻塞 UI 更新）
                          setTimeout(() => handleNavigateTo(fac.id, fac.name), 0);
                        }}
                      >
                        <div className="w-8 h-8 rounded-xl bg-violet-100 flex items-center justify-center flex-shrink-0">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#8b5cf6" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                            <path d={FACILITY_CATEGORY_ICONS[fac.category] || FACILITY_CATEGORY_ICONS.other} />
                          </svg>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-primary-900 truncate">{fac.name}</div>
                          <div className="text-[10px] text-text-muted">{FACILITY_CATEGORY_LABELS[fac.category] || fac.category}</div>
                        </div>
                        {fac.hotScore && <span className="text-[10px] text-orange-500">🔥 {fac.hotScore}</span>}
                      </button>
                    ))}
                  </div>
                )}

                {/* 目的地搜索结果 */}
                {filteredDestinations.length > 0 && (
                  <div>
                    <div className="h-px bg-primary-100 mx-3" />
                    <div className="px-4 pt-2 pb-1.5 text-[10px] font-semibold text-text-muted uppercase tracking-wider">
                      其他目的地 ({filteredDestinations.length})
                    </div>
                    {filteredDestinations.slice(0, 5).map(dest => (
                      <button
                        key={dest.id}
                        className="w-full flex items-center gap-2.5 px-4 py-2.5 hover:bg-primary-50 transition-colors cursor-pointer text-left"
                        onClick={(e) => {
                          e.stopPropagation();
                          e.preventDefault();
                          setCurrentDestination(dest);
                          setMapCenter([dest.location.lat, dest.location.lng]);
                          setMapZoom(16);
                          setSearchQuery('');
                          setSearchFocused(false);
                          // 显示导航卡片（提示用户选择设施）
                          setNavTarget({ id: `dest-${dest.id}`, name: dest.name });
                        }}
                      >
                        <div className="w-8 h-8 rounded-xl bg-primary-100 flex items-center justify-center flex-shrink-0">
                          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#0ea5e9" strokeWidth="1.8">
                            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>
                          </svg>
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-primary-900 truncate">{dest.name}</div>
                          <div className="text-[10px] text-text-muted">{dest.location.city} · {dest.category}</div>
                        </div>
                        <span className={dest.type === 'scenic' ? 'badge-scenic' : 'badge-campus'}>
                          {dest.type === 'scenic' ? '景区' : '校园'}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {filteredFacilities.length === 0 && filteredDestinations.length === 0 && (
                  <div className="px-4 py-6 text-center text-sm text-text-muted">
                    未找到相关结果
                  </div>
                )}
              </div>
            )}

            {/* 没有输入时显示设施间导航入口 */}
            {searchFocused && !searchQuery && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-xl border border-gray-200/80 p-3">
                <button
                  onClick={() => {
                    setIsFacilityNavMode(true);
                    setSearchFocused(false);
                    pushMessage({
                      type: 'non-clickable', title: '设施间导航',
                      content: '已开启设施间导航模式，请点击地图上的设施依次选择起点和终点。',
                      source: 'navigation', recommendScore: 0.7,
                    });
                  }}
                  className="w-full py-2.5 rounded-xl bg-gradient-to-r from-green-500 to-emerald-500 text-white text-sm font-semibold shadow-sm hover:shadow-md transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>
                  设施间导航
                </button>
              </div>
            )}
          </div>
        )}

        {navTarget && (
          <div className="bg-white rounded-2xl shadow-xl border border-gray-200/80 overflow-hidden">
            {/* 头部：名称 + 关闭按钮 */}
            <div className="px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 ${navTarget.id.startsWith('dest-') ? 'bg-orange-100' : 'bg-primary-100'}`}>
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke={navTarget.id.startsWith('dest-') ? '#f97316' : '#0ea5e9'} strokeWidth="2"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>
                </div>
                <div className="min-w-0">
                  <div className="text-xs text-text-muted leading-none mb-1">
                    {navTarget.id.startsWith('dest-') ? '已切换至' : '导航至'}
                  </div>
                  <div className="text-base font-bold text-primary-900 truncate">{navTarget.name}</div>
                </div>
              </div>
              <button
                onClick={clearNavigation}
                className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors cursor-pointer flex-shrink-0 ml-2"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>

            <div className="px-5 pb-4 space-y-3">
              {/* 目的地模式：提示选择设施 */}
              {navTarget.id.startsWith('dest-') ? (
                <div>
                  <div className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-sky-50 border border-sky-100 text-sm text-sky-600 font-medium mb-3">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
                    请点击下方设施或地图标记进行导航
                  </div>
                  {/* 显示该目的地下的设施列表，点击即可导航 */}
                  {facilities.length > 0 ? (
                    <div>
                      <div className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">景区设施</div>
                      <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                        {facilities.slice(0, 8).map(fac => (
                          <button
                            key={fac.id}
                            onClick={() => {
                              setNavTarget({ id: fac.id, name: fac.name });
                              setSelectedFacility(fac.id);
                              setMapCenter([fac.lat, fac.lng]);
                              setMapZoom(18);
                              setTimeout(() => handleNavigateTo(fac.id, fac.name), 0);
                            }}
                            className="flex-shrink-0 px-3 py-2.5 rounded-lg bg-gray-50 border border-gray-200 hover:border-primary-300 hover:bg-primary-50 transition-all cursor-pointer"
                          >
                            <div className="text-sm font-medium text-primary-900 whitespace-nowrap">{fac.name}</div>
                            <div className="text-xs text-text-muted whitespace-nowrap">{FACILITY_CATEGORY_LABELS[fac.category] || fac.category}</div>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className="text-sm text-text-muted text-center py-3">该目的地暂无设施数据</div>
                  )}
                </div>
              ) : (
              <>
              {/* 设施导航模式 */}
              {/* 当前目的地 */}
              {currentDestination && (
                <div className="flex items-center gap-2 text-sm text-text-secondary">
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="2"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M9 21V9"/></svg>
                  <span>当前目的地：</span>
                  <span className="font-semibold text-primary-900">{currentDestination.name}</span>
                </div>
              )}

              {/* 交通方式选择 */}
              <div>
                <div className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">交通方式</div>
                <div className="flex gap-1.5">
                  {([
                    { key: 'walk' as const, label: '步行', icon: '🚶' },
                    { key: 'bicycle' as const, label: '自行车', icon: '🚲' },
                    { key: 'shuttle' as const, label: '电瓶车', icon: '🛵' },
                    { key: 'car' as const, label: '汽车', icon: '🚗' },
                    { key: 'bus' as const, label: '公交车', icon: '🚌' },
                  ]).map(opt => (
                    <button
                      key={opt.key}
                      onClick={() => {
                        setTransportType(opt.key);
                        if (navTarget) handleNavigateTo(navTarget.id, navTarget.name);
                      }}
                      className={`flex-1 px-2 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                        transportType === opt.key
                          ? 'bg-primary-500 text-white shadow-sm'
                          : 'bg-gray-50 text-text-secondary border border-gray-200 hover:border-primary-300 hover:bg-primary-50'
                      }`}
                    >
                      {opt.icon} {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 设施间导航的起终点 */}
              {isFacilityNavMode && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-bold text-white">A</span>
                    </div>
                    <div className="flex-1 text-sm text-primary-900 bg-green-50 rounded-xl px-3 py-2.5">
                      {facilityNavStart
                        ? facilities.find(f => f.id === facilityNavStart)?.name ?? '已选择起点'
                        : '点击地图设施设为起点'}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-full bg-red-500 flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-bold text-white">B</span>
                    </div>
                    <div className="flex-1 text-sm text-primary-900 bg-red-50 rounded-xl px-3 py-2.5">
                      {facilityNavEnd
                        ? facilities.find(f => f.id === facilityNavEnd)?.name ?? '已选择终点'
                        : facilityNavStart ? '点击地图设施设为终点' : '请先选择起点'}
                    </div>
                  </div>
                </div>
              )}

              {/* 距离 & 用时 */}
              {(routeInfo || facilityNavInfo) && (
                <div className="grid grid-cols-2 gap-2">
                  {isFacilityNavMode && facilityNavInfo ? (
                    <>
                      <div className="rounded-xl bg-primary-50 border border-primary-100 px-3 py-3 text-center">
                        <div className="text-xs text-primary-400 mb-1">距离</div>
                        <div className="text-base font-bold text-primary-700">{Math.round(facilityNavInfo.distance)} 米</div>
                      </div>
                      <div className="rounded-xl bg-primary-50 border border-primary-100 px-3 py-3 text-center">
                        <div className="text-xs text-primary-400 mb-1">预计用时</div>
                        <div className="text-base font-bold text-primary-700">约 {Math.round(facilityNavInfo.time / 60)} 分钟</div>
                      </div>
                    </>
                  ) : routeInfo && farNavResult ? (
                    <>
                      <div className="rounded-xl bg-blue-50 border border-blue-100 px-3 py-3 text-center">
                        <div className="text-xs text-blue-500 mb-1">外部路程</div>
                        <div className="text-base font-bold text-blue-700">{(farNavResult.externalDistance / 1000).toFixed(1)} km</div>
                        <div className="text-xs text-blue-400">约 {Math.round(farNavResult.externalTime / 60)} 分钟</div>
                      </div>
                      {farNavResult.hasInternalRoute && (
                        <div className="rounded-xl bg-green-50 border border-green-100 px-3 py-3 text-center">
                          <div className="text-xs text-green-500 mb-1">园区内部</div>
                          <div className="text-base font-bold text-green-700">{Math.round(farNavResult.internalDistance)} 米</div>
                          <div className="text-xs text-green-400">约 {Math.round(farNavResult.internalTime / 60)} 分钟</div>
                        </div>
                      )}
                    </>
                  ) : routeInfo ? (
                    <>
                      <div className="rounded-xl bg-primary-50 border border-primary-100 px-3 py-3 text-center">
                        <div className="text-xs text-primary-400 mb-1">距离</div>
                        <div className="text-base font-bold text-primary-700">{routeInfo.distance >= 1000 ? (routeInfo.distance / 1000).toFixed(1) + ' km' : Math.round(routeInfo.distance) + ' 米'}</div>
                      </div>
                      <div className="rounded-xl bg-primary-50 border border-primary-100 px-3 py-3 text-center">
                        <div className="text-xs text-primary-400 mb-1">预计用时</div>
                        <div className="text-base font-bold text-primary-700">{routeInfo.time >= 3600 ? Math.round(routeInfo.time / 3600) + ' 小时' : routeInfo.time >= 60 ? Math.round(routeInfo.time / 60) + ' 分钟' : Math.round(routeInfo.time) + ' 秒'}</div>
                      </div>
                    </>
                  ) : null}
                </div>
              )}

              {/* 远距离导航提示 */}
              {farNavResult && (
                <div className="flex items-center gap-1.5 px-3 py-2.5 rounded-xl bg-orange-50 border border-orange-100 text-sm text-orange-600 font-medium">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>
                  请先前往「{farNavResult.gateName}」进入园区
                </div>
              )}

              {/* 周边景点推荐 */}
              {facilities.length > 0 && !isFacilityNavMode && (
                <div>
                  <div className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">周边景点</div>
                  <div className="flex gap-2 overflow-x-auto pb-1 -mx-1 px-1">
                    {facilities
                      .filter(f => f.id !== navTarget.id)
                      .slice(0, 6)
                      .map(fac => (
                        <button
                          key={fac.id}
                          onClick={() => {
                            handleNavigateTo(fac.id, fac.name);
                            setNavTarget({ id: fac.id, name: fac.name });
                          }}
                          className="flex-shrink-0 px-3 py-2 rounded-lg bg-gray-50 border border-gray-200 hover:border-primary-300 hover:bg-primary-50 transition-all cursor-pointer"
                        >
                          <div className="text-sm font-medium text-primary-900 whitespace-nowrap">{fac.name}</div>
                          <div className="text-xs text-text-muted whitespace-nowrap">{FACILITY_CATEGORY_LABELS[fac.category] || fac.category}</div>
                        </button>
                      ))}
                  </div>
                </div>
              )}
              </>
              )}
            </div>
          </div>
        )}

        {/* === 设施间导航卡片（无 navTarget 时展示，标题为"设施间导航"） === */}
        {isFacilityNavMode && !navTarget && (
          <div className="bg-white rounded-2xl shadow-xl border border-gray-200/80 overflow-hidden">
            {/* 头部 */}
            <div className="px-5 py-4 flex items-center justify-between">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-green-100 flex items-center justify-center flex-shrink-0">
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2"><path d="M9 18l6-6-6-6"/></svg>
                </div>
                <span className="text-base font-bold text-primary-900">设施间导航</span>
              </div>
              <button onClick={clearNavigation} className="w-9 h-9 rounded-full bg-gray-100 flex items-center justify-center hover:bg-gray-200 transition-colors cursor-pointer">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
              </button>
            </div>

            <div className="px-5 pb-4 space-y-3">
              {/* 交通方式 */}
              <div>
                <div className="text-xs font-semibold text-text-muted uppercase tracking-wider mb-2">交通方式</div>
                <div className="flex gap-1.5">
                  {([
                    { key: 'walk' as const, label: '步行', icon: '🚶' },
                    { key: 'bicycle' as const, label: '自行车', icon: '🚲' },
                    { key: 'shuttle' as const, label: '电瓶车', icon: '🛵' },
                    { key: 'car' as const, label: '汽车', icon: '🚗' },
                    { key: 'bus' as const, label: '公交车', icon: '🚌' },
                  ]).map(opt => (
                    <button
                      key={opt.key}
                      onClick={() => setTransportType(opt.key)}
                      className={`flex-1 px-2 py-2.5 rounded-xl text-sm font-medium transition-all cursor-pointer ${
                        transportType === opt.key
                          ? 'bg-green-500 text-white shadow-sm'
                          : 'bg-gray-50 text-text-secondary border border-gray-200 hover:border-green-300 hover:bg-green-50'
                      }`}
                    >
                      {opt.icon} {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* 起终点 */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-green-500 flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-white">A</span>
                  </div>
                  <div className="flex-1 text-sm text-primary-900 bg-green-50 rounded-xl px-3 py-2.5">
                    {facilityNavStart
                      ? facilities.find(f => f.id === facilityNavStart)?.name ?? '已选择起点'
                      : '点击地图设施设为起点'}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-red-500 flex items-center justify-center flex-shrink-0">
                    <span className="text-sm font-bold text-white">B</span>
                  </div>
                  <div className="flex-1 text-sm text-primary-900 bg-red-50 rounded-xl px-3 py-2.5">
                    {facilityNavEnd
                      ? facilities.find(f => f.id === facilityNavEnd)?.name ?? '已选择终点'
                      : facilityNavStart ? '点击地图设施设为终点' : '请先选择起点'}
                  </div>
                </div>
              </div>

              {facilityNavInfo && (
                <div className="grid grid-cols-2 gap-2">
                  <div className="rounded-xl bg-green-50 border border-green-100 px-3 py-3 text-center">
                    <div className="text-xs text-green-500 mb-1">距离</div>
                    <div className="text-base font-bold text-green-700">{Math.round(facilityNavInfo.distance)} 米</div>
                  </div>
                  <div className="rounded-xl bg-green-50 border border-green-100 px-3 py-3 text-center">
                    <div className="text-xs text-green-500 mb-1">预计用时</div>
                    <div className="text-base font-bold text-green-700">约 {Math.round(facilityNavInfo.time / 60)} 分钟</div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* ===== 右侧浮层控件 ===== */}
      <div className="absolute bottom-4 right-4 flex flex-col gap-2 z-[30]">
        <button
          onClick={() => { setMapZoom(z => Math.min(z + 1, 19)); }}
          className="w-9 h-9 glass rounded-xl flex items-center justify-center shadow-md hover:shadow-lg transition-shadow cursor-pointer text-primary-700"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        </button>
        <button
          onClick={() => { setMapZoom(z => Math.max(z - 1, 2)); }}
          className="w-9 h-9 glass rounded-xl flex items-center justify-center shadow-md hover:shadow-lg transition-shadow cursor-pointer text-primary-700"
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12"/></svg>
        </button>
        {userLocation && (
          <button
            onClick={() => { setMapCenter([userLocation.lat, userLocation.lng]); setMapZoom(16); }}
            className="w-9 h-9 glass rounded-xl flex items-center justify-center shadow-md hover:shadow-lg transition-shadow cursor-pointer text-primary-500"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg>
          </button>
        )}
      </div>

      {/* ===== 图层说明 + 拥堵状态 ===== */}
      <div className="absolute bottom-4 left-4 z-[30] glass rounded-xl p-3 text-xs space-y-1.5">
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-primary-500" />
          <span className="text-text-secondary">目的地</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-accent" />
          <span className="text-text-secondary">我的位置</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-3 h-3 rounded-full bg-violet-500" />
          <span className="text-text-secondary">景区场所</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-8 h-0.5" style={{backgroundImage: 'repeating-linear-gradient(90deg,#0ea5e9 0,#0ea5e9 4px,transparent 4px,transparent 8px)'}} />
          <span className="text-text-secondary">规划路径</span>
        </div>
        {currentDestination && (
          <>
            <div className="h-px bg-primary-100" />
            <div className="flex items-center gap-2">
              <div className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${
                riskControlSystem.getCurrentCrowdLevel(currentDestination.id) === CrowdLevel.CRITICAL ? 'bg-red-500 animate-pulse' :
                riskControlSystem.getCurrentCrowdLevel(currentDestination.id) === CrowdLevel.HIGH ? 'bg-orange-500' :
                riskControlSystem.getCurrentCrowdLevel(currentDestination.id) === CrowdLevel.MEDIUM ? 'bg-yellow-500' : 'bg-green-500'
              }`} />
              <span className="font-medium text-primary-900">
                {riskControlSystem.getCurrentCrowdLevel(currentDestination.id) === CrowdLevel.CRITICAL ? '严重拥堵' :
                 riskControlSystem.getCurrentCrowdLevel(currentDestination.id) === CrowdLevel.HIGH ? '人流较多' :
                 riskControlSystem.getCurrentCrowdLevel(currentDestination.id) === CrowdLevel.MEDIUM ? '人流适中' : '人流较少'}
              </span>
            </div>
          </>
        )}
      </div>

      {/* ===== 智能小贴士面板（可拖动） ===== */}
      {showTips && activeTips.length > 0 && (
        <div
          className="absolute z-[30] w-80 glass rounded-2xl shadow-lg overflow-hidden"
          style={{ right: tipsPos.x, top: tipsPos.y, cursor: isDraggingTips ? 'grabbing' : 'default' }}
        >
          <div
            className="px-4 py-2.5 bg-gradient-to-r from-primary-500 to-primary-400 flex items-center justify-between select-none"
            onMouseDown={handleTipsDragStart}
            style={{ cursor: isDraggingTips ? 'grabbing' : 'grab' }}
          >
            <div className="flex items-center gap-2">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><path d="M12 2v3m0 14v3M2 12h3m14 0h3M12 17l-5 5m0-10l5 5"/></svg>
              <span className="text-sm font-semibold text-white">智能小贴士</span>
            </div>
            <button
              onClick={() => setShowTips(false)}
              className="w-6 h-6 rounded-full bg-white/20 flex items-center justify-center hover:bg-white/30 transition-colors cursor-pointer"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            </button>
          </div>
          <div className="max-h-64 overflow-y-auto">
            {activeTips.map(tip => (
              <div
                key={tip.id}
                className={`px-4 py-3 border-b border-primary-50 last:border-0 ${
                  tip.priority === 'urgent' ? 'bg-red-50' :
                  tip.priority === 'high' ? 'bg-orange-50' :
                  tip.priority === 'medium' ? 'bg-yellow-50' : ''
                }`}
              >
                <div className="flex items-start gap-2">
                  <div className={`w-5 h-5 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5 ${
                    tip.priority === 'urgent' ? 'bg-red-500' :
                    tip.priority === 'high' ? 'bg-orange-500' :
                    tip.priority === 'medium' ? 'bg-yellow-500' : 'bg-blue-400'
                  }`}>
                    {tip.type === 'safety_alert' && (<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>)}
                    {tip.type === 'crowd_warning' && (<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>)}
                    {tip.type === 'weather_tip' && (<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><path d="M16.6 6A5 5 0 0 0 7 6.5a5 5 0 0 0 3 9.5V16H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M16 3v3"/><path d="M20.3 3.3l-2.1 2.1"/></svg>)}
                    {tip.type === 'facility_recommendation' && (<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22,4 12,14.01 9,11.01"/></svg>)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs font-semibold text-primary-900 mb-0.5">{tip.title}</div>
                    <div className="text-xs text-text-secondary leading-relaxed">{tip.content}</div>
                    {tip.action && tip.action.type !== 'none' && (
                      <button onClick={() => handleTipAction(tip)} className="mt-2 text-xs font-medium text-primary-600 hover:text-primary-700 cursor-pointer">
                        {tip.action.text} →
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <div className="px-3 py-2 bg-primary-50 text-center">
            <button onClick={generateTips} className="text-xs text-primary-600 hover:text-primary-700 font-medium cursor-pointer">
              刷新小贴士
            </button>
          </div>
        </div>
      )}

      {/* ===== 相机按钮 ===== */}
      <div className="absolute top-4 right-4 z-[30]">
        <CameraButton variant="floating" destinationId={currentDestination?.id} />
      </div>
    </div>
  );
};

export default MapPage;
