import { create } from "zustand";
import type { DiaryBackend } from "@/lib/backend/types";
import { inkBytes } from "@/lib/diary/codec";
import {
  BODY_TOP,
  BODY_W,
  DEFAULT_PREFS,
  MARGIN_X,
  MAX_PAGE_BYTES,
} from "@/lib/diary/constants";
import { clearDraft, readDrafts, writeDraft } from "@/lib/diary/drafts";
import type {
  EntryMeta,
  PageContent,
  PageElement,
  Preferences,
  Stroke,
  TextElement,
  UserProfile,
} from "@/lib/diary/types";
import { emptyDoc, newId, pageText, prependDoc, sortEntries, todayKey } from "@/lib/diary/util";
import { useUi } from "./ui";

export type SaveState = "saved" | "saving" | "offline" | "error";

export interface PageState {
  status: "loading" | "ready" | "error";
  content: PageContent;
  rev: string;
  error?: string;
}

interface History {
  past: PageContent[];
  future: PageContent[];
  key: string;
  at: number;
}

interface DiaryState {
  profile: UserProfile | null;
  backend: DiaryBackend | null;
  ready: boolean;
  error: string | null;
  prefs: Preferences;
  entries: EntryMeta[];
  pages: Record<string, PageState>;
  history: Record<string, History>;
  save: SaveState;
  /** Page number the diary is turned to. 1 is the first entry; 0 is the endpaper. */
  page: number;
  /** The entry that the toolbar acts on. */
  activeId: string | null;
}

const EMPTY: PageContent = { elements: [], strokes: [] };

export const useDiary = create<DiaryState>(() => ({
  profile: null,
  backend: null,
  ready: false,
  error: null,
  prefs: DEFAULT_PREFS,
  entries: [],
  pages: {},
  history: {},
  save: "saved",
  page: 1,
  activeId: null,
}));

const get = useDiary.getState;
const set = useDiary.setState;

/* ------------------------------------------------------------------ autosave */

const SAVE_DELAY = 900;
const SAVE_MAX_WAIT = 5000;
const DRAFT_DELAY = 500;

interface Dirty {
  version: number;
  isNew: boolean;
}
/** Edited pages whose latest version has not been confirmed as stored. */
const dirty = new Map<string, Dirty>();
/** The version most recently handed to the backend, by entry. */
const sent = new Map<string, number>();
const undrafted = new Set<string>();
/** Pages edited since their entry (text, time, revision) was last brought up to date, by edit time. */
const stale = new Map<string, number>();
let version = 0;
let firstDirtyAt = 0;
let failures = 0;
let failed = false;
let saveTimer: ReturnType<typeof setTimeout> | undefined;
let draftTimer: ReturnType<typeof setTimeout> | undefined;
let prefsTimer: ReturnType<typeof setTimeout> | undefined;
/** Settings changed here and not sent yet. Only these are saved, so windows don't undo each other. */
let prefsPatch: Partial<Preferences> = {};
let session = 0;

const online = () => typeof navigator === "undefined" || navigator.onLine;

function refreshSaveState() {
  const local = get().backend?.kind === "local";
  const next: SaveState = failed
    ? "error"
    : dirty.size === 0
      ? "saved"
      : !local && !online()
        ? "offline"
        : "saving";
  if (get().save !== next) set({ save: next });
}

function currentMeta(id: string): EntryMeta | undefined {
  const meta = get().entries.find((e) => e.id === id);
  const page = get().pages[id];
  const at = stale.get(id);
  if (!meta || !at || page?.status !== "ready") return meta;
  return { ...meta, text: pageText(page.content), updatedAt: at, rev: page.rev };
}

/**
 * Brings the entry list up to date with what has been written. Kept off the path of every
 * keystroke, because the whole book listens to this list.
 */
export function settleEntries() {
  if (!stale.size) return;
  const entries = get().entries.map((e) => (stale.has(e.id) ? currentMeta(e.id)! : e));
  stale.clear();
  set({ entries });
}

function writeDrafts() {
  clearTimeout(draftTimer);
  draftTimer = undefined;
  const { profile, pages } = get();
  if (!profile) return;
  for (const id of undrafted) {
    const meta = currentMeta(id);
    const page = pages[id];
    const d = dirty.get(id);
    if (!meta || !d || page?.status !== "ready") continue;
    // Storage full: skip the mirror and lean on an immediate save instead.
    if (!writeDraft(profile.uid, { meta, content: page.content, isNew: d.isNew })) void flush();
  }
  undrafted.clear();
}

function markDirty(id: string, isNew = false) {
  const was = dirty.get(id);
  dirty.set(id, { version: ++version, isNew: isNew || (was?.isNew ?? false) });
  undrafted.add(id);
  const now = Date.now();
  if (!firstDirtyAt) firstDirtyAt = now;
  draftTimer ??= setTimeout(writeDrafts, DRAFT_DELAY);
  clearTimeout(saveTimer);
  const wait = Math.max(0, Math.min(SAVE_DELAY, firstDirtyAt + SAVE_MAX_WAIT - now));
  saveTimer = setTimeout(() => void flush(), wait);
  refreshSaveState();
}

/** Sends every unsaved page now. Safe to call at any time. */
export async function flush(): Promise<void> {
  clearTimeout(saveTimer);
  firstDirtyAt = 0;
  settleEntries();
  if (undrafted.size) writeDrafts();
  const { backend, entries, pages, profile } = get();
  if (!backend || !profile) return;
  savePrefsNow();
  const mine = session;
  const jobs: Promise<void>[] = [];
  for (const [id, d] of dirty) {
    if (sent.get(id) === d.version) continue;
    const meta = entries.find((e) => e.id === id);
    const page = pages[id];
    if (!meta || page?.status !== "ready") continue;
    sent.set(id, d.version);
    jobs.push(
      backend.savePage(meta, page.content).then(
        () => {
          if (mine !== session) return;
          failures = 0;
          failed = false;
          if (dirty.get(id)?.version === d.version) {
            dirty.delete(id);
            sent.delete(id);
            undrafted.delete(id);
            clearDraft(profile.uid, id);
          }
        },
        (error: unknown) => {
          if (mine !== session) return;
          console.error("Saving failed", error);
          if (sent.get(id) === d.version) sent.delete(id);
          failed = true;
          const delay = Math.min(60_000, 4000 * 2 ** failures++);
          clearTimeout(saveTimer);
          saveTimer = setTimeout(() => void flush(), delay);
        },
      ),
    );
  }
  refreshSaveState();
  await Promise.all(jobs);
  if (mine === session) refreshSaveState();
}

export const hasUnsaved = () => dirty.size > 0;

/* ------------------------------------------------------------------- session */

let stop: (() => void) | null = null;

export async function openSession(profile: UserProfile, backend: DiaryBackend) {
  closeSession();
  const mine = session;
  set({ profile, backend, ready: false, error: null });

  const onHide = () => {
    if (document.visibilityState === "hidden") void flush();
  };
  const onLeave = () => void flush();
  const onNetwork = () => {
    refreshSaveState();
    if (online()) void flush();
  };
  document.addEventListener("visibilitychange", onHide);
  window.addEventListener("pagehide", onLeave);
  window.addEventListener("online", onNetwork);
  window.addEventListener("offline", onNetwork);
  let unsubscribe = () => {};
  stop = () => {
    unsubscribe();
    document.removeEventListener("visibilitychange", onHide);
    window.removeEventListener("pagehide", onLeave);
    window.removeEventListener("online", onNetwork);
    window.removeEventListener("offline", onNetwork);
  };

  try {
    const saved = await backend.loadPreferences(profile);
    if (mine !== session) return;
    applyPrefs(saved);
  } catch (e) {
    if (mine !== session) return;
    // Offline, the diary can open with default settings; saves only ever send what changed.
    console.error("Could not load preferences", e);
    if (online()) {
      set({ error: describeError(e) });
      return;
    }
  }

  const stopPrefs = backend.subscribePreferences(profile.uid, (saved) => {
    if (mine === session) applyPrefs(saved);
  });
  const stopEntries = backend.subscribeEntries(
    profile.uid,
    (remote, fromCache) => {
      if (mine !== session) return;
      const first = !get().ready;
      if (first && fromCache && remote.length === 0 && online()) return;
      mergeRemote(remote);
      if (first) {
        restoreDrafts(profile.uid, remote);
        const { entries, prefs } = get();
        const at = entries.findIndex((e) => e.id === prefs.lastEntry);
        const page = at >= 0 ? at + 1 : Math.max(1, entries.length);
        set({ ready: true, page, activeId: entries[page - 1]?.id ?? null });
      }
    },
    (e) => {
      if (mine !== session) return;
      console.error("Lost the connection to the diary", e);
      set({ error: describeError(e) });
    },
  );
  unsubscribe = () => {
    stopPrefs();
    stopEntries();
  };
}

export function closeSession() {
  session++;
  stop?.();
  stop = null;
  clearTimeout(saveTimer);
  clearTimeout(draftTimer);
  clearTimeout(prefsTimer);
  prefsPatch = {};
  draftTimer = undefined;
  dirty.clear();
  sent.clear();
  undrafted.clear();
  stale.clear();
  failed = false;
  failures = 0;
  firstDirtyAt = 0;
  set({
    profile: null,
    backend: null,
    ready: false,
    error: null,
    prefs: DEFAULT_PREFS,
    entries: [],
    pages: {},
    history: {},
    save: "saved",
    page: 1,
    activeId: null,
  });
}

function describeError(e: unknown) {
  const code = (e as { code?: string })?.code ?? "";
  if (code.includes("permission-denied"))
    return "Firestore refused access. Check that the security rules in this project have been deployed.";
  if (code.includes("unavailable")) return "The diary can’t be reached right now.";
  if (code.includes("not-found"))
    return "No Firestore database was found. Create one in the Firebase console.";
  return (e as Error)?.message ?? "Something went wrong.";
}

function mergeRemote(remote: EntryMeta[]) {
  const before = get();
  const local = new Map(before.entries.map((e) => [e.id, e]));
  const merged = remote.map((r) => (dirty.has(r.id) ? (local.get(r.id) ?? r) : r));
  const seen = new Set(remote.map((r) => r.id));
  for (const e of before.entries) if (!seen.has(e.id) && dirty.get(e.id)?.isNew) merged.push(e);
  placeEntries(merged);
  // Pages changed on another device are fetched again.
  for (const m of merged) {
    const page = before.pages[m.id];
    if (page?.status === "ready" && !dirty.has(m.id) && page.rev !== m.rev) void loadPage(m.id, true);
  }
}

/** Sorts entries and keeps the diary open at the same entry even if its number changed. */
function placeEntries(list: EntryMeta[]) {
  const { activeId, page, entries: old } = get();
  const entries = sortEntries(list);
  const anchor = activeId ?? old[page - 1]?.id;
  const at = anchor ? entries.findIndex((e) => e.id === anchor) : -1;
  const visible = anchor !== undefined && old[page - 1]?.id === anchor;
  set({
    entries,
    page: at >= 0 && visible ? at + 1 : Math.min(page, entries.length + 1),
    activeId: at >= 0 ? (activeId ?? null) : null,
  });
}

function restoreDrafts(uid: string, remote: EntryMeta[]) {
  for (const draft of readDrafts(uid)) {
    const { meta, content, isNew } = draft;
    const stored = remote.find((r) => r.id === meta.id);
    const stale = stored ? stored.updatedAt > meta.updatedAt : !isNew;
    if (stale) {
      clearDraft(uid, meta.id);
      continue;
    }
    set((s) => ({
      entries: sortEntries([...s.entries.filter((e) => e.id !== meta.id), meta]),
      pages: { ...s.pages, [meta.id]: { status: "ready", content, rev: meta.rev } },
    }));
    markDirty(meta.id, isNew);
  }
}

/* --------------------------------------------------------------------- pages */

const loading = new Map<string, number>();
let loadSeq = 0;

export async function loadPage(id: string, force = false) {
  const { backend, profile, entries, pages } = get();
  const meta = entries.find((e) => e.id === id);
  if (!backend || !profile || !meta) return;
  if (!force && pages[id] && pages[id].status !== "error") return;
  const mine = session;
  const seq = ++loadSeq;
  loading.set(id, seq);
  if (!pages[id] || pages[id].status === "error") {
    set((s) => ({ pages: { ...s.pages, [id]: { status: "loading", content: EMPTY, rev: "" } } }));
  }
  const current = () => mine === session && loading.get(id) === seq && !dirty.has(id);
  try {
    const stored = await backend.loadPage(profile.uid, meta);
    if (!current()) return;
    set((s) => ({
      pages: {
        ...s.pages,
        [id]: { status: "ready", content: stored?.content ?? EMPTY, rev: stored?.rev ?? meta.rev },
      },
      history: { ...s.history, [id]: { past: [], future: [], key: "", at: 0 } },
    }));
  } catch (e) {
    if (!current()) return;
    if (get().pages[id]?.status === "ready") return;
    console.error("Could not load a page", e);
    set((s) => ({
      pages: {
        ...s.pages,
        [id]: {
          status: "error",
          content: EMPTY,
          rev: "",
          error: online() ? describeError(e) : "This page isn’t available offline yet.",
        },
      },
    }));
  }
}

function touch(id: string, content: PageContent, meta?: Partial<EntryMeta>) {
  set((s) => ({ pages: { ...s.pages, [id]: { status: "ready", content, rev: newId() } } }));
  stale.set(id, Date.now());
  if (meta) {
    settleEntries();
    set((s) => ({ entries: s.entries.map((e) => (e.id === id ? { ...e, ...meta } : e)) }));
  }
  markDirty(id);
}

/**
 * The only way page content changes. Edits that share a `merge` key in quick succession
 * collapse into one undo step.
 */
export function editPage(id: string, change: (c: PageContent) => PageContent, merge = "") {
  const page = get().pages[id];
  if (page?.status !== "ready") return;
  const next = change(page.content);
  if (next === page.content) return;
  const h = get().history[id] ?? { past: [], future: [], key: "", at: 0 };
  const now = Date.now();
  const joins = merge !== "" && h.key === merge && now - h.at < 900 && h.past.length > 0;
  const past = joins ? h.past : [...h.past.slice(-99), page.content];
  set((s) => ({ history: { ...s.history, [id]: { past, future: [], key: merge, at: now } } }));
  touch(id, next);
}

export function undo(id: string) {
  const h = get().history[id];
  const page = get().pages[id];
  if (!h?.past.length || page?.status !== "ready") return;
  const past = [...h.past];
  const back = past.pop()!;
  set((s) => ({
    history: {
      ...s.history,
      [id]: { past, future: [page.content, ...h.future], key: "", at: 0 },
    },
  }));
  touch(id, back);
}

export function redo(id: string) {
  const h = get().history[id];
  const page = get().pages[id];
  if (!h?.future.length || page?.status !== "ready") return;
  const [forward, ...future] = h.future;
  set((s) => ({
    history: {
      ...s.history,
      [id]: { past: [...h.past, page.content], future, key: "", at: 0 },
    },
  }));
  touch(id, forward);
}

const forgetHistory = (...ids: string[]) =>
  set((s) => {
    const history = { ...s.history };
    for (const id of ids) history[id] = { past: [], future: [], key: "", at: 0 };
    return { history };
  });

export function updateElement(
  id: string,
  elementId: string,
  patch: Partial<PageElement>,
  merge = "",
) {
  editPage(
    id,
    (c) => ({
      ...c,
      elements: c.elements.map((e) =>
        e.id === elementId ? ({ ...e, ...patch } as PageElement) : e,
      ),
    }),
    merge,
  );
}

export const removeElement = (id: string, elementId: string) =>
  editPage(id, (c) => ({ ...c, elements: c.elements.filter((e) => e.id !== elementId) }));

/** Drops an untouched text block without leaving an undo step behind. */
export function discardElement(id: string, elementId: string) {
  const page = get().pages[id];
  if (page?.status !== "ready") return;
  touch(id, {
    ...page.content,
    elements: page.content.elements.filter((e) => e.id !== elementId),
  });
}

export function addStroke(id: string, stroke: Stroke) {
  const page = get().pages[id];
  if (page?.status !== "ready") return;
  const size = inkBytes(page.content.strokes) + stroke.pts.length * 4;
  if (size + JSON.stringify(page.content.elements).length > MAX_PAGE_BYTES) {
    useUi.getState().notify("This page can’t hold any more ink. Carry on drawing on a new page.");
    return;
  }
  editPage(id, (c) => ({ ...c, strokes: [...c.strokes, stroke] }));
}

export const clearDrawing = (id: string) =>
  editPage(id, (c) => (c.strokes.length ? { ...c, strokes: [] } : c));

export function newTextElement(at: Partial<TextElement> = {}): TextElement {
  return {
    id: newId(),
    type: "text",
    x: MARGIN_X,
    y: BODY_TOP,
    w: BODY_W,
    doc: emptyDoc(),
    ...get().prefs.pen,
    ...at,
  };
}

/* ------------------------------------------------------------------- entries */

export function createEntry(
  opts: { date?: string; after?: EntryMeta; element?: TextElement } = {},
): EntryMeta | null {
  const { profile, entries } = get();
  if (!profile) return null;
  const now = Date.now();
  let order = now;
  if (opts.after) {
    const at = entries.findIndex((e) => e.id === opts.after!.id);
    const next = entries[at + 1];
    order =
      next && next.date === opts.after.date
        ? (opts.after.order + next.order) / 2
        : Math.max(now, opts.after.order + 1);
  }
  const element = opts.element ?? newTextElement();
  const content: PageContent = { elements: [element], strokes: [] };
  const rev = newId();
  const meta: EntryMeta = {
    id: newId(),
    userId: profile.uid,
    title: "",
    date: opts.after?.date ?? opts.date ?? todayKey(),
    order,
    text: pageText(content),
    continues: opts.after?.id ?? null,
    createdAt: now,
    updatedAt: now,
    rev,
  };
  const list = sortEntries([...entries, meta]);
  // The diary stays where it is; callers decide whether to turn to the new page.
  const { page } = get();
  const here = entries[page - 1]?.id;
  const moved = here ? list.findIndex((e) => e.id === here) + 1 : page;
  set((s) => ({
    entries: list,
    pages: { ...s.pages, [meta.id]: { status: "ready", content, rev } },
    page: moved,
  }));
  markDirty(meta.id, true);
  return meta;
}

/** Starts a new page and turns to it, ready to write. */
export function startEntry(date?: string) {
  const meta = createEntry({ date });
  if (!meta) return;
  const first = get().pages[meta.id].content.elements[0];
  useUi.getState().set({
    mode: "write",
    focus: { entryId: meta.id, elementId: first.id, caret: "end" },
  });
  goToEntry(meta.id);
}

export function updateMeta(id: string, patch: Partial<Pick<EntryMeta, "title" | "date">>) {
  const page = get().pages[id];
  if (page?.status !== "ready") return;
  touch(id, page.content, patch);
  if (patch.date) {
    set({ activeId: id });
    const entries = sortEntries(get().entries);
    set({ entries, page: entries.findIndex((e) => e.id === id) + 1 });
  }
}

export async function deleteEntry(id: string) {
  const { backend, profile, prefs } = get();
  if (!backend || !profile) return;
  const wasDirty = dirty.get(id);
  dirty.delete(id);
  sent.delete(id);
  undrafted.delete(id);
  stale.delete(id);
  clearDraft(profile.uid, id);
  loading.delete(id);
  useUi.getState().set({ editor: null, selected: null, focus: null });
  const entries = get().entries.filter((e) => e.id !== id);
  set((s) => {
    const pages = { ...s.pages };
    delete pages[id];
    return {
      entries,
      pages,
      activeId: s.activeId === id ? null : s.activeId,
      page: Math.max(1, Math.min(s.page, entries.length || 1)),
    };
  });
  if (prefs.bookmark === id) setPrefs({ bookmark: null });
  refreshSaveState();
  if (wasDirty?.isNew && !online()) return void backend.deleteEntry(profile.uid, id).catch(() => {});
  try {
    await backend.deleteEntry(profile.uid, id);
  } catch (e) {
    console.error("Could not delete the entry", e);
    useUi.getState().notify("That page could not be deleted. It will reappear until it can be.");
  }
}

/**
 * Text that no longer fits runs on to the next page, as it would on paper. If the next page
 * already continues this one the text is added to its start, otherwise a page is inserted.
 */
export function carryOver(
  id: string,
  from: TextElement,
  parts: { head: TextElement["doc"]; tail: TextElement["doc"]; midParagraph: boolean },
  caret: number | null,
) {
  const { entries, pages } = get();
  const at = entries.findIndex((e) => e.id === id);
  const page = pages[id];
  if (at < 0 || page?.status !== "ready") return;

  touch(id, {
    ...page.content,
    elements: page.content.elements.map((e) =>
      e.id === from.id ? { ...from, doc: parts.head, needsFlow: false } : e,
    ),
  });

  const next = entries[at + 1];
  const nextPage = next && pages[next.id];
  const host =
    next?.continues === id && nextPage?.status === "ready"
      ? nextPage.content.elements.find((e): e is TextElement => e.type === "text")
      : undefined;

  let target: { entryId: string; elementId: string };
  if (host && nextPage) {
    touch(next.id, {
      ...nextPage.content,
      elements: nextPage.content.elements.map((e) =>
        e.id === host.id
          ? {
              ...host,
              doc: prependDoc(parts.tail, host.doc, host.contd ?? false),
              contd: parts.midParagraph,
              needsFlow: true,
            }
          : e,
      ),
    });
    target = { entryId: next.id, elementId: host.id };
  } else {
    const element = newTextElement({
      doc: parts.tail,
      font: from.font,
      size: from.size,
      color: from.color,
      spacing: from.spacing,
      contd: parts.midParagraph,
      needsFlow: true,
    });
    const meta = createEntry({ after: entries[at], element });
    if (!meta) return;
    target = { entryId: meta.id, elementId: element.id };
  }
  // Undoing just one half of the move would duplicate the text.
  forgetHistory(id, target.entryId);
  if (caret !== null) {
    useUi.getState().set({ focus: { ...target, caret } });
    goToEntry(target.entryId);
  }
}

/* ---------------------------------------------------------------- navigation */

export const lastPage = () => get().entries.length + 1;

export function goToPage(page: number) {
  const target = Math.min(Math.max(page, 0), lastPage());
  const entry = get().entries[target - 1];
  set({ page: target, activeId: entry?.id ?? null });
  if (entry && get().prefs.lastEntry !== entry.id) setPrefs({ lastEntry: entry.id });
  void flush();
}

export function goToEntry(id: string) {
  const at = get().entries.findIndex((e) => e.id === id);
  if (at >= 0) goToPage(at + 1);
}

/* --------------------------------------------------------------- preferences */

/** Takes on stored settings, keeping any change made here that is still on its way out. */
function applyPrefs(saved: Partial<Preferences>) {
  set({
    prefs: {
      ...DEFAULT_PREFS,
      ...saved,
      ...prefsPatch,
      pen: { ...DEFAULT_PREFS.pen, ...saved.pen, ...prefsPatch.pen },
    },
  });
}

function savePrefsNow() {
  clearTimeout(prefsTimer);
  const { backend, profile } = get();
  if (!backend || !profile || !Object.keys(prefsPatch).length) return;
  const patch = prefsPatch;
  prefsPatch = {};
  backend.savePreferences(profile.uid, patch).catch((e) => {
    console.error("Could not save preferences", e);
    useUi.getState().notify("Your diary settings could not be saved.");
  });
}

export function setPrefs(patch: Partial<Preferences>) {
  set((s) => ({ prefs: { ...s.prefs, ...patch } }));
  prefsPatch = { ...prefsPatch, ...patch };
  clearTimeout(prefsTimer);
  prefsTimer = setTimeout(savePrefsNow, 500);
}
