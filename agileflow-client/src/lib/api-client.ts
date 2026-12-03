'use client';

import { useAuthStore } from './auth-store';
import { User } from '@/types';

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:5000/api/v1';

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details: unknown[];

  constructor(status: number, code: string, message: string, details: unknown[] = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface ApiEnvelope<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
    details?: unknown[];
  };
}

let refreshPromise: Promise<string | null> | null = null;

export async function silentRefreshToken(): Promise<string | null> {
  if (refreshPromise) {
    return refreshPromise;
  }

  refreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });

      if (!res.ok) {
        useAuthStore.getState().clearSession();
        return null;
      }

      const json = (await res.json()) as ApiEnvelope<{ accessToken: string; user: User }>;
      if (json.success && json.data?.accessToken) {
        if (json.data.user) {
          useAuthStore.getState().setSession(json.data.accessToken, json.data.user);
        } else {
          useAuthStore.getState().setAccessToken(json.data.accessToken);
        }
        return json.data.accessToken;
      }

      useAuthStore.getState().clearSession();
      return null;
    } catch {
      return null;
    } finally {
      refreshPromise = null;
    }
  })();

  return refreshPromise;
}

interface RequestOptions extends RequestInit {
  skipAuth?: boolean;
  _retried?: boolean;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { skipAuth = false, _retried = false, headers: customHeaders, ...rest } = options;
  const headers = new Headers(customHeaders);

  if (!headers.has('Content-Type') && rest.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }

  if (!skipAuth) {
    const token = useAuthStore.getState().accessToken;
    if (token) {
      headers.set('Authorization', `Bearer ${token}`);
    }
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...rest,
    headers,
    credentials: 'include',
  });

  if (response.status === 401 && !skipAuth && !_retried && !path.startsWith('/auth/')) {
    const freshToken = await silentRefreshToken();
    if (freshToken) {
      return apiRequest<T>(path, { ...options, _retried: true });
    }
  }

  const json = (await response.json().catch(() => ({
    success: false,
    error: { code: 'INVALID_RESPONSE', message: 'Invalid JSON response from server', details: [] },
  }))) as ApiEnvelope<T>;

  if (!response.ok || !json.success) {
    const err = json.error ?? {
      code: 'REQUEST_FAILED',
      message: `Request failed with status ${response.status}`,
      details: [],
    };
    throw new ApiError(response.status, err.code, err.message, err.details ?? []);
  }

  return json.data as T;
}
