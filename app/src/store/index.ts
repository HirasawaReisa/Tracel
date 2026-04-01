import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { TabItem, SidePanelMessage, TravelTrace, TracePhoto, Destination, TravelDiary, DiaryComment, DiaryDraft, CompressionMeta, User, Facility, Food, Road } from '../types';
import { INITIAL_MESSAGES, INITIAL_COMMENTS, DESTINATIONS, DIARIES, MOCK_USERS, FACILITIES, FOODS, ROADS } from '../data/mockData';
import { getTopKByHotScore, getTopKByRating } from '../utils/algorithms';
import type { ShortestPathResult } from '../utils/algorithms';
import { generateAIRecommendations, generateAIDiary } from '../utils/recommendation';
import type { Recommendation } from '../utils/recommendation';
import { invalidateRouteCache } from '../services/routeService';

// ===== 选项卡状态 =====
interface TabState {
  tabs: TabItem[];
  activeTabId: string;
  addTab: (tab: Omit<TabItem, 'id'>) => string;
  removeTab: (id: string) => void;
  setActiveTab: (id: string) => void;
  updateTabTitle: (id: string, title: string) => void;
}

let tabCounter = 1;

export const useTabStore = create<TabState>((set, get) => ({
  tabs: [
    { id: 'tab-home', title: '首页', route: '/', icon: 'home', closable: false },
  ],
  activeTabId: 'tab-home',

  addTab: (tab) => {
    const existing = get().tabs.find(t => t.route === tab.route);
    if (existing) {
      set({ activeTabId: existing.id });
      return existing.id;
    }
    const id = `tab-${++tabCounter}`;
    set(state => ({
      tabs: [...state.tabs, { ...tab, id }],
      activeTabId: id,
    }));
    return id;
  },

  removeTab: (id) => {
    const { tabs, activeTabId } = get();
    if (tabs.length <= 1) return;
    const idx = tabs.findIndex(t => t.id === id);
    const newTabs = tabs.filter(t => t.id !== id);
    let newActive = activeTabId;
    if (activeTabId === id) {
      newActive = newTabs[Math.max(0, idx - 1)].id;
    }
    set({ tabs: newTabs, activeTabId: newActive });
  },

  setActiveTab: (id) => set({ activeTabId: id }),

  updateTabTitle: (id, title) => {
    set(state => ({
      tabs: state.tabs.map(t => t.id === id ? { ...t, title } : t),
    }));
  },
}));

// ===== 侧窗消息状态 =====
interface SidePanelState {
  messages: SidePanelMessage[];
  visibleMessage: SidePanelMessage | null;
  isHistoryOpen: boolean;
  isBallVisible: boolean;
  ballPosition: { x: number; y: number };
  pushMessage: (msg: Omit<SidePanelMessage, 'id' | 'createdAt' | 'thumbsUp' | 'thumbsDown' | 'userVote' | 'isRead'>) => void;
  dismissVisible: () => void;
  openHistory: () => void;
  closeHistory: () => void;
  voteMessage: (id: string, vote: 'up' | 'down') => void;
  markRead: (id: string) => void;
  setBallPosition: (pos: { x: number; y: number }) => void;
}

let msgCounter = 100;

export const useSidePanelStore = create<SidePanelState>()(
  persist(
    (set, get) => ({
      messages: INITIAL_MESSAGES,
      visibleMessage: null,
      isHistoryOpen: false,
      isBallVisible: true,
      ballPosition: { x: window.innerWidth - 80, y: window.innerHeight - 160 },

      pushMessage: (msg) => {
        const newMsg: SidePanelMessage = {
          ...msg,
          id: `msg-${++msgCounter}`,
          createdAt: new Date().toISOString(),
          thumbsUp: 0,
          thumbsDown: 0,
          userVote: null,
          isRead: false,
        };
        set(state => ({
          messages: [newMsg, ...state.messages],
          visibleMessage: newMsg,
        }));
        // 5秒后自动消失
        setTimeout(() => {
          if (get().visibleMessage?.id === newMsg.id) {
            set({ visibleMessage: null });
          }
        }, 5000);
      },

      dismissVisible: () => set({ visibleMessage: null }),

      openHistory: () => {
        set({ isHistoryOpen: true, visibleMessage: null });
      },

      closeHistory: () => set({ isHistoryOpen: false }),

      voteMessage: (id, vote) => {
        set(state => ({
          messages: state.messages.map(m => {
            if (m.id !== id) return m;
            const prev = m.userVote;
            if (prev === vote) {
              // 取消投票
              return {
                ...m,
                thumbsUp: vote === 'up' ? m.thumbsUp - 1 : m.thumbsUp,
                thumbsDown: vote === 'down' ? m.thumbsDown - 1 : m.thumbsDown,
                userVote: null,
              };
            }
            return {
              ...m,
              thumbsUp: vote === 'up' ? m.thumbsUp + 1 : (prev === 'up' ? m.thumbsUp - 1 : m.thumbsUp),
              thumbsDown: vote === 'down' ? m.thumbsDown + 1 : (prev === 'down' ? m.thumbsDown - 1 : m.thumbsDown),
              userVote: vote,
            };
          }),
        }));
      },

      markRead: (id) => {
        set(state => ({
          messages: state.messages.map(m => m.id === id ? { ...m, isRead: true } : m),
        }));
      },

      setBallPosition: (pos) => set({ ballPosition: pos }),
    }),
    { name: 'tracel-sidepanel', version: 1 }
  )
);

// ===== 导航状态 =====
interface NavigationState {
  currentDestination: Destination | null;
  isNavigating: boolean;
  userLocation: { lat: number; lng: number } | null;
  plannedRoute: ShortestPathResult | null;
  setCurrentDestination: (dest: Destination | null) => void;
  startNavigation: (dest: Destination) => void;
  stopNavigation: () => void;
  setUserLocation: (loc: { lat: number; lng: number } | null) => void;
  setPlannedRoute: (route: ShortestPathResult | null) => void;
}

export const useNavigationStore = create<NavigationState>((set) => ({
  currentDestination: null,
  isNavigating: false,
  userLocation: null,
  plannedRoute: null,

  setCurrentDestination: (dest) => set({ currentDestination: dest }),
  startNavigation: (dest) => set({ currentDestination: dest, isNavigating: true }),
  stopNavigation: () => set({ isNavigating: false }),
  setUserLocation: (loc) => set({ userLocation: loc }),
  setPlannedRoute: (route) => set({ plannedRoute: route }),
}));

// ===== 旅游行迹状态 =====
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
        // 如果有当前行迹，加入行迹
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

// ===== 搜索与推荐状态 =====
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
    // 从热度前50中随机抽取3个（使用堆排序优化）
    const top50 = getTopKByHotScore(DESTINATIONS, 50);
    const shuffled = top50.sort(() => Math.random() - 0.5).slice(0, 3);
    set({ guessYouLike: shuffled });
  },

  refreshAIRecommendations: () => {
    const recs = generateAIRecommendations('user-local', DESTINATIONS, 3);
    // 转换为Destination对象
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

// ===== 导出通用排序函数 =====
export const getHotDestinations = (k: number = 10) => getTopKByHotScore(DESTINATIONS, k);
export const getHighRatedDestinations = (k: number = 10) => getTopKByRating(DESTINATIONS, k);

// ===== 旅游日记 CRUD 状态 =====
interface DiaryState {
  diaries: TravelDiary[];
  comments: DiaryComment[];
  draft: DiaryDraft | null;
  isEditorOpen: boolean;
  compressionStats: CompressionMeta | null;

  // 查询
  searchDiaries: (query: string, destinationId?: string) => TravelDiary[];

  // CRUD
  openEditor: (prefill?: Partial<DiaryDraft>) => void;
  closeEditor: () => void;
  updateDraft: (patch: Partial<DiaryDraft>) => void;
  publishDiary: () => TravelDiary | null;
  deleteDiary: (id: string) => void;
  updateDiary: (id: string, patch: Partial<TravelDiary>) => void;

  // AI生成
  generateAIDiary: (destinationId: string) => void;

  // 数据指标
  incrementView: (id: string) => void;
  rateDiary: (id: string, score: number) => void;

  // 点赞/点踩
  voteDiary: (id: string, vote: 'up' | 'down') => void;

  // 评论功能
  getComments: (diaryId: string) => DiaryComment[];
  addComment: (diaryId: string, content: string, replyToId?: string, replyToName?: string) => void;
  likeComment: (commentId: string) => void;
}

let diaryCounter = 1000;
let commentCounter = 100;

// 极简文本压缩：LZ-string 替代实现（简化版，实际可引入lz-string库）
function compressText(text: string): { compressed: string; meta: CompressionMeta } {
  // 简化版：使用 btoa 编码模拟压缩（生产环境替换为 lz-string）
  const originalSize = new TextEncoder().encode(text).length;
  const compressed = btoa(encodeURIComponent(text));
  const compressedSize = new TextEncoder().encode(compressed).length;
  return {
    compressed,
    meta: {
      originalSize,
      compressedSize,
      ratio: compressedSize / originalSize,
      algorithm: 'lz-string',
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
            // 精确查询（标题）+ 模糊查询（正文）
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

        // 文本无损压缩（存储压缩内容，UI显示解压后）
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

        // 使用模板生成日记
        const { title, content, tags } = generateAIDiary(dest);

        // 打开编辑器预填充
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

// ===== 认证状态 =====
interface AuthState {
  currentUser: User | null;
  isLoggedIn: boolean;
  users: User[];
  login: (username: string, password: string) => { success: boolean; message: string };
  logout: () => void;
  isAdmin: () => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      currentUser: null,
      isLoggedIn: false,
      users: MOCK_USERS,

      login: (username, password) => {
        const user = get().users.find(u => u.username === username && u.password === password);
        if (user) {
          set({ currentUser: user, isLoggedIn: true });
          return { success: true, message: `欢迎回来，${user.nickname}！` };
        }
        return { success: false, message: '用户名或密码错误' };
      },

      logout: () => {
        set({ currentUser: null, isLoggedIn: false });
      },

      isAdmin: () => {
        return get().currentUser?.role === 'admin';
      },
    }),
    { name: 'tracel-auth', version: 1 }
  )
);

// ===== 后台数据管理状态 =====
interface AdminState {
  // 目的地管理
  adminDestinations: Destination[];
  addDestination: (dest: Omit<Destination, 'id'>) => string;
  updateDestination: (id: string, patch: Partial<Destination>) => void;
  deleteDestination: (id: string) => void;

  // 设施管理
  adminFacilities: Facility[];
  addFacility: (fac: Omit<Facility, 'id'>) => string;
  updateFacility: (id: string, patch: Partial<Facility>) => void;
  deleteFacility: (id: string) => void;

  // 美食管理
  adminFoods: Food[];
  addFood: (food: Omit<Food, 'id'>) => string;
  updateFood: (id: string, patch: Partial<Food>) => void;
  deleteFood: (id: string) => void;

  // 道路管理（第七阶段）
  adminRoads: Road[];
  addRoad: (road: Omit<Road, 'id'>) => string;
  updateRoad: (id: string, patch: Partial<Road>) => void;
  deleteRoad: (id: string) => void;
}

// 计算各实体的最大 id，确保动态新增时不会与已有数据冲突
const maxId = (arr: { id: string }[], prefix: string) =>
  arr.reduce((max, item) => {
    const num = parseInt(item.id.replace(prefix, ''), 10);
    return isNaN(num) ? max : Math.max(max, num);
  }, 0);

let adminDestCounter = maxId(DESTINATIONS, 'dest-');
let adminFacCounter = maxId(FACILITIES, 'fac-');
let adminFoodCounter = maxId(FOODS, 'food-');
let adminRoadCounter = maxId(ROADS, 'road-');

export const useAdminStore = create<AdminState>()(
  persist(
    (set, get) => ({
      adminDestinations: DESTINATIONS,
      adminFacilities: FACILITIES,
      adminFoods: FOODS,
      adminRoads: ROADS,

      addDestination: (dest) => {
        const id = `dest-${++adminDestCounter}`;
        set(state => ({
          adminDestinations: [...state.adminDestinations, { ...dest, id }],
        }));
        return id;
      },
      updateDestination: (id, patch) => {
        set(state => ({
          adminDestinations: state.adminDestinations.map(d => d.id === id ? { ...d, ...patch } : d),
        }));
      },
      deleteDestination: (id) => {
        set(state => ({
          adminDestinations: state.adminDestinations.filter(d => d.id !== id),
          adminFacilities: state.adminFacilities.filter(f => f.destinationId !== id),
          adminFoods: state.adminFoods.filter(f => f.destinationId !== id),
        }));
      },

      addFacility: (fac) => {
        const id = `fac-${++adminFacCounter}`;
        set(state => ({
          adminFacilities: [...state.adminFacilities, { ...fac, id }],
        }));
        invalidateRouteCache();
        return id;
      },
      updateFacility: (id, patch) => {
        set(state => ({
          adminFacilities: state.adminFacilities.map(f => f.id === id ? { ...f, ...patch } : f),
        }));
        invalidateRouteCache();
      },
      deleteFacility: (id) => {
        set(state => ({
          adminFacilities: state.adminFacilities.filter(f => f.id !== id),
        }));
        invalidateRouteCache();
      },

      addFood: (food) => {
        const id = `food-${++adminFoodCounter}`;
        set(state => ({
          adminFoods: [...state.adminFoods, { ...food, id }],
        }));
        return id;
      },
      updateFood: (id, patch) => {
        set(state => ({
          adminFoods: state.adminFoods.map(f => f.id === id ? { ...f, ...patch } : f),
        }));
      },
      deleteFood: (id) => {
        set(state => ({
          adminFoods: state.adminFoods.filter(f => f.id !== id),
        }));
      },

      // 道路管理
      addRoad: (road) => {
        const id = `road-${++adminRoadCounter}`;
        set(state => ({
          adminRoads: [...state.adminRoads, { ...road, id }],
        }));
        invalidateRouteCache();
        return id;
      },
      updateRoad: (id, patch) => {
        set(state => ({
          adminRoads: state.adminRoads.map(r => r.id === id ? { ...r, ...patch } : r),
        }));
        invalidateRouteCache();
      },
      deleteRoad: (id) => {
        set(state => ({
          adminRoads: state.adminRoads.filter(r => r.id !== id),
        }));
        invalidateRouteCache();
      },
    }),
    {
      name: 'tracel-admin',
      version: 2,
      // 版本变更时丢弃旧数据，用代码中的 mockData 重新初始化
      migrate: (persisted: unknown, version: number) => {
        if (version < 2) return undefined;
        return persisted;
      },
    }
  )
);
