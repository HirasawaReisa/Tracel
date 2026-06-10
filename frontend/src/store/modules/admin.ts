import { create } from 'zustand';
import type { Destination, Facility, Food, Road, TourRoute } from '../../types';
import { api, fetchAllPages } from '../../lib/api';
import { invalidateRouteCache } from '../../services/routeService';

interface AdminState {
  adminDestinations: Destination[];
  adminFacilities: Facility[];
  adminFoods: Food[];
  adminRoads: Road[];
  adminTourRoutes: TourRoute[];
  loading: boolean;
  initialized: boolean;
  foodsLoaded: boolean;
  tourRoutesLoaded: boolean;
  loadedMapDestinations: string[];
  mapDataLoadedAt: Record<string, number>;
  ensureDestinationsLoaded: () => Promise<void>;
  ensureFoodsLoaded: () => Promise<void>;
  ensureTourRoutesLoaded: () => Promise<void>;
  loadBaseData: () => Promise<void>;
  loadMapDataByDestination: (destinationId: string, force?: boolean) => Promise<void>;
  loadFoods: (force?: boolean) => Promise<void>;
  loadTourRoutes: (force?: boolean) => Promise<void>;
  addDestination: (dest: Omit<Destination, 'id' | 'rating' | 'ratingCount' | 'hotScore' | 'visitCount'> & Partial<Pick<Destination, 'hotScore' | 'visitCount'>>) => Promise<string>;
  updateDestination: (id: string, patch: Partial<Omit<Destination, 'rating' | 'ratingCount'>>) => Promise<void>;
  deleteDestination: (id: string) => Promise<void>;
  rateDestination: (id: string, score: number) => Promise<void>;
  viewDestination: (id: string) => Promise<void>;
  updateDestinationLocal: (id: string, patch: Partial<Destination>) => void;
  addFacility: (fac: Omit<Facility, 'id'>) => Promise<string>;
  updateFacility: (id: string, patch: Partial<Facility>) => Promise<void>;
  deleteFacility: (id: string) => Promise<void>;
  addFood: (food: Omit<Food, 'id' | 'hotScore' | 'rating' | 'ratingCount' | 'hasRated'>) => Promise<string>;
  updateFood: (id: string, patch: Partial<Omit<Food, 'hotScore' | 'rating' | 'ratingCount' | 'hasRated'>>) => Promise<void>;
  deleteFood: (id: string) => Promise<void>;
  rateFood: (id: string, score: number) => Promise<void>;
  viewFood: (id: string) => Promise<void>;
  addRoad: (road: Omit<Road, 'id'>) => Promise<string>;
  updateRoad: (id: string, patch: Partial<Road>) => Promise<void>;
  deleteRoad: (id: string) => Promise<void>;
}

let baseDataLoadingPromise: Promise<void> | null = null;
let destinationsLoadingPromise: Promise<void> | null = null;
let foodsLoadingPromise: Promise<void> | null = null;
let tourRoutesLoadingPromise: Promise<void> | null = null;
const MAP_DATA_TTL_MS = 5 * 60 * 1000;

function stableHash(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function simulatedCongestionFactorByRoad(road: Pick<Road, 'id' | 'fromFacilityId' | 'toFacilityId'>): number {
  const h = stableHash(`${road.id}|${road.fromFacilityId}|${road.toFacilityId}`);
  const ratio = h / 0xffffffff;
  const value = 0.45 + ratio * 0.55;
  return Number(value.toFixed(2));
}

function normalizeRoad(road: Road): Road {
  const raw = typeof road.congestionFactor === 'number' ? road.congestionFactor : simulatedCongestionFactorByRoad(road);
  const clamped = Math.min(1, Math.max(1e-3, raw));
  const normalizedByMode = road.congestionByMode
    ? Object.fromEntries(
        Object.entries(road.congestionByMode).map(([k, v]) => {
          const val = typeof v === 'number' ? Math.min(1, Math.max(1e-3, v)) : clamped;
          return [k, Number(val.toFixed(3))];
        })
      ) as Road['congestionByMode']
    : undefined;
  return { ...road, congestionFactor: Number(clamped.toFixed(3)), congestionByMode: normalizedByMode };
}

function normalizeFacilityGate<T extends Partial<Facility>>(facility: T): T {
  const isGate = typeof facility.is_gate === 'boolean'
    ? facility.is_gate
    : typeof facility.isGate === 'boolean'
      ? facility.isGate
      : undefined;
  if (isGate === undefined) return facility;
  return { ...facility, is_gate: isGate, isGate };
}

function toFacilityApiPayload(facility: Omit<Facility, 'id'> | Facility) {
  const isGate = typeof facility.is_gate === 'boolean'
    ? facility.is_gate
    : typeof facility.isGate === 'boolean'
      ? facility.isGate
      : false;
  return {
    ...facility,
    is_gate: isGate,
    isGate,
  };
}

const nextId = (items: { id: string }[], prefix: string) => {
  const max = items.reduce((acc, item) => {
    const num = Number(item.id.replace(prefix, ''));
    return Number.isFinite(num) ? Math.max(acc, num) : acc;
  }, 0);
  return `${prefix}${max + 1}`;
};

export const useAdminStore = create<AdminState>((set, get) => ({
  adminDestinations: [],
  adminFacilities: [],
  adminFoods: [],
  adminRoads: [],
  adminTourRoutes: [],
  loading: false,
  initialized: false,
  foodsLoaded: false,
  tourRoutesLoaded: false,
  loadedMapDestinations: [],
  mapDataLoadedAt: {},

  ensureDestinationsLoaded: async () => {
    if (get().adminDestinations.length > 0) return;
    if (destinationsLoadingPromise) return destinationsLoadingPromise;
    destinationsLoadingPromise = (async () => {
      const destinations = await fetchAllPages<Destination>('/destinations');
      set((s) => ({ ...s, adminDestinations: destinations }));
    })().finally(() => {
      destinationsLoadingPromise = null;
    });
    return destinationsLoadingPromise;
  },

  ensureFoodsLoaded: async () => {
    if (get().foodsLoaded) return;
    await get().loadFoods();
  },

  ensureTourRoutesLoaded: async () => {
    if (get().tourRoutesLoaded) return;
    await get().loadTourRoutes();
  },

  loadBaseData: async () => {
    if (get().initialized) return;
    if (baseDataLoadingPromise) return baseDataLoadingPromise;
    set({ loading: true });
    baseDataLoadingPromise = (async () => {
      try {
        await get().ensureDestinationsLoaded();
        const destinations = get().adminDestinations;
        set({
          adminDestinations: destinations,
          initialized: true,
          loading: false,
        });
      } catch (error) {
        set((s) => ({ ...s, loading: false }));
        throw error;
      } finally {
        baseDataLoadingPromise = null;
      }
    })();
    return baseDataLoadingPromise;
  },

  loadMapDataByDestination: async (destinationId: string, force = false) => {
    const refresh = async () => {
      const [facilitiesRes, roadsRes] = await Promise.all([
        fetchAllPages<Facility>(`/facilities?destinationId=${destinationId}`),
        api.get<{ data: Road[] }>(`/roads?destinationId=${destinationId}`),
      ]);
      const normalizedRoads = roadsRes.data.map((road) => normalizeRoad(road));
      const now = Date.now();
      set((s) => {
        const otherFacilities = s.adminFacilities.filter((f) => f.destinationId !== destinationId);
        const otherRoads = s.adminRoads.filter((r) => r.destinationId !== destinationId);
        return {
          adminFacilities: [...otherFacilities, ...facilitiesRes.map((f) => normalizeFacilityGate(f))],
          adminRoads: [...otherRoads, ...normalizedRoads],
          loadedMapDestinations: Array.from(new Set([...s.loadedMapDestinations, destinationId])),
          mapDataLoadedAt: { ...s.mapDataLoadedAt, [destinationId]: now },
        };
      });
      invalidateRouteCache();
    };

    const state = get();
    const isLoaded = state.loadedMapDestinations.includes(destinationId);
    const loadedAt = state.mapDataLoadedAt[destinationId] ?? 0;
    const isFresh = !force && isLoaded && Date.now() - loadedAt < MAP_DATA_TTL_MS;
    if (isFresh) return;

    if (isLoaded) {
      void refresh();
      return;
    }

    await refresh();
  },

  loadFoods: async (force = false) => {
    const state = get();
    if (state.foodsLoaded && !force) return;
    if (foodsLoadingPromise) return foodsLoadingPromise;
    foodsLoadingPromise = (async () => {
      const foods = await fetchAllPages<Food>('/foods');
      set({ adminFoods: foods, foodsLoaded: true });
    })().finally(() => {
      foodsLoadingPromise = null;
    });
    return foodsLoadingPromise;
  },

  loadTourRoutes: async (force = false) => {
    const state = get();
    if (state.tourRoutesLoaded && !force) return;
    if (tourRoutesLoadingPromise) return tourRoutesLoadingPromise;
    tourRoutesLoadingPromise = (async () => {
      const routes = await fetchAllPages<TourRoute>('/tour-routes');
      set({ adminTourRoutes: routes, tourRoutesLoaded: true });
    })().finally(() => {
      tourRoutesLoadingPromise = null;
    });
    return tourRoutesLoadingPromise;
  },

  addDestination: async (dest) => {
    const id = nextId(get().adminDestinations, 'dest-');
    const payload: Destination = {
      ...dest,
      id,
      hotScore: dest.hotScore ?? 0,
      rating: null,
      ratingCount: null,
      visitCount: dest.visitCount ?? 0,
    };
    await api.post<{ id: string }>('/destinations', payload);
    set((s) => ({ adminDestinations: [...s.adminDestinations, payload] }));
    return id;
  },

  updateDestination: async (id, patch) => {
    const current = get().adminDestinations.find((d) => d.id === id);
    if (!current) return;
    const next = { ...current, ...patch };
    await api.put<void>(`/destinations/${id}`, next);
    set((s) => ({ adminDestinations: s.adminDestinations.map((d) => (d.id === id ? next : d)) }));
  },

  deleteDestination: async (id) => {
    await api.delete<void>(`/destinations/${id}`);
    set((s) => ({
      adminDestinations: s.adminDestinations.filter((d) => d.id !== id),
      adminFacilities: s.adminFacilities.filter((f) => f.destinationId !== id),
      adminFoods: s.adminFoods.filter((f) => f.destinationId !== id),
      adminRoads: s.adminRoads.filter((r) => r.destinationId !== id),
      adminTourRoutes: s.adminTourRoutes.filter((r) => r.destinationId !== id),
      loadedMapDestinations: s.loadedMapDestinations.filter((x) => x !== id),
      mapDataLoadedAt: Object.fromEntries(Object.entries(s.mapDataLoadedAt).filter(([k]) => k !== id)),
    }));
    invalidateRouteCache();
  },

  rateDestination: async (id, score) => {
    const res = await api.post<{ rating: number; ratingCount: number }>(`/destinations/${id}/rate`, { score });
    set((s) => ({
      adminDestinations: s.adminDestinations.map((d) => (
        d.id === id ? { ...d, rating: res.rating, ratingCount: res.ratingCount } : d
      )),
    }));
  },

  updateDestinationLocal: (id, patch) => {
    set((s) => ({
      adminDestinations: s.adminDestinations.map((d) => (d.id === id ? { ...d, ...patch } : d)),
    }));
  },

  viewDestination: async (id) => {
    await api.post<void>(`/destinations/${id}/view`, {});
    set((s) => ({
      adminDestinations: s.adminDestinations.map((d) => (
        d.id === id
          ? { ...d, hotScore: (d.hotScore ?? 0) + 1, visitCount: (d.visitCount ?? 0) + 1 }
          : d
      )),
    }));
  },

  addFacility: async (fac) => {
    const id = nextId(get().adminFacilities, 'fac-');
    const payload: Facility = normalizeFacilityGate({ ...fac, id });
    await api.post<{ id: string }>('/facilities', toFacilityApiPayload(payload));
    set((s) => ({
      adminFacilities: [...s.adminFacilities, payload],
      loadedMapDestinations: s.loadedMapDestinations.filter((x) => x !== payload.destinationId),
      mapDataLoadedAt: Object.fromEntries(Object.entries(s.mapDataLoadedAt).filter(([k]) => k !== payload.destinationId)),
    }));
    invalidateRouteCache();
    return id;
  },

  updateFacility: async (id, patch) => {
    const current = get().adminFacilities.find((f) => f.id === id);
    if (!current) return;
    const next: Facility = normalizeFacilityGate({ ...current, ...patch });
    await api.put<void>(`/facilities/${id}`, toFacilityApiPayload(next));
    set((s) => ({
      adminFacilities: s.adminFacilities.map((f) => (f.id === id ? next : f)),
      loadedMapDestinations: s.loadedMapDestinations.filter((x) => x !== next.destinationId),
      mapDataLoadedAt: Object.fromEntries(Object.entries(s.mapDataLoadedAt).filter(([k]) => k !== next.destinationId)),
    }));
    invalidateRouteCache();
  },

  deleteFacility: async (id) => {
    const current = get().adminFacilities.find((f) => f.id === id);
    await api.delete<void>(`/facilities/${id}`);
    set((s) => ({
      adminFacilities: s.adminFacilities.filter((f) => f.id !== id),
      adminRoads: s.adminRoads.filter((r) => r.fromFacilityId !== id && r.toFacilityId !== id),
      loadedMapDestinations: current ? s.loadedMapDestinations.filter((x) => x !== current.destinationId) : s.loadedMapDestinations,
      mapDataLoadedAt: current
        ? Object.fromEntries(Object.entries(s.mapDataLoadedAt).filter(([k]) => k !== current.destinationId))
        : s.mapDataLoadedAt,
    }));
    invalidateRouteCache();
  },

  addFood: async (food) => {
    const id = nextId(get().adminFoods, 'food-');
    const payload: Food = {
      ...food,
      id,
      hotScore: 0,
      rating: null,
      ratingCount: 0,
      hasRated: false,
    };
    await api.post<{ id: string }>('/foods', payload);
    set((s) => ({ adminFoods: [...s.adminFoods, payload] }));
    return id;
  },

  updateFood: async (id, patch) => {
    const current = get().adminFoods.find((f) => f.id === id);
    if (!current) return;
    const next = { ...current, ...patch };
    await api.put<void>(`/foods/${id}`, next);
    set((s) => ({ adminFoods: s.adminFoods.map((f) => (f.id === id ? next : f)) }));
  },

  deleteFood: async (id) => {
    await api.delete<void>(`/foods/${id}`);
    set((s) => ({ adminFoods: s.adminFoods.filter((f) => f.id !== id) }));
  },

  rateFood: async (id, score) => {
    const res = await api.post<{ rating: number; ratingCount: number }>(`/foods/${id}/rate`, { score });
    set((s) => ({
      adminFoods: s.adminFoods.map((f) => (
        f.id === id ? { ...f, rating: res.rating, ratingCount: res.ratingCount, hasRated: true } : f
      )),
    }));
  },

  viewFood: async (id) => {
    await api.post<void>(`/foods/${id}/view`, {});
    set((s) => ({
      adminFoods: s.adminFoods.map((f) => (
        f.id === id ? { ...f, hotScore: (f.hotScore ?? 0) + 1 } : f
      )),
    }));
  },

  addRoad: async (road) => {
    const id = nextId(get().adminRoads, 'road-');
    const payload: Road = normalizeRoad({ ...road, id } as Road);
    await api.post<{ id: string }>('/roads', payload);
    set((s) => ({
      adminRoads: [...s.adminRoads, payload],
      loadedMapDestinations: s.loadedMapDestinations.filter((x) => x !== payload.destinationId),
      mapDataLoadedAt: Object.fromEntries(Object.entries(s.mapDataLoadedAt).filter(([k]) => k !== payload.destinationId)),
    }));
    invalidateRouteCache();
    return id;
  },

  updateRoad: async (id, patch) => {
    const current = get().adminRoads.find((r) => r.id === id);
    if (!current) return;
    const next = normalizeRoad({ ...current, ...patch } as Road);
    await api.put<void>(`/roads/${id}`, next);
    set((s) => ({
      adminRoads: s.adminRoads.map((r) => (r.id === id ? next : r)),
      loadedMapDestinations: s.loadedMapDestinations.filter((x) => x !== next.destinationId),
      mapDataLoadedAt: Object.fromEntries(Object.entries(s.mapDataLoadedAt).filter(([k]) => k !== next.destinationId)),
    }));
    invalidateRouteCache();
  },

  deleteRoad: async (id) => {
    const current = get().adminRoads.find((r) => r.id === id);
    await api.delete<void>(`/roads/${id}`);
    set((s) => ({
      adminRoads: s.adminRoads.filter((r) => r.id !== id),
      loadedMapDestinations: current ? s.loadedMapDestinations.filter((x) => x !== current.destinationId) : s.loadedMapDestinations,
      mapDataLoadedAt: current
        ? Object.fromEntries(Object.entries(s.mapDataLoadedAt).filter(([k]) => k !== current.destinationId))
        : s.mapDataLoadedAt,
    }));
    invalidateRouteCache();
  },
}));
