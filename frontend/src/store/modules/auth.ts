import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '../../types';
import { api } from '../../lib/api';

interface LoginResult {
  success: boolean;
  message: string;
}

interface AuthState {
  currentUser: User | null;
  isLoggedIn: boolean;
  login: (username: string, password: string) => Promise<LoginResult>;
  register: (username: string, password: string, nickname?: string) => Promise<LoginResult>;
  logout: () => void;
  isAdmin: () => boolean;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      currentUser: null,
      isLoggedIn: false,

      login: async (username, password) => {
        try {
          const result = await api.post<{ user: Omit<User, 'password'> }>('/auth/login', { username, password });
          const user: User = { ...result.user, password: '' };
          set({ currentUser: user, isLoggedIn: true });
          return { success: true, message: `欢迎回来，${user.nickname}` };
        } catch (err) {
          const msg = err instanceof Error ? err.message : '登录失败';
          return { success: false, message: msg };
        }
      },

      register: async (username, password, nickname) => {
        try {
          const result = await api.post<{ user: Omit<User, 'password'> }>('/auth/register', {
            username,
            password,
            nickname,
          });
          const user: User = { ...result.user, password: '' };
          set({ currentUser: user, isLoggedIn: true });
          return { success: true, message: `注册成功，欢迎你，${user.nickname}` };
        } catch (err) {
          const msg = err instanceof Error ? err.message : '注册失败';
          return { success: false, message: msg };
        }
      },

      logout: () => set({ currentUser: null, isLoggedIn: false }),
      isAdmin: () => get().currentUser?.role === 'admin',
    }),
    { name: 'tracel-auth', version: 2 }
  )
);
