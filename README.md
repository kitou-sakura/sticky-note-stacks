# Sticky Note Stacks

眼馋便签功能的相关功能很久了，可惜一直没人做，感谢ai神力订制轮子时代，说了三次话就做出来了。主要继承了原版的各项功能，并追加了堆叠和隐藏贴边。

Turn Markdown files into floating notes. Drop one title bar onto another to make a stack, then drag the stack to a screen edge. Hover over a colored tab to bring that note back.

把当前笔记变成桌面便签。把两张便签的标题栏拖到一起就能堆叠。拖到屏幕边缘后，移开鼠标自动收起，悬停彩色侧签可展开对应笔记。

[中文安装与操作](#中文安装与操作) · [English guide](#english-guide) · [Changelog](CHANGELOG.md) · [License](LICENSE)

## 中文安装与操作

适用于 Obsidian 桌面版，主要面向 Windows。移动端不支持。安装前请先停用 Simple Sticky Notes等与之相关的插件，避免它们处理同一窗口。无需删除旧设置。

1. 下载发行附件 **Sticky-Note-Stacks-1.2.3.zip**。仓库的 Source code 压缩包需要自行构建。
2. 解压，把里面的 **sticky-note-stacks** 文件夹放进仓库的 `.obsidian/plugins/`。检查 `.obsidian/plugins/sticky-note-stacks/main.js` 是否存在，避免多套一层文件夹。
3. 在 Obsidian 的「设置 → 第三方插件」允许使用第三方插件，重新加载仓库，启用 **Sticky Note Stacks**。
4. 打开一篇 Markdown 笔记，点击左侧工具栏的便签图标。想要新建空白随记，可以点侧签末尾的「＋」或在命令面板执行「新建空白随记」。

| 操作 | 效果 |
| --- | --- |
| 拖动标题栏到另一张的标题栏 | 堆叠便签 |
| 点击侧签或按 Ctrl+Tab、Ctrl+Shift+Tab | 在组内切换 |
| 拖动侧签，或拖到组外 | 排序，或拆成独立窗口 |
| 拖到屏幕边缘后移开鼠标 | 自动收起，悬停侧签展开 |
| 点击标题栏的暂停按钮 | 暂时保持展开 |
| 执行「展开所有便签并取消贴边」 | 找回藏在屏幕边缘的便签 |
| 在便签内点击笔记链接，再点返回箭头 | 访问关联笔记并逐级返回 |

**界面与配色**。语言默认跟随 Obsidian，可在设置中选择简体中文或英语。切换后重新启用插件，更新已注册的命令和按钮。中文默认使用作者自定的趣味色名，部分含有俚语。开启「使用标准中文色名」后显示红色、蓝色等标准名称。切换不会改动色值、笔记属性或自己命名的颜色。

**托盘（Windows，可选）**。在插件设置打开「关闭主窗口时隐藏到托盘」，关闭本仓库主窗口时保留悬浮便签。点击托盘图标恢复主窗，托盘菜单可真正关闭本仓库。默认关闭，不改变系统启动项。启用意愿会保留；如果启动时布局尚未准备好，会在布局就绪后再尝试一次。若托盘仍不可用，会提示并正常关闭。

**便签内导航**。点击内部笔记链接后，标题与正文显示当前笔记，可用返回箭头回到上一笔记；重新从主窗口打开原便签会回到原始文件。堆叠和恢复仍以原始文件为准，临时访问历史不保存。

**文件与重启**。便签编辑的是原 Markdown 文件。新建随记默认存放在仓库根目录，可以指定已有文件夹。关掉窗口会保留文件。重启时默认只打开仓库，仍可在设置中启用自动恢复。升级时仅替换三个运行文件，保留当前插件的 `data.json`。旧插件的个人配置不会自动导入。

## English guide

Requires desktop Obsidian. Windows is the target platform. Other desktop platforms have not been verified. Disable Simple Sticky Notes and earlier stacking editions before enabling this fork.

1. Extract the **sticky-note-stacks** folder from the installation ZIP into `.obsidian/plugins/` in your vault. Confirm that `main.js`, `manifest.json` and `styles.css` are directly inside that folder.
2. Allow community plugins in Settings, reload the vault and enable **Sticky Note Stacks**.
3. Open a Markdown file and select the ribbon icon. Use the plus tab for a new file. To switch notes, click a tab or use Ctrl+Tab and Ctrl+Shift+Tab. Drag tabs to reorder or detach them.
4. Adjust docking, delay and slide duration in Settings. Set slide duration to zero to disable animation. Use **Show and undock all notes** to recover hidden stacks.

BRAT users can choose **Add beta plugin** and paste the repository URL. The installation ZIP works without BRAT. For manual upgrades replace only the three runtime files. Keep your local `data.json`.

Language follows Obsidian by default. Choose English or Simplified Chinese in settings. Re-enable the plugin after changing languages to refresh registered commands. Standard Chinese color names are optional. The display switch preserves saved color keys and names you have edited.

**Optional Windows tray:** Enable **Hide main window to tray on close** in the plugin settings. Closing the vault main window hides it while leaving floating notes visible. Click its tray icon to restore it, or select **Close this vault** to actually close it. The setting is off by default and does not change system startup settings. The saved preference remains enabled; if the workspace is not ready during startup, the plugin retries once after layout readiness. If unavailable, it warns and keeps normal closing.

**In-note navigation:** Follow internal note links in the sticky window. Its title and content follow the currently visited note, and the Back arrow returns to the preceding note. Opening the original note again restores that note in its existing sticky window. Stack identity and workspace restore remain attached to the original file; browsing history is not persisted.

### Data and limitations

The plugin works locally. It stores settings, file paths and group geometry in its own plugin data. Editing a sticky note changes its Markdown file. Enabling appearance persistence writes note properties. Opening an embedded image can launch the system image viewer for an indexed vault image. There is no analytics service or built-in updater.

The plugin uses Electron popouts and a local sandboxed tab window. It filters its own floating windows from the saved layout when restore is disabled, and transient visiting leaves are not restored as independent notes. It does not edit other plugin settings. Window stacking and docking depend on desktop window behavior and Obsidian's popout markup. Try a spare vault first. Mobile is unsupported.

### Build and attribution

Use Node.js 24.19.0. No npm dependencies are needed. Run `npm run build` and `npm test`. The three installable files are generated in `dist/`. See [release notes](RELEASE.md), [publishing instructions](docs/PUBLISHING.md) and [third-party notices](NOTICE.md).

This is an independent AGPL-3.0 fork of [Simple Sticky Notes](https://github.com/rephila/simple-sticky-notes/tree/1.0.7). **rephila** wrote the original plugin and is credited as an upstream contributor. **kitou-sakura** maintains this edition with stacking, edge tabs, lifecycle fixes and bilingual controls. No official directory listing or upstream endorsement is implied.
