import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { TravelTrace, TracePhoto } from '../types';

interface TraceState {
  traces: TravelTrace[];
  currentTrace: TravelTrace | null;
  photos: TracePhoto[];
  addPhoto: (photo: Omit<TracePhoto, 'id'>) => void;
  startTrace: (destinationId: string) => void;
  addRoutePoint: (lat: number, lng: number) => void;
  endTrace: () => void;
}

let traceCounter = 1;
let photoCounter = 1;

export const useTraceStore = create<TraceState>()(
  persist(
    (set, get) => ({
      traces: [],
      currentTrace: null,
      photos: [],

      addPhoto: (photo) => {
        const newPhoto: TracePhoto = { ...photo, id: `photo-${++photoCounter}` };
        set(state => ({ photos: [newPhoto, ...state.photos] }));
        const ct = get().currentTrace;
        if (ct) {
          set(state => ({
            currentTrace: state.currentTrace
              ? { ...state.currentTrace, photos: [...state.currentTrace.photos, newPhoto] }
              : null,
          }));
        }
      },

      startTrace: (destinationId) => {
        const trace: TravelTrace = {
          id: `trace-${++traceCounter}`,
          userId: 'user-local',
          destinationId,
          startAt: new Date().toISOString(),
          routePoints: [],
          photos: [],
        };
        set({ currentTrace: trace });
      },

      addRoutePoint: (lat, lng) => {
        set(state => ({
          currentTrace: state.currentTrace
            ? {
                ...state.currentTrace,
                routePoints: [
                  ...state.currentTrace.routePoints,
                  { lat, lng, timestamp: new Date().toISOString() }
                ]
              }
            : null,
        }));
      },

      endTrace: () => {
        const ct = get().currentTrace;
        if (ct) {
          const ended = { ...ct, endAt: new Date().toISOString() };
          set(state => ({
            traces: [ended, ...state.traces],
            currentTrace: null,
          }));
        }
      },
    }),
    { name: 'tracel-traces', version: 1 }
  )
);
