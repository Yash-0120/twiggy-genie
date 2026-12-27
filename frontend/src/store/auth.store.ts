import { create } from "zustand";

import { authApi } from "../api/auth.api";

import {
  setAccessToken,
  setUnauthorizedHandler,
  getApiErrorMessage,
} from "../api/client";

import type {
  User,
  UserProfile,
  LoginRequest,
  RegisterRequest,
  AuthResponse,
} from "../types/auth.types";

interface AuthState {
  user: User | null;
  profile: UserProfile | null;
  token: string | null;

  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  login: (input: LoginRequest) => Promise<void>;

  register: (input: RegisterRequest) => Promise<void>;

  logout: () => void;

  refreshUser: () => Promise<void>;

  clearError: () => void;
}

let sessionVersion = 0;

export const useAuthStore = create<AuthState>((set, get) => {
  function saveSession(data: AuthResponse) {
    setAccessToken(data.token);

    set({
      user: data.user,
      profile: data.profile,
      token: data.token,
      isAuthenticated: true,
      isLoading: false,
      error: null,
    });
  }

  return {
    user: null,
    profile: null,
    token: null,

    isAuthenticated: false,
    isLoading: false,
    error: null,

    login: async (input) => {
      const version = ++sessionVersion;

      set({
        isLoading: true,
        error: null,
      });

      try {
        const data = await authApi.login(input);

        if (version === sessionVersion) {
          saveSession(data);
        }
      } catch (error) {
        if (version === sessionVersion) {
          set({
            isLoading: false,
            error: getApiErrorMessage(error),
          });
        }

        throw error;
      }
    },

    register: async (input) => {
      const version = ++sessionVersion;

      set({
        isLoading: true,
        error: null,
      });

      try {
        const data = await authApi.register(input);

        if (version === sessionVersion) {
          saveSession(data);
        }
      } catch (error) {
        if (version === sessionVersion) {
          set({
            isLoading: false,
            error: getApiErrorMessage(error),
          });
        }

        throw error;
      }
    },

    logout: () => {
      sessionVersion++;

      setAccessToken(null);

      set({
        user: null,
        profile: null,
        token: null,
        isAuthenticated: false,
        isLoading: false,
        error: null,
      });
    },

    refreshUser: async () => {
      if (!get().token) return;

      const version = sessionVersion;

      const data = await authApi.me();

      if (version === sessionVersion) {
        set({
          user: data.user,
          profile: data.profile,
        });
      }
    },

    clearError: () => {
      set({ error: null });
    },
  };
});

setUnauthorizedHandler(() => {
  useAuthStore.getState().logout();
});
