# Third-party notices

Sticky Note Stacks is a modified distribution of [Simple Sticky Notes](https://github.com/rephila/simple-sticky-notes) by **rephila**, an upstream contributor. Version 1.0.7 is pinned to [commit 5ad4170152f019db8a347906ec837161003e673c](https://github.com/rephila/simple-sticky-notes/tree/5ad4170152f019db8a347906ec837161003e673c). The upstream license and the license of this fork are GNU Affero General Public License version 3. See [LICENSE](LICENSE).

On 2026-12-28, kitou-sakura's fork incorporated the desktop stacking and edge controls developed through 1.1.3. It changed window ownership, restore handling, local image handling, bilingual labels, palette presentation, settings and packaging. The original TypeScript source is adapted in `src/main.ts` and `src/core/`. The original stylesheet is included in `styles.css` along with the fork's styles. Additions also include `src/side-tabs.js`, `src/locale.js`, the build scripts and documentation.

On 2026-12-31, this fork added an optional Windows tray controller and in-sticky navigation with transient history. These changes use the existing Obsidian and Electron host interfaces; no additional third-party runtime is bundled.

The corresponding source accompanies the installation archive in the source ZIP and is intended for publication in the same repository. The complete build command is `node build.cjs` on Node.js 24. Obsidian, Electron and @electron/remote are host-provided runtime interfaces and are not bundled. This is an independent fork with no claim of endorsement by rephila or Obsidian.
