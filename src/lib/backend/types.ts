import type { EntryMeta, PageContent, Preferences, UserProfile } from "../diary/types";

export interface StoredPage {
  content: PageContent;
  rev: string;
}

/** Everything the diary needs from storage. The UI never talks to Firebase directly. */
export interface DiaryBackend {
  kind: "firebase" | "local";
  /** Creates the profile on first sign-in, then returns the saved preferences. */
  loadPreferences(profile: UserProfile): Promise<Partial<Preferences>>;
  /** Saves only the settings given, leaving the rest as stored. */
  savePreferences(uid: string, changes: Partial<Preferences>): Promise<void>;
  subscribePreferences(uid: string, onChange: (prefs: Partial<Preferences>) => void): () => void;
  subscribeEntries(
    uid: string,
    onChange: (entries: EntryMeta[], fromCache: boolean) => void,
    onError: (error: Error) => void,
  ): () => void;
  /** Resolves to null when the page has no stored content. */
  loadPage(uid: string, meta: EntryMeta): Promise<StoredPage | null>;
  /** Resolves only once the write is durable (acknowledged by the server for Firebase). */
  savePage(meta: EntryMeta, content: PageContent): Promise<void>;
  deleteEntry(uid: string, id: string): Promise<void>;
  uploadImage(uid: string, entryId: string, image: Blob): Promise<string>;
  imageUrl(uid: string, path: string): Promise<string>;
}
