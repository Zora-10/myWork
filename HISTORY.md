# myWork v0.1.0 — foundation preview
Build: npm install (if registry available), npm run build; npm start. Serve dist/ on localhost or HTTPS. Standalone preview HTML is separate. Local data uses localStorage, not encrypted; do not enter confidential work data. No accounts, cloud, AI, Android APK or actual holiday data yet. TypeScript/DOM implementation is a temporary dependency-free foundation because registry access could not be verified; React/Capacitor migration is pending. Keep state schema version 1 and stable IDs during migration. Chinese localization is partial. Deletion is permanent after confirmation. PWA manifest/service worker are preliminary, untested. JSON backups contain all local records including confidential flags and are unencrypted. No paid services created.

## v0.2.0
Incremental update from v0.1.0. Keeps localStorage key mywork.v1 and adds optional task fields. Export old JSON before upgrading; standalone HTML files may have separate browser storage, so import the backup in the new file. New fields: description, start/due/time, tags, contact, next follow-up, checklist and edit history data. Trash and archive restore, responsive action footer, toast and project dialog. Cloud, React/Capacitor migration and APK remain pending. TypeScript build passed; Chromium headless test timed out. No paid services used. Local data and JSON backups are not encrypted. History UI and full event tracking are pending.

## v0.3.0
Adds task search, combined filters, sorting, contact type, follow-up dates and history. Existing v1 local data format remains compatible. Cloud schema in `supabase/schema.sql` is a draft only; no login or sync client is implemented. Do not upload confidential data. No paid services configured. Build: `npm run build`.

## v0.4.0
Adds local saved task views, Inbox/Someday, daily Top 3, task duplication, bulk completion/trash, board with status selectors, project detail/modules/milestones. Existing v1 storage schema remains backward compatible via optional fields. Saved view naming uses a browser prompt. Cloud authentication/sync and APK are not implemented. Compile and syntax checks only; browser interaction not verified. Use JSON backup before upgrading.

## v0.5.0
Calendar day/week/month, fixed-date KL holidays (partial), configurable weekdays, optional planned-date rollover, completion-triggered recurrence, desktop calendar drag, meeting/note/glossary records, meeting action creation, English reports and free AI prompt, heatmap. Local only. No live cloud, native notifications, Markdown rendering or APK. Browser acceptance pending. Confidential entries excluded from generated reports; backups include all local records and are not encrypted.

## v0.6.0
Adds cross-module local search, chronological task timeline, project risk records, basic safe Markdown rendering, report heading language and template, accent presets and non-confidential CSV export. Cloud sync, dependencies, APK and deployment remain pending. No browser acceptance test performed. Report language changes headings, not task text. Timeline is a chronological list, not a Gantt chart.

## v0.7.0 cloud beta
Run `supabase/sync.sql` once in your own project. Create a confirmed email user in Supabase Auth. Open Settings, enter the project HTTPS URL and public key (never service role), sign in, download first, select standalone tasks on Tasks, return to Settings and upload. Upload replaces the cloud snapshot; download adds missing IDs only, never overwrites existing local records. No automatic synchronization, refresh token persistence, Google OAuth, or verified remote tests. Do not upload confidential titles even if not flagged. Existing uploaded copies are not automatically removed when a task is later marked private. Replace the snapshot with an approved selection to remove old copies. Deploy `dist` as static assets on an HTTPS host; no build command required for prebuilt files. No account provisioned.

## v0.8.0
In-app reminders (two-day window), optional navigation visibility, encrypted backup (PBKDF2 SHA-256 600000 iterations, AES-GCM 256), expanded AI prompt. Local storage remains plaintext. Browser and cloud integration not verified.

## v0.9.0
Android native WebView project and optional CI build workflow added; see ANDROID.md. Web business features unchanged from v0.8.0. TypeScript build and JS syntax check passed; Android compilation and device testing not performed.
