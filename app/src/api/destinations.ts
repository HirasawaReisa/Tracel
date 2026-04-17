import { http } from './client';
import type { Destination } from '@tracel/types';

export interface PaginatedResponse<T> {
  data: T[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}

export interface DestinationFilters {
  search?: string; type?: string; city?: string; tag?: string;
  page?: number; limit?: number;
}

export const destinationsApi = {
  list: (filters: DestinationFilters = {}) => {
    const params = new URLSearchParams(Object.entries(filters).filter(([, v]) => v != null) as [string, string][]);
    return http.get<PaginatedResponse<Destination>>(`/destinations?${params}`);
  },
  get:    (id: string)                  => http.get<Destination>(`/destinations/${id}`),
  create: (d: Destination)              => http.post<{ id: string }>('/destinations', d),
  update: (id: string, d: Destination)  => http.put<void>(`/destinations/${id}`, d),
  delete: (id: string)                  => http.delete<void>(`/destinations/${id}`),
};
