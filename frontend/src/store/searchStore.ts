import { create } from 'zustand';
import type { Destination } from '../types';
import { getTopKByHotScore, getTopKByRating } from '../utils/algorithms';
import { generateAIRecommendations } from '../utils/recommendation';
import type { Recommendation } from '../utils/recommendation';
import { fuzzyMatchAny } from '../utils/fuzzyPinyinSearch';
import { useAdminStore } from './modules/admin';
import { useDiaryStore } from './modules/diary';

interface SearchState {
  query: string;
  suggestions: Destination[];
  aiDestinations: Destination[];
  aiRecommendations: Recommendation[];
  setQuery: (q: string) => void;
  refreshAIRecommendations: (force?: boolean) => void;
  getSuggestions: (q: string) => void;
}

let aiCache: { aiDestinations: Destination[]; aiRecs: Recommendation[] } | null = null;

function getDestinations(): Destination[] {
  return useAdminStore.getState().adminDestinations;
}

export const useSearchStore = create<SearchState>((set) => ({
  query: '',
  suggestions: [],
  aiDestinations: [],
  aiRecommendations: [],

  setQuery: (q) => set({ query: q }),

  refreshAIRecommendations: (force = false) => {
    if (!force && aiCache) {
      set({ aiRecommendations: aiCache.aiRecs, aiDestinations: aiCache.aiDestinations });
      return;
    }
    const destinations = getDestinations();
    const foods = useAdminStore.getState().adminFoods;
    const diaries = useDiaryStore.getState().diaries;

    const recs = generateAIRecommendations('user-local', destinations, 3, { foods, diaries });
    const result = recs
      .map((r) => destinations.find((d) => d.id === r.itemId))
      .filter(Boolean) as Destination[];

    aiCache = { aiDestinations: result, aiRecs: recs };
    set({ aiRecommendations: recs, aiDestinations: result });
  },

  getSuggestions: (q) => {
    if (!q.trim()) {
      set({ suggestions: [] });
      return;
    }
    const results = getDestinations()
      .filter(
        (d) =>
          fuzzyMatchAny(q, [d.name, d.category, d.location.city, ...d.tags])
      )
      .slice(0, 8);
    set({ suggestions: results });
  },
}));

export const getHotDestinations = async (k = 10) => {
  await useAdminStore.getState().ensureDestinationsLoaded();
  return getTopKByHotScore(getDestinations(), k);
};

export const getRatingDestinations = async (k = 10) => {
  await useAdminStore.getState().ensureDestinationsLoaded();
  return getTopKByRating(getDestinations(), k);
};
