import { useCallback, useMemo } from 'react';
import type { NavigationMode, TransportType } from '../utils/algorithms';
import type { Destination, Facility } from '../types';
import { isJunctionFacility } from '../utils/junction';

function getPreferredTransportFromMode(mode: NavigationMode, destinationType?: Destination['type']): TransportType {
  switch (mode) {
    case 'bicycle_only':
      return 'bicycle';
    case 'shuttle_only':
      return 'shuttle';
    case 'auto_fastest_mix':
      return destinationType === 'scenic' ? 'shuttle' : 'bicycle';
    default:
      return 'walk';
  }
}

type NavTarget = { id: string; name: string } | null;

type NearbyResult = {
  facility: Facility;
  distance: number;
  time: number;
};

export function useMapDerivedData(args: {
  adminFacilities: Facility[];
  currentDestination: Destination | null;
  selectedFacility: string | null;
  nearbyResults: NearbyResult[];
  nearbyCategoryFilter: string;
  multiSelectedFacilityIds: string[];
  navMode: 'single' | 'multi';
  navTarget: NavTarget;
  isFacilityNavSession: boolean;
  navigationMode: NavigationMode;
  mapZoom: number;
  setSelectedFacility: (id: string | null) => void;
  setMapCenter: (center: [number, number]) => void;
  setMapZoom: (zoom: number) => void;
}) {
  const destinationFacilities = useMemo(
    () => (args.currentDestination ? args.adminFacilities.filter((f) => f.destinationId === args.currentDestination!.id) : []),
    [args.adminFacilities, args.currentDestination]
  );

  const facilities = useMemo(
    () => destinationFacilities.filter((f) => !isJunctionFacility(f)),
    [destinationFacilities]
  );

  const selectedFacilityData = useMemo(
    () => (args.selectedFacility ? facilities.find((f) => f.id === args.selectedFacility) ?? null : null),
    [args.selectedFacility, facilities]
  );

  const nearbyCategoryOptions = useMemo(
    () => Array.from(new Set(args.nearbyResults.map((item) => item.facility.category).filter(Boolean))),
    [args.nearbyResults]
  );

  const displayedNearbyResults = useMemo(
    () => (
      args.nearbyCategoryFilter === 'all'
        ? args.nearbyResults
        : args.nearbyResults.filter((item) => item.facility.category === args.nearbyCategoryFilter)
    ),
    [args.nearbyResults, args.nearbyCategoryFilter]
  );

  const facilityMap = useMemo(() => {
    const map = new Map<string, (typeof destinationFacilities)[number]>();
    for (const f of destinationFacilities) map.set(f.id, f);
    return map;
  }, [destinationFacilities]);

  const multiSelectedFacilities = useMemo(
    () => args.multiSelectedFacilityIds
      .map((id) => facilities.find((f) => f.id === id))
      .filter((f): f is (typeof facilities)[number] => Boolean(f)),
    [args.multiSelectedFacilityIds, facilities]
  );

  const isFacilityNavActive = useMemo(
    () => Boolean(
      args.currentDestination
      && args.navMode === 'single'
      && args.navTarget
      && !args.navTarget.id.startsWith('dest-')
    ),
    [args.currentDestination, args.navMode, args.navTarget]
  );

  const canUseDiaryNavActions = args.isFacilityNavSession || isFacilityNavActive;

  const transportType = useMemo(
    () => getPreferredTransportFromMode(args.navigationMode, args.currentDestination?.type),
    [args.navigationMode, args.currentDestination?.type]
  );

  const getFocusZoom = useCallback((currentZoom: number): number => {
    if (currentZoom >= 17) return currentZoom;
    if (currentZoom >= 15) return 17;
    return 16;
  }, []);

  const focusOnFacility = useCallback((fac: (typeof facilities)[number]) => {
    args.setSelectedFacility(fac.id);
    args.setMapCenter([fac.lat, fac.lng]);
    args.setMapZoom(getFocusZoom(args.mapZoom));
  }, [args, getFocusZoom]);

  return {
    destinationFacilities,
    facilities,
    selectedFacilityData,
    nearbyCategoryOptions,
    displayedNearbyResults,
    facilityMap,
    multiSelectedFacilities,
    isFacilityNavActive,
    canUseDiaryNavActions,
    transportType,
    focusOnFacility,
  };
}
