# Changelog

## 1.2.3 — 2026-12-31

- Retry an enabled Windows tray once when workspace layout becomes ready after cold startup.
- Keep the saved tray preference distinct from runtime availability; show waiting/unavailable state without turning off the preference.
- Cancel a pending tray startup on close, quit, unload or explicit disable. Keep normal closing and a warning if native tray initialization fails.

## 1.2.2 — 2026-12-31

- Add optional Windows per-vault close-to-tray support, disabled by default. Restore the main window from the tray while preserving floating notes; provide an explicit normal close action.
- Follow internal note links inside a sticky window with a title matching the displayed file, a Back button, and a return to the original anchor when reopened. Keep stack membership and workspace restore anchored to the original file.
- Resolve relative images from the currently displayed note; avoid restoring temporary visiting leaves as independent editors.
- Extend synthetic navigation, tray and lifecycle checks.

## 1.2.0 — 2026-12-28

- Prepare the single-plugin 1.1.3 edition for public installation under the independent ID `sticky-note-stacks`. Use the upstream TypeScript source at 1.0.7 with local changes.
- Add automatic language selection, explicit Chinese and English modes, and a standard Chinese palette label switch. Keep display labels separate from stored color keys.
- Scope popout matching to a session. Limit opening local images to indexed image files inside the vault.
- Remove personal installation scripts and cross-plugin data discovery. Add reproducible installation assets, release verification and source notices.

## 1.1.3 — local baseline

- Make the ribbon open the active note. Use the plus tab for a new Markdown file.
- Clean up edge tabs on exit and avoid reopening sticky windows at startup by default.

## 1.1.1–1.1.2 — local builds

- Add distinct quick note titles, a full plus icon, reversible slides and switching during animation.

## 1.1.0 — local integration

- Integrate tab stacks, drag and drop, edge docking and hover reveal into one plugin based on Simple Sticky Notes 1.0.7.
