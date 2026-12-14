"use client";

import { signOut } from "next-auth/react";
import { useState } from "react";
import { COLORS, LOCKED, colorVar } from "@/lib/categories";
import { fmtDate, fmtDur, fmtTime } from "@/lib/time";
import type { Category } from "@/lib/types";
import { api, useActions, useNow, useProfile, useToast } from "./data";
import { useTheme, type Theme } from "./theme";
import { Button, Dot, Icon, Modal, PageTitle, Section, Segmented } from "./ui";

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
        <div role="group" aria-label="Colour" className="grid grid-cols-6 justify-items-center gap-2">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              aria-label={c}
              aria-pressed={c === color}
              onClick={() => setColor(c)}
              className="grid size-11 place-items-center rounded-full border-[3px]"
              style={{ borderColor: c === color ? colorVar(c) : "transparent" }}
            >
              <Dot color={c} className="size-8" />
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

function Sheets() {
  const { sheets } = useProfile();
  const { refresh, updateProfile, reloadProfile } = useActions();
  const now = useNow();
  const toast = useToast();
  const [url, setUrl] = useState("");
  const [busy, setBusy] = useState("");

  async function sync(link: string) {
    setBusy(link);
    try {
      const r = await api<{ added: number; removed: number; skipped: number }>("/api/sheets", "POST", { url: link, now });
      // Read the profile again: a sync can add categories.
      await reloadProfile();
      refresh();
      setUrl("");
      toast(
        [`${r.added} new ${r.added === 1 ? "event" : "events"}`, r.removed && `${r.removed} removed`, r.skipped && `${r.skipped} incomplete rows skipped`]
          .filter(Boolean)
          .join(", "),
      );
    } catch (e) {
      toast((e as Error).message, true);
    } finally {
      setBusy("");
    }
  }

  return (
    <Section title="Google Sheets">
      <div className="card divide-y divide-line overflow-hidden">
        <form
          className="flex items-center gap-2 p-2 pl-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (url.trim()) sync(url.trim());
          }}
        >
          <input
            type="url"
            required
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            aria-label="Google Sheets link"
            placeholder="Paste a sheet link"
            className="h-11 min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-muted"
          />
          <Button type="submit" className="min-h-11 px-4" disabled={Boolean(busy)}>
            {busy && busy === url.trim() ? "Reading…" : "Import"}
          </Button>
        </form>
        {sheets.map((s) => (
          <div key={s.id} className="flex min-h-16 items-center gap-1 pr-2 pl-4">
            <div className="min-w-0 flex-1 text-[15px]">
              <a href={s.url} target="_blank" rel="noreferrer" className="block truncate font-medium text-accent">
                {s.count} {s.count === 1 ? "event" : "events"}
              </a>
              <p className="text-muted">Synced {fmtDate(s.lastSync)}, {fmtTime(s.lastSync)}</p>
            </div>
            <button type="button" aria-label="Sync now" disabled={Boolean(busy)} onClick={() => sync(s.url)} className="grid size-11 place-items-center rounded-full text-accent">
              <Icon name="sync" className={`size-5 ${busy === s.url ? "animate-spin" : ""}`} />
            </button>
            <button
              type="button"
              aria-label="Unlink sheet"
              disabled={Boolean(busy)}
              onClick={() => {
                if (confirm("Unlink this sheet? Events already imported stay in Rewind."))
                  updateProfile({ unlinkSheet: s.id }).catch((e) => toast(e.message, true));
              }}
              className="grid size-11 place-items-center rounded-full text-danger"
            >
              <Icon name="trash" className="size-5" />
            </button>
          </div>
        ))}
      </div>
      <p className="mt-2 px-1 text-[13px] text-muted">
        Share the sheet as “Anyone with the link”. It needs a date, event name, start and end time; other columns are kept too.
      </p>
    </Section>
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
          <Sheets />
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
                    <Dot color={c.color} className="size-3" />
                    <span className="min-w-0 flex-1 truncate">{c.name}</span>
                    {c.goal && <span className="text-[15px] text-muted">{fmtDur(c.goal)} / week</span>}
                    <Icon name="right" className="size-4 text-muted" />
                  </button>
                </li>
              ))}
            </ul>
          </Section>
          <Button kind="danger" className="w-full bg-card" onClick={() => signOut({ callbackUrl: "/" })}>Sign out</Button>
        </div>
      </div>
      {editing && <CategoryEditor category={editing === "new" ? null : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
