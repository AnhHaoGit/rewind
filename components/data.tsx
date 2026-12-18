"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import useSWR, { useSWRConfig } from "swr";
import { nowWall } from "@/lib/time";
import type { Profile, TimeEvent } from "@/lib/types";
import { Icon } from "./ui";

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
  return { refresh, updateProfile };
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
        className="pointer-events-none fixed inset-x-0 top-[max(env(safe-area-inset-top),16px)] z-50 flex justify-center px-5"
      >
        {toast && (
          <p
            key={toast.message}
            className="flex w-full max-w-md animate-[toast-in_0.45s_var(--ease-spring)_backwards] items-center gap-3 rounded-3xl border-2 border-edge bg-bg px-4 py-3"
          >
            <span
              aria-hidden
              className={`grid size-9 shrink-0 place-items-center rounded-full border ${
                toast.error ? "border-danger bg-danger/10 text-danger" : "border-good bg-good/10 text-good"
              }`}
            >
              <Icon name={toast.error ? "close" : "check"} className="size-4" />
            </span>
            <span className={`text-base font-semibold ${toast.error ? "text-danger" : "text-good"}`}>{toast.message}</span>
          </p>
        )}
      </div>
    </ToastContext>
  );
}
