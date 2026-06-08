import { useEffect } from 'react';
import type { MutableRefObject } from 'react';
import type { Destination, Facility } from '../types';
import type { NavigationMode, RouteStrategy, TransportType } from '../utils/algorithms';

export function useMapNavigationSync(args: {
  currentDestination: Destination | null;
  isFacilityNavMode: boolean;
  navMode: 'single' | 'multi';
  facilityNavStart: string | null;
  facilityNavEnd: string | null;
  navTarget: { id: string; name: string } | null;
  facilities: Facility[];
  transportType: TransportType;
  routeStrategy: RouteStrategy;
  navigationMode: NavigationMode;
  runFacilityNavPlan: (startId: string, endId: string, announce: boolean) => void;
  handleNavigateTo: (facilityId: string, name: string, silent?: boolean) => void;
  lastNavigateKeyRef: MutableRefObject<string>;
}) {
  const {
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
  } = args;

  useEffect(() => {
    if (!currentDestination) return;

    if (isFacilityNavMode && facilityNavStart && facilityNavEnd) {
      runFacilityNavPlan(facilityNavStart, facilityNavEnd, false);
      return;
    }

    if (navTarget && !isFacilityNavMode && !navTarget.id.startsWith('dest-')) {
      if (navMode !== 'single') return;
      const fac = facilities.find((f) => f.id === navTarget.id);
      if (fac) {
        const navKey = `${currentDestination.id}:${navTarget.id}:${transportType}:${routeStrategy}:${navigationMode}`;
        if (lastNavigateKeyRef.current === navKey) return;
        lastNavigateKeyRef.current = navKey;
        handleNavigateTo(fac.id, fac.name, true);
      }
    }
  }, [
    transportType,
    routeStrategy,
    navigationMode,
    currentDestination,
    isFacilityNavMode,
    navMode,
    facilityNavStart,
    facilityNavEnd,
    navTarget,
    facilities,
    runFacilityNavPlan,
    handleNavigateTo,
    lastNavigateKeyRef,
  ]);
}
