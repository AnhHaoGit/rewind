"use client";

import { useEffect, useRef, type ButtonHTMLAttributes, type CSSProperties, type ReactNode } from "react";
import { colorVar } from "@/lib/categories";
import type { Category } from "@/lib/types";
import { SYMBOL_PATHS } from "./symbols.generated";

/** Drawn here in the same filled style, as Framework7 has no dumbbell or cutlery. */
const CUSTOM = {
  dumbbell: (
    <>
      <rect x="3" y="19" width="6.5" height="18" rx="3" />
      <rect x="10.5" y="12" width="8" height="32" rx="3.5" />
      <rect x="18" y="24.5" width="20" height="7" rx="2" />
      <rect x="37.5" y="12" width="8" height="32" rx="3.5" />
      <rect x="46.5" y="19" width="6.5" height="18" rx="3" />
    </>
  ),
  fork: (
    <>
      <path d="M12 6.5a2 2 0 0 1 4 0V19h2.2V6.5a2 2 0 0 1 4 0V19h2.2V6.5a2 2 0 0 1 4 0V21a8 8 0 0 1-5.6 7.6V48a3.2 3.2 0 0 1-6.4 0V28.6A8 8 0 0 1 12 21Z" />
      <path d="M40.5 5c4.8 2.4 7.5 9.4 7.5 17.5 0 4.5-1.5 7.2-4.3 8.3V48a3.2 3.2 0 0 1-6.4 0V7.5c0-2 1.6-3.3 3.2-2.5Z" />
    </>
  ),
};

type IconName = keyof typeof SYMBOL_PATHS | keyof typeof CUSTOM;

/** SF Symbols look-alikes, as in Peak. */
export function Icon({ name, className = "size-6" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 56 56" fill="currentColor" className={className} aria-hidden>
      {name in CUSTOM
        ? CUSTOM[name as keyof typeof CUSTOM]
        : SYMBOL_PATHS[name as keyof typeof SYMBOL_PATHS].map((d) => <path key={d} d={d} />)}
    </svg>
  );
}

const CATEGORY_ICONS: Record<string, IconName> = {
  study: "book", code: "code", workout: "dumbbell", food: "fork", girlfriend: "heart", family: "house", sleep: "moon",
  nap: "zzz", sports: "ball", club: "flag", friends: "people", entertainment: "film",
  cleaning: "sparkles", routine: "sun", planning: "checklist", other: "dots",
};

/** Round badge in the category's colour. Your own categories show their first letter. */
export function CategoryIcon({ category, className = "size-9" }: { category: Category; className?: string }) {
  const icon = CATEGORY_ICONS[category.id];
  return (
    <span
      aria-hidden
      className={`tint grid rounded-full shrink-0 place-items-center font-display text-[16px] font-bold ${className}`}
      style={{ "--tint": colorVar(category.color) } as CSSProperties}
    >
      {icon ? <Icon name={icon} className="size-[52%]" /> : [...category.name][0]?.toUpperCase()}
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
  primary: "bg-accent-fill text-on-accent",
  soft: "border-2 border-edge text-ink",
  danger: "bg-danger-fill text-on-accent",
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
      className={`pressable inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-5 text-[17px] font-bold ${BUTTONS[kind]} ${className}`}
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
    <div role="group" aria-label={label} className="relative flex rounded-full border border-edge bg-fill/40 p-1">
      <span
        aria-hidden
        className="absolute inset-y-1 left-1 rounded-full bg-thumb transition-transform duration-300 ease-(--ease-spring)"
        style={{ width: `calc((100% - 0.5rem) / ${options.length})`, transform: `translateX(${at * 100}%)` }}
      />
      {options.map(([v, text]) => (
        <button
          key={v}
          type="button"
          aria-pressed={v === value}
          onClick={() => onChange(v)}
          className={`relative min-h-10 flex-1 basis-0 rounded-full px-2 text-[15px] font-semibold transition-colors ${v === value ? "text-on-thumb" : "text-muted"}`}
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
        <h2 className="text-2xl font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export const PageTitle = ({ children, sub }: { children: ReactNode; sub?: ReactNode }) => (
  <header className="rise mb-6 px-1 pt-2">
    {sub && <p className="text-lg text-muted">{sub}</p>}
    <h1 className="text-[30px] leading-tight font-bold lg:text-[38px]">{children}</h1>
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
      <p className="text-[13px] font-semibold text-muted">{label}</p>
      <p className="mt-1 font-display text-[26px] leading-tight font-bold">{value}</p>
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
      <div className="px-5 pt-2 pb-4">
        <div aria-hidden className="mx-auto mb-2 h-[5px] w-9 rounded-full bg-edge" />
        <div className="mb-4 flex min-h-11 items-center justify-between gap-3">
          <h2 className="text-xl font-bold">{title}</h2>
          <button
            type="button"
            onClick={onClose}
            className="pressable inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border-2 border-accent-fill/50 bg-accent-fill/10 pr-3.5 pl-2.5 text-[15px] font-bold text-accent"
          >
            <Icon name="close" className="size-4" />
            Close
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}
