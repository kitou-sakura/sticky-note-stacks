# Release and directory checklist

## Public distribution

- Intended repository owner and name are `kitou-sakura/sticky-note-stacks`. Publish only the files in this source tree. Never copy a vault, personal installer, credentials or a user's `data.json`.
- Keep the versions in manifest.json, versions.json, package.json and package-lock.json consistent. Use the plain release tag matching the manifest (for this candidate, `1.2.3`). Put the signed-off notes in RELEASE.md.
- Use Node.js 24.19.0, `npm run build` and `npm test`. Confirm a clean build reproduces the files in the installation archive. Check the documented Windows cases in [the acceptance list](ACCEPTANCE.md).
- The workflow in .github/workflows/release.yml targets the intended repository's main branch. It needs Actions and write access to repository contents. It runs on the initial manifest push and can be started manually. It does not replace published releases.
- Publish all three runtime files as individual assets, the installable ZIP, the matching source ZIP with full license and the checksum list. Check the public URL without authentication and test BRAT with a separate vault.
- If an upload fails, inspect the tag and release assets before retrying. Publish fixes with a new patch number. Keep the previous release available for rollback.

## Obsidian Community directory

This is a fork. Follow the [developer policies](https://docs.obsidian.md/community-directory/developer-policies) before requesting directory inclusion. The upstream license and public approval for inclusion in the directory are separate matters. Keep rephila credited as an upstream contributor. Do not submit under the original plugin ID.

After receiving public approval, sign in at [community.obsidian.md](https://community.obsidian.md), link the GitHub account that owns the repository and submit through the directory. Check the ID is available. Use the repository's default branch and the release tag matching the manifest. The directory reviews the manifest, releases, source code and build. Resolve errors and address warnings. Use Review branch to preview fixes and Check for new releases to request another scan after a release. Do not claim a listing until installation from the directory works.

### Submission details

| Field | Value |
| --- | --- |
| Name | Sticky Note Stacks |
| Identifier | sticky-note-stacks |
| Release | 1.2.3 |
| Repository | kitou-sakura/sticky-note-stacks |
| Maintainer | kitou-sakura |
| Upstream contributor | rephila |
| License | AGPL-3.0-only |
| Payment | Free |
| Platforms | Desktop only, Windows targeted |
| Summary | Stack floating Markdown notes, drag tabs between groups and tuck notes against a screen edge for quick access. |

Explain that the plugin creates native Electron windows, displays local sandboxed side tabs and uses desktop-only window methods. The tab page receives labels and colors. It does not receive note bodies. Its local JavaScript bridge draws the rail. The upstream window lookup checks a session-specific note ID. Local images use the system viewer. There is no remote code download or telemetry. Optional appearance persistence writes frontmatter. Restore suppression filters floating leaves by both ID and path.

### Draft request to the upstream author

> Hi rephila, I maintain Sticky Note Stacks, an AGPL-3.0 fork of Simple Sticky Notes 1.0.7. It adds draggable stacks, edge tabs, reversible auto-hide, startup cleanup, and English and Chinese controls. You are credited as the original author and upstream contributor in the README and NOTICE. Would you give explicit public written permission for kitou-sakura to list this fork as Sticky Note Stacks (ID sticky-note-stacks) in the Obsidian Community directory? A reply here confirming whether you approve would be very helpful. Thank you.

Include the verified public source URL when requesting permission. Keep the public response link with the submission. This template does not represent permission.

### References

- [Submit your plugin](https://docs.obsidian.md/plugins/releasing/submit-plugin)
- [Review and scanning FAQ](https://docs.obsidian.md/community-directory/faq)
- [Local ESLint review tool](https://github.com/obsidianmd/eslint-plugin)
- [BRAT](https://github.com/TfTHacker/obsidian42-brat)
