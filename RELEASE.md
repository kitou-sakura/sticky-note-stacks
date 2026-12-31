## Sticky Note Stacks 1.2.3

Small Windows tray startup fix. If close-to-tray is enabled but the workspace is not ready at startup, retry once when the layout is ready. Show saved preference and runtime availability separately. Closing, quitting, unloading or switching the setting off cancels pending activation. If the native tray remains unavailable, normal closing remains available.

**更新** — 修复 Windows 冷启动时托盘启用可能失败的问题：布局准备后只补一次尝试，保留已开启的设置并明确显示实际状态。关闭、退出或主动关闭设置不会使待启用托盘复活。托盘仍不可用时保持正常关闭。

**Install or update** — Download `Sticky-Note-Stacks-1.2.3.zip`. Close Obsidian normally and replace only `main.js`, `manifest.json`, `styles.css` in the plugin directory; keep local `data.json`. The individual assets support BRAT. Source and license are included in the source archive, LICENSE and NOTICE.md.
