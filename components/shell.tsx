"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signIn } from "next-auth/react";
import { useState, type ReactNode } from "react";
import { ProfileProvider, ToastProvider, useMe } from "./data";
import { Button, Icon, LoadError, Skeleton } from "./ui";

const TABS = [
  ["/", "Log", "add"],
  ["/stats", "Stats", "stats"],
  ["/sleep", "Sleep", "moon"],
  ["/profile", "Profile", "person"],
] as const;

export function Logo({ className = "size-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden>
      <defs>
        <linearGradient id="rewind-logo" x1="0" y1="1" x2="1" y2="0">
          <stop offset="0" stopColor="#ff5050" />
          <stop offset=".5" stopColor="#ff9100" />
          <stop offset="1" stopColor="#ffb340" />
        </linearGradient>
      </defs>
      <rect width="64" height="64" rx="14" fill="#000" />
      <g transform="translate(0 2.5)">
        <path d="M16.41 23A18 18 0 1 0 32 14" fill="none" stroke="url(#rewind-logo)" strokeWidth="5.5" strokeLinecap="round" />
        <path d="M23 14 33 7.5v13Z" fill="#ffb340" stroke="#ffb340" strokeWidth="2" strokeLinejoin="round" />
        <path d="M22.5 32 30.5 26.5v11ZM31 32 39 26.5v11Z" fill="#fff" stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

function SignIn() {
  const [busy, setBusy] = useState(false);
  const denied = typeof window !== "undefined" && new URLSearchParams(location.search).has("error");
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 py-12 text-center">
      <Logo className="animate-[pop_0.38s_var(--ease-spring)_backwards] size-28 rounded-[30px] border-2 border-edge" />
      <h1 className="rise mt-6 text-[44px] leading-tight font-bold">Rewind</h1>
      <p className="rise mt-2 max-w-xs text-[19px] text-muted">See where your time really goes.</p>
      {denied && (
        <p role="alert" className="mt-6 max-w-xs text-[15px] text-danger">
          Sign-in didn&apos;t work. Please try again with an account that has access.
        </p>
      )}
      <Button
        className="mt-10 w-full max-w-xs"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          signIn("google", { callbackUrl: location.pathname }).catch(() => setBusy(false));
        }}
      >
        {busy ? "Opening Google…" : "Continue with Google"}
      </Button>
    </main>
  );
}

/** Floating pill like Peak's tab bar: icons only, a white circle slides to the open tab. */
function Nav() {
  const path = usePathname();
  const at = TABS.findIndex(([href]) => href === path);
  return (
    <nav
      aria-label="Main"
      className="rise fixed inset-x-0 z-30 mx-auto max-w-md px-5"
      style={{ bottom: "max(env(safe-area-inset-bottom), 20px)" }}
    >
      <ul className="glass relative grid h-16 grid-cols-4 items-center rounded-[40px]">
        <li
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 flex w-1/4 items-center justify-center transition-[translate,opacity] duration-500 ease-(--ease-spring)"
          style={{ translate: `${Math.max(at, 0) * 100}% 0`, opacity: at < 0 ? 0 : 1 }}
        >
          <span className="size-12 rounded-full bg-thumb" />
        </li>
        {TABS.map(([href, label, icon]) => {
          const active = path === href;
          return (
            <li key={href} className="relative h-full">
              <Link
                href={href}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className="group flex h-full items-center justify-center"
              >
                <span
                  className={`flex size-12 items-center justify-center transition-[color,scale] delay-75 duration-300 ease-(--ease-spring) group-active:scale-85 ${
                    active ? "text-on-thumb" : "text-ink"
                  }`}
                >
                  <Icon name={icon} className="size-[26px]" />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

/** One column like Peak on phones; wider screens keep two columns where a page has them. */
const CONTENT = "mx-auto max-w-md px-5 pt-[max(env(safe-area-inset-top),16px)] pb-[calc(max(env(safe-area-inset-bottom),20px)+7rem)] lg:max-w-5xl lg:px-8 lg:pt-10";

export function Shell({ children }: { children: ReactNode }) {
  const { data, error, mutate } = useMe();
  if (error?.status === 401) return <SignIn />;
  return (
    <ToastProvider>
      <Nav />
      <main>
        <div className={CONTENT}>
          {data ? (
            <ProfileProvider value={data}>{children}</ProfileProvider>
          ) : error ? (
            <LoadError message={error.message} retry={() => mutate()} />
          ) : (
            <div className="space-y-4" aria-busy aria-label="Loading">
              <Skeleton className="h-12 w-48" />
              <Skeleton className="h-64" />
              <Skeleton />
            </div>
          )}
        </div>
      </main>
    </ToastProvider>
  );
}
