"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import useSWR, { useSWRConfig } from "swr";
import { nowWall } from "@/lib/time";
import type { Profile, TimeEvent } from "@/lib/types";

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export async function api<T>(url: string, method = "GET", body?: unknown): Promise<T> {
  const res = await fetch(url, {
    method,
    ...(body !== undefined && {
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  }).catch(() => {
    throw new ApiError(0, "You appear to be offline.");
  });
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? "Something went wrong. Please try again.");
  return data as T;
}

export const useMe = () =>
  useSWR<Profile, ApiError>("/api/me", api, {
    onErrorRetry: (e, _k, _c, retry, { retryCount }) => {
      if (e.status !== 401 && retryCount < 4) setTimeout(() => retry({ retryCount }), 3000 * retryCount);
    },
  });

const ProfileContext = createContext<Profile | null>(null);
export const ProfileProvider = ProfileContext.Provider;
export function useProfile(): Profile {
  const p = useContext(ProfileContext);
  if (!p) throw new Error("useProfile needs a signed-in user.");
  return p;
}

export const useEvents = (from: number, to: number) =>
  useSWR<TimeEvent[], ApiError>(`/api/events?from=${from}&to=${to}`, api, { keepPreviousData: false });

/** Changes to the profile and events, with every open view refreshed after. */
export function useActions() {
  const { mutate } = useSWRConfig();
  const refresh = useCallback(
    () => mutate((k) => typeof k === "string" && (k.startsWith("/api/events") || k === "/api/recent")),
    [mutate],
  );
  const updateProfile = useCallback(
    async (patch: Record<string, unknown>) => {
      const next = await api<Profile>("/api/me", "PATCH", patch);
      await mutate("/api/me", next, { revalidate: false });
      return next;
    },
    [mutate],
  );
  const reloadProfile = useCallback(() => mutate("/api/me"), [mutate]);
  return { refresh, updateProfile, reloadProfile };
}

/** Current wall-clock minute; updates by itself. */
export function useNow(): number {
  return useSyncExternalStore(
    (l) => {
      const t = setInterval(l, 5000);
      document.addEventListener("visibilitychange", l);
      return () => {
        clearInterval(t);
        document.removeEventListener("visibilitychange", l);
      };
    },
    nowWall,
    nowWall,
  );
}

const ToastContext = createContext<(message: string, error?: boolean) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ message: string; error: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const show = useCallback((message: string, error = false) => {
    clearTimeout(timer.current);
    setToast({ message, error });
    timer.current = setTimeout(() => setToast(null), error ? 6000 : 3000);
  }, []);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <ToastContext value={show}>
      {children}
      <div
        role="status"
        className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+0.75rem)] z-50 flex justify-center px-4"
      >
        {toast && (
          <p
            className={`max-w-md rounded-2xl px-4 py-2.5 text-center text-[15px] font-medium shadow-lg ${
              toast.error ? "bg-[#b3000f] text-white" : "bg-[#2c2c2e] text-white dark:bg-[#48484a]"
            }`}
          >
            {toast.message}
          </p>
        )}
      </div>
    </ToastContext>
  );
}
