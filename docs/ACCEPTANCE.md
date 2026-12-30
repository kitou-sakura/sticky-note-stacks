# Desktop acceptance checklist

These steps require a real desktop session. Passing the Node.js tests alone does not certify them.

1. Extract the install ZIP into an empty Windows vault. Enable the plugin with no other community plugins. Confirm only one entry appears.
2. Open a Markdown file from the ribbon twice. Verify there is one sticky window. Edit it and verify the original file changes.
3. Create two quick notes, then reopen and rename one. Confirm distinct paths, accurate titles and no overwrite.
4. Merge windows and switch tabs. Reorder, separate and dock on each of the four screen edges. Test a second display, mixed DPI, mid-slide reversal and reduced motion.
5. Check both languages and the two Chinese color name modes. Rename a custom color and verify it remains intact. Confirm no frontmatter changes when appearance persistence is disabled.
6. Leave one stack folded and one normal popout open. Close the vault. Check that no side tabs remain. Reopen the vault and confirm no sticky files return as floating windows. The ordinary popout and main tabs should survive.
7. Repeat the shutdown with a second vault open. Confirm its notes and windows are unaffected. Disable and re-enable the plugin in the first vault.
8. On a public release, download each attachment from a signed-out browser. Check its SHA-256 and try BRAT in an empty vault. For rollback disable the plugin, restore the previous three files, then re-enable it.

## Tray and visiting-note checks (1.2.2)

9. In two spare Windows vaults, enable the optional close-to-tray setting. Close one main window: its floating notes remain usable, the other vault is unchanged, and the matching tray icon restores only that main window. Test disabling the setting, disabling the plugin and **Close this vault**. Verify that real application exit still works.
10. In a sticky note, follow links through two other Markdown notes. Confirm the displayed title, content, editing and relative local-image location match each visited file. Back twice returns to the anchor; reopening the original note via ribbon or command focuses the same sticky at the anchor. Open an already independent sticky target, try rename/move/delete in a spare vault, and verify stack/position remains anchored. On restart, restore the original note rather than temporary visiting history. Confirm a second vault is isolated.
