"use client";

import { signOut } from "next-auth/react";
import { useState } from "react";
import { COLORS, LOCKED, PICKER_COLORS, colorVar } from "@/lib/categories";
import { fmtDur } from "@/lib/time";
import type { Category } from "@/lib/types";
import { useActions, useProfile, useToast } from "./data";
import { useTheme, type Theme } from "./theme";
import { Button, CategoryIcon, Dot, Icon, Modal, PageTitle, Section, Segmented } from "./ui";

const THEMES: readonly (readonly [Theme, string])[] = [["system", "Auto"], ["light", "Light"], ["dark", "Dark"]];
const FIELD = "h-12 w-full rounded-xl bg-card px-4 text-[17px] outline-offset-0 placeholder:text-muted";

function Stepper({ label, value, text, step, min, max, onChange }: { label: string; value: number; text: string; step: number; min: number; max: number; onChange: (v: number) => void }) {
  const button = "grid size-11 place-items-center rounded-xl bg-fill text-xl";
  return (
    <div className="flex min-h-14 items-center justify-between gap-3">
      <span className="text-[17px]">{label}</span>
      <span className="flex items-center gap-2">
        <button type="button" aria-label={`Less, ${label}`} disabled={value <= min} onClick={() => onChange(Math.max(min, value - step))} className={button}>−</button>
        <output className="min-w-18 text-center text-[17px] font-medium tabular-nums">{text}</output>
        <button type="button" aria-label={`More, ${label}`} disabled={value >= max} onClick={() => onChange(Math.min(max, value + step))} className={button}>+</button>
      </span>
    </div>
  );
}

function CategoryEditor({ category, onClose }: { category: Category | null; onClose: () => void }) {
  const { categories } = useProfile();
  const { updateProfile, refresh } = useActions();
  const toast = useToast();
  const [name, setName] = useState(category?.name ?? "");
  const [color, setColor] = useState(
    category?.color ?? COLORS.find((c) => !categories.some((k) => k.color === c)) ?? "blue",
  );
  const [goal, setGoal] = useState(category?.goal ?? 0);
  const [busy, setBusy] = useState(false);

  async function commit(next: Category[], message: string) {
    setBusy(true);
    try {
      await updateProfile({ categories: next });
      refresh();
      toast(message);
      onClose();
    } catch (e) {
      toast((e as Error).message, true);
      setBusy(false);
    }
  }

  return (
    <Modal title={category ? "Edit category" : "New category"} onClose={onClose}>
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          const clean = name.trim();
          if (!clean) return toast("Please enter a name.", true);
          if (categories.some((c) => c.id !== category?.id && c.name.toLowerCase() === clean.toLowerCase()))
            return toast("You already have a category with this name.", true);
          const next = { id: category?.id ?? crypto.randomUUID().slice(0, 8), name: clean, color, ...(goal && { goal }) };
          commit(category ? categories.map((c) => (c.id === category.id ? next : c)) : [...categories, next], "Category saved");
        }}
      >
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={40} aria-label="Category name" placeholder="Name" className={FIELD} />
        <div role="group" aria-label="Colour" className="grid grid-cols-7 justify-items-center gap-2">
          {PICKER_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={c}
              aria-pressed={c === color}
              onClick={() => setColor(c)}
              className="grid size-10 place-items-center rounded-full border-[3px]"
              style={{ borderColor: c === color ? colorVar(c) : "transparent" }}
            >
              <Dot color={c} className="size-7" />
            </button>
          ))}
        </div>
        <div className="card px-4">
          <Stepper label="Weekly goal" value={goal} text={goal ? fmtDur(goal) : "None"} step={60} min={0} max={7 * 1440} onChange={setGoal} />
        </div>
        <div className="flex gap-3">
          {category && !LOCKED.includes(category.id) && (
            <Button
              kind="danger"
              disabled={busy}
              onClick={() => {
                if (confirm(`Delete "${category.name}"? Its events move to Other.`))
                  commit(categories.filter((c) => c.id !== category.id), "Category deleted");
              }}
            >
              Delete
            </Button>
          )}
          <Button type="submit" className="flex-1" disabled={busy}>Save</Button>
        </div>
      </form>
    </Modal>
  );
}

export function ProfileView() {
  const me = useProfile();
  const { updateProfile } = useActions();
  const toast = useToast();
  const [theme, setTheme] = useTheme();
  const [editing, setEditing] = useState<Category | "new" | null>(null);

  return (
    <>
      <PageTitle>Profile</PageTitle>
      <div className="grid grid-cols-1 gap-7 lg:grid-cols-2 lg:items-start">
        <div className="space-y-7">
          <div className="card flex items-center gap-4 p-4">
            {me.image ? (
              // eslint-disable-next-line @next/next/no-img-element -- small avatar from Google's CDN
              <img src={me.image} alt="" referrerPolicy="no-referrer" className="size-14 rounded-full" />
            ) : (
              <span className="grid size-14 place-items-center rounded-full bg-fill text-muted"><Icon name="person" /></span>
            )}
            <div className="min-w-0">
              <p className="truncate text-[19px] font-semibold">{me.name}</p>
              <p className="truncate text-[15px] text-muted">{me.email}</p>
            </div>
          </div>
          <Section title="Appearance">
            <Segmented label="Appearance" options={THEMES} value={theme} onChange={setTheme} />
          </Section>
          <Section title="Sleep">
            <div className="card px-4">
              <Stepper
                label="Nightly target"
                value={me.sleepTarget}
                text={fmtDur(me.sleepTarget)}
                step={15}
                min={180}
                max={840}
                onChange={(v) => updateProfile({ sleepTarget: v }).catch((e) => toast(e.message, true))}
              />
            </div>
          </Section>
          <Section title="AI clean-up">
            <p className="card px-4 py-3.5 text-[15px] text-muted">
              {me.aiEnabled
                ? "On. New names are checked for spelling and sorted into a category by Google Gemini."
                : "Off. Add GEMINI_API_KEY on the server to fix spelling and pick categories automatically."}
            </p>
          </Section>
        </div>
        <div className="space-y-7">
          <Section
            title="Categories"
            action={<button type="button" onClick={() => setEditing("new")} className="min-h-11 px-1 text-[17px] font-medium text-accent">Add</button>}
          >
            <ul className="card divide-y divide-line overflow-hidden">
              {me.categories.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => setEditing(c)} className="flex min-h-13 w-full items-center gap-3 px-4 text-left text-[17px] active:bg-fill">
                    <CategoryIcon category={c} className="size-8 rounded-[10px]" />
                    <span className="min-w-0 flex-1 truncate">{c.name}</span>
                    {c.goal && <span className="text-[15px] text-muted">{fmtDur(c.goal)} / week</span>}
                    <Icon name="right" className="size-4 text-muted" />
                  </button>
                </li>
              ))}
            </ul>
          </Section>
          <Button kind="danger" className="w-full" onClick={() => signOut({ callbackUrl: "/" })}>Sign out</Button>
        </div>
      </div>
      {editing && <CategoryEditor category={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
