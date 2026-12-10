# Production preparation

See [deployment and release instructions](deploy/PRODUCTION.md) for the supported
single-server web deployment, validation, backups, and remaining public-launch gates.
Production does not enable demo accounts. Local demo provisioning requires explicit
`ORGANIZEME_ENABLE_DEMO=true` (server) / `VITE_ENABLE_DEMO=true` (mobile build).

# Local accounts and database

Run `npm run start:local` to start the website and local database server together.
Open http://127.0.0.1:8081. Both servers are restricted to this computer.
Node.js 22.16 or newer is required for the SQLite runtime.

Use Profile → Sign in → Request an account. Email and a password of at least
12 characters are required. Requests remain pending until the local owner approves:

```sh
npm run accounts -- list
npm run accounts -- approve person@example.com
npm run accounts -- suspend person@example.com
```

Approval is manual; no verification or password-reset emails are sent. The owner
must check the requested email before approving it. Passwords are stored as salted
scrypt hashes. Website sessions use HttpOnly cookies; extension sessions use a
revocable token on the extension origin. Suspending an account revokes its sessions.

The database is `server/data/organizeme.sqlite` (excluded from Git). It contains
accounts, hashed sessions, and each account's folders, links, descriptions, importance,
deadlines, settings, and relations. The server rejects stale writes rather than
overwriting newer data. A save indicator reports problems. Reload to resolve a
conflict from another window; export your unsaved changes first if needed.

Guest data stays in browser storage. Use Settings → Data to export a backup before signing in, then restore it into the target account. Restoring replaces that account’s organizer content. Quick-save uses the
signed-in extension account; website and extension have separate sign-in sessions.
Reload an already-open organizer after saving through the extension popup.

Back up the database with `npm run backup:database`. Backups contain private
account data and must be kept private. Keep `npm run server` running when using
the extension. Its database connection is local, not an online sync service.

Validation: `npm run test:accounts`, `npm run test:extension`, builds and TypeScript.

---

# OrganizeMe

Less distraction. More direction. Organize your links into folders and keep what matters in reach.

The teal logo brings eight paths from different directions into one bright focal point.

## Run locally

```sh
npm ci
npm run dev -- --host 127.0.0.1
```

Open http://localhost:8080. Set `VITE_LOCAL_MODE=true` in `.env.local` for browser-only storage (enabled in this checkout). Use Settings → Data to export backups.

## Chrome extension

Run `npm run build:extension`. Open `chrome://extensions`, enable Developer mode,
click **Load unpacked**, and select `dist-extension`. Pin **OrganizeMe** in the
Extensions menu. Its toolbar button opens or focuses the organizer.

The extension runs locally without a server. Local email/password accounts use the local database server. Online syncing and sharing remain unavailable. The website and extension have separate storage;
export and import a backup under Settings → Data to transfer links.

## Build

`npm run build` builds the website. `npm run build:extension` builds the extension.
Built with React, TypeScript, Vite, Tailwind CSS, and shadcn/ui.

Cloud mode requires a working Supabase project; the original endpoint was
unreachable during setup. Set `VITE_LOCAL_MODE=false` only after configuring it.

## Quick save and reminders

Click the OrganizeMe toolbar icon on a website to capture its title, URL, and
available description. Review the details, choose Low / Normal / High importance,
and select a folder (or create one). Click Save to OrganizeMe.

Right-click a link or page and choose Save to OrganizeMe to open a review form.
For a linked destination, only the visible link text and URL are captured;
open that destination first to capture its description. Chrome internal pages
cannot be captured, but the quick-save form accepts manually pasted web links.

Open my organizer opens the full app. In Settings → General, enable Daily
reminder, allow notifications, choose a local time, and save it. Chrome must be
running; a missed reminder may arrive when Chrome wakes. Notification delivery
also depends on your operating system's notification settings.

The extension requests activeTab, scripting, contextMenus, alarms, and storage.
Notifications are optional and requested only when you enable a reminder.
Captured descriptions and importance are saved locally. No page text is sent
to an external service.

Validation: `npm run test:extension` and `npx tsc --noEmit -p tsconfig.app.json`.

## Inbox and importance filters

In local mode, Inbox is created automatically if no root Inbox exists. Quick-save
selects Inbox by default; Save to Inbox in the organizer opens a preselected form.
Existing root Inbox folders are reused. You can still choose any other folder.

Use All links / High / Normal / Low above the folder tree to filter importance.
Filters combine with search, include nested folders, and treat older links with
no importance value as Normal. Clear filters restores the full view.

## Deadline notifications

In Settings → General, enable Notify before deadlines and choose 5, 15, or 30
minutes, 1 hour, or 1 day before. Grant notification permission when prompted.
Add a deadline date and time to a link in the organizer or quick-save form.
Deadlines use the computer's local timezone. Each deadline/lead-time combination
notifies once; changing or deleting it reschedules or cancels the pending alert.
If the reminder window has begun and the deadline is still future, an alert is
scheduled shortly. Past deadlines do not create alerts. Chrome and operating-system
notification settings must allow delivery; sleeping or closed Chrome may delay it.
Clicking the notification opens OrganizeMe. Existing dates are retained at their
stored time; edit them to choose a precise deadline time.

Each link has a Notification setting in Add/Edit Link and quick-save: use the Settings default, choose an individual lead time, or turn notifications off for that link. A deadline and enabled extension deadline notifications are required.

### Profile support links

Set `VITE_PLAY_STORE_URL` to the published Google Play listing and `VITE_COFFEE_URL` to your Buy Me a Coffee page in `.env.local`, then rebuild. Both must be HTTPS URLs. Until configured, Profile shows “Coming soon” for these options.
