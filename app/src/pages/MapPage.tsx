import React, { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';
import { DESTINATIONS } from '../data/mockData';
import { useNavigationStore, useSidePanelStore, useAdminStore } from '@/store';
import { planRoute, getGraphForDestination, getGatesForDestination, buildDetailedPolyline, isFarNavigation, planFarNavigation } from '../services/routeService';
import type { FarNavigationResult } from '../services/routeService';
import { estimateTransportTime, simpleDistance } from '../utils/algorithms';
import CameraButton from '../components/common/CameraButton';
import type { TransportType } from '../utils/algorithms';
import { tipGenerator } from '../utils/tips';
import type { Tip } from '../utils/tips';
import { toGcj02Array, transformPolyline } from '../utils/coordTransform';
import { usePreloadMapData } from '../hooks/usePreloadMapData';
import { FACILITY_CATEGORY_LABELS } from '../utils/constants';
import { riskControlSystem } from '../utils/riskControl';

import MapFlyTo from '../components/map/MapFlyTo';
import ViewportRoads from '../components/map/ViewportRoads';
import NavigationPanel from '../components/map/NavigationPanel';
import TipsPanel from '../components/map/TipsPanel';
import MapLegend from '../components/map/MapLegend';

// 修复 Leaflet 默认图标问题
delete (L.Icon.Default.prototype as unknown as { _getIconUrl?: string })._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/images/marker-shadow.png',
});

const createIcon = (color: string, size: number = 32) => L.divIcon({
  html: `<div style="width:${size}px;height:${size}px;border-radius:50% 50% 50% 0;background:${color};border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.25);transform:rotate(-45deg);"></div>`,
  className: '',
  iconSize: [size, size],
  iconAnchor: [size / 2, size],
  popupAnchor: [0, -size],
});

const destIcon = createIcon('#0ea5e9');
const userIcon = createIcon('#f97316', 24);
const facilityIcon = createIcon('#8b5cf6', 20);
const startIcon = createIcon('#22c55e', 28);
const endIcon = createIcon('#ef4444', 28);

const MapPage: React.FC = () => {
  const mapDataLoading = usePreloadMapData();
  const [searchParams] = useSearchParams();
  const destId = searchParams.get('dest');
  const { currentDestination, setCurrentDestination, userLocation, setUserLocation, isNavigating, stopNavigation } = useNavigationStore();
  const { pushMessage } = useSidePanelStore();

  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [navTarget, setNavTarget] = useState<{ id: string; name: string } | null>(null);

  const [mapCenter, setMapCenter] = useState<[number, number]>([39.9163, 116.3972]);
  const [mapZoom, setMapZoom] = useState(13);
  const [routePolyline, setRoutePolyline] = useState<[number, number][]>([]);
  const [selectedFacility, setSelectedFacility] = useState<string | null>(null);
  const [routeInfo, setRouteInfo] = useState<{ time: number; distance: number } | null>(null);
  const [transportType, setTransportType] = useState<TransportType>('walk');
  const [farNavResult, setFarNavResult] = useState<FarNavigationResult | null>(null);

  const [isFacilityNavMode, setIsFacilityNavMode] = useState(false);
  const [facilityNavStart, setFacilityNavStart] = useState<string | null>(null);
  const [facilityNavEnd, setFacilityNavEnd] = useState<string | null>(null);
  const [facilityNavPolyline, setFacilityNavPolyline] = useState<[number, number][]>([]);
  const [facilityNavInfo, setFacilityNavInfo] = useState<{ time: number; distance: number; startName: string; endName: string } | null>(null);

  const [activeTips, setActiveTips] = useState<Tip[]>([]);
  const [showTips, setShowTips] = useState(true);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const { adminFacilities, adminRoads } = useAdminStore();
  const facilities = currentDestination ? adminFacilities.filter(f => f.destinationId === currentDestination.id) : [];
  const facilityMap = new Map<string, typeof facilities[number]>();
  for (const f of facilities) facilityMap.set(f.id, f);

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
          const [gcjLat, gcjLng] = toGcj02Array(pos.coords.latitude, pos.coords.longitude);
          setUserLocation({ lat: gcjLat, lng: gcjLng });
        },
        () => {
          const [gcjLat, gcjLng] = toGcj02Array(39.9163, 116.3972);
          setUserLocation({ lat: gcjLat, lng: gcjLng });
        }
      );
    } else {
      const [gcjLat, gcjLng] = toGcj02Array(39.9163, 116.3972);
      setUserLocation({ lat: gcjLat, lng: gcjLng });
    }
  }, []);

  // 风控 + 小贴士
  useEffect(() => {
    if (!currentDestination) return;
    const interval = setInterval(() => { generateTips(); }, 30000);
    generateTips();
    return () => clearInterval(interval);
  }, [currentDestination, userLocation]);

  const generateTips = () => {
    if (!currentDestination) return;
    const selectedFacilityData = selectedFacility ? facilities.find(f => f.id === selectedFacility) : undefined;
    const context = {
      user: { id: 'user-1', behaviors: [], interests: [] },
      currentLocation: userLocation,
      currentDestination,
      currentFacility: selectedFacilityData,
      time: new Date(),
      weather: { temperature: 25, condition: Math.random() > 0.7 ? 'rainy' : 'sunny' },
      crowdLevel: { destinationId: currentDestination.id, level: riskControlSystem.getCurrentCrowdLevel(currentDestination.id) },
    };
    setActiveTips(tipGenerator.generateTips(context));
  };

  // 导航逻辑
  const handleNavigateTo = (facilityId: string, name: string) => {
    setNavTarget({ id: facilityId, name });
    if (!currentDestination || !userLocation) return;

    const farCheck = isFarNavigation(userLocation.lat, userLocation.lng, currentDestination, adminFacilities);
    if (farCheck.far && farCheck.gate) {
      const farResult = planFarNavigation(userLocation.lat, userLocation.lng, currentDestination, facilityId, adminFacilities, adminRoads);
      if (farResult) {
        setFarNavResult(farResult);
        setRoutePolyline(transformPolyline(farResult.polyline));
        setRouteInfo({ time: farResult.externalTime + farResult.internalTime, distance: farResult.externalDistance + farResult.internalDistance });
        const extKm = (farResult.externalDistance / 1000).toFixed(1);
        const extMin = Math.round(farResult.externalTime / 60);
        const intMin = Math.round(farResult.internalTime / 60);
        const msg = farResult.hasInternalRoute
          ? `目的地「${currentDestination.name}」，外部约${extKm}km（${extMin}分钟），入园后${intMin}分钟到达「${name}」`
          : `目的地「${currentDestination.name}」，外部约${extKm}km（${extMin}分钟），请导航至「${farResult.gateName}」入园`;
        pushMessage({ type: 'non-clickable', title: '远距离导航已规划', content: msg, source: 'navigation', recommendScore: 0.9 });
      } else {
        pushMessage({ type: 'non-clickable', title: '导航失败', content: `「${currentDestination.name}」暂无大门信息。`, source: 'navigation', recommendScore: 0.1 });
      }
      return;
    }

    setFarNavResult(null);
    const graph = getGraphForDestination(currentDestination.id, adminFacilities, adminRoads);
    const gates = getGatesForDestination(currentDestination.id, adminFacilities);
    let startNodeId: string;
    let startCoords: [number, number];
    const nearGate = gates.map(g => ({ gate: g, dist: simpleDistance(userLocation.lat, userLocation.lng, gate.lat, gate.lng) })).filter(g => g.dist <= 300).sort((a, b) => a.dist - b.dist)[0];

    if (nearGate) {
      startNodeId = nearGate.gate.id;
      startCoords = [nearGate.gate.lat, nearGate.gate.lng];
    } else {
      graph.addNode({ id: 'user-virtual', name: '我的位置', lat: userLocation.lat, lng: userLocation.lng });
      const allNodes = graph.getAllNodes().filter(n => n.id !== 'user-virtual');
      const nodeDists = allNodes.map(node => ({ node, dist: simpleDistance(userLocation.lat, userLocation.lng, node.lat, node.lng) })).sort((a, b) => a.dist - b.dist);
      for (const { node, dist } of nodeDists.slice(0, 3)) {
        const time = estimateTransportTime(dist, transportType);
        graph.addEdge({ from: 'user-virtual', to: node.id, distance: dist, time, transportType });
      }
      startNodeId = 'user-virtual';
      startCoords = [userLocation.lat, userLocation.lng];
    }

    const result = planRoute(currentDestination.id, startNodeId, facilityId, adminFacilities, adminRoads, true);
    if (result) {
      const detailed = buildDetailedPolyline(result, adminRoads, adminFacilities);
      const coords: [number, number][] = nearGate ? transformPolyline(detailed) : [[userLocation.lat, userLocation.lng], ...transformPolyline(detailed)];
      setRoutePolyline(coords);
      setRouteInfo({ time: result.totalTime, distance: result.totalDistance });
      pushMessage({ type: 'non-clickable', title: '路线已规划', content: `已规划到「${name}」的路线，约${Math.round(result.totalTime / 60)}分钟，距离${Math.round(result.totalDistance)}米`, source: 'navigation', recommendScore: 0.9 });
    } else {
      pushMessage({ type: 'non-clickable', title: '无法到达', content: `「${name}」暂无可用道路连接，无法导航。`, source: 'navigation', recommendScore: 0.1 });
    }
  };

  const handleFacilityClick = (facilityId: string) => {
    const fac = facilities.find(f => f.id === facilityId);
    if (!fac) return;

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
          setFacilityNavPolyline(transformPolyline(detailed));
          setFacilityNavInfo({ time: result.totalTime, distance: result.totalDistance, startName: startFac.name, endName: fac.name });
          pushMessage({ type: 'non-clickable', title: '设施间路线已规划', content: `「${startFac.name}」→「${fac.name}」，约${Math.round(result.totalTime / 60)}分钟，距离${Math.round(result.totalDistance)}米`, source: 'navigation', recommendScore: 0.9 });
        } else {
          pushMessage({ type: 'non-clickable', title: '规划失败', content: '无法规划路线，请确认道路已连通。', source: 'navigation', recommendScore: 0.3 });
        }
      }
      return;
    }

    setSelectedFacility(facilityId);
    setMapCenter([fac.lat, fac.lng]);
    setMapZoom(18);
    handleNavigateTo(facilityId, fac.name);
    setSearchQuery('');
    setSearchFocused(false);
  };

  const clearNavigation = () => {
    setNavTarget(null);
    setRoutePolyline([]);
    setRouteInfo(null);
    setFarNavResult(null);
    setSelectedFacility(null);
    setIsFacilityNavMode(false);
    setFacilityNavStart(null);
    setFacilityNavEnd(null);
    setFacilityNavPolyline([]);
    setFacilityNavInfo(null);
    setCurrentDestination(null);
    setMapCenter([39.9163, 116.3972]);
    setMapZoom(13);
    setSearchQuery('');
    searchInputRef.current?.focus();
  };

  const filteredFacilities = searchQuery ? facilities.filter(f => f.name.toLowerCase().includes(searchQuery.toLowerCase())) : [];
  const filteredDestinations = searchQuery ? DESTINATIONS.filter(d => d.name.toLowerCase().includes(searchQuery.toLowerCase()) && d.id !== currentDestination?.id) : [];

  const handleTipAction = (tip: Tip) => {
    if (tip.action?.type === 'navigate' && tip.facilityId) {
      handleFacilityClick(tip.facilityId);
    } else if (tip.action?.type === 'view') {
      pushMessage({ type: 'non-clickable', title: '查看详情', content: tip.action.text, source: 'tip', recommendScore: 0.8 });
    }
  };

  const handleNavTargetClick = (id: string, name: string) => {
    const dest = DESTINATIONS.find(d => d.id === id.replace('dest-', ''));
    if (dest) { setCurrentDestination(dest); setMapCenter([dest.location.lat, dest.location.lng]); setMapZoom(16); }
    setNavTarget({ id, name });
    setSearchQuery('');
    setSearchFocused(false);
  };

  return (
    <div className="h-full relative overflow-hidden">
      {mapDataLoading ? (
        <div className="absolute inset-0 flex items-center justify-center bg-bg/80 z-50">
          <div className="flex flex-col items-center gap-3">
            <div className="w-8 h-8 border-3 border-primary-200 border-t-primary-500 rounded-full animate-spin" />
            <span className="text-sm text-text-muted">加载地图数据...</span>
          </div>
        </div>
      ) : null}

      <div className="absolute inset-0" onClick={() => setSearchFocused(false)}>
        <MapContainer center={mapCenter} zoom={mapZoom} className="w-full h-full" zoomControl={false} preferCanvas={true}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://gaode.com">高德地图</a>'
            url="https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}"
            subdomains="1234"
          />
          <MapFlyTo center={mapCenter} zoom={mapZoom} />

          {currentDestination && (
            <Marker position={toGcj02Array(currentDestination.location.lat, currentDestination.location.lng)} icon={destIcon}>
              <Popup>
                <div className="text-sm font-medium">{currentDestination.name}</div>
                <div className="text-xs text-gray-500">{currentDestination.type === 'scenic' ? '景区' : '校园'}</div>
              </Popup>
            </Marker>
          )}

          {userLocation && (
            <Marker position={[userLocation.lat, userLocation.lng]} icon={userIcon}>
              <Popup><div className="text-sm font-medium">我的位置</div></Popup>
            </Marker>
          )}

          {facilities.length > 0 && facilities.map(fac => (
            <Marker key={fac.id} position={toGcj02Array(fac.lat, fac.lng)} icon={facilityIcon}
              eventHandlers={{ click: () => { handleFacilityClick(fac.id); setSearchFocused(false); } }}>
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
                  <button onClick={(e) => { e.stopPropagation(); handleFacilityClick(fac.id); setSearchFocused(false); }}
                    className="mt-2 w-full py-1.5 rounded-lg bg-sky-500 text-white text-xs font-medium hover:bg-sky-600 transition-colors cursor-pointer">
                    导航到此
                  </button>
                </div>
              </Popup>
            </Marker>
          ))}

          {currentDestination && (
            <ViewportRoads destinationId={currentDestination.id} roads={adminRoads} facilityMap={facilityMap} />
          )}

          {routePolyline.length > 1 && !farNavResult && (
            <Polyline positions={routePolyline} color="#0ea5e9" weight={4} opacity={0.8} dashArray="8,4" />
          )}
          {farNavResult && farNavResult.externalLine.length > 1 && (
            <Polyline positions={transformPolyline(farNavResult.externalLine)} color="#3b82f6" weight={5} opacity={0.6} dashArray="12,8" />
          )}
          {farNavResult && farNavResult.hasInternalRoute && farNavResult.internalLine.length > 1 && (
            <Polyline positions={transformPolyline(farNavResult.internalLine)} color="#22c55e" weight={4} opacity={0.8} dashArray="8,4" />
          )}
          {farNavResult && farNavResult.gate && (
            <Marker position={toGcj02Array(farNavResult.externalLine[farNavResult.externalLine.length - 1].lat, farNavResult.externalLine[farNavResult.externalLine.length - 1].lng)}
              icon={L.divIcon({ html: '<div style="width:28px;height:28px;border-radius:50%;background:#f97316;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:bold;color:white;">G</div>', className: '', iconSize: [28, 28], iconAnchor: [14, 14] })}>
              <Popup>
                <div className="text-center">
                  <div className="font-bold text-sm">{farNavResult.gateName}</div>
                  <div className="text-xs text-gray-500 mt-1">请从此大门进入</div>
                </div>
              </Popup>
            </Marker>
          )}
          {facilityNavPolyline.length > 1 && <Polyline positions={facilityNavPolyline} color="#22c55e" weight={5} opacity={0.85} />}
          {isFacilityNavMode && facilityNavStart && (() => {
            const sf = facilityMap.get(facilityNavStart);
            return sf ? <Marker position={toGcj02Array(sf.lat, sf.lng)} icon={startIcon}><Popup><div className="text-center"><div className="inline-block px-2 py-0.5 rounded bg-green-500 text-white text-xs font-bold mb-1">起点 A</div><div className="text-sm font-bold text-sky-900">{sf.name}</div></div></Popup></Marker> : null;
          })()}
          {isFacilityNavMode && facilityNavEnd && (() => {
            const ef = facilityMap.get(facilityNavEnd);
            return ef ? <Marker position={toGcj02Array(ef.lat, ef.lng)} icon={endIcon}><Popup><div className="text-center"><div className="inline-block px-2 py-0.5 rounded bg-red-500 text-white text-xs font-bold mb-1">终点 B</div><div className="text-sm font-bold text-sky-900">{ef.name}</div></div></Popup></Marker> : null;
          })()}
        </MapContainer>
      </div>

      <NavigationPanel
        navTarget={navTarget}
        isFacilityNavMode={isFacilityNavMode}
        currentDestination={currentDestination}
        facilities={facilities}
        transportType={transportType}
        routeInfo={routeInfo}
        facilityNavInfo={facilityNavInfo}
        farNavResult={farNavResult}
        facilityNavStart={facilityNavStart}
        facilityNavEnd={facilityNavEnd}
        searchQuery={searchQuery}
        searchFocused={searchFocused}
        filteredFacilities={filteredFacilities}
        filteredDestinations={filteredDestinations}
        searchInputRef={searchInputRef}
        onSearchQueryChange={setSearchQuery}
        onSearchFocus={() => setSearchFocused(true)}
        onClearSearch={() => setSearchQuery('')}
        onNavTargetClick={handleNavTargetClick}
        onFacilityClick={handleFacilityClick}
        onSetFacilityNavMode={() => { setIsFacilityNavMode(true); setSearchFocused(false); pushMessage({ type: 'non-clickable', title: '设施间导航', content: '已开启设施间导航模式，请点击地图上的设施依次选择起点和终点。', source: 'navigation', recommendScore: 0.7 }); }}
        onTransportTypeChange={(t) => { setTransportType(t); if (navTarget) handleNavigateTo(navTarget.id, navTarget.name); }}
        onClearNavigation={clearNavigation}
      />

      {/* 右侧浮层控件 */}
      <div className="absolute bottom-4 right-4 flex flex-col gap-2 z-[30]">
        <button onClick={() => setMapZoom(z => Math.min(z + 1, 19))} className="w-9 h-9 glass rounded-xl flex items-center justify-center shadow-md hover:shadow-lg transition-shadow cursor-pointer text-primary-700">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
        </button>
        <button onClick={() => setMapZoom(z => Math.max(z - 1, 2))} className="w-9 h-9 glass rounded-xl flex items-center justify-center shadow-md hover:shadow-lg transition-shadow cursor-pointer text-primary-700">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="5" y1="12" x2="19" y2="12"/></svg>
        </button>
        {userLocation && (
          <button onClick={() => { setMapCenter([userLocation.lat, userLocation.lng]); setMapZoom(16); }} className="w-9 h-9 glass rounded-xl flex items-center justify-center shadow-md hover:shadow-lg transition-shadow cursor-pointer text-primary-500">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/></svg>
          </button>
        )}
      </div>

      <MapLegend currentDestination={currentDestination} />

      <TipsPanel
        tips={activeTips}
        visible={showTips}
        onRefresh={generateTips}
        onAction={handleTipAction}
        onClose={() => setShowTips(false)}
      />

      <div className="absolute top-4 right-4 z-[30]">
        <CameraButton variant="floating" destinationId={currentDestination?.id} />
      </div>
    </div>
  );
};

export default MapPage;
