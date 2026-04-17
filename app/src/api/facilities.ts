import { http } from './client';
import type { Facility } from '@tracel/types';
import type { PaginatedResponse } from './destinations';

export interface FacilityFilters {
  destinationId?: string; category?: string; isGate?: boolean; search?: string;
  page?: number; limit?: number;
}

export const facilitiesApi = {
  list: (filters: FacilityFilters = {}) => {
    const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v != null).map(([k, v]) => [k, String(v)]));
    return http.get<PaginatedResponse<Facility>>(`/facilities?${params}`);
  },
  get:    (id: string)                 => http.get<Facility>(`/facilities/${id}`),
  create: (f: Facility)                => http.post<{ id: string }>('/facilities', f),
  update: (id: string, f: Facility)    => http.put<void>(`/facilities/${id}`, f),
  delete: (id: string)                 => http.delete<void>(`/facilities/${id}`),
};
