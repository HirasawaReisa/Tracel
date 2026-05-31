import { useCallback, useMemo, useState } from 'react';
import type { NavigationMode, RouteStrategy } from '../utils/algorithms';
import type { NearbyReachableFacility, RouteSegmentPolyline, RouteSegmentSummary } from '../services/routeService';
import { computeMultiRouteArrows } from '../pages/mapPageUtils';

type NavTarget = { id: string; name: string } | null;
type Gate = { id: string; name: string; lat: number; lng: number } | null;
type RouteInfo = { time: number; distance: number; segments?: RouteSegmentSummary[] } | null;
type FacilityNavInfo = { time: number; distance: number; startName: string; endName: string; segments?: RouteSegmentSummary[] } | null;

export function useMapNavigationState() {
  const [navTarget, setNavTarget] = useState<NavTarget>(null);
  const [navMode, setNavMode] = useState<'single' | 'multi'>('single');

  const [mapCenter, setMapCenter] = useState<[number, number]>([39.9163, 116.3972]);
  const [mapZoom, setMapZoom] = useState(13);
  const [routePolyline, setRoutePolyline] = useState<[number, number][]>([]);
  const [selectedFacility, setSelectedFacility] = useState<string | null>(null);
  const [facilityPreviewOpen, setFacilityPreviewOpen] = useState(false);
  const [nearbyResults, setNearbyResults] = useState<NearbyReachableFacility[]>([]);
  const [nearbyCategoryFilter, setNearbyCategoryFilter] = useState<string>('all');
  const [nearbyLoading, setNearbyLoading] = useState(false);
  const [nearbySearched, setNearbySearched] = useState(false);
  const [routeInfo, setRouteInfo] = useState<RouteInfo>(null);
  const [navigationMode, setNavigationMode] = useState<NavigationMode>('auto_fastest_mix');
  const [routeStrategy, setRouteStrategy] = useState<RouteStrategy>('fastest');
  const [navigationGate, setNavigationGate] = useState<Gate>(null);

  const [isFacilityNavMode, setIsFacilityNavMode] = useState(false);
  const [facilityNavStart, setFacilityNavStart] = useState<string | null>(null);
  const [facilityNavEnd, setFacilityNavEnd] = useState<string | null>(null);
  const [facilityNavPolyline, setFacilityNavPolyline] = useState<[number, number][]>([]);
  const [facilityNavInfo, setFacilityNavInfo] = useState<FacilityNavInfo>(null);
  const [routeSegmentPolylines, setRouteSegmentPolylines] = useState<RouteSegmentPolyline[]>([]);
  const [facilitySegmentPolylines, setFacilitySegmentPolylines] = useState<RouteSegmentPolyline[]>([]);
  const [selectedSegmentIndex, setSelectedSegmentIndex] = useState<number | null>(null);
  const [multiSelectedFacilityIds, setMultiSelectedFacilityIds] = useState<string[]>([]);
  const [multiRoutePolyline, setMultiRoutePolyline] = useState<[number, number][]>([]);
  const [multiRouteInfo, setMultiRouteInfo] = useState<{ time: number; distance: number } | null>(null);
  const [capturedPhotos, setCapturedPhotos] = useState<string[]>([]);
  const [isFinishingNav, setIsFinishingNav] = useState(false);

  const resetRouteState = useCallback(() => {
    setRoutePolyline([]);
    setRouteInfo(null);
    setRouteSegmentPolylines([]);
    setSelectedSegmentIndex(null);
    setNavigationGate(null);
  }, []);

  const clearMultiRouteState = useCallback(() => {
    setMultiSelectedFacilityIds([]);
    setMultiRoutePolyline([]);
    setMultiRouteInfo(null);
  }, []);

  const activeSegmentPolylines = useMemo(
    () => (isFacilityNavMode ? facilitySegmentPolylines : routeSegmentPolylines),
    [isFacilityNavMode, facilitySegmentPolylines, routeSegmentPolylines]
  );

  const multiRouteArrows = useMemo(
    () => computeMultiRouteArrows(multiRoutePolyline),
    [multiRoutePolyline]
  );

  return {
    navTarget,
    setNavTarget,
    navMode,
    setNavMode,
    mapCenter,
    setMapCenter,
    mapZoom,
    setMapZoom,
    routePolyline,
    setRoutePolyline,
    selectedFacility,
    setSelectedFacility,
    facilityPreviewOpen,
    setFacilityPreviewOpen,
    nearbyResults,
    setNearbyResults,
    nearbyCategoryFilter,
    setNearbyCategoryFilter,
    nearbyLoading,
    setNearbyLoading,
    nearbySearched,
    setNearbySearched,
    routeInfo,
    setRouteInfo,
    navigationMode,
    setNavigationMode,
    routeStrategy,
    setRouteStrategy,
    navigationGate,
    setNavigationGate,
    isFacilityNavMode,
    setIsFacilityNavMode,
    facilityNavStart,
    setFacilityNavStart,
    facilityNavEnd,
    setFacilityNavEnd,
    facilityNavPolyline,
    setFacilityNavPolyline,
    facilityNavInfo,
    setFacilityNavInfo,
    routeSegmentPolylines,
    setRouteSegmentPolylines,
    facilitySegmentPolylines,
    setFacilitySegmentPolylines,
    selectedSegmentIndex,
    setSelectedSegmentIndex,
    multiSelectedFacilityIds,
    setMultiSelectedFacilityIds,
    multiRoutePolyline,
    setMultiRoutePolyline,
    multiRouteInfo,
    setMultiRouteInfo,
    capturedPhotos,
    setCapturedPhotos,
    isFinishingNav,
    setIsFinishingNav,
    resetRouteState,
    clearMultiRouteState,
    activeSegmentPolylines,
    multiRouteArrows,
  };
}
