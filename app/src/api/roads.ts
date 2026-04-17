import { http } from './client';
import type { Road } from '@tracel/types';

export const roadsApi = {
  listByDestination: (destinationId: string) =>
    http.get<{ data: Road[] }>(`/roads?destinationId=${destinationId}`),
  get:    (id: string)              => http.get<Road>(`/roads/${id}`),
  create: (r: Road)                 => http.post<{ id: string }>('/roads', r),
  update: (id: string, r: Road)     => http.put<void>(`/roads/${id}`, r),
  delete: (id: string)              => http.delete<void>(`/roads/${id}`),
};
