import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { User } from '../types';
import { MOCK_USERS } from '../data/mockData';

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
