import { useCallback } from 'react';
import type { MutableRefObject, RefObject } from 'react';
import type { Destination } from '../types';
import type { NearbyReachableFacility, RouteSegmentPolyline, RouteSegmentSummary } from '../services/routeService';

type ResetArgs = {
  currentDestination: Destination | null;
  setNavTarget: (v: { id: string; name: string } | null) => void;
  resetRouteState: () => void;
  clearMultiRouteState: () => void;
  setSelectedFacility: (v: string | null) => void;
  setIsFacilityNavMode: (v: boolean) => void;
  setFacilityNavStart: (v: string | null) => void;
  setFacilityNavEnd: (v: string | null) => void;
  setFacilityNavPolyline: (v: [number, number][]) => void;
  setFacilityNavInfo: (v: { time: number; distance: number; startName: string; endName: string; segments?: RouteSegmentSummary[] } | null) => void;
  setFacilitySegmentPolylines: (v: RouteSegmentPolyline[]) => void;
  setCurrentDestination: (v: Destination | null) => void;
  setMapCenter: (v: [number, number]) => void;
  setMapZoom: (v: number) => void;
  setSearchQuery: (v: string) => void;
  setFacilityPreviewOpen: (v: boolean) => void;
  setNearbyResults: (v: NearbyReachableFacility[]) => void;
  setNearbyCategoryFilter: (v: string) => void;
  setNearbySearched: (v: boolean) => void;
  setNearbyLoading: (v: boolean) => void;
  setCapturedPhotos: (v: string[]) => void;
  setIsFinishingNav: (v: boolean) => void;
  setManualFacilityIntroTip: (v: null) => void;
  setSelectedSegmentIndex: (v: number | null) => void;
  lastNavigateKeyRef: MutableRefObject<string>;
  searchInputRef: RefObject<HTMLInputElement>;
};

export function useMapNavigationReset(args: ResetArgs) {
  const {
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
  } = args;

  return useCallback(() => {
    const resetCenter: [number, number] = currentDestination
      ? [currentDestination.location.lat, currentDestination.location.lng]
      : [30.0, 114.0];
    setNavTarget(null);
    resetRouteState();
    clearMultiRouteState();
    setSelectedFacility(null);
    setIsFacilityNavMode(false);
    setFacilityNavStart(null);
    setFacilityNavEnd(null);
    setFacilityNavPolyline([]);
    setFacilityNavInfo(null);
    setFacilitySegmentPolylines([]);
    setCurrentDestination(null);
    setMapCenter(resetCenter);
    setMapZoom(13);
    setSearchQuery('');
    setFacilityPreviewOpen(false);
    setNearbyResults([]);
    setNearbyCategoryFilter('all');
    setNearbySearched(false);
    setNearbyLoading(false);
    setCapturedPhotos([]);
    setIsFinishingNav(false);
    setManualFacilityIntroTip(null);
    setSelectedSegmentIndex(null);
    lastNavigateKeyRef.current = '';
    searchInputRef.current?.focus();
  }, [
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
  ]);
}
