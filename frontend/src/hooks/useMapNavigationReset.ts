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
  return useCallback(() => {
    const resetCenter: [number, number] = args.currentDestination
      ? [args.currentDestination.location.lat, args.currentDestination.location.lng]
      : [30.0, 114.0];
    args.setNavTarget(null);
    args.resetRouteState();
    args.clearMultiRouteState();
    args.setSelectedFacility(null);
    args.setIsFacilityNavMode(false);
    args.setFacilityNavStart(null);
    args.setFacilityNavEnd(null);
    args.setFacilityNavPolyline([]);
    args.setFacilityNavInfo(null);
    args.setFacilitySegmentPolylines([]);
    args.setCurrentDestination(null);
    args.setMapCenter(resetCenter);
    args.setMapZoom(13);
    args.setSearchQuery('');
    args.setFacilityPreviewOpen(false);
    args.setNearbyResults([]);
    args.setNearbyCategoryFilter('all');
    args.setNearbySearched(false);
    args.setNearbyLoading(false);
    args.setCapturedPhotos([]);
    args.setIsFinishingNav(false);
    args.setManualFacilityIntroTip(null);
    args.setSelectedSegmentIndex(null);
    args.lastNavigateKeyRef.current = '';
    args.searchInputRef.current?.focus();
  }, [args]);
}
