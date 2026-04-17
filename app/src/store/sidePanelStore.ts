import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { SidePanelMessage } from '../types';
import { INITIAL_MESSAGES } from '../data/mockData';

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
