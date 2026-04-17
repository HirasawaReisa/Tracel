import { create } from 'zustand';
import type { TabItem } from '../types';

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
