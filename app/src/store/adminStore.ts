import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Destination, Facility, Food, Road } from '../types';
import { DESTINATIONS, FOODS } from '../data/mockData';
import { invalidateRouteCache } from '../services/routeService';
import {
  ensureAdminCounters,
  getAdminDestCounter, setAdminDestCounter,
  getAdminFacCounter, setAdminFacCounter,
  getAdminFoodCounter, setAdminFoodCounter,
  getAdminRoadCounter, setAdminRoadCounter,
} from './preloadMapData';

interface AdminState {
  adminDestinations: Destination[];
  addDestination: (dest: Omit<Destination, 'id'>) => Promise<string>;
  updateDestination: (id: string, patch: Partial<Destination>) => Promise<void>;
  deleteDestination: (id: string) => Promise<void>;

  adminFacilities: Facility[];
  addFacility: (fac: Omit<Facility, 'id'>) => Promise<string>;
  updateFacility: (id: string, patch: Partial<Facility>) => Promise<void>;
  deleteFacility: (id: string) => Promise<void>;

  adminFoods: Food[];
  addFood: (food: Omit<Food, 'id'>) => Promise<string>;
  updateFood: (id: string, patch: Partial<Food>) => Promise<void>;
  deleteFood: (id: string) => Promise<void>;

  adminRoads: Road[];
  addRoad: (road: Omit<Road, 'id'>) => Promise<string>;
  updateRoad: (id: string, patch: Partial<Road>) => Promise<void>;
  deleteRoad: (id: string) => Promise<void>;
}

export const useAdminStore = create<AdminState>()(
  persist(
    (set) => ({
      adminDestinations: DESTINATIONS,
      adminFacilities: [],
      adminFoods: FOODS,
      adminRoads: [],

      addDestination: async (dest) => {
        const id = `dest-${getAdminDestCounter() + 1}`;
        setAdminDestCounter(getAdminDestCounter() + 1);
        set(state => ({
          adminDestinations: [...state.adminDestinations, { ...dest, id }],
        }));
        return id;
      },
      updateDestination: async (id, patch) => {
        set(state => ({
          adminDestinations: state.adminDestinations.map(d => d.id === id ? { ...d, ...patch } : d),
        }));
      },
      deleteDestination: async (id) => {
        set(state => ({
          adminDestinations: state.adminDestinations.filter(d => d.id !== id),
          adminFacilities: state.adminFacilities.filter(f => f.destinationId !== id),
          adminFoods: state.adminFoods.filter(f => f.destinationId !== id),
        }));
      },

      addFacility: async (fac) => {
        ensureAdminCounters();
        const id = `fac-${getAdminFacCounter() + 1}`;
        setAdminFacCounter(getAdminFacCounter() + 1);
        set(state => ({
          adminFacilities: [...state.adminFacilities, { ...fac, id }],
        }));
        invalidateRouteCache();
        return id;
      },
      updateFacility: async (id, patch) => {
        set(state => ({
          adminFacilities: state.adminFacilities.map(f => f.id === id ? { ...f, ...patch } : f),
        }));
        invalidateRouteCache();
      },
      deleteFacility: async (id) => {
        set(state => ({
          adminFacilities: state.adminFacilities.filter(f => f.id !== id),
        }));
        invalidateRouteCache();
      },

      addFood: async (food) => {
        const id = `food-${getAdminFoodCounter() + 1}`;
        setAdminFoodCounter(getAdminFoodCounter() + 1);
        set(state => ({
          adminFoods: [...state.adminFoods, { ...food, id }],
        }));
        return id;
      },
      updateFood: async (id, patch) => {
        set(state => ({
          adminFoods: state.adminFoods.map(f => f.id === id ? { ...f, ...patch } : f),
        }));
      },
      deleteFood: async (id) => {
        set(state => ({
          adminFoods: state.adminFoods.filter(f => f.id !== id),
        }));
      },

      addRoad: async (road) => {
        ensureAdminCounters();
        const id = `road-${getAdminRoadCounter() + 1}`;
        setAdminRoadCounter(getAdminRoadCounter() + 1);
        set(state => ({
          adminRoads: [...state.adminRoads, { ...road, id }],
        }));
        invalidateRouteCache();
        return id;
      },
      updateRoad: async (id, patch) => {
        set(state => ({
          adminRoads: state.adminRoads.map(r => r.id === id ? { ...r, ...patch } : r),
        }));
        invalidateRouteCache();
      },
      deleteRoad: async (id) => {
        set(state => ({
          adminRoads: state.adminRoads.filter(r => r.id !== id),
        }));
        invalidateRouteCache();
      },
    }),
    {
      name: 'tracel-admin',
      version: 3,
      partialize: (state) => ({
        adminDestinations: state.adminDestinations,
        adminFoods: state.adminFoods,
      }),
      migrate: (persisted: unknown, version: number) => {
        if (version < 3) {
          localStorage.removeItem('tracel-admin');
          return undefined;
        }
        return persisted;
      },
      merge: (persisted, current) => {
        const p = persisted as Partial<AdminState> | undefined;
        if (!p) return current;
        return { ...current, ...p };
      },
    }
  )
);
