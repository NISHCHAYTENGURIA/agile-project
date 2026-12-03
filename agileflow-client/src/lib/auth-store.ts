'use client';

import { create } from 'zustand';
import { User } from '@/types';

interface AuthState {
  accessToken: string | null;
  user: User | null;
  isHydrated: boolean;
  setSession: (accessToken: string, user: User) => void;
  setAccessToken: (accessToken: string) => void;
  setHydrated: (hydrated: boolean) => void;
  clearSession: () => void;
}

// Strictly in-memory store (no localStorage/sessionStorage for JWTs)
export const useAuthStore = create<AuthState>((set) => ({
  accessToken: null,
  user: null,
  isHydrated: false,
  setSession: (accessToken, user) => set({ accessToken, user, isHydrated: true }),
  setAccessToken: (accessToken) => set({ accessToken }),
  setHydrated: (isHydrated) => set({ isHydrated }),
  clearSession: () => set({ accessToken: null, user: null, isHydrated: true }),
}));
