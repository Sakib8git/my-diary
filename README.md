# Personal Diary

A private diary that looks and behaves like a leather-bound book: handwriting on ruled paper, ink, highlighter, photos, a ribbon, and pages that bend when you turn them.

Next.js 16, TypeScript, Tailwind CSS 4, Framer Motion, TipTap, Firebase (Authentication, Firestore).

## Try it now

Needs Node.js 22 or later.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Until Firebase is configured, the sign-in page offers **Try it on this device**, which keeps a diary in this browser only. That diary is not moved to your account later.

## Connect Firebase

### 1. Create the project

1. Go to https://console.firebase.google.com and choose **Create a project**. Analytics is not needed.
2. On the project page choose the web icon (`</>`), register an app, and keep the `firebaseConfig` values it shows.

### 2. Turn on Google sign-in

1. **Authentication > Get started > Sign-in method > Google**: enable it, pick a support email, save.
2. **Authentication > Settings > Authorised domains**: `localhost` should be listed. Add your own domain when you publish the site.

### 3. Create the database

**Firestore Database > Create database**, in **production mode**, in the region nearest you. The region can't be changed later.

### 4. Add your settings

```bash
cp .env.example .env.local
```

Fill in the values from step 1 and restart `npm run dev`. `.env.local` is ignored by git. These values are public identifiers, not passwords; the rules in the next step are what keep the diary private.

### 5. Publish the security rules

**Do this before writing anything.** Without it, Firestore refuses every read and write.

```bash
npx firebase-tools login
npx firebase-tools use --add
npm run deploy:rules
```

You can also paste `firestore.rules` into Firestore's **Rules** tab in the console.

## Publish on Netlify

1. Add the six `NEXT_PUBLIC_FIREBASE_` values from `.env.local` to the site's environment variables, then deploy. `netlify.toml` holds the build settings.
2. If Netlify's secret scanning stops the build over the Firebase API key, add that one value to `SECRETS_SCAN_SMART_DETECTION_OMIT_VALUES`. The key is public by design.
3. In Firebase, add the site's address under **Authentication > Settings > Authorised domains**, or Google sign-in will refuse to open.

## Voice typing and the writing helper

**Voice typing** uses the browser's own speech recognition, so it needs no key. It works in Chrome, Edge and Safari; most of them send the audio to their maker's speech service.

**Write with AI** turns short notes into a diary entry in Bangla or English. It uses Groq's free plan:

1. Create a key at https://console.groq.com/keys. To stop Groq keeping any logs, also turn on Zero Data Retention under https://console.groq.com/settings/data-controls.
2. Add `GROQ_API_KEY` (the key) and `ASSIST_ALLOWED_EMAILS` (your Google address) to the site's environment variables, or to `.env.local` for local use, and deploy again.

The key stays on the server (`src/app/api/assist`). Each request is checked against your Firebase sign-in, and only the note you typed is sent.

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Local development |
| `npm run build`, `npm start` | Production build, then run it |
| `npm test` | Unit tests |
| `npm run test:rules` | Security rules tests in the Firebase emulator (needs Java 21 or later) |
| `npm run emulators` | Local Firebase; set `NEXT_PUBLIC_USE_FIREBASE_EMULATORS=true` to use it |
| `npm run typecheck`, `npm run lint` | Static checks |
| `npm run textures` | Rebuild the leather, paper and wood images |

## Using the diary

- **Write** anywhere: click the paper and type. Hover or tap a block for its move, resize and delete handles. When a page fills up, the text runs on to the next one.
- **Font and size** change the whole block, or only the selected words. **Colour** with nothing selected acts like picking up another pen.
- **Turn pages** with the side arrows, the arrow keys, by dragging a bottom corner, or by swiping with a finger.
- **Ribbon**: click it to mark the page. From any other page, clicking it takes you back. Click it on the marked page to lift it off. The bookmark button moves it to the page you're on.
- **Date**: click the date on a page to change it. Pages sort themselves by date.
- **Undo** covers text, ink and photos together, one page at a time.

## How it works

```
src/
  app/                 routes: / (sign in) and /diary (protected)
  components/book/     cover, paper, ribbon, turning leaf
  components/editor/   text blocks, photos, drawing layer
  components/ui/       toolbar, panels, dialogs
  components/auth/     session and sign-in
  store/diary.ts       entries, page content, autosave, navigation
  store/ui.ts          tools and selection
  lib/backend/         storage interface and the on-device version
  lib/firebase/        Firebase setup, sign-in, Firestore
  lib/diary/           types, ink codec and rendering, text measuring
```

**One page size.** Every page is 560 × 800 units and is scaled to the screen, so text, ink and photos stay aligned on every device.

**Turning pages.** The sheet is cut into 14 strips per side, each posed in 3D every frame (`book/geometry.ts`). The free edge leads and the bend travels to the spine. React does no work during the turn.

**Data.**

```
users/{uid}                                        name, email, photo, preferences
users/{uid}/diaryEntries/{entryId}                 date, title, plain text, order, timestamps
users/{uid}/diaryEntries/{entryId}/content/page    text with formatting, photos, ink
users/{uid}/diaryEntries/{entryId}/images/{id}     photos, shrunk to fit the database
```

Entries are split in two so that opening the diary loads only the light half; page content is fetched as you approach it. Page numbers come from the date order rather than being stored, so inserting a page never means rewriting the others. The bookmark is a preference because there is only one ribbon.

**Saving.** Each change is copied to the browser's local storage within a quarter of a second and sent to Firestore about a second after you pause. The local copy is removed only when Firestore confirms the save, so a refresh or crash recovers it. Offline, pages you've already opened stay available and changes upload when you reconnect.

## Good to know

- If the same page is edited on two devices at once, the most recent save wins.
- Photos are shrunk to about 1280 pixels and kept in Firestore, so no paid plan is needed. The free plan stores 1 GiB, roughly a few thousand photos.
- Bangla text uses a handwriting font too; see `src/fonts/README.md` for its license.
- A page holds roughly 900 KB of writing and ink. If a drawing reaches that, the diary asks you to carry on on a new page.
- Signing out removes the offline copy from the browser, unless some changes haven't uploaded yet or the diary is open in another tab.
- The diary is private to your account but is not end-to-end encrypted: anyone with owner access to the Firebase project can read its data.
