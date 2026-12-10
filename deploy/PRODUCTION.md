# OrganizeMe production deployment guide

Updated: 10 December 2026.

**Status: prepared and tested locally; not deployed to a public server.** Hosting
has not been selected. The Android test APK uses local storage and is not a
Google Play release. This guide describes the existing application; it does not
confirm that a live deployment has passed acceptance testing.

## Before you start

You need:

- A Linux server that supports Docker Compose and persistent storage. A hosting
  plan limited to PHP/cPanel alone cannot run the supplied deployment.
- Access to DNS for your domain and a chosen app hostname. `organize.leeqtech.org`
  is an example only; it has not been configured by this guide.
- An operator who can approve accounts, verify recovery requests and monitor backups.
- An off-site backup destination, plus Android signing credentials when publishing.

Run commands below from the repository root unless another directory is named.
Node.js 22.16 or newer and project dependencies are needed for local release checks
and client builds. Docker builds install their own dependencies.

## What is implemented

The web app uses manually approved server accounts. Android and the Chrome
extension can use the same server when built with `VITE_ACCOUNT_SERVER`. All
clients then share folders, links, notes and profile data. Without this setting,
Android retains device-only accounts and the extension uses its local server.
Existing local data is never silently uploaded. Export before changing builds,
then explicitly restore into the intended account; restore replaces that account's
content. Server accounts must be registered and approved separately.

The organizer refreshes server data on focus and every 30 seconds while visible.
Conflicting edits are rejected rather than silently overwritten. Unsaved account
edits are preserved in device/browser storage and recovered at sign-in. Export
these edits in Settings before choosing Load server copy. This is online sync
with recovery of failed saves, not a full offline-first replicated database.

## Deploy the web app

Use a Linux server with Docker Compose, persistent disk, and ports 80/443 available.
Choose a hostname such as `organize.leeqtech.org`. Point its DNS A record at the
server; do not change the Zoho MX/TXT records. Initially use DNS-only for the web
hostname so Caddy can obtain its certificate.

1. Copy `.env.example` to `.env.production`, set `APP_DOMAIN`, and keep secrets out
   of version control. `npm run release:check -- web` checks the configuration.
2. Run `docker compose --env-file .env.production config --quiet`.
3. Run `docker compose --env-file .env.production up -d --build`.
4. Open the HTTPS site, request an account, then approve it with
   `docker compose --env-file .env.production exec api node server/admin.mjs approve YOUR_EMAIL`.
   Verify the person's identity/email manually before approval; automated email
   verification is not configured.
5. Test registration, approval, sign-in, saving, backup restore, recovery and
   deletion with disposable accounts. Test the same account on two devices.

The API is private behind Caddy. Do not publish port 8787. The supplied proxy
replaces `X-OrganizeMe-Client-IP`; only enable `ORGANIZEME_TRUST_PROXY` with this
private proxy arrangement. Login limits are persisted in SQLite per client and
per client/account pair. Password hashing concurrency is bounded. This deployment
uses one API instance; do not scale replicas on a shared SQLite volume.

No demo account is provisioned in production. Suspend any existing approved demo
account before reusing a local database. Do not upload an old database containing
other people's data without their authorization.

## Deployment commands

First install local dependencies and create the configuration file, if it does
not already exist. Keep an existing production configuration rather than replacing it.

```bash
npm ci
cp -n .env.example .env.production
```

Edit `.env.production` and replace the example `APP_DOMAIN` with your chosen
hostname. Keep `VITE_LOCAL_MODE=true` and `VITE_ENABLE_DEMO=false`. Here,
"local mode" selects the custom account server; it does not prevent shared accounts.

```bash
npm run release:check -- web
docker compose --env-file .env.production config --quiet
docker compose --env-file .env.production up -d --build
docker compose --env-file .env.production ps
docker compose --env-file .env.production logs --tail=100 api backups web
```

Open `https://YOUR_HOSTNAME/api/health` and the app in a browser. A successful
health response confirms API availability, not the entire sign-in or save flow.
After requesting your account in the app, replace `YOUR_EMAIL` below:

```bash
docker compose --env-file .env.production exec api node server/admin.mjs list
docker compose --env-file .env.production exec api node server/admin.mjs approve YOUR_EMAIL
```

## Android and extension shared accounts

After hosting works, set `VITE_ACCOUNT_SERVER=https://YOUR_HOSTNAME` in the build
environment or appropriate ignored `.env.mobile.local` / `.env.extension.local`.
Use the origin only, without a trailing slash or path.

Set the server's `ORGANIZEME_NATIVE_ORIGINS` to a comma-separated allowlist of
`https://localhost` (Android) and the installed Chrome extension's exact origin,
`chrome-extension://YOUR_EXTENSION_ID`. No wildcard extension access is allowed.
Recreate the API service after changing this list. Website cookies are HttpOnly;
Android bearer sessions stay in memory (sign in again after restart); extension
sessions stay in its origin's storage and are scoped to the server address.

Run `npm run mobile:sync` and `npm run build:extension`. The packaged extension
receives the configured server URL and permission for that exact host. Its main
organizer and quick-save popup use the same account service.

For extension release checks, also set `ORGANIZEME_EXTENSION_ORIGIN` to the actual
`chrome-extension://...` origin in the build environment. Run:

```bash
npm run release:check -- extension
npm run build:extension
```

The resulting extension is in `dist-extension`. Recheck the allowlist if the
extension ID changes between development and store installation.

## Recovery, password changes and account deletion

Profile → Change password requires the current password and revokes all server
sessions. Profile → Delete account requires the current password and exact account
email, then deletes active account data, sessions and recovery tokens. Device-only
Android accounts also support password changes and deletion locally.

For a server user who forgot their password, verify their identity outside the app,
then run `node server/admin.mjs recover EMAIL` inside the API container. Share the
resulting code only with that verified owner through a trusted channel. Never put
it in logs, screenshots or tickets. Only its hash is stored; it expires after 30
minutes and is consumed once. The user enters it through Forgot password. Reset
revokes all existing sessions. This is manual recovery, not an email-delivery
integration. Device-only accounts cannot use server recovery.

For an account deletion request without sign-in, verify identity and use recovery
to let the owner delete the account. Do not delete based solely on an email claim.

## Backups and monitoring

Compose starts a daily backup worker. Snapshots are made with SQLite's online
backup API, checked with `PRAGMA integrity_check`, and retained for seven days in
`account_backups`. Failed jobs do not replace the last successful snapshot. The
worker becomes unhealthy when its last successful backup is older than 25 hours.
The API also has a database-backed health endpoint and container health check.

Monitor `docker compose --env-file .env.production ps` and configure hosting
alerts for unhealthy containers; Docker health checks do not send email themselves.
Copy encrypted backups off-site: a second volume on the same server does not
protect against loss of that server. An off-site destination is still required.

A manual backup can be made with `node server/backup.mjs` in the API container.
To restore, stop API and backup worker writes, preserve the current database and
WAL/SHM files, replace `/data/organizeme.sqlite` with the selected verified snapshot
owned by container user 1000, remove the old WAL/SHM files after preserving them,
then restart. Never run `docker compose down -v` on production.
Tests restore/read a snapshot and verify integrity. Perform a full deployment
restore drill once hosting is selected. Before restoring an older snapshot,
reapply any account deletions and session revocations that occurred since it was
created; otherwise old account state could be resurrected.

## Android publishing

Provide `ANDROID_KEYSTORE_PATH`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`
and `ANDROID_KEY_PASSWORD` outside the repository. Run
`npm run release:check -- android`, then `npm run mobile:sync`, then
`./gradlew bundleRelease` in `android`. Release builds fail without signing values.
The current version is code 18 / name 1.17. Keep the owner's upload key backed up.
A debug APK is for testing, not a Play release.

Test share capture, small-screen forms, account switching, notifications and
background delivery, persistence across upgrades and backup restore on real
Android devices. Deadline scheduling currently queues the nearest 63 reminders
and replenishes them when the app synchronizes; it does not guarantee unlimited
reminders while the app remains unopened. Daily settings are reconciled per
profile, and deadline delivery ledgers are scoped to each account.

## Public pages and operator review

`/privacy.html` and `/delete-account.html` describe the implemented storage,
account lifecycle and manual recovery. They are linked from Settings → Privacy.
Review the contact address, actual hosting/subprocessors, backup retention and
store disclosures before publishing. Keep external backup retention consistent
with what you tell users. Set the real Play Store and coffee-page URLs if desired.

## Remaining external launch requirements

- Choose hosting and a hostname; deploy and verify HTTPS and real client CORS.
- Configure the chosen hosted URL in Android/extension builds and verify two
  actual devices against that deployment. Local tests do not prove this works on
  a provider that has not been selected.
- Supply the owner's Android upload key, Play listing and real-device acceptance.
- Review privacy/store details, configure off-site backup storage and alerts.

## Automated verification

`npm run check` runs TypeScript, lint and tests for authentication, recovery,
deletion, rate limits, sync/conflicts, backups, device-only accounts, notifications,
share capture, URL validation and saved-data protection. Also run `npm audit`,
`npm run build`, `npm run mobile:sync`, and `npm run build:extension`.
CI runs the core checks and all client builds. Build-tool security overrides are
pinned in package.json and should be revisited when upstream packages update.


## Verification recorded on 10 December 2026

| Check | Result |
| --- | --- |
| TypeScript and automated test suite | Passed |
| ESLint | Passed with 8 existing fast-refresh warnings |
| Production dependency audit | 0 vulnerabilities reported at the time of checking |
| Web production container build | Passed |
| Chrome extension and Android web builds | Passed |
| Android native debug build | Passed; not a signed store release |
| Caddy configuration validation | Passed |
| Isolated production API health and database backup | Passed |
| Browser sign-in, recovery and privacy screen review | Passed |
| Live hosting, two physical devices and off-site restore drill | Pending |

These are recorded checks, not guarantees for future dependency versions or
hosting environments. Re-run release checks after changes.

## Launch acceptance checklist

- [ ] HTTPS works on the selected hostname and the API port is not publicly exposed.
- [ ] Demo access is disabled; a requested account cannot sign in before approval.
- [ ] An approved account can save folders, links, notes and its profile.
- [ ] Two devices using the hosted build see saved changes; conflicts preserve edits.
- [ ] Recovery, password changes and deletion pass with disposable test accounts.
- [ ] Android share capture, notification permissions and deadline reminders work on real devices.
- [ ] Data survives an app upgrade; export and restore have been tested.
- [ ] A verified backup has been copied off-site and successfully restored in isolation.
- [ ] Monitoring alerts reach the operator when services or backups fail.
- [ ] Privacy/contact details and store disclosures match the actual deployment.
- [ ] Android release signing and store submission details are complete.

## Updating a deployed installation

Record the currently deployed source revision and take a verified backup before
updating. Preserve `.env.production` and all persistent volumes. Deploy the reviewed
revision with the Compose build/start commands above, then repeat health, sign-in
and save checks. If an update fails, inspect service logs before accepting new writes.
A rollback must account for database compatibility; do not blindly restore an old
snapshot over newer user data. Never delete production volumes as an update step.
