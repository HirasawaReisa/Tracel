import { create } from 'zustand';
import type { Destination } from '../types';
import { DESTINATIONS } from '../data/mockData';
import { getTopKByHotScore, getTopKByRating } from '../utils/algorithms';
import { generateAIRecommendations } from '../utils/recommendation';
import type { Recommendation } from '../utils/recommendation';

interface SearchState {
  query: string;
  suggestions: Destination[];
  guessYouLike: Destination[];
  aiRecommendations: Recommendation[];
  useAIRecommendation: boolean;
  setQuery: (q: string) => void;
  refreshGuessYouLike: () => void;
  refreshAIRecommendations: () => void;
  toggleAIRecommendation: () => void;
  getSuggestions: (q: string) => void;
}

export const useSearchStore = create<SearchState>((set) => ({
  query: '',
  suggestions: [],
  guessYouLike: [],
  aiRecommendations: [],
  useAIRecommendation: true,

  setQuery: (q) => set({ query: q }),

  refreshGuessYouLike: () => {
    const top50 = getTopKByHotScore(DESTINATIONS, 50);
    const shuffled = top50.sort(() => Math.random() - 0.5).slice(0, 3);
    set({ guessYouLike: shuffled });
  },

  refreshAIRecommendations: () => {
    const recs = generateAIRecommendations('user-local', DESTINATIONS, 3);
    const destinations = recs.map(r => DESTINATIONS.find(d => d.id === r.itemId)).filter(Boolean) as Destination[];
    set({ aiRecommendations: recs, guessYouLike: destinations });
  },

  toggleAIRecommendation: () => set(state => ({ useAIRecommendation: !state.useAIRecommendation })),

  getSuggestions: (q) => {
    if (!q.trim()) {
      set({ suggestions: [] });
      return;
    }
    const lower = q.toLowerCase();
    const results = DESTINATIONS.filter(d =>
      d.name.toLowerCase().includes(lower) ||
      d.tags.some(t => t.toLowerCase().includes(lower)) ||
      d.category.toLowerCase().includes(lower) ||
      d.location.city.toLowerCase().includes(lower)
    ).slice(0, 8);
    set({ suggestions: results });
  },
}));

export const getHotDestinations = (k: number = 10) => getTopKByHotScore(DESTINATIONS, k);
export const getHighRatedDestinations = (k: number = 10) => getTopKByRating(DESTINATIONS, k);
