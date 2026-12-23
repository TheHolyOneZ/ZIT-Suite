# Changelog

All notable changes to **ZIT-Suite** are listed here. Versions follow [Semantic Versioning](https://semver.org/).

Precompiled installers for every version are available **only** on the official website:
**[zsync.eu/zit-suite](https://zsync.eu/zit-suite/#download)**.

---

## [0.2.2] — 2026-12-23

This one is about speed. ZIT-Suite no longer slows down your PC, and it got a new look.

### Fixed
- **The app made the whole PC lag when a project had many changed files.** Home checked every project every 2 seconds, and after moving or deleting a big folder it compared every deleted file with every new one. One check could take over 5 seconds of full CPU, so it never stopped. Checks are now about 10 times faster in that case, only one or two run at a time, and big projects rest longer between checks.
- **Home froze when a project had hundreds or thousands of changes.** The list now only draws the rows you can see. A project with 100,000 changed files opens as fast as a small one.
- **Upload froze the window while it looked through a folder.** It now works in the background, no longer walks through node_modules and build folders, and ticking files is instant with thousands of them.
- **Files & Editor** stays fast in very big repositories.
- **A renamed file was only half saved.** *Save version* recorded that the old file was gone but left out the new one until the next save. Both are saved together now, and the list shows the new name.
- A file you unticked could still be saved if it was staged with another Git tool. It stays unsaved now.

### Added
- **Search in Home.** Find a project by its name, folder or GitHub repository. Press `/` to jump there and Enter to open the first match.
- **Make public / Make private right in Home**, on every project and inside it. The first click tells you what happens, the second one does it. No more looking up the repository first.
- **Home points out big folders.** If a folder like node_modules brings in hundreds of new files, one click keeps it off GitHub.
- **Home shows the way of your work**: your folder, your saved versions, GitHub, and what is still waiting in between.

### Changed
- **New design.** A sidebar with names instead of a bar of small icons at the bottom (it folds to icons), calmer colors, a new font, bigger text, and a cleaner light theme.
- Messages show up at the top right, so they no longer cover the save and upload buttons.

---

## [0.2.1] — 2026-10-19

### Fixed
- **Linux: parts of the window went invisible.** On some setups (e.g. KDE Plasma on Wayland with WebKitGTK 2.54) hovering or clicking made everything except the element you touched disappear, which made the app unusable. ZIT-Suite now uses an opaque window on Linux, so the whole window is always drawn. Window corners are square on Linux; Windows is unchanged.

---

## [0.2.0] — 2026-10-06

### Added
- **Upload tab (BUILD)** — "upload and forget", like the old ZRepoManager:
  - pick a repository, a branch and a folder on your computer (optionally into a subfolder of the repo)
  - every file is compared with GitHub and marked **new**, **changed** or **same**; new and changed files are ticked for you
  - tick or untick single files or whole folders (tri-state tree), quick buttons *New & changed* / *All* / *None*, *Show unchanged*
  - commit message (suggested from your selection) plus an optional description
  - everything goes up as **one commit**, with a progress bar; empty repositories get a single first commit
  - `.gitignore`, `node_modules`, `target`, `.git` and other junk are skipped; executable files keep their executable bit
  - recent repository + folder pairs are remembered for one-click repeat uploads
- **Home → History: "Undo from here"** — take back a version and every newer one while they're only on your computer. The files stay exactly as they are and come back as unsaved changes, so your next *Save version* is one clean commit. Works down to the very first version.

### Fixed
- **Home: "Get latest" / "Upload" loop.** When a project's files weren't saved as a version yet (a fresh project, after a reset, or after uploading files on GitHub's website), *Get latest* failed with "conflict prevents checkout" — even for identical files — and *Upload* asked to get latest first. Now:
  - with nothing saved locally, *Get latest* adopts GitHub's history without touching your files: identical files are simply up to date, different files stay as your changes, files only on GitHub are added
  - unsaved files that are identical to GitHub's never block anything; if they differ, you get a clear message naming them
  - *Upload* with nothing saved says "Nothing to upload yet — save a version first"

---

## [0.1.0] — 2026-10-05

First public release — a ground-up rebuild of ZRepoManager.

### Highlights
- **BUILD** — Home (built-in Git: save versions, upload, get latest, branches, per-file diffs, park changes, undo last save, conflict helper, automatic saves from the tray), Files & Editor (edit any repository on GitHub as one atomic commit), Branches (ahead/behind, cleanup, rename, protection, rulesets editor), Dependencies (every package across every repo, outdated versions, conflicts, bulk version bumps)
- **MANAGE** — Repositories (health scores, filters, saved views, bulk actions with a real dry run, cleanup presets), Issues and Pull Requests (cross-repo inboxes, timeline, reactions, sub-issues, suggested changes, batch reviews, bulk triage), Collaborators, Webhooks, Secrets & Variables, Security, Inbox, Gists, Stars, Search, Insights (tidy checks, custom rules, traffic history, contributor stats), Code Audit
- **SHIP** — Actions (cross-repo CI board, logs, re-runs, workflow editor), Releases (release board, next version from your commits, bulk and scheduled releases), Scheduler, Migration
- **Safety** — token in the OS keychain, persistent queue with real dry run and grace countdown, typed confirmation for deletes and transfers, no force pushes, secrets sealed on-device, no telemetry
- **Workbench** — command palette, keyboard-first, light / dark / system theme, accent colors, English and German, tray icon and start at login, Linux and Windows

[0.2.2]: https://zsync.eu/zit-suite/
[0.2.1]: https://zsync.eu/zit-suite/
[0.2.0]: https://zsync.eu/zit-suite/
[0.1.0]: https://zsync.eu/zit-suite/
