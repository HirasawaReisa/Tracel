import { useMemo, useState } from 'react';
import type { Destination, Facility } from '../types';

export function useMapSearch(args: {
  facilities: Facility[];
  adminDestinations: Destination[];
  currentDestinationId?: string;
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredFacilities = useMemo(
    () => (
      normalizedQuery
        ? args.facilities.filter((f) => f.name.toLowerCase().includes(normalizedQuery))
        : []
    ),
    [normalizedQuery, args.facilities]
  );

  const filteredDestinations = useMemo(
    () => (
      normalizedQuery
        ? args.adminDestinations.filter(
            (d) => d.name.toLowerCase().includes(normalizedQuery) && d.id !== args.currentDestinationId
          )
        : []
    ),
    [normalizedQuery, args.adminDestinations, args.currentDestinationId]
  );

  const clearSearch = () => setSearchQuery('');
  const focusSearch = () => setSearchFocused(true);
  const blurSearch = () => setSearchFocused(false);

  return {
    searchQuery,
    setSearchQuery,
    searchFocused,
    setSearchFocused,
    filteredFacilities,
    filteredDestinations,
    clearSearch,
    focusSearch,
    blurSearch,
  };
}
