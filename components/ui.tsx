"use client";

import { useEffect, useRef, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from "react";
import { colorVar } from "@/lib/categories";
import type { Category } from "@/lib/types";

const PATHS = {
  add: "M12 8v8M8 12h8M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z",
  stats: "M12 3a9 9 0 1 0 9 9h-9V3ZM16 3.9A9 9 0 0 1 20.1 8H16V3.9Z",
  moon: "M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5a8.5 8.5 0 1 0 10.7 10.7Z",
  person: "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM4.5 20.5c.8-3.6 3.9-5.5 7.5-5.5s6.7 1.9 7.5 5.5",
  left: "m15 5-7 7 7 7",
  right: "m9 5 7 7-7 7",
  close: "M6 6l12 12M18 6 6 18",
  book: "M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5ZM12 6.5v13",
  code: "m8 7-5 5 5 5M16 7l5 5-5 5M14 4l-4 16",
  dumbbell: "M6 7v10M3 9.5v5M18 7v10M21 9.5v5M6 12h12",
  fork: "M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21v-7M17 14c-2 0-3-2-3-5s1.5-6 3-6v11Z",
  heart: "M12 20S4 15 4 9a4 4 0 0 1 8-1.5A4 4 0 0 1 20 9c0 6-8 11-8 11Z",
  house: "m4 11 8-7 8 7v9h-5v-6H9v6H4v-9Z",
  zzz: "M4 5h8l-8 9h8M15 13h5l-5 6h5",
  ball: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18ZM12 3v18M5.5 5.8c3.5 3.5 3.5 9 0 12.4M18.5 5.8c-3.5 3.5-3.5 9 0 12.4",
  flag: "M5 21V4h13l-3 4.5 3 4.5H5",
  people: "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM3 20c.5-3.5 3-5 6-5s5.5 1.5 6 5M16 4.2a3.5 3.5 0 0 1 0 6.6M18 15.5c1.7.8 2.7 2.3 3 4.5",
  film: "M4 5h16v14H4zM10 9v6l5-3-5-3Z",
  dots: "M6 12h.01M12 12h.01M18 12h.01",
  trash: "M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13",
  pencil: "M4 20l1-4.5L16 4.5l3.5 3.5L8.5 19 4 20ZM13.5 7l3.5 3.5",
  sparkles: "M11 4l1.8 5.2L18 11l-5.2 1.8L11 18l-1.8-5.2L4 11l5.2-1.8L11 4ZM19 16v4M17 18h4",
  sun: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8ZM12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4",
  checklist: "m4 6.5 1.5 1.5L8.5 5M4 16.5 5.5 18l3-3M12 7h8M12 17h8",
  play: "M7 4.5v15l12-7.5-12-7.5Z",
  stop: "M6.5 6.5h11v11h-11z",
} as const;

export function Icon({ name, className = "size-6", stroke = 1.8 }: { name: keyof typeof PATHS; className?: string; stroke?: number }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={PATHS[name]} />
    </svg>
  );
}

const CATEGORY_ICONS: Record<string, keyof typeof PATHS> = {
  study: "book", code: "code", workout: "dumbbell", food: "fork", girlfriend: "heart", family: "house", sleep: "moon",
  nap: "zzz", sports: "ball", club: "flag", friends: "people", entertainment: "film",
  cleaning: "sparkles", routine: "sun", planning: "checklist", other: "dots",
};

/** Coloured tile like the ones in iOS Settings. Your own categories show their first letter. */
export function CategoryIcon({ category, className = "size-9 rounded-[11px]" }: { category: Category; className?: string }) {
  const icon = CATEGORY_ICONS[category.id];
  return (
    <span
      aria-hidden
      className={`tint grid shrink-0 place-items-center font-display text-[16px] font-semibold text-white ${className}`}
      style={{ "--tint": colorVar(category.color) } as CSSProperties}
    >
      {icon ? <Icon name={icon} className="size-[58%]" stroke={2.2} /> : [...category.name][0]?.toUpperCase()}
    </span>
  );
}

/** Progress ring. Values over 100 show as a full ring. */
export function Ring({ value, color, track, className = "size-28", width = 10, children }: { value: number; color: string; track?: string; className?: string; width?: number; children?: ReactNode }) {
  const filled = Math.max(0, Math.min(100, value));
  return (
    <div className={`relative shrink-0 ${className}`}>
      <svg viewBox="0 0 100 100" className="size-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={50 - width / 2} fill="none" strokeWidth={width} stroke={track ?? color} opacity={track ? 1 : 0.18} />
        {filled > 0 && (
          <circle cx="50" cy="50" r={50 - width / 2} fill="none" strokeWidth={width} stroke={color} strokeLinecap="round" pathLength="100" strokeDasharray={`${filled} 200`} className="draw" />
        )}
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  );
}

const BUTTONS = {
  primary: "bg-accent-fill text-white shadow-[inset_0_1px_0_#ffffff40,0_8px_20px_-8px_var(--accent-fill)]",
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
      className={`inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 text-[17px] font-semibold transition active:scale-[0.97] ${BUTTONS[kind]} ${className}`}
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
  const at = options.findIndex(([v]) => v === value);
  return (
    <div role="group" aria-label={label} className="relative flex rounded-full bg-fill p-1">
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 rounded-full bg-thumb shadow-[0_2px_8px_#0000001f] transition-transform duration-300 ease-[cubic-bezier(0.3,1.2,0.4,1)]"
        style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${at * 100}%)` }}
      />
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          aria-pressed={v === value}
          onClick={() => onChange(v)}
          className={`relative min-h-10 flex-1 basis-0 rounded-full px-2 text-[15px] font-semibold transition-colors ${v === value ? "text-ink" : "text-muted"}`}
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
        <h2 className="text-[22px] font-bold tracking-tight">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export const PageTitle = ({ children, sub }: { children: ReactNode; sub?: ReactNode }) => (
  <header className="mb-5 px-1">
    {sub && <p className="text-[15px] font-medium text-muted">{sub}</p>}
    <h1 className="text-[36px] leading-tight font-bold tracking-tight md:text-[42px]">{children}</h1>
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
      <p className="mt-1 font-display text-[26px] leading-tight font-semibold tracking-tight">{value}</p>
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
