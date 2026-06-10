import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { TabItem, SidePanelMessage } from '../types';

// 内联初始消息，避免 import mockData.ts 拖入首屏 bundle
const INITIAL_MESSAGES: SidePanelMessage[] = [
  { id: 'msg-001', type: 'notification', title: '欢迎使用 Tracel', content: 'Tracel 是你的智能旅游助手，为你提供景区导航、美食推荐、旅行日记等功能。开始你的旅程吧！', priority: 'normal', isRead: false, createdAt: '2026-03-20T08:00:00Z', thumbsUp: 42, thumbsDown: 0, userVote: null },
];

// ===== Tab =====
interface TabSlice {
  tabs: TabItem[];
  activeTabId: string;
  addTab: (tab: Omit<TabItem, 'id'>) => string;
  removeTab: (id: string) => void;
  setActiveTab: (id: string) => void;
  updateTabTitle: (id: string, title: string) => void;
}

// ===== SidePanel =====
interface SidePanelSlice {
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
  markAllRead: () => void;
  setBallPosition: (pos: { x: number; y: number }) => void;
}

type UIState = TabSlice & SidePanelSlice;

let tabCounter = 1;
let msgCounter = 100;

function keepLatestReadMessages(messages: SidePanelMessage[]): SidePanelMessage[] {
  let keptRead = 0;
  return messages.filter((message) => {
    if (!message.isRead) return true;
    keptRead += 1;
    return keptRead <= 10;
  });
}

/** 从已有 tabs 中推算最大数字 id，防止 persist 恢复后 counter 重置导致 key 冲突 */
function syncTabCounter(tabs: TabItem[]) {
  for (const t of tabs) {
    const n = parseInt(t.id.replace('tab-', ''), 10);
    if (!isNaN(n) && n > tabCounter) tabCounter = n;
  }
}

export const useUIStore = create<UIState>()(
  persist(
    (set, get) => ({
      // --- Tab ---
      tabs: [{ id: 'tab-home', title: '首页', route: '/', icon: 'home', closable: false }],
      activeTabId: 'tab-home',

      addTab: (tab) => {
        const existing = get().tabs.find(t => t.route === tab.route);
        if (existing) { set({ activeTabId: existing.id }); return existing.id; }
        const id = `tab-${++tabCounter}`;
        set(s => ({ tabs: [...s.tabs, { ...tab, id }], activeTabId: id }));
        return id;
      },
      removeTab: (id) => {
        const { tabs, activeTabId } = get();
        if (tabs.length <= 1) return;
        const idx = tabs.findIndex(t => t.id === id);
        const newTabs = tabs.filter(t => t.id !== id);
        set({ tabs: newTabs, activeTabId: activeTabId === id ? newTabs[Math.max(0, idx - 1)].id : activeTabId });
      },
      setActiveTab: (id) => set({ activeTabId: id }),
      updateTabTitle: (id, title) => set(s => ({ tabs: s.tabs.map(t => t.id === id ? { ...t, title } : t) })),

      // --- SidePanel ---
      messages: INITIAL_MESSAGES,
      visibleMessage: null,
      isHistoryOpen: false,
      isBallVisible: true,
      ballPosition: { x: window.innerWidth - 80, y: window.innerHeight - 160 },

      pushMessage: (msg) => {
        const newMsg: SidePanelMessage = {
          ...msg, id: `msg-${++msgCounter}`, createdAt: new Date().toISOString(),
          thumbsUp: 0, thumbsDown: 0, userVote: null, isRead: false,
        };
        set(s => ({ messages: keepLatestReadMessages([newMsg, ...s.messages]), visibleMessage: newMsg }));
        setTimeout(() => { if (get().visibleMessage?.id === newMsg.id) set({ visibleMessage: null }); }, 5000);
      },
      dismissVisible: () => set({ visibleMessage: null }),
      openHistory: () => set({ isHistoryOpen: true, visibleMessage: null }),
      closeHistory: () => set({ isHistoryOpen: false }),
      voteMessage: (id, vote) => set(s => ({
        messages: s.messages.map(m => {
          if (m.id !== id) return m;
          const prev = m.userVote;
          if (prev === vote) return { ...m, thumbsUp: vote === 'up' ? m.thumbsUp - 1 : m.thumbsUp, thumbsDown: vote === 'down' ? m.thumbsDown - 1 : m.thumbsDown, userVote: null };
          return { ...m, thumbsUp: vote === 'up' ? m.thumbsUp + 1 : (prev === 'up' ? m.thumbsUp - 1 : m.thumbsUp), thumbsDown: vote === 'down' ? m.thumbsDown + 1 : (prev === 'down' ? m.thumbsDown - 1 : m.thumbsDown), userVote: vote };
        }),
      })),
      markRead: (id) => set(s => ({ messages: keepLatestReadMessages(s.messages.map(m => m.id === id ? { ...m, isRead: true } : m)) })),
      markAllRead: () => set(s => ({ messages: keepLatestReadMessages(s.messages.map(m => ({ ...m, isRead: true }))) })),
      setBallPosition: (pos) => set({ ballPosition: pos }),
    }),
    { name: 'tracel-ui', version: 1,
      merge: (persisted, current) => {
        const p = persisted as Partial<UIState> | undefined;
        if (p?.tabs) syncTabCounter(p.tabs);
        return { ...current, ...p, messages: keepLatestReadMessages(p?.messages ?? current.messages) };
      },
    }
  )
);

// 向后兼容：旧代码仍可从原路径导入
export const useTabStore = useUIStore;
export const useSidePanelStore = useUIStore;
