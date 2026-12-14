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
      <rect width="64" height="64" rx="15" fill="#0071e3" />
      <path d="M19 24.5A16 16 0 1 1 16 34" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" />
      <path d="M18 15v10.5h10.5M32 24v9l6 4" fill="none" stroke="#fff" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function SignIn() {
  const [busy, setBusy] = useState(false);
  const denied = typeof window !== "undefined" && new URLSearchParams(location.search).has("error");
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 py-12 text-center">
      <Logo className="rise size-24 drop-shadow-[0_18px_30px_#0071e355]" />
      <h1 className="mt-6 text-[48px] leading-tight font-bold tracking-tight">Rewind</h1>
      <p className="mt-2 max-w-xs text-[19px] text-muted">See where your time really goes.</p>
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

function Nav() {
  const path = usePathname();
  const at = TABS.findIndex(([href]) => href === path);
  return (
    <nav
      aria-label="Main"
      className="glass fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)*0.6+0.75rem)] z-30 mx-auto max-w-md rounded-full p-1.5 md:inset-y-4 md:right-auto md:left-4 md:mx-0 md:w-56 md:rounded-[1.75rem] md:p-4"
    >
      <div className="mb-6 hidden items-center gap-3 px-2 pt-2 md:flex">
        <Logo />
        <span className="text-xl font-bold tracking-tight">Rewind</span>
      </div>
      <ul className="relative flex md:flex-col md:gap-1">
        {at >= 0 && (
          <li
            aria-hidden
            className="absolute inset-y-0 left-0 w-1/4 rounded-full bg-fill transition-transform duration-300 ease-[cubic-bezier(0.3,1.2,0.4,1)] md:hidden"
            style={{ transform: `translateX(${at * 100}%)` }}
          />
        )}
        {TABS.map(([href, label, icon]) => {
          const active = path === href;
          return (
            <li key={href} className="relative flex-1">
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex min-h-[50px] flex-col items-center justify-center gap-0.5 text-[11px] font-medium md:min-h-11 md:flex-row md:justify-start md:gap-3 md:rounded-2xl md:px-3 md:text-[15px] ${
                  active ? "text-accent md:bg-fill" : "text-muted"
                }`}
              >
                <Icon name={icon} className="size-[26px] md:size-[22px]" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}

const CONTENT = "mx-auto max-w-5xl px-4 pt-[calc(env(safe-area-inset-top)+1.25rem)] pb-[calc(env(safe-area-inset-bottom)+7rem)] md:px-8 md:pt-10 md:pb-12";

export function Shell({ children }: { children: ReactNode }) {
  const { data, error, mutate } = useMe();
  if (error?.status === 401) return <SignIn />;
  return (
    <ToastProvider>
      <Nav />
      <main className="md:pl-60">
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
