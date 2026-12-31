"use client";

import { useMemo, useState } from "react";
import type { EntryMeta } from "@/lib/diary/types";
import { formatDate, fromDateKey, toDateKey, todayKey } from "@/lib/diary/util";
import { deleteEntry, goToEntry, startEntry, useDiary } from "@/store/diary";
import { useUi } from "@/store/ui";
import { BookmarkIcon, LeftIcon, PlusIcon, RightIcon, SearchIcon, TrashIcon } from "./icons";
import { Drawer } from "./Drawer";

const stamp = (ms: number) =>
  new Date(ms).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });

function Snippet({ text, query }: { text: string; query: string }) {
  const flat = text.replace(/\s+/g, " ");
  if (!flat) return <span className="italic opacity-70">Nothing written yet</span>;
  const at = query ? flat.toLowerCase().indexOf(query) : -1;
  if (at < 0) return <>{flat.slice(0, 110)}</>;
  const from = Math.max(0, at - 36);
  return (
    <>
      {from > 0 && "…"}
      {flat.slice(from, at)}
      <mark className="found">{flat.slice(at, at + query.length)}</mark>
      {flat.slice(at + query.length, at + 90)}
    </>
  );
}

function Calendar({
  dates,
  picked,
  onPick,
}: {
  dates: Set<string>;
  picked: string | null;
  onPick: (key: string) => void;
}) {
  const [month, setMonth] = useState(() => {
    const d = picked ? fromDateKey(picked) : new Date();
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  const shift = (by: number) => setMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));
  const days = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const today = todayKey();
  return (
    <div className="calendar">
      <div className="flex items-center justify-between">
        <button type="button" className="tool" aria-label="Previous month" onClick={() => shift(-1)}>
          <LeftIcon />
        </button>
        <span className="font-serif text-lg">
          {month.toLocaleDateString(undefined, { month: "long", year: "numeric" })}
        </span>
        <button type="button" className="tool" aria-label="Next month" onClick={() => shift(1)}>
          <RightIcon />
        </button>
      </div>
      <div className="grid grid-cols-7 text-center">
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} className="calendar-head">
            {new Date(2023, 0, i + 1).toLocaleDateString(undefined, { weekday: "narrow" })}
          </span>
        ))}
        {Array.from({ length: month.getDay() }, (_, i) => (
          <span key={`gap${i}`} />
        ))}
        {Array.from({ length: days }, (_, i) => {
          const key = toDateKey(new Date(month.getFullYear(), month.getMonth(), i + 1));
          const has = dates.has(key);
          return (
            <button
              key={key}
              type="button"
              className={`day ${has ? "has-entry" : ""} ${key === today ? "is-today" : ""} ${key === picked ? "is-on" : ""}`}
              aria-label={`${formatDate(key, { day: "numeric", month: "long" })}${has ? ", has a page" : ""}`}
              onClick={() => onPick(key)}
            >
              {i + 1}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function EntriesPanel() {
  const entries = useDiary((s) => s.entries);
  const activeId = useDiary((s) => s.activeId);
  const bookmark = useDiary((s) => s.prefs.bookmark);
  const [search, setSearch] = useState("");
  const [date, setDate] = useState<string | null>(null);
  const close = () => useUi.getState().set({ panel: null });
  const query = search.trim().toLowerCase().replace(/\s+/g, " ");

  const dates = useMemo(() => new Set(entries.map((e) => e.date)), [entries]);
  const found = useMemo(
    () =>
      entries
        .map((entry, i) => ({ entry, page: i + 1 }))
        .filter(
          ({ entry }) =>
            (!date || entry.date === date) &&
            (!query ||
              `${entry.title} ${entry.text} ${formatDate(entry.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}`
                .toLowerCase()
                .replace(/\s+/g, " ")
                .includes(query)),
        )
        .reverse(),
    [entries, query, date],
  );

  const open = (id: string) => {
    close();
    goToEntry(id);
  };
  const askDelete = (entry: EntryMeta, page: number) =>
    useUi.getState().set({
      confirm: {
        title: `Tear out page ${page}?`,
        body: `${entry.title ? `“${entry.title}”, ` : ""}${formatDate(entry.date, { day: "numeric", month: "long", year: "numeric" })}. Its writing, drawings and photos will be deleted for good.`,
        action: "Delete page",
        run: () => void deleteEntry(entry.id),
      },
    });

  return (
    <Drawer side="left" title="Pages" onClose={close}>
      <button
        type="button"
        className="primary-button w-full"
        onClick={() => {
          close();
          startEntry();
        }}
      >
        <PlusIcon /> New page for today
      </button>
      <label className="search">
        <SearchIcon />
        <input
          type="search"
          value={search}
          placeholder="Search your diary"
          aria-label="Search your diary"
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      {!query && <Calendar dates={dates} picked={date} onPick={(d) => setDate(d === date ? null : d)} />}

      {date && !query && (
        <div className="flex items-center justify-between gap-2 pb-1">
          <span className="font-serif text-lg">{formatDate(date, { day: "numeric", month: "long", year: "numeric" })}</span>
          <button type="button" className="text-button" onClick={() => setDate(null)}>
            Show all
          </button>
        </div>
      )}

      <ul className="entry-list">
        {found.map(({ entry, page }) => (
          <li key={entry.id} className={entry.id === activeId ? "is-on" : ""}>
            <button type="button" className="entry-open" onClick={() => open(entry.id)}>
              <span className="entry-date">
                {formatDate(entry.date, { weekday: "short", day: "numeric", month: "short", year: "numeric" })}
                {entry.id === bookmark && <BookmarkIcon width={13} height={13} aria-label="Bookmarked" />}
                <span className="ml-auto">p. {page}</span>
              </span>
              {entry.title && <span className="entry-title">{entry.title}</span>}
              <span className="entry-snippet">
                <Snippet text={entry.text} query={query} />
              </span>
              <span className="entry-stamp">
                Created {stamp(entry.createdAt)}
                <br />
                Updated {stamp(entry.updatedAt)}
              </span>
            </button>
            <button
              type="button"
              className="tool entry-delete"
              aria-label={`Delete page ${page}`}
              title="Delete this page"
              onClick={() => askDelete(entry, page)}
            >
              <TrashIcon width={16} height={16} />
            </button>
          </li>
        ))}
      </ul>
      {!found.length && (
        <div className="hint py-4 text-center">
          {query ? `No pages mention “${search.trim()}”.` : date ? "No page for this day." : "Your first page is waiting."}
          {date && !query && (
            <button
              type="button"
              className="text-button mx-auto mt-2 block"
              onClick={() => {
                close();
                startEntry(date);
              }}
            >
              Start a page for this day
            </button>
          )}
        </div>
      )}
    </Drawer>
  );
}
