import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { MapContainer, TileLayer, Marker, Popup, Polyline } from 'react-leaflet';
import L from 'leaflet';
import { useNavigationStore, useSidePanelStore, useAdminStore, useTabStore, useDiaryStore } from '@/store';
import CameraButton from '../components/common/CameraButton';
import { tipGenerator } from '../utils/tips';
import type { Tip, TipContext } from '../utils/tips';
import { toGcj02Array, gcj02ToWgs84, transformPolyline } from '../utils/coordTransform';
import { usePreloadMapData } from '../hooks/usePreloadMapData';
import { useMapSearch } from '../hooks/useMapSearch';
import { useMapNavigationState } from '../hooks/useMapNavigationState';
import { useMapDerivedData } from '../hooks/useMapDerivedData';
import { useMapNavigationActions } from '../hooks/useMapNavigationActions';
import { useClassicRouteLoader } from '../hooks/useClassicRouteLoader';
import { useMapNavigationReset } from '../hooks/useMapNavigationReset';
import { useMapNavigationSync } from '../hooks/useMapNavigationSync';
import { clipSegmentPolylinesByProgress, useAnimatedPolyline } from '../hooks/useAnimatedPolyline';
import { getTipWeather } from '../services/weatherService';
import { getUserProfile } from '../utils/recommendation';
import { hasIndoorLayout } from '@/data/indoorLayouts';
import {
  SEGMENT_LEGEND_ITEMS,
  buildRoutePreviewImage,
  computeMultiRouteArrows,
  getAllowedNavigationModes,
  segmentColor,
} from './mapPageUtils';

import MapViewSync from '../components/map/MapViewSync';
import ViewportRoads from '../components/map/ViewportRoads';
import FacilityLayer from '../components/map/FacilityLayer';
import FacilityPreviewPopup from '../components/map/FacilityPreviewPopup';
import NavigationPanel from '../components/map/NavigationPanel';
import TipsPanel from '../components/map/TipsPanel';
import MapLegend from '../components/map/MapLegend';
import MapControls from '../components/map/MapControls';

// Leaflet 默认图标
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
const startIcon = createIcon('#22c55e', 28);
const endIcon = createIcon('#ef4444', 28);
type RouteServiceModule = typeof import('../services/routeService');
let routeServiceModulePromise: Promise<RouteServiceModule> | null = null;
const loadRouteService = (): Promise<RouteServiceModule> => {
  if (!routeServiceModulePromise) routeServiceModulePromise = import('../services/routeService');
  return routeServiceModulePromise;
};

const MapPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const destId = searchParams.get('dest');
  const facilityParam = searchParams.get('facility');
  const routeParam = searchParams.get('route');
  const isFacilityNavSession = Boolean(destId && facilityParam);
  const { currentDestination, setCurrentDestination, userLocation, setUserLocation, isNavigating, stopNavigation } = useNavigationStore();
  const { pushMessage } = useSidePanelStore();
  const { addTab } = useTabStore();
  const { openEditor } = useDiaryStore();
  const mapDataLoading = usePreloadMapData(currentDestination?.id);

  const {
    navTarget, setNavTarget,
    navMode, setNavMode,
    mapCenter, setMapCenter,
    mapZoom, setMapZoom,
    routePolyline, setRoutePolyline,
    selectedFacility, setSelectedFacility,
    facilityPreviewOpen, setFacilityPreviewOpen,
    nearbyResults, setNearbyResults,
    nearbyCategoryFilter, setNearbyCategoryFilter,
    nearbyLoading, setNearbyLoading,
    nearbySearched, setNearbySearched,
    routeInfo, setRouteInfo,
    navigationMode, setNavigationMode,
    routeStrategy, setRouteStrategy,
    navigationGate, setNavigationGate,
    isFacilityNavMode, setIsFacilityNavMode,
    facilityNavStart, setFacilityNavStart,
    facilityNavEnd, setFacilityNavEnd,
    facilityNavPolyline, setFacilityNavPolyline,
    facilityNavInfo, setFacilityNavInfo,
    setRouteSegmentPolylines,
    setFacilitySegmentPolylines,
    selectedSegmentIndex, setSelectedSegmentIndex,
    multiSelectedFacilityIds, setMultiSelectedFacilityIds,
    multiRoutePolyline, setMultiRoutePolyline,
    multiRouteInfo, setMultiRouteInfo,
    capturedPhotos, setCapturedPhotos,
    isFinishingNav, setIsFinishingNav,
    resetRouteState,
    clearMultiRouteState,
    activeSegmentPolylines,
  } = useMapNavigationState();

  const [activeTips, setActiveTips] = useState<Tip[]>([]);
  const [manualFacilityIntroTip, setManualFacilityIntroTip] = useState<Tip | null>(null);
  const [showTips, setShowTips] = useState(true);
  const [tipWeather, setTipWeather] = useState<TipContext['weather']>();
  const [weatherError, setWeatherError] = useState('');
  const [locationError, setLocationError] = useState('');
  const autoNavKeyRef = useRef('');
  const lastNavigateKeyRef = useRef('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  const { adminFacilities, adminRoads, adminDestinations } = useAdminStore();
  const {
    destinationFacilities,
    facilities,
    selectedFacilityData,
    nearbyCategoryOptions,
    displayedNearbyResults,
    facilityMap,
    multiSelectedFacilities,
    canUseDiaryNavActions,
    transportType,
    focusOnFacility,
  } = useMapDerivedData({
    adminFacilities,
    currentDestination,
    selectedFacility,
    nearbyResults,
    nearbyCategoryFilter,
    multiSelectedFacilityIds,
    navMode,
    navTarget,
    isFacilityNavSession,
    navigationMode,
    mapZoom,
    setSelectedFacility,
    setMapCenter,
    setMapZoom,
  });
  const {
    searchQuery,
    setSearchQuery,
    searchFocused,
    setSearchFocused,
    filteredFacilities,
    filteredDestinations,
    clearSearch,
    focusSearch,
    blurSearch,
  } = useMapSearch({
    facilities,
    adminDestinations,
    currentDestinationId: currentDestination?.id,
  });
  const [navigationGateCandidate, setNavigationGateCandidate] = useState<(typeof destinationFacilities[number]) | null>(null);
  useEffect(() => {
    if (!currentDestination) {
      queueMicrotask(() => {
        setNavigationGateCandidate(null);
        setManualFacilityIntroTip(null);
      });
      return;
    }
    const origin = userLocation
      ? (() => {
          const [lat, lng] = gcj02ToWgs84(userLocation.lat, userLocation.lng);
          return { lat, lng };
        })()
      : currentDestination.location;
    const gates = destinationFacilities.filter((f) => f.is_gate);
    const candidates = gates.length > 0 ? gates : destinationFacilities;
    let cancelled = false;
    void (async () => {
      const routeService = await loadRouteService();
      const gate = routeService.selectNavigationGate(currentDestination.id, origin.lat, origin.lng, candidates);
      if (!cancelled) setNavigationGateCandidate(gate);
    })();
    return () => { cancelled = true; };
  }, [currentDestination, userLocation, destinationFacilities]);
  // 初始化目的地
  useEffect(() => {
    if (destId) {
      const dest = adminDestinations.find(d => d.id === destId);
      if (dest) {
        setCurrentDestination(dest);
        setMapCenter([dest.location.lat, dest.location.lng]);
        setMapZoom(16);
      }
    }
  }, [destId, adminDestinations, setCurrentDestination, setMapCenter, setMapZoom]);

  useEffect(() => {
    clearMultiRouteState();
    resetRouteState();
    setFacilityNavPolyline([]);
    setFacilityNavInfo(null);
    setFacilitySegmentPolylines([]);
    setIsFacilityNavMode(false);
    setFacilityNavStart(null);
    setFacilityNavEnd(null);
  }, [
    currentDestination?.id,
    clearMultiRouteState,
    resetRouteState,
    setFacilityNavPolyline,
    setFacilityNavInfo,
    setFacilitySegmentPolylines,
    setIsFacilityNavMode,
    setFacilityNavStart,
    setFacilityNavEnd,
  ]);

  useEffect(() => {
    const allowed = getAllowedNavigationModes(currentDestination?.type);
    if (allowed.includes(navigationMode)) return;
    setNavigationMode(allowed[0]);
  }, [currentDestination?.type, navigationMode, setNavigationMode]);

  useEffect(() => {
    if (isNavigating && currentDestination && !navTarget) {
      setNavTarget({ id: `dest-${currentDestination.id}`, name: currentDestination.name });
      stopNavigation();
    }
  }, [isNavigating, currentDestination, navTarget, stopNavigation, setNavTarget]);

  // 获取用户位置
  useEffect(() => {
    if (!navigator.geolocation) {
      queueMicrotask(() => {
        setUserLocation(null);
        setLocationError('当前浏览器不支持 GPS 定位');
      });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const [gcjLat, gcjLng] = toGcj02Array(pos.coords.latitude, pos.coords.longitude);
        setUserLocation({ lat: gcjLat, lng: gcjLng });
        setLocationError('');
      },
      () => {
        setUserLocation(null);
        setLocationError('GPS 定位失败，请允许浏览器访问位置权限');
      }
    );
  }, [setUserLocation]);

  useEffect(() => {
    let cancelled = false;

    const loadTipWeather = async () => {
      try {
        const lat = userLocation?.lat ?? currentDestination?.location.lat;
        const lng = userLocation?.lng ?? currentDestination?.location.lng;
        const city = currentDestination?.location.city;
        const weather = await getTipWeather({ lat, lng, city });
        if (!cancelled) {
          setTipWeather({
            temperature: weather.temperature,
            condition: weather.condition,
          });
          setWeatherError('');
        }
      } catch {
        if (!cancelled) {
          setTipWeather(undefined);
          setWeatherError('天气接口暂时不可用，智能小贴士已禁用天气条件');
        }
      }
    };

    if (!userLocation && !currentDestination) return;
    void loadTipWeather();
    const timer = setInterval(() => { void loadTipWeather(); }, 10 * 60 * 1000);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [
    userLocation?.lat,
    userLocation?.lng,
    currentDestination?.id,
    currentDestination?.location.lat,
    currentDestination?.location.lng,
    currentDestination?.location.city,
    currentDestination,
    userLocation,
  ]);

  const generateTips = useCallback(() => {
    if (!currentDestination) return;
    const context = {
      user: getUserProfile('user-local'),
      currentLocation: userLocation ?? undefined,
      currentDestination,
      currentFacility: selectedFacilityData ?? undefined,
      navTargetName: navTarget?.name,
      isNavigating: Boolean(navTarget),
      time: new Date(),
      weather: tipWeather,
    };
    const generated = tipGenerator.generateTips(context);
    if (manualFacilityIntroTip && manualFacilityIntroTip.destinationId === currentDestination.id) {
      const merged = [manualFacilityIntroTip, ...generated.filter((tip) => tip.id !== manualFacilityIntroTip.id)];
      setActiveTips(merged.slice(0, 10));
      return;
    }
    setActiveTips(generated);
  }, [currentDestination, userLocation, selectedFacilityData, navTarget, tipWeather, manualFacilityIntroTip]);

  // Keep latest callback in ref to avoid re-creating interval.
  const generateTipsRef = useRef(generateTips);
  useEffect(() => { generateTipsRef.current = generateTips; }, [generateTips]);

  useEffect(() => {
    if (!currentDestination) return;
    generateTipsRef.current();
    const interval = setInterval(() => { generateTipsRef.current(); }, 30000);
    return () => clearInterval(interval);
  }, [currentDestination]);

  // 导航状态变化时立即刷新，避免等待定时器导致看不到新贴士
  useEffect(() => {
    if (!currentDestination) return;
    generateTipsRef.current();
  }, [currentDestination, navTarget, selectedFacility, tipWeather]);

  const {
    handleNavigateTo,
    handleFacilityClick,
    runFacilityNavPlan,
    runMultiRoutePlan,
    handleSearchNearby,
    handleNearbyFacilityNavigate,
  } = useMapNavigationActions({
    currentDestination,
    userLocation,
    facilities,
    destinationFacilities,
    adminFacilities,
    adminRoads,
    navigationGateCandidate,
    multiSelectedFacilityIds,
    selectedFacilityData,
    transportType,
    routeStrategy,
    navigationMode,
    pushMessage,
    loadRouteService,
    setFacilityNavPolyline,
    setFacilityNavInfo,
    setFacilitySegmentPolylines,
    setSelectedSegmentIndex,
    setMultiRoutePolyline,
    setMultiRouteInfo,
    setNavTarget,
    resetRouteState,
    setRoutePolyline,
    setRouteInfo,
    setRouteSegmentPolylines,
    setNavigationGate,
    setNearbyLoading,
    setNearbySearched,
    setNearbyCategoryFilter,
    setNearbyResults,
    setIsFacilityNavMode,
    setFacilityNavStart,
    setFacilityNavEnd,
    setFacilityPreviewOpen,
    setManualFacilityIntroTip,
    setActiveTips,
    clearSearch,
    blurSearch,
    navMode,
    isFacilityNavMode,
    facilityNavStart,
    facilityNavEnd,
    setMultiSelectedFacilityIds,
    focusOnFacility,
  });

  const handlePreviewNavigate = () => {
    if (!selectedFacilityData || !currentDestination) return;
    lastNavigateKeyRef.current = `${currentDestination.id}:${selectedFacilityData.id}:${transportType}:${navigationMode}`;
    setFacilityPreviewOpen(false);
    handleNavigateTo(selectedFacilityData.id, selectedFacilityData.name);
  };

  const handleOpenIndoorNavigation = () => {
    if (!selectedFacilityData || !currentDestination) return;
    if (!hasIndoorLayout(currentDestination.id, selectedFacilityData.id)) return;

    const route = `/indoor?dest=${currentDestination.id}&building=${selectedFacilityData.id}`;
    addTab({ title: `${selectedFacilityData.name}-室内导航`, route, icon: 'map', closable: true });
    navigate(route);
    setFacilityPreviewOpen(false);
  };

  useEffect(() => {
    if (!currentDestination || !facilityParam) return;
    const target = facilities.find(f => f.id === facilityParam);
    if (!target) return;
    const key = `${currentDestination.id}:${facilityParam}`;
    if (autoNavKeyRef.current === key) return;
    autoNavKeyRef.current = key;
    handleFacilityClick(target.id);
  }, [currentDestination, facilityParam, facilities, handleFacilityClick]);

  useEffect(() => {
    if (canUseDiaryNavActions) return;
    setCapturedPhotos([]);
    setIsFinishingNav(false);
  }, [canUseDiaryNavActions, setCapturedPhotos, setIsFinishingNav]);

  useClassicRouteLoader({
    currentDestination,
    routeParam,
    facilities,
    adminFacilities,
    adminRoads,
    transportType,
    routeStrategy,
    navigationMode,
    pushMessage,
    loadRouteService,
    autoNavKeyRef,
    setNavMode,
    setMultiSelectedFacilityIds,
    setNavTarget,
    resetRouteState,
    setFacilityNavPolyline,
    setFacilityNavInfo,
    setFacilitySegmentPolylines,
    setSelectedSegmentIndex,
    setFacilityPreviewOpen,
    setMultiRoutePolyline,
    setMultiRouteInfo,
  });

  const clearNavigation = useMapNavigationReset({
    currentDestination,
    setNavTarget,
    resetRouteState,
    clearMultiRouteState,
    setSelectedFacility,
    setIsFacilityNavMode,
    setFacilityNavStart,
    setFacilityNavEnd,
    setFacilityNavPolyline,
    setFacilityNavInfo,
    setFacilitySegmentPolylines,
    setCurrentDestination,
    setMapCenter,
    setMapZoom,
    setSearchQuery,
    setFacilityPreviewOpen,
    setNearbyResults,
    setNearbyCategoryFilter,
    setNearbySearched,
    setNearbyLoading,
    setCapturedPhotos,
    setIsFinishingNav,
    setManualFacilityIntroTip,
    setSelectedSegmentIndex,
    lastNavigateKeyRef,
    searchInputRef,
  });

  const handleFinishNavigation = useCallback(() => {
    if (!canUseDiaryNavActions || isFinishingNav) return;
    const confirmed = window.confirm(`本次导航已拍 ${capturedPhotos.length} 张照片，是否结束导航并前往写日记？`);
    if (!confirmed) return;
    setIsFinishingNav(true);

    const targetName = navTarget?.name
      || (facilityParam ? (facilities.find((f) => f.id === facilityParam)?.name ?? '') : '');
    const routePreview = buildRoutePreviewImage(
      routePolyline,
      targetName ? `${targetName} 导航路线图` : '导航路线图'
    );
    const media = [
      ...capturedPhotos.map((url) => ({ type: 'image' as const, url })),
      ...(routePreview ? [{ type: 'image' as const, url: routePreview }] : []),
    ];

    openEditor({
      title: currentDestination ? `${currentDestination.name}导航记录` : '导航记录',
      content: '',
      destinationId: currentDestination?.id ?? '',
      destinationName: currentDestination?.name ?? '',
      media,
      rating: 5,
    });
    addTab({ title: '旅游日记', route: '/diary', icon: 'diary', closable: true });
    navigate('/diary');
    pushMessage({
      type: 'non-clickable',
      title: '导航已结束',
      content: `已带入${capturedPhotos.length}张照片${routePreview ? '和路线图' : ''}，请补充日记后发布`,
      source: 'navigation',
      recommendScore: 0.9,
    });
    setCapturedPhotos([]);
    setIsFinishingNav(false);
  }, [
    canUseDiaryNavActions,
    isFinishingNav,
    navTarget,
    facilityParam,
    facilities,
    routePolyline,
    currentDestination,
    openEditor,
    capturedPhotos,
    addTab,
    navigate,
    pushMessage,
    setCapturedPhotos,
    setIsFinishingNav,
  ]);

  const handleTipAction = (tip: Tip) => {
    if (tip.action?.type === 'navigate' && tip.facilityId) {
      handleFacilityClick(tip.facilityId);
    } else if (tip.action?.type === 'view') {
      pushMessage({ type: 'non-clickable', title: '查看详情', content: tip.action.text, source: 'tip', recommendScore: 0.8 });
    }
  };

  const handleNavTargetClick = (id: string, name: string) => {
    const dest = adminDestinations.find(d => d.id === id.replace('dest-', ''));
    if (dest) { setCurrentDestination(dest); setMapCenter([dest.location.lat, dest.location.lng]); setMapZoom(16); }
    setNavTarget({ id, name });
    setSearchQuery('');
    setSearchFocused(false);
  };

  useMapNavigationSync({
    currentDestination,
    isFacilityNavMode,
    navMode,
    facilityNavStart,
    facilityNavEnd,
    navTarget,
    facilities,
    transportType,
    routeStrategy,
    navigationMode,
    runFacilityNavPlan,
    handleNavigateTo,
    lastNavigateKeyRef,
  });

  const animatedRoute = useAnimatedPolyline(routePolyline);
  const animatedFacilityRoute = useAnimatedPolyline(facilityNavPolyline);
  const animatedMultiRoute = useAnimatedPolyline(multiRoutePolyline);
  const activeRouteProgress = isFacilityNavMode ? animatedFacilityRoute.progress : animatedRoute.progress;

  const animatedSegmentPolylines = useMemo(() => {
    const transformedSegments = activeSegmentPolylines.map((seg) => ({
      ...seg,
      points: transformPolyline(seg.points),
    }));
    return clipSegmentPolylinesByProgress(transformedSegments, activeRouteProgress);
  }, [activeRouteProgress, activeSegmentPolylines]);

  const animatedMultiRouteArrows = useMemo(
    () => computeMultiRouteArrows(animatedMultiRoute.points),
    [animatedMultiRoute.points]
  );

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

      <div className="absolute inset-0" onClick={blurSearch}>
        <MapContainer center={mapCenter} zoom={mapZoom} className="w-full h-full" zoomControl={false} preferCanvas={true}>
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://gaode.com">高德地图</a>'
            url="https://webrd0{s}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}"
            subdomains="1234"
          />
          <MapViewSync
            center={mapCenter}
            zoom={mapZoom}
          />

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

          {facilities.length > 0 && (
            <FacilityLayer
              facilities={facilities}
              selectedFacilityId={selectedFacility}
              highlightedFacilityIds={navMode === 'multi' ? multiSelectedFacilityIds : []}
              onFacilityClick={(id) => {
                handleFacilityClick(id);
                setSearchFocused(false);
              }}
            />
          )}

          {selectedFacilityData && facilityPreviewOpen && navMode === 'single' && (
            <FacilityPreviewPopup
              facility={selectedFacilityData}
              position={toGcj02Array(selectedFacilityData.lat, selectedFacilityData.lng)}
              canOpenIndoorNavigation={Boolean(currentDestination && hasIndoorLayout(currentDestination.id, selectedFacilityData.id))}
              nearbyLoading={nearbyLoading}
              nearbyResults={nearbyResults}
              nearbySearched={nearbySearched}
              nearbyCategoryFilter={nearbyCategoryFilter}
              nearbyCategoryOptions={nearbyCategoryOptions}
              displayedNearbyResults={displayedNearbyResults}
              onClose={() => setFacilityPreviewOpen(false)}
              onPreviewNavigate={handlePreviewNavigate}
              onSearchNearby={handleSearchNearby}
              onOpenIndoorNavigation={handleOpenIndoorNavigation}
              onNearbyCategoryChange={setNearbyCategoryFilter}
              onNearbyFacilityNavigate={handleNearbyFacilityNavigate}
            />
          )}

          {currentDestination && (
            <ViewportRoads destinationId={currentDestination.id} roads={adminRoads} facilityMap={facilityMap} />
          )}

          {routePolyline.length > 1 && activeSegmentPolylines.length === 0 && animatedRoute.points.length > 1 && (
            <Polyline positions={animatedRoute.points} color="#0ea5e9" weight={4} opacity={0.8} dashArray="8,4" />
          )}
          {animatedSegmentPolylines.map((seg, idx) => {
            const isSyn = seg.fromId.startsWith('syn-pt-') || seg.toId.startsWith('syn-pt-');
            return (
            <Polyline
              key={`segment-line-${idx}-${seg.fromId}-${seg.toId}`}
              positions={seg.points}
              color={segmentColor(seg.transportType)}
              weight={selectedSegmentIndex === idx ? 9 : 6}
              opacity={selectedSegmentIndex == null || selectedSegmentIndex === idx ? (isSyn ? 0.7 : 0.92) : 0.35}
              dashArray={isSyn ? '8,6' : undefined}
            />
          );
          })}
          {navigationGate && (
            <Marker position={toGcj02Array(navigationGate.lat, navigationGate.lng)}
              icon={L.divIcon({ html: '<div style="width:28px;height:28px;border-radius:50%;background:#f97316;border:3px solid white;box-shadow:0 2px 8px rgba(0,0,0,0.3);display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:bold;color:white;">G</div>', className: '', iconSize: [28, 28], iconAnchor: [14, 14] })}>
              <Popup>
                <div className="text-center">
                  <div className="font-bold text-sm">{navigationGate.name}</div>
                  <div className="text-xs text-gray-500 mt-1">导航入园口</div>
                </div>
              </Popup>
            </Marker>
          )}
          {facilityNavPolyline.length > 1 && animatedFacilityRoute.points.length > 1 && <Polyline positions={animatedFacilityRoute.points} color="#22c55e" weight={5} opacity={0.85} />}
          {multiRoutePolyline.length > 1 && animatedMultiRoute.points.length > 1 && <Polyline positions={animatedMultiRoute.points} color="#a855f7" weight={5} opacity={0.85} />}
          {animatedMultiRouteArrows.map((arrow, idx) => (
            <Marker
              key={`multi-arrow-${idx}`}
              position={arrow.position}
              icon={L.divIcon({
                html: `<div style="transform: rotate(${arrow.angle}deg); color: #7e22ce; font-size: 16px; font-weight: 700; line-height: 1;">➤</div>`,
                className: '',
                iconSize: [16, 16],
                iconAnchor: [8, 8],
              })}
              interactive={false}
              keyboard={false}
            />
          ))}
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
        navMode={navMode}
        isFacilityNavMode={isFacilityNavMode}
        currentDestination={currentDestination}
        facilities={facilities}
        transportType={transportType}
        navigationMode={navigationMode}
        routeStrategy={routeStrategy}
        routeInfo={routeInfo}
        facilityNavInfo={facilityNavInfo}
        multiRouteInfo={multiRouteInfo}
        multiSelectedFacilities={multiSelectedFacilities}
        navigationGate={navigationGate}
        facilityNavStart={facilityNavStart}
        facilityNavEnd={facilityNavEnd}
        searchQuery={searchQuery}
        searchFocused={searchFocused}
        filteredFacilities={filteredFacilities}
        filteredDestinations={filteredDestinations}
        searchInputRef={searchInputRef}
        onSearchQueryChange={setSearchQuery}
        onSearchFocus={focusSearch}
        onClearSearch={clearSearch}
        onNavModeChange={(mode) => {
          setNavMode(mode);
          if (mode === 'single') {
            clearMultiRouteState();
            return;
          }
          setNavTarget(null);
          resetRouteState();
          setIsFacilityNavMode(false);
          setFacilityNavStart(null);
          setFacilityNavEnd(null);
          setFacilityNavPolyline([]);
          setFacilityNavInfo(null);
          setFacilityPreviewOpen(false);
        }}
        onNavTargetClick={handleNavTargetClick}
        onFacilityClick={handleFacilityClick}
        onSetFacilityNavMode={() => {
          setIsFacilityNavMode(true);
          setSearchFocused(false);
          pushMessage({
            type: 'non-clickable',
            title: '设施导航',
            content: '请选择地图上的两个设施作为起点和终点',
            source: 'navigation',
            recommendScore: 0.7,
          });
        }}
        onPlanMultiRoute={runMultiRoutePlan}
        onClearMultiSelection={clearMultiRouteState}
        onNavigationModeChange={setNavigationMode}
        onRouteStrategyChange={setRouteStrategy}
        onSegmentSelect={setSelectedSegmentIndex}
        selectedSegmentIndex={selectedSegmentIndex}
        onClearNavigation={clearNavigation}
      />

      <MapControls
        userLocation={userLocation}
        onZoomIn={() => setMapZoom((z) => Math.min(z + 1, 19))}
        onZoomOut={() => setMapZoom((z) => Math.max(z - 1, 2))}
        onLocateMe={() => {
          if (!userLocation) return;
          setMapCenter([userLocation.lat, userLocation.lng]);
          setMapZoom(16);
        }}
      />

      <div className="absolute bottom-4 right-16 z-[30]">
        <div className="glass rounded-xl border border-white/60 shadow-md px-3 py-2.5 min-w-[132px]">
          <div className="text-[11px] font-semibold text-primary-800 mb-2">分段图例</div>
          <div className="space-y-1.5">
            {SEGMENT_LEGEND_ITEMS.map((item) => (
              <div key={item.mode} className="flex items-center gap-2">
                <span className="inline-block w-5 h-0.5 rounded-full" style={{ backgroundColor: item.color }} />
                <span className="text-[11px] text-text-secondary">{item.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <MapLegend currentDestination={currentDestination} />

      <TipsPanel
        tips={activeTips}
        visible={showTips}
        onRefresh={generateTips}
        onAction={handleTipAction}
        onClose={() => setShowTips(false)}
      />

      {canUseDiaryNavActions && (
        <div className="absolute top-4 right-4 z-[30] flex items-center gap-2">
          <CameraButton
            variant="floating"
            destinationId={currentDestination?.id}
            deferOpenDiary
            onCaptured={(url) => {
              setCapturedPhotos((prev) => [...prev, url]);
              pushMessage({
                type: 'non-clickable',
                title: '照片已加入导航记录',
                content: `当前已缓存 ${capturedPhotos.length + 1} 张`,
                source: 'camera',
                recommendScore: 0.8,
              });
            }}
          />
          <button
            onClick={handleFinishNavigation}
            disabled={isFinishingNav}
            className="h-10 px-3 rounded-full bg-rose-500 text-white text-xs font-semibold shadow-md hover:bg-rose-600 transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
          >
            {isFinishingNav ? '结束中...' : '结束导航'}
          </button>
        </div>
      )}

      {locationError && (
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-[30]">
          <div className="glass rounded-xl px-3 py-2 text-xs text-red-700 border border-red-300 shadow-sm">
            {locationError}
          </div>
        </div>
      )}

      {weatherError && (
        <div className="absolute top-16 right-4 z-[30]">
          <div className="glass rounded-xl px-3 py-2 text-xs text-amber-700 border border-amber-300 shadow-sm">
            {weatherError}
          </div>
        </div>
      )}
    </div>
  );
};

export default MapPage;
