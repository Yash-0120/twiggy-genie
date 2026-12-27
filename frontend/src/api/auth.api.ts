import { apiClient } from "./client";

import type { ApiResponse } from "../types/api.types";

import type {
  User,
  UserProfile,
  AuthResponse,
  CurrentUserResponse,
  LoginRequest,
  RegisterRequest,
} from "../types/auth.types";

// Actual backend response structures
interface BackendUser extends User {
  profile: UserProfile;
}

interface BackendAuthResponse {
  token: string;
  user: BackendUser;
}

// Convert backend response into frontend structure
function normalizeUser(backendUser: BackendUser): CurrentUserResponse {
  const { profile, ...user } = backendUser;

  return {
    user,
    profile,
  };
}

function normalizeAuthResponse(data: BackendAuthResponse): AuthResponse {
  return {
    token: data.token,
    ...normalizeUser(data.user),
  };
}

export const authApi = {
  async login(input: LoginRequest): Promise<AuthResponse> {
    const response = await apiClient.post<ApiResponse<BackendAuthResponse>>(
      "/auth/login",
      input,
    );

    return normalizeAuthResponse(response.data.data);
  },

  async register(input: RegisterRequest): Promise<AuthResponse> {
    const response = await apiClient.post<ApiResponse<BackendAuthResponse>>(
      "/auth/register",
      input,
    );

    return normalizeAuthResponse(response.data.data);
  },

  async me(): Promise<CurrentUserResponse> {
    const response = await apiClient.get<ApiResponse<BackendUser>>("/auth/me");

    return normalizeUser(response.data.data);
  },
};
