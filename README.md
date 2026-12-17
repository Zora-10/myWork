# myWork 1.0.0 release candidate

English-first offline workspace for Web and Android. Upgraded from the supplied v0.9.0 archive. Earlier notes in HISTORY.md, ROADMAP.md and ANDROID.md describe the original versions.

## Develop and test

Use Node 24 and run `npm ci`, `npm run build`, `npm test`, then `npm start` at the repository root. Run `npm run test:browser` in another terminal with Chromium installed (set CHROME_BIN if needed). Tests use an isolated PGlite database with simulated Supabase roles and two Chromium profiles with mocked Auth and REST. They do not contact production. Rebuild after changes. Bump the cache name in public/sw.js with each release.

Keep the same Web origin or Android signing identity for upgrades. Export an encrypted backup before migration. The mywork.v1 localStorage key and existing task IDs are preserved. Local storage is unencrypted and includes private records. Plain JSON includes everything. Do not commit backups, tokens or signing material. Use a separate OS/browser profile for each user. Disconnect does not wipe the device.

## Supabase setup

1. In the SQL Editor for project slqhibeqihdirlyjnbuq review and apply supabase/workspace.sql. This creates a separate owner-restricted table with a 2 MB snapshot cap. Do not apply the historical schema.sql. For optional legacy manual snapshots only, apply sync.sql once if not previously installed. Download existing legacy data before enabling automatic sync.
2. Enable email authentication and configure confirmation emails. Enable Google in Supabase Auth. Configure Google's Web OAuth client with https://slqhibeqihdirlyjnbuq.supabase.co/auth/v1/callback as its authorized redirect. Enter its secret only in Supabase. Set the Pages production origin as Site URL and allow its exact root URL with trailing slash and com.mywork.app://auth as redirects. Use the initiating browser for PKCE confirmation links.
3. In Settings enter the project's public publishable key, sign in and enable automatic sync on each device. Never use a service role key. Local data stays on this device until sync is explicitly enabled or requested. Each profile links to one account. For another account use a fresh profile. Sessions persist locally.
4. Sync reads after edits, on reconnect and every 30 seconds while active. It compares records with the last shared state. Concurrent edits retain a conflict copy. Edits win over hard deletions. Stale writes fail and retry on the next automatic cycle. Check the status before closing. Avoid simultaneous tabs. Projects and non-private tasks and entries (including archived and trashed items) sync. Mark sensitive items private before entering data. Previous public copies may persist in backups, offline devices or the separate legacy snapshot. Do not put sensitive content into public fields. Reminders run in the foreground only.

## Cloudflare Pages

Use the free plan and connect Zora-10/myWork with production branch main after review. Choose the actual available Pages project name (wrangler.jsonc defaults to mywork). Set Node 24, root directory /, build command npm run build and output dist. Alternatively use a preconfigured Pages project with the manual Pages workflow, repository variables CLOUDFLARE_ACCOUNT_ID and PAGES_PROJECT, and a narrowly scoped CLOUDFLARE_API_TOKEN in Actions secrets. Set the project name in wrangler.jsonc to match. Only static dist assets are deployed. Copy the confirmed production URL into Supabase Auth settings. Verify the site after merging.

## Android

Use JDK 17, Gradle 8.9, platform 35 and Build Tools 35.0.0. After the Web build run `gradle -p android assembleDebug` or use Android debug APK in Actions. The app bundles dist under the existing HTTPS WebView origin. Android 8+ with current System WebView required. The alternative scripts/apk.sh uses Android SDK command line tooling with ANDROID_HOME and an externally generated APK_PASS for a temporary test key (set APK_KEYSTORE to reuse a protected key outside the checkout). Keep the same protected release signing key for future production updates. Test keys are not a production identity. Increase versionCode on every release.

## Production acceptance

On two physical devices sign in with the same test account, add a public task and a private task, and verify only the public one arrives. Edit offline and reconnect. Edit the same item on both devices and check conflict copies. Inspect the database for private markers using synthetic records only. Sign into an isolated third profile as another user and verify isolation. Check email confirmation, Google redirects, encrypted restore, APK installation and upgrade before release.

## Portable edition and dashboard

Run `npm run portable` to produce build/myWork.html with embedded scripts, icons, and styles. Open in a modern desktop browser that permits local files and local storage. Use the same path for every session and make encrypted backups before moving the file. Browser storage for file URLs is browser-dependent. Use HTTPS hosting or the Android app for sign-in. The portable file loads no service worker. Run `npm run test:visual` to exercise it with subresource requests blocked. Icons use Lucide (public/lucide-license.txt).
