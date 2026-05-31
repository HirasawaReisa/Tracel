import { create } from 'zustand';
import type { Destination } from '../../types';
import type { ShortestPathResult } from '../../utils/algorithms';
import { useAdminStore } from './admin';

interface MapState {
  currentDestination: Destination | null;
  isNavigating: boolean;
  userLocation: { lat: number; lng: number } | null;
  plannedRoute: ShortestPathResult | null;
  mapDataLoading: boolean;
  setCurrentDestination: (dest: Destination | null) => void;
  startNavigation: (dest: Destination) => void;
  stopNavigation: () => void;
  setUserLocation: (loc: { lat: number; lng: number } | null) => void;
  setPlannedRoute: (route: ShortestPathResult | null) => void;
  preloadDestinationData: (destinationId: string) => Promise<void>;
}

export const useMapStore = create<MapState>((set) => ({
  currentDestination: null,
  isNavigating: false,
  userLocation: null,
  plannedRoute: null,
  mapDataLoading: false,

  setCurrentDestination: (dest) => set({ currentDestination: dest }),
  startNavigation: (dest) => set({ currentDestination: dest, isNavigating: true }),
  stopNavigation: () => set({ isNavigating: false }),
  setUserLocation: (loc) => set({ userLocation: loc }),
  setPlannedRoute: (route) => set({ plannedRoute: route }),

  preloadDestinationData: async (destinationId) => {
    set({ mapDataLoading: true });
    try {
      await useAdminStore.getState().loadMapDataByDestination(destinationId);
    } finally {
      set({ mapDataLoading: false });
    }
  },
}));

