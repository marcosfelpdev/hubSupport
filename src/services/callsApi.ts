import { getToken, resolveApiUrl } from "./api";
import type { AvatarConfig } from "../components/calls/avatar/types";

export interface CallUser {
  id: string;
  name: string;
  email: string;
  role: string;
  avatarUrl?: string | null;
  avatarConfig?: AvatarConfig | null;
}

async function callsRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  if (!headers["Content-Type"] && !(options.body instanceof FormData)) {
    headers["Content-Type"] = "application/json";
  }

  const response = await fetch(resolveApiUrl(path), {
    ...options,
    headers,
    credentials: "include",
  });

  let data: any = {};
  const contentType = response.headers.get("content-type");
  if (contentType && contentType.includes("application/json")) {
    try {
      data = await response.json();
    } catch {
      data = {};
    }
  }

  if (!response.ok) {
    throw new Error(
      data?.error || `Erro na requisição (${response.status}): ${response.statusText || "Falha na comunicação"}`
    );
  }

  return data as T;
}

export const callsApi = {
  async getUsers(): Promise<CallUser[]> {
    const res = await callsRequest<CallUser[] | { users: CallUser[] }>("/api/calls/users");
    return Array.isArray(res) ? res : Array.isArray(res?.users) ? res.users : [];
  },

  async getAvatar(): Promise<{ avatarConfig: AvatarConfig | null }> {
    return callsRequest<{ avatarConfig: AvatarConfig | null }>("/api/calls/avatar");
  },

  async updateAvatar(avatarConfig: AvatarConfig): Promise<{ avatarConfig: AvatarConfig }> {
    return callsRequest<{ avatarConfig: AvatarConfig }>("/api/calls/avatar", {
      method: "PUT",
      body: JSON.stringify({ avatarConfig }),
    });
  },
};
