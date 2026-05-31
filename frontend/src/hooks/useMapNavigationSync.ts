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
  useEffect(() => {
    if (!args.currentDestination) return;

    if (args.isFacilityNavMode && args.facilityNavStart && args.facilityNavEnd) {
      args.runFacilityNavPlan(args.facilityNavStart, args.facilityNavEnd, false);
      return;
    }

    if (args.navTarget && !args.isFacilityNavMode && !args.navTarget.id.startsWith('dest-')) {
      if (args.navMode !== 'single') return;
      const fac = args.facilities.find((f) => f.id === args.navTarget!.id);
      if (fac) {
        const navKey = `${args.currentDestination.id}:${args.navTarget.id}:${args.transportType}:${args.routeStrategy}:${args.navigationMode}`;
        if (args.lastNavigateKeyRef.current === navKey) return;
        args.lastNavigateKeyRef.current = navKey;
        args.handleNavigateTo(fac.id, fac.name, true);
      }
    }
  }, [
    args.transportType,
    args.routeStrategy,
    args.navigationMode,
    args.currentDestination,
    args.isFacilityNavMode,
    args.navMode,
    args.facilityNavStart,
    args.facilityNavEnd,
    args.navTarget,
    args.facilities,
    args.runFacilityNavPlan,
    args.handleNavigateTo,
    args.lastNavigateKeyRef,
  ]);
}
