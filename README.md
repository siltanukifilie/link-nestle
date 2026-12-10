<div align="center">
  <img src="public/organizeme-logo.svg" alt="OrganizeMe logo" width="96" />
  <h1>OrganizeMe</h1>
  <p><strong>Less distraction. More direction.</strong></p>
  <p>Bring your links, notes, deadlines, and folders into one organized place.</p>

  [![Release checks](https://github.com/siltanukifilie/link-nestle/actions/workflows/check.yml/badge.svg)](https://github.com/siltanukifilie/link-nestle/actions/workflows/check.yml)
</div>

---

> **Release status:** Tested locally and prepared for deployment. Public hosting has not been selected. Cross-device accounts require a deployed server and configured client builds. The Android debug APK is for testing, not a Google Play release.

**Jump to:** [Features](#features) · [Quick start](#quick-start) · [Platforms](#platforms) · [Storage and sync](#storage-and-sync) · [Production](#production) · [Development](#development)

## Features

| Organize | Capture | Stay on track |
| --- | --- | --- |
| Folders and an Inbox for saved links | Chrome toolbar and right-click quick save | Deadline dates beneath link titles |
| Notes with list/grid views and search | Android Share menu support | High, Medium, and Low importance |
| Account-specific name and profile picture | Review captured details before saving | Daily and per-link reminder settings |
| Export and restore organizer backups | Manually paste a web link | Password changes and account deletion |

## Quick start

### 1. Install and start

Install **Node.js 22.16 or newer**, npm, and Git. Then run:

```bash
git clone https://github.com/siltanukifilie/link-nestle.git
cd link-nestle
npm ci
npm run start:local
```

Open **[http://127.0.0.1:8081](http://127.0.0.1:8081)**. This starts the web interface and account API together, restricted to this computer. Keep the terminal running.

### 2. Request your account

In the app, open **Profile → Sign in → Request an account**. Enter an email and a password of at least **12 characters**.

Accounts require manual approval. In a second terminal, from the project folder:

```bash
npm run accounts -- list
npm run accounts -- approve person@example.com
```

Replace `person@example.com` with the requested account's email. Verify the owner's identity before approving. Return to the app and sign in.

### 3. Save your first link

Create a folder or use **Inbox**, add a link, and choose its importance and optional deadline. Open the note icon beside **My Links** to write and save notes.

> Already using guest mode? Export from **Settings → Data** before signing in. Restore into the intended account only after checking the destination: restoring replaces its organizer content.

## Platforms

| Platform | How to use it | Account storage |
| --- | --- | --- |
| Web | `npm run start:local` for development; Docker for hosting | Custom account server and SQLite |
| Chrome extension | Build and load `dist-extension` | Local account server by default; hosted server when configured |
| Android | Build with Capacitor and Java 21 | Device-only by default; hosted server when configured |
| Desktop | Linux Chrome/Chromium app-window launcher in `desktop/` | Local account server |

The desktop launcher expects a packaged directory containing web assets, server files, and `config.json`; it is not a standalone installer from a fresh checkout. Use the web quick start to run directly from source.

### Chrome extension

```bash
npm run build:extension
npm run server
```

If `start:local` is already running, the API is already started—do not start a second copy.

1. Open `chrome://extensions` in Chrome.
2. Enable **Developer mode**.
3. Choose **Load unpacked** and select the generated `dist-extension` folder.
4. Pin **OrganizeMe**, open a website, and click its icon.
5. Review the title and URL, choose a folder, then save.

You can also right-click a page or link and choose **Save to OrganizeMe**. Website and extension sessions are separate, so sign in to the extension as well.

The extension captures available page details when invoked. For a linked destination, open that destination first to capture its page description. Chrome internal pages cannot be captured; paste a web URL manually instead.

Permissions include active-tab access, scripting, context menus, alarms, storage, and access to the configured account server. Notification permission is requested when reminders are enabled.

### Android

Install **Java 21**, the **Android SDK**, and optionally Android Studio. Set `JAVA_HOME` and `ANDROID_HOME` for your installation.

```bash
npm run mobile:sync
npm run mobile:android
```

To build a debug APK:

```bash
npm run android:apk
```

Output: `android/app/build/outputs/apk/debug/app-debug.apk`.

The default build stores accounts on the phone. To use the same account across devices, configure the hosted server before building, as described below. Release signing and store preparation are covered in the [production guide](deploy/PRODUCTION.md#android-publishing).

## Storage and sync

```mermaid
flowchart TD
    Web[Web browser] --> API[OrganizeMe account API]
    Extension[Chrome extension] --> API
    Android[Android with hosted server configured] --> API
    API --> DB[(SQLite: accounts and organizer data)]
    DB --> Backup[Verified daily backups in Docker deployment]
    Guest[Guest mode] --> Browser[(Browser storage)]
    LocalAndroid[Default Android build] --> Phone[(On-device account storage)]
```

| Mode | Where data lives | Shared across devices? |
| --- | --- | --- |
| Guest | Current browser storage | No |
| Default Android | Current phone | No |
| Server account | `server/data/organizeme.sqlite` locally; persistent volume in Docker | Yes, when clients use the same reachable server |

Server accounts keep folders, links, notes, profiles, settings, and relations together. The organizer refreshes while visible every 30 seconds and when focused. Conflicting saves are rejected; unsaved edits are preserved locally for recovery. Export unsaved work before selecting **Load server copy**.

This is online synchronization with failed-save recovery, not a fully offline-first synchronization system. Changing from device-only to hosted accounts does not silently upload existing data: export, register an approved server account, then explicitly restore.

### Connect Android and Chrome to a hosted server

After deploying the web app, set the following in the relevant ignored build configuration (`.env.mobile.local` or `.env.extension.local`):

```dotenv
VITE_ACCOUNT_SERVER=https://YOUR_APP_HOSTNAME
```

Use an HTTPS origin without a path or trailing slash. On the API, allow the exact client origins using `ORGANIZEME_NATIVE_ORIGINS`: `https://localhost` for Android and the installed extension's `chrome-extension://...` origin. Rebuild clients after changing the server address.

See the [complete shared-account configuration](deploy/PRODUCTION.md#android-and-extension-shared-accounts) before enabling this in production.

## Accounts and privacy

- **Manual approval:** registration does not send a verification email.
- **Password protection:** server passwords use salted scrypt hashes; web sessions use HttpOnly cookies.
- **Recovery:** an operator verifies identity and issues a single-use, 30-minute recovery code. There is no automatic password-reset email service.
- **Account controls:** Profile provides password changes and account deletion with password confirmation.
- **Isolation:** each account has its own organizer data and profile.
- **Secrets:** databases, local environment files, and release signing keys are excluded from Git.

Useful operator commands:

```bash
npm run accounts -- list
npm run accounts -- approve person@example.com
npm run accounts -- suspend person@example.com
npm run accounts -- recover person@example.com
```

Suspension revokes server sessions. Give recovery codes only to the verified account owner. Device-only accounts cannot use server recovery.

Read the [privacy information](public/privacy.html) and [account deletion information](public/delete-account.html). In a deployed app, these are served at `/privacy.html` and `/delete-account.html`.

## Reminders and backups

### Notifications

Use **Settings → General** to configure daily reminders and deadline notifications. Each link can use the default lead time, a custom lead time, or no reminder.

Delivery depends on platform permissions and operating-system behavior. Chrome must be running for extension reminders; sleeping devices may delay delivery. Android currently schedules the nearest **63 deadline reminders** and replenishes them when the app synchronizes. Unlimited delivery while the app stays unopened is not guaranteed.

### Protect your data

| Backup | How | Purpose |
| --- | --- | --- |
| Organizer export | **Settings → Data** | Transfer or restore organizer content |
| Local database snapshot | `npm run backup:database` | Back up server accounts and stored data |
| Hosted daily snapshot | Included Compose backup worker | Integrity-checked snapshots retained for 7 days |

Backups contain private data. Store them securely and copy production backups off-site. A backup volume on the same server does not protect against losing that server. Follow the [restore instructions](deploy/PRODUCTION.md#backups-and-monitoring) before replacing a database.

## Production

Start with **[deploy/PRODUCTION.md](deploy/PRODUCTION.md)** for the step-by-step deployment guide, exact commands, recovery procedures, and launch checklist.

```mermaid
flowchart LR
    A[Choose hosting and hostname] --> B[Deploy with HTTPS]
    B --> C[Configure Android and extension]
    C --> D[Test devices and restore backups]
    D --> E[Complete signing and launch review]
```

The supported deployment uses **Docker Compose, Caddy, one Node.js API instance, and SQLite on persistent storage**. Do not run multiple API replicas against a shared SQLite volume.

Still needed before public launch:

- Hosting and a live HTTPS hostname.
- Hosted client builds and tests on real devices.
- Android upload signing key and store submission details.
- Off-site backups, operational alerts, and a restore drill.
- Privacy and contact information reviewed against the actual deployment.

Production demo accounts are disabled. Test builds must explicitly opt in to demos; do not use demo credentials for real accounts.

## Development

**Stack:** React · TypeScript · Vite · Tailwind CSS · shadcn/ui · Node.js · SQLite · Capacitor · Java

### Commands

| Command | What it does |
| --- | --- |
| `npm run start:local` | Start the web app and local account API |
| `npm run dev` | Start only the frontend development server |
| `npm run server` | Start only the account API |
| `npm run check` | TypeScript, lint, and automated tests |
| `npm run build` | Build the web app into `dist` |
| `npm run build:extension` | Build the Chrome extension into `dist-extension` |
| `npm run mobile:sync` | Build web assets and sync the Android project |
| `npm run android:apk` | Build a debug Android APK |
| `npm run backup:database` | Create a verified database backup |
| `npm run release:check -- web` | Check web release configuration |

Release checks also accept `android` and `extension`. Passing configuration checks does not replace live deployment and device testing.

### Project map

```text
src/                 React interface, organizer logic, and account client
server/              Account API, SQLite, approval, recovery, and backups
extension/           Chrome popup, capture, background tasks, and reminders
android/             Capacitor Android project and Java integrations
desktop/             Linux desktop launcher and local web server
public/              Branding and public privacy/deletion pages
tests/               Automated behavior and security regression checks
scripts/             Build, packaging, local startup, and release checks
deploy/              Caddy configuration and production guide
compose.yaml         Web, API, persistent storage, and backup services
```

### Configuration notes

- `.env.example` documents deployment options; keep real configuration out of Git.
- Keep `VITE_LOCAL_MODE=true` for the supported custom account-server path. Despite its name, this supports hosted accounts; it does not mean browser-only storage.
- The legacy Supabase path is not the deployment described here.
- Optional `VITE_PLAY_STORE_URL` and `VITE_COFFEE_URL` configure Profile support links. Use real HTTPS URLs and rebuild; unconfigured links show **Coming soon**.

### Verification

GitHub Actions runs type checks, lint, automated tests, a production dependency audit, and web/mobile/extension builds. Native Android compilation and real-device testing remain separate checks.

For recorded results and outstanding launch checks, see [production verification](deploy/PRODUCTION.md#verification-recorded-on-10-december-2026).

## Troubleshooting

| Problem | Check |
| --- | --- |
| Account is pending | Ask the operator to verify and approve the requested email |
| Account server is unavailable | Start `npm run start:local`, or confirm the configured hosted API is healthy |
| Port is already in use | Avoid starting a second copy; check the address printed by the running app |
| Data does not appear on another device | Confirm both builds use the same hosted server and account |
| A save conflict appears | Export unsaved edits before loading the server copy |
| Notifications do not arrive | Check app settings, OS permissions, and platform scheduling limits |
| Android release build fails | Verify Java/SDK setup and all required signing configuration |
