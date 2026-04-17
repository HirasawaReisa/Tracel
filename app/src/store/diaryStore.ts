import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { TravelDiary, DiaryComment, DiaryDraft, CompressionMeta } from '../types';
import { INITIAL_COMMENTS, DESTINATIONS, DIARIES } from '../data/mockData';
import { generateAIDiary } from '../utils/recommendation';

interface DiaryState {
  diaries: TravelDiary[];
  comments: DiaryComment[];
  draft: DiaryDraft | null;
  isEditorOpen: boolean;
  compressionStats: CompressionMeta | null;

  searchDiaries: (query: string, destinationId?: string) => TravelDiary[];

  openEditor: (prefill?: Partial<DiaryDraft>) => void;
  closeEditor: () => void;
  updateDraft: (patch: Partial<DiaryDraft>) => void;
  publishDiary: () => TravelDiary | null;
  deleteDiary: (id: string) => void;
  updateDiary: (id: string, patch: Partial<TravelDiary>) => void;

  generateAIDiary: (destinationId: string) => void;

  incrementView: (id: string) => void;
  rateDiary: (id: string, score: number) => void;

  voteDiary: (id: string, vote: 'up' | 'down') => void;

  getComments: (diaryId: string) => DiaryComment[];
  addComment: (diaryId: string, content: string, replyToId?: string, replyToName?: string) => void;
  likeComment: (commentId: string) => void;
}

let diaryCounter = 1000;
let commentCounter = 100;

function compressText(text: string): { compressed: string; meta: CompressionMeta } {
  const originalSize = new TextEncoder().encode(text).length;
  const compressed = btoa(encodeURIComponent(text));
  const compressedSize = new TextEncoder().encode(compressed).length;
  return {
    compressed,
    meta: {
      originalSize,
      compressedSize,
      ratio: compressedSize / originalSize,
      algorithm: 'btoa-base64',
    }
  };
}

export const useDiaryStore = create<DiaryState>()(
  persist(
    (set, get) => ({
      diaries: DIARIES,
      comments: INITIAL_COMMENTS,
      draft: null,
      isEditorOpen: false,
      compressionStats: null,

      searchDiaries: (query, destinationId) => {
        const { diaries } = get();
        const lower = query.toLowerCase().trim();
        return diaries
          .filter(d => {
            const matchDest = !destinationId || d.destinationId === destinationId;
            if (!lower) return matchDest;
            const matchTitle = d.title.toLowerCase().includes(lower);
            const matchContent = d.content.toLowerCase().includes(lower);
            const matchDomain = d.destinationName.toLowerCase().includes(lower);
            return matchDest && (matchTitle || matchContent || matchDomain);
          })
          .sort((a, b) => b.hotScore - a.hotScore);
      },

      openEditor: (prefill) => {
        const defaultDraft: DiaryDraft = {
          title: '',
          content: '',
          destinationId: '',
          destinationName: '',
          media: [],
          rating: 5,
          ...prefill,
        };
        set({ draft: defaultDraft, isEditorOpen: true });
      },

      closeEditor: () => set({ isEditorOpen: false, draft: null }),

      updateDraft: (patch) => {
        set(state => ({
          draft: state.draft ? { ...state.draft, ...patch } : null,
        }));
      },

      publishDiary: () => {
        const { draft } = get();
        if (!draft || !draft.title.trim() || !draft.destinationId) return null;

        const { meta } = compressText(draft.content);

        const newDiary: TravelDiary = {
          id: `diary-${++diaryCounter}`,
          authorId: 'user-local',
          authorName: '我',
          title: draft.title,
          content: draft.content,
          destinationId: draft.destinationId,
          destinationName: draft.destinationName,
          media: draft.media,
          tags: [],
          hotScore: 0,
          rating: draft.rating,
          ratingCount: 1,
          viewCount: 0,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          isAIGenerated: false,
        };

        set(state => ({
          diaries: [newDiary, ...state.diaries],
          draft: null,
          isEditorOpen: false,
          compressionStats: meta,
        }));

        return newDiary;
      },

      deleteDiary: (id) => {
        set(state => ({ diaries: state.diaries.filter(d => d.id !== id) }));
      },

      updateDiary: (id, patch) => {
        set(state => ({
          diaries: state.diaries.map(d =>
            d.id === id ? { ...d, ...patch, updatedAt: new Date().toISOString() } : d
          ),
        }));
      },

      incrementView: (id) => {
        set(state => ({
          diaries: state.diaries.map(d =>
            d.id === id
              ? { ...d, viewCount: d.viewCount + 1, hotScore: d.viewCount + 1 }
              : d
          ),
        }));
      },

      rateDiary: (id, score) => {
        set(state => ({
          diaries: state.diaries.map(d => {
            if (d.id !== id) return d;
            const newCount = d.ratingCount + 1;
            const newRating = (d.rating * d.ratingCount + score) / newCount;
            return { ...d, rating: Math.round(newRating * 10) / 10, ratingCount: newCount };
          }),
        }));
      },

      voteDiary: (id, vote) => {
        set(state => ({
          diaries: state.diaries.map(d => {
            if (d.id !== id) return d;
            const voteDelta = vote === 'up' ? 1 : -1;
            const hotDelta = vote === 'up' ? 10 : -10;
            return {
              ...d,
              hotScore: Math.max(0, d.hotScore + hotDelta),
              voteCount: Math.max(0, (d.voteCount || 0) + voteDelta),
            };
          }),
        }));
      },

      getComments: (diaryId) => {
        return get().comments.filter(c => c.diaryId === diaryId).sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
        );
      },

      addComment: (diaryId, content, replyToId, replyToName) => {
        const newComment: DiaryComment = {
          id: `comment-${++commentCounter}`,
          diaryId,
          authorId: 'user-local',
          authorName: '我',
          content,
          createdAt: new Date().toISOString(),
          likeCount: 0,
          replyToId,
          replyToName,
        };
        set(state => ({
          comments: [...state.comments, newComment],
        }));
      },

      likeComment: (commentId) => {
        set(state => ({
          comments: state.comments.map(c =>
            c.id === commentId ? { ...c, likeCount: c.likeCount + 1 } : c
          ),
        }));
      },

      generateAIDiary: (destinationId) => {
        const dest = DESTINATIONS.find(d => d.id === destinationId);
        if (!dest) return;

        const { title, content, tags } = generateAIDiary(dest);

        set({
          draft: {
            title,
            content,
            destinationId: dest.id,
            destinationName: dest.name,
            media: [],
            rating: 5,
            tags: tags.map(t => ({ type: 'highlight' as const, value: t })),
          },
          isEditorOpen: true,
        });
      },
    }),
    { name: 'tracel-diaries', version: 1 }
  )
);
