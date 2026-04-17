import { create } from 'zustand';
import type { Destination } from '../types';
import type { ShortestPathResult } from '../utils/algorithms';

interface NavigationState {
  currentDestination: Destination | null;
  isNavigating: boolean;
  userLocation: { lat: number; lng: number } | null;
  plannedRoute: ShortestPathResult | null;
  setCurrentDestination: (dest: Destination | null) => void;
  startNavigation: (dest: Destination) => void;
  stopNavigation: () => void;
  setUserLocation: (loc: { lat: number; lng: number } | null) => void;
  setPlannedRoute: (route: ShortestPathResult | null) => void;
}

export const useNavigationStore = create<NavigationState>((set) => ({
  currentDestination: null,
  isNavigating: false,
  userLocation: null,
  plannedRoute: null,

  setCurrentDestination: (dest) => set({ currentDestination: dest }),
  startNavigation: (dest) => set({ currentDestination: dest, isNavigating: true }),
  stopNavigation: () => set({ isNavigating: false }),
  setUserLocation: (loc) => set({ userLocation: loc }),
  setPlannedRoute: (route) => set({ plannedRoute: route }),
}));
