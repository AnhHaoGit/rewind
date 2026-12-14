"use client";

import { useEffect, useRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { colorVar } from "@/lib/categories";

const PATHS = {
  add: "M12 8v8M8 12h8M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z",
  stats: "M12 3a9 9 0 1 0 9 9h-9V3ZM16 3.9A9 9 0 0 1 20.1 8H16V3.9Z",
  moon: "M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z",
  person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c.8-3.6 3.9-5.5 7.5-5.5s6.7 1.9 7.5 5.5",
  left: "m15 5-7 7 7 7",
  right: "m9 5 7 7-7 7",
  close: "M6 6l12 12M18 6 6 18",
  play: "M7 4.5v15l12-7.5-12-7.5Z",
  stop: "M6.5 6.5h11v11h-11z",
  trash: "M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13",
  sync: "M20 11a8 8 0 0 0-14.5-4L4 9M4 4v5h5M4 13a8 8 0 0 0 14.5 4l1.5-2M20 20v-5h-5",
} as const;

export function Icon({ name, className = "size-6" }: { name: keyof typeof PATHS; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}

const BUTTONS = {
  primary: "bg-accent-fill text-white",
  soft: "bg-fill text-ink",
  danger: "bg-fill text-danger",
};

export function Button({
  kind = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: keyof typeof BUTTONS }) {
  return (
    <button
      type="button"
      {...props}
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-2xl px-5 text-[17px] font-semibold transition active:scale-[0.98] ${BUTTONS[kind]} ${className}`}
    />
  );
}

export function Segmented<T extends string>({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (v: T) => void;
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-xl bg-fill p-0.5">
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          aria-pressed={v === value}
          onClick={() => onChange(v)}
          className={`min-h-10 flex-1 rounded-[10px] px-3 text-[15px] font-medium transition-colors ${
            v === value ? "bg-thumb text-ink shadow-sm" : "text-muted"
          }`}
        >
          {text}
        </button>
      ))}
    </div>
  );
}

export const Dot = ({ color, className = "size-2.5" }: { color: string; className?: string }) => (
  <span className={`inline-block shrink-0 rounded-full ${className}`} style={{ background: colorVar(color) }} />
);

export function Section({ title, action, children, className = "" }: { title: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className}>
      <div className="mb-2 flex min-h-8 items-center justify-between gap-3 px-1">
        <h2 className="text-xl font-bold tracking-tight">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export const PageTitle = ({ children, sub }: { children: ReactNode; sub?: ReactNode }) => (
  <header className="mb-5 px-1">
    {sub && <p className="text-[15px] font-medium text-muted">{sub}</p>}
    <h1 className="text-[34px] leading-tight font-bold tracking-tight">{children}</h1>
  </header>
);

export const Empty = ({ children }: { children: ReactNode }) => (
  <p className="card px-5 py-8 text-center text-[15px] text-muted">{children}</p>
);

export const Skeleton = ({ className = "h-40" }: { className?: string }) => (
  <div className={`card animate-pulse ${className}`} aria-hidden />
);

export function LoadError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div role="alert" className="card flex flex-col items-center gap-4 px-5 py-8 text-center">
      <p className="text-[15px] text-muted">{message}</p>
      <Button kind="soft" onClick={retry}>Try again</Button>
    </div>
  );
}

export function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="card px-4 py-3.5">
      <p className="text-[13px] font-medium text-muted">{label}</p>
      <p className="mt-0.5 text-2xl font-semibold tracking-tight">{value}</p>
      {note && <p className="mt-0.5 text-[13px] text-muted">{note}</p>}
    </div>
  );
}

/** Bottom sheet on phones, centred dialog on larger screens. */
export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => d?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className="sheet"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className="p-4 sm:p-5">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="px-1 text-xl font-bold tracking-tight">{title}</h2>
          <button type="button" aria-label="Close" onClick={onClose} className="grid size-11 place-items-center rounded-full bg-fill text-muted">
            <Icon name="close" className="size-5" />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
