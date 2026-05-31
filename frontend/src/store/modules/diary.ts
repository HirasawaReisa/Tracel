import { create } from 'zustand';
import type { CompressionMeta, DiaryComment, DiaryDraft, TravelDiary } from '../../types';
import { api, fetchAllPages } from '../../lib/api';
import { generateAIDiary as buildAIDiary, recordBehavior } from '../../utils/recommendation';
import { useAdminStore } from './admin';
import { useAuthStore } from './auth';

interface DiaryState {
  diaries: TravelDiary[];
  comments: DiaryComment[];
  commentsLoadedDiaryIds: string[];
  draft: DiaryDraft | null;
  isEditorOpen: boolean;
  compressionStats: CompressionMeta | null;
  initialized: boolean;
  initDiaryData: () => Promise<void>;
  ensureCommentsLoaded: (diaryId: string) => Promise<void>;
  searchDiaries: (query: string, destinationId?: string) => TravelDiary[];
  openEditor: (prefill?: Partial<DiaryDraft>) => void;
  closeEditor: () => void;
  updateDraft: (patch: Partial<DiaryDraft>) => void;
  publishDiary: () => Promise<TravelDiary | null>;
  deleteDiary: (id: string) => Promise<void>;
  updateDiary: (id: string, patch: Partial<TravelDiary>) => Promise<void>;
  patchDiaryLocal: (id: string, patch: Partial<TravelDiary>) => void;
  generateAIDiary: (destinationId: string) => void;
  incrementView: (id: string) => Promise<void>;
  rateDiary: (id: string, score: number) => Promise<void>;
  voteDiary: (id: string, vote: 'up' | 'down') => Promise<void>;
  getComments: (diaryId: string) => DiaryComment[];
  addComment: (diaryId: string, content: string, replyToId?: string, replyToName?: string) => Promise<void>;
  likeComment: (commentId: string) => Promise<void>;
  clearAllDiariesLocal: () => void;
}

function compressText(text: string): CompressionMeta {
  const originalSize = new TextEncoder().encode(text).length;
  const compressed = btoa(encodeURIComponent(text));
  const compressedSize = new TextEncoder().encode(compressed).length;
  return {
    originalSize,
    compressedSize,
    ratio: compressedSize / Math.max(originalSize, 1),
    algorithm: 'btoa-base64',
  };
}

export const useDiaryStore = create<DiaryState>((set, get) => ({
  diaries: [],
  comments: [],
  commentsLoadedDiaryIds: [],
  draft: null,
  isEditorOpen: false,
  compressionStats: null,
  initialized: false,

  initDiaryData: async () => {
    if (get().initialized) return;
    const diaries = await fetchAllPages<TravelDiary>('/diaries');
    set({
      diaries,
      comments: [],
      commentsLoadedDiaryIds: [],
      initialized: true,
    });
  },

  ensureCommentsLoaded: async (diaryId) => {
    if (get().commentsLoadedDiaryIds.includes(diaryId)) return;
    const response = await api.get<{ data: DiaryComment[] }>(`/diaries/${diaryId}/comments`);
    set((s) => {
      const others = s.comments.filter((c) => c.diaryId !== diaryId);
      return {
        comments: [...others, ...response.data],
        commentsLoadedDiaryIds: [...s.commentsLoadedDiaryIds, diaryId],
      };
    });
  },

  searchDiaries: (query, destinationId) => {
    const lower = query.toLowerCase().trim();
    return get()
      .diaries.filter((d) => {
        const matchDest = !destinationId || d.destinationId === destinationId;
        if (!lower) return matchDest;
        return (
          matchDest &&
          (d.title.toLowerCase().includes(lower) ||
            d.content.toLowerCase().includes(lower) ||
            d.destinationName.toLowerCase().includes(lower) ||
            d.authorName.toLowerCase().includes(lower))
        );
      })
      .sort((a, b) => (b.hotScore ?? 0) - (a.hotScore ?? 0));
  },

  openEditor: (prefill) => {
    set({
      draft: {
        title: '',
        content: '',
        destinationId: '',
        destinationName: '',
        media: [],
        rating: 5,
        ...prefill,
      },
      isEditorOpen: true,
    });
  },

  closeEditor: () => set({ isEditorOpen: false, draft: null }),

  updateDraft: (patch) => set((s) => ({ draft: s.draft ? { ...s.draft, ...patch } : null })),

  publishDiary: async () => {
    const draft = get().draft;
    const user = useAuthStore.getState().currentUser;
    if (!draft || !draft.title.trim() || !draft.destinationId || !user) return null;

    const payload = {
      authorId: user.id,
      authorName: user.nickname,
      authorAvatar: user.avatar,
      title: draft.title,
      content: draft.content,
      destinationId: draft.destinationId,
      destinationName: draft.destinationName,
      media: draft.media,
      tags: draft.tags ?? [],
      hotScore: 0,
      rating: draft.rating,
      ratingCount: 1,
      viewCount: 0,
      voteCount: 0,
      isAIGenerated: false,
    };

    const result = await api.post<{ id: string }>('/diaries', payload);
    const created: TravelDiary = {
      ...payload,
      id: result.id,
      commentCount: 0,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    set((s) => ({
      diaries: [created, ...s.diaries],
      draft: null,
      isEditorOpen: false,
      compressionStats: compressText(payload.content),
    }));

    const adminStore = useAdminStore.getState();
    const diaryDestCategory = adminStore.adminDestinations.find((d) => d.id === created.destinationId)?.category;
    recordBehavior({
      type: 'view',
      itemId: created.id,
      itemType: 'diary',
      destinationId: created.destinationId,
      category: diaryDestCategory,
      timestamp: new Date().toISOString(),
    });

    // 发布日记时用 draft.rating 同步更新目的地评分
    if (created.destinationId && typeof draft.rating === 'number') {
      void api.post<void>(`/diaries/${created.id}/rate`, { score: draft.rating });
      const dest = adminStore.adminDestinations.find((d) => d.id === created.destinationId);
      if (dest) {
        const newDestCount = (dest.ratingCount ?? 0) + 1;
        const newDestRating = ((dest.rating ?? 0) * (dest.ratingCount ?? 0) + draft.rating) / newDestCount;
        adminStore.updateDestinationLocal(created.destinationId, {
          rating: Math.round(newDestRating * 10) / 10,
          ratingCount: newDestCount,
        });
      }
    }

    return created;
  },

  deleteDiary: async (id) => {
    await api.delete<void>(`/diaries/${id}`);
    set((s) => ({
      diaries: s.diaries.filter((d) => d.id !== id),
      comments: s.comments.filter((c) => c.diaryId !== id),
      commentsLoadedDiaryIds: s.commentsLoadedDiaryIds.filter((x) => x !== id),
    }));
  },

  updateDiary: async (id, patch) => {
    await api.put<void>(`/diaries/${id}`, patch);
    set((s) => ({
      diaries: s.diaries.map((d) => (d.id === id ? { ...d, ...patch, updatedAt: new Date().toISOString() } : d)),
    }));
  },

  patchDiaryLocal: (id, patch) => {
    set((s) => ({
      diaries: s.diaries.map((d) => (d.id === id ? { ...d, ...patch, updatedAt: new Date().toISOString() } : d)),
    }));
  },

  generateAIDiary: (destinationId) => {
    const dest = useAdminStore.getState().adminDestinations.find((d) => d.id === destinationId);
    if (!dest) return;
    const foods = useAdminStore.getState().adminFoods.filter((f) => f.destinationId === destinationId);
    const topFood = [...foods].sort((a, b) => ((b.hotScore ?? 0) + (b.rating ?? 0) * 20) - ((a.hotScore ?? 0) + (a.rating ?? 0) * 20))[0];
    const weatherTag = get().diaries
      .flatMap((d) => d.tags)
      .find((tag) => tag.type === 'weather')?.value || '晴';

    const { title, content, tags } = buildAIDiary(dest, topFood, dest.tags, weatherTag);
    set({
      draft: {
        title,
        content,
        destinationId: dest.id,
        destinationName: dest.name,
        media: [],
        rating: 5,
        tags: tags.map((t) => ({ type: 'highlight' as const, value: t })),
      },
      isEditorOpen: true,
    });
  },

  incrementView: async (id) => {
    await api.post<void>(`/diaries/${id}/view`, {});
    const diary = get().diaries.find((d) => d.id === id);
    if (diary) {
      const diaryDestCategory = useAdminStore
        .getState()
        .adminDestinations.find((d) => d.id === diary.destinationId)?.category;
      recordBehavior({
        type: 'view',
        itemId: id,
        itemType: 'diary',
        destinationId: diary.destinationId,
        category: diaryDestCategory,
        timestamp: new Date().toISOString(),
      });
    }

    set((s) => ({
      diaries: s.diaries.map((d) => (d.id === id ? { ...d, viewCount: d.viewCount + 1, hotScore: (d.hotScore ?? 0) + 1 } : d)),
    }));
  },

  rateDiary: async (id, score) => {
    await api.post<void>(`/diaries/${id}/rate`, { score });
    const diary = get().diaries.find((d) => d.id === id);
    if (diary) {
      const diaryDestCategory = useAdminStore
        .getState()
        .adminDestinations.find((d) => d.id === diary.destinationId)?.category;
      recordBehavior({
        type: 'rating',
        itemId: id,
        itemType: 'diary',
        score,
        destinationId: diary.destinationId,
        category: diaryDestCategory,
        timestamp: new Date().toISOString(),
      });
    }

    set((s) => ({
      diaries: s.diaries.map((d) => {
        if (d.id !== id) return d;
        const newCount = d.ratingCount + 1;
        const newRating = (d.rating * d.ratingCount + score) / newCount;
        return { ...d, rating: Math.round(newRating * 10) / 10, ratingCount: newCount };
      }),
    }));
    // 同步更新目的地评分
    if (diary?.destinationId) {
      const adminStore = useAdminStore.getState();
      const dest = adminStore.adminDestinations.find((d) => d.id === diary.destinationId);
      if (dest) {
        const newDestCount = (dest.ratingCount ?? 0) + 1;
        const newDestRating = ((dest.rating ?? 0) * (dest.ratingCount ?? 0) + score) / newDestCount;
        adminStore.updateDestinationLocal(diary.destinationId, {
          rating: Math.round(newDestRating * 10) / 10,
          ratingCount: newDestCount,
        });
      }
    }
  },

  voteDiary: async (id, vote) => {
    await api.post<void>(`/diaries/${id}/vote`, { vote });
    set((s) => ({
      diaries: s.diaries.map((d) => {
        if (d.id !== id) return d;
        const voteDelta = vote === 'up' ? 1 : -1;
        const hotDelta = vote === 'up' ? 10 : -10;
        return {
          ...d,
          voteCount: Math.max(0, d.voteCount + voteDelta),
          hotScore: Math.max(0, (d.hotScore ?? 0) + hotDelta),
        };
      }),
    }));
  },

  getComments: (diaryId) =>
    get()
      .comments.filter((c) => c.diaryId === diaryId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),

  addComment: async (diaryId, content, replyToId, replyToName) => {
    const user = useAuthStore.getState().currentUser;
    if (!user) return;
    const response = await api.post<{ id: string }>(`/diaries/${diaryId}/comments`, {
      authorId: user.id,
      authorName: user.nickname,
      content,
      replyToId,
      replyToName,
    });
    const comment: DiaryComment = {
      id: response.id,
      diaryId,
      authorId: user.id,
      authorName: user.nickname,
      content,
      createdAt: new Date().toISOString(),
      likeCount: 0,
      replyToId,
      replyToName,
    };
    set((s) => ({
      comments: [...s.comments, comment],
      commentsLoadedDiaryIds: s.commentsLoadedDiaryIds.includes(diaryId)
        ? s.commentsLoadedDiaryIds
        : [...s.commentsLoadedDiaryIds, diaryId],
      diaries: s.diaries.map((d) =>
        d.id === diaryId ? { ...d, commentCount: (d.commentCount ?? 0) + 1 } : d
      ),
    }));
  },

  likeComment: async (commentId) => {
    await api.post<void>(`/diaries/comments/${commentId}/like`, {});
    set((s) => ({
      comments: s.comments.map((c) => (c.id === commentId ? { ...c, likeCount: c.likeCount + 1 } : c)),
    }));
  },

  clearAllDiariesLocal: () => {
    set({
      diaries: [],
      comments: [],
      commentsLoadedDiaryIds: [],
      draft: null,
      isEditorOpen: false,
      compressionStats: null,
      initialized: true,
    });
  },
}));
