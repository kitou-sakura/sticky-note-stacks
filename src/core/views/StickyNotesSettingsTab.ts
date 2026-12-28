// Derived from rephila/simple-sticky-notes 1.0.7. Fork changes: see NOTICE.md.
import {
	App,
	PluginSettingTab,
	Setting,
	TextComponent,
	ToggleComponent,
	ValueComponent,
} from "obsidian";
import { SettingService } from "core/services/SettingService";
import { SizeOptions } from "core/enums/sizeOptionEnum";
import type StickyNotesPlugin from "main";
import { IBackgroundColor } from "core/interfaces/BackgroundColorInterface";
import {
	DEFAULT_COLOR_PROPERTY,
	DEFAULT_COLORS,
} from "core/constants/defaultColorSettings";
import {
	DEFAULT_SETTINGS,
	DEFAULT_HEIGHT,
	DEFAULT_WIDTH,
	IPluginSettings,
} from "core/interfaces/PluginSettingsInterface";
import {
	DEFAULT_TEXT_COLORS,
	type ITextColorOption,
} from "core/constants/defaultTextColorSettings";
import { getRandomHexColor } from "core/utils/colorUtils";
import { PinOptions } from "core/enums/pinOptionEnum";
import { FolderSuggest } from "./FolderSuggestInput";

const SIZE_LABELS: Record<SizeOptions, string> = {
	[SizeOptions.DEFAULT]: `Fixed preset (${DEFAULT_WIDTH}×${DEFAULT_HEIGHT})`,
	[SizeOptions.CUSTOM]: "Custom size",
	[SizeOptions.REMEMBER_LAST]: "Remember last size",
};

const PIN_LABELS: Record<PinOptions, string> = {
	[PinOptions.ALWAYS]: "Always on top",
	[PinOptions.NEVER]: "Never pin",
	[PinOptions.REMEMBER_LAST]: "Remember last (this session)",
};

export class StickyNotesSettingsTab extends PluginSettingTab {
	settingService: SettingService;
	dimensionsSettingComponent: TextComponent | undefined;
	resizableSettingComponent: ToggleComponent | undefined;

	constructor(
		app: App,
		plugin: StickyNotesPlugin,
		settingService: SettingService,
	) {
		super(app, plugin);
		this.settingService = settingService;
	}

	display(): void {
		this.containerEl.empty();

		if (!this.settingService.settings) {
			this.containerEl.createEl("p", {
				text: ssnText("无法加载设置。","Failed to load settings."),
			});
			return;
		}

		this.addNotesWorkspaceSection();
		this.addWindowSection();
		this.addAppearanceSection();
	}

	rerenderSettings() {
		this.display();
	}

	updateAndRerenderSettings(updatedSettings: Partial<IPluginSettings>) {
		void this.settingService.updateSettings(updatedSettings);
		this.rerenderSettings();
	}

	private get settings() {
		return this.settingService.settings as IPluginSettings;
	}

	/* ── Notes & workspace ─────────────────────────────────────── */

	addNotesWorkspaceSection() {
		new Setting(this.containerEl).setName(ssnText("笔记与工作区","Notes & workspace")).setHeading();

		new Setting(this.containerEl)
			.setName(ssnText("新建随记文件夹","New sticky note folder"))
			.setDesc(
				ssnText("用侧签加号或命令新建的随记保存在这里。留空则保存在仓库根目录。","Folder for quick notes created with the plus button or command palette. Leave blank for the vault root."),
			)
			.addText((text) => {
				text
					.setPlaceholder(ssnText("例如：随记","Example: Sticky Notes"))
					.setValue(this.settings.newStickyNotePath)
					.onChange(async (value) => {
						await this.settingService.updateSettings({
							newStickyNotePath: value.trim(),
						});
					});

				new FolderSuggest(this.app, text.inputEl, (folder) => {
					void this.settingService.updateSettings({
						newStickyNotePath: folder.path,
					});
					text.setValue(folder.path);
				});
			});

		new Setting(this.containerEl)
			.setName(ssnText("启动时恢复便签","Restore open sticky notes"))
			.setDesc(
				ssnText("重新打开上次的便签，恢复位置、尺寸、颜色和透明度。修改后下次启动生效。","When Obsidian starts, reopen sticky notes with their file, position, size, colors, and transparency."),
			)
			.addToggle((toggle) =>
				toggle
					.setValue(this.settings.saveWorkspace)
					.onChange((value) => {
						void this.settingService.updateSettings({
							saveWorkspace: value,
						});
					}),
			);

		new Setting(this.containerEl)
			.setName(ssnText("显示在任务栏","Show in taskbar"))
			.setDesc(ssnText("在 Windows 任务栏中显示便签窗口。","Show sticky note windows in the Windows taskbar."))
			.addToggle((toggle) =>
				toggle
					.setValue(this.settings.taskbarVisibility)
					.onChange((value) => {
						void this.settingService.updateSettings({
							taskbarVisibility: value,
						});
					}),
			);
	}

	/* ── Window ────────────────────────────────────────────────── */

	addWindowSection() {
		new Setting(this.containerEl).setName(ssnText("窗口","Window")).setHeading();

		new Setting(this.containerEl)
			.setName(ssnText("默认置顶方式","Default pin mode"))
			.setDesc(
				ssnText("设置新便签是否置顶。仍可在每张便签上单独调整。","Whether new sticky notes start pinned above other windows. You can still toggle pin on each note."),
			)
			.addDropdown((dropdown) =>
				dropdown
					.addOptions(
						Object.fromEntries(
							Object.values(PinOptions).map((value) => [
								value,
								ssnText(({Always:"始终置顶",Never:"从不置顶","Remember last":"记住本次会话的选择"})[value],PIN_LABELS[value]),
							]),
						),
					)
					.setValue(this.settings.pinOption)
					.onChange((value) => {
						void this.settingService.updateSettings({
							pinOption: value as PinOptions,
						});
					}),
			);

		new Setting(this.containerEl)
			.setName(ssnText("默认窗口尺寸","Default window size"))
			.setDesc(
				ssnText("自定义尺寸时，请填写宽度和高度，例如 320x420。","How large new sticky notes should open. Custom size uses the width×height field."),
			)
			.addDropdown((dropdown) =>
				dropdown
					.addOptions(
						Object.fromEntries(
							Object.values(SizeOptions).map((value) => [
								value,
								ssnText(({Default:`固定尺寸 (${DEFAULT_WIDTH}×${DEFAULT_HEIGHT})`,Custom:"自定义尺寸","Remember last":"记住上次尺寸"})[value],SIZE_LABELS[value]),
							]),
						),
					)
					.setValue(this.settings.sizeOption)
					.onChange((value) => {
						const sizeOption = value as SizeOptions;
						if (sizeOption === SizeOptions.DEFAULT) {
							void this.settingService.updateWindowDimensions(
								DEFAULT_WIDTH,
								DEFAULT_HEIGHT,
							);
						} else if (sizeOption === SizeOptions.REMEMBER_LAST) {
							void this.settingService.updateSettings({
								resizable: true,
							});
						}
						this.updateAndRerenderSettings({ sizeOption });
					}),
			)
			.addText((text) => {
				this.dimensionsSettingComponent = text
					.setPlaceholder(`${DEFAULT_WIDTH}x${DEFAULT_HEIGHT}`)
					.setValue(this.settings.dimensions)
					.onChange(async (value) => {
						if (!value.match(/^\d+x\d+$/)) return;
						await this.settingService.updateSettings({
							dimensions: value,
						});
					});

				this.disabledDimensionSetting(
					this.settings.sizeOption !== SizeOptions.CUSTOM,
				);
				return this.dimensionsSettingComponent;
			});

		new Setting(this.containerEl)
			.setName(ssnText("允许调整窗口大小","Resizable window"))
			.setDesc(
				ssnText("选择「记住上次尺寸」时始终允许调整。","Allow resizing sticky note windows. Always on when size mode is “Remember last size”."),
			)
			.addToggle((toggle) => {
				this.resizableSettingComponent = toggle
					.setValue(
						this.settings.resizable ||
							this.settings.sizeOption === SizeOptions.REMEMBER_LAST,
					)
					.onChange(async (value) => {
						await this.settingService.updateSettings({
							resizable: value,
						});
					});

				this.disabledResizableSetting(
					this.settings.sizeOption === SizeOptions.REMEMBER_LAST,
				);
				return this.resizableSettingComponent;
			});
	}

	/* ── Appearance (matches on-note color picker) ─────────────── */

	addAppearanceSection() {
		new Setting(this.containerEl).setName(ssnText("外观","Appearance")).setHeading();

		new Setting(this.containerEl)
			.setName(ssnText("在笔记中保存外观","Save appearance to note"))
			.setDesc(
				ssnText("把背景色、文字色和透明度保存到笔记属性。","Store background, text color, and transparency in each note’s frontmatter so they reopen with the same look."),
			)
			.addToggle((toggle) =>
				toggle
					.setValue(this.settings.rememberBgColors)
					.onChange((value) => {
						this.updateAndRerenderSettings({
							rememberBgColors: value,
						});
					}),
			);

		new Setting(this.containerEl)
			.setName(ssnText("沿用上次背景色","Reuse last background"))
			.setDesc(
				ssnText("新便签沿用最近使用的背景色。关闭后按色板选择背景。","New sticky notes open with the background color you used most recently. When off, backgrounds cycle through the palette."),
			)
			.addToggle((toggle) =>
				toggle
					.setValue(this.settings.useRecentBgColor)
					.onChange((value) => {
						void this.settingService.updateSettings({
							useRecentBgColor: value,
						});
					}),
			);

		new Setting(this.containerEl)
			.setName(ssnText("默认不透明度","Default transparency"))
			.setDesc(
				ssnText("新便签的不透明度，可在 30% 至 100% 之间调整。","Starting opacity for new sticky notes (30%–100%). Same control as the Transparency slider on the note."),
			)
			.addSlider((slider) =>
				slider
					.setLimits(30, 100, 5)
					.setValue(Math.round(this.settings.defaultOpacity * 100))
					.onChange((value) => {
						void this.settingService.updateSettings({
							defaultOpacity: value / 100,
						});
					}),
			);

		this.addBackgroundPalette();
		this.addTextPalette();
	}

	addBackgroundPalette() {
		new Setting(this.containerEl)
			.setName(ssnText("背景颜色","Background colors"))
			.setDesc(
				ssnText("右侧开关可指定默认背景。启用保存外观时，输入框显示笔记属性原值。","Palette shown in the note’s color picker (Background row). The toggle marks the default when “Reuse last background” is off."),
			)
			.addExtraButton((b) =>
				b.setIcon("rotate-ccw").setTooltip(ssnText("恢复默认值","Reset to defaults")).onClick(() =>
					this.updateAndRerenderSettings({
						bgColors: structuredClone(DEFAULT_COLORS),
					}),
				),
			)
			.addExtraButton((b) =>
				b.setIcon("plus").setTooltip(ssnText("添加颜色","Add color")).onClick(() => {
					const randomColor = getRandomHexColor();
					this.settings.bgColors.push({
						lightColor: randomColor,
						darkColor: randomColor,
						isDefault: false,
						property: DEFAULT_COLOR_PROPERTY,
						value: `${ssnText("颜色","Color")} ${this.settings.bgColors.length + 1}`,
					});
					this.updateAndRerenderSettings({});
				}),
			);

		const colorContainer = new Setting(this.containerEl).setClass(
			"bg-color-settings",
		);
		const settingsContainer = colorContainer.settingEl.createDiv();
		this.settings.bgColors.forEach((bg) =>
			this.addBackgroundColorRow(settingsContainer, bg),
		);
	}

	addBackgroundColorRow(ele: HTMLElement, bg: IBackgroundColor) {
		const colorSetting = new Setting(ele)
			.setClass("single-color-setting")
			.addColorPicker((c) =>
				c.setValue(bg.lightColor).onChange((v) => {
					bg.lightColor = v;
					bg.darkColor = v;
					void this.settingService.updateSettings({});
				}),
			);

		if (this.settings.rememberBgColors) {
			colorSetting.addText((propertyKey) =>
				propertyKey
					.setPlaceholder(ssnText("属性名","frontmatter key"))
					.setValue(bg.property)
					.onChange((v) => {
						bg.property = v;
						void this.settingService.updateSettings({});
					}),
			);
		}

		colorSetting
			.addText((valueText) =>
				valueText
					.setPlaceholder(
						this.settings.rememberBgColors
							? ssnText("属性值","frontmatter value")
							: ssnText("颜色名称","color name"),
					)
					.setValue(this.settings.rememberBgColors ? bg.value : ssnLabel(bg))
					.onChange((v) => {
						delete bg.presetKey;
						bg.value = v;
						void this.settingService.updateSettings({});
					}),
			)
			.addToggle((defaultToggle) =>
				defaultToggle
					.setTooltip(ssnText("默认背景色","Default background"))
					.setValue(bg.isDefault)
					.onChange(() => {
						this.settings.bgColors.forEach((b) => (b.isDefault = false));
						bg.isDefault = true;
						this.updateAndRerenderSettings({});
					})
					.setDisabled(bg.isDefault),
			)
			.addExtraButton((deleteButton) =>
				deleteButton
					.setIcon("trash")
					.setTooltip(ssnText("移除","Remove"))
					.onClick(() => {
						this.settings.bgColors.remove(bg);
						this.updateAndRerenderSettings({});
					})
					.setDisabled(bg.isDefault),
			);
	}

	addTextPalette() {
		new Setting(this.containerEl)
			.setName(ssnText("文字颜色","Text colors"))
			.setDesc(
				ssnText("右侧开关可指定新便签的默认文字色。","Palette shown in the note’s color picker (Text row). The toggle marks the default text color for new notes."),
			)
			.addExtraButton((b) =>
				b.setIcon("rotate-ccw").setTooltip(ssnText("恢复默认值","Reset to defaults")).onClick(() =>
					this.updateAndRerenderSettings({
						textColors: structuredClone(DEFAULT_TEXT_COLORS),
						defaultTextColor: DEFAULT_SETTINGS.defaultTextColor,
					}),
				),
			)
			.addExtraButton((b) =>
				b.setIcon("plus").setTooltip(ssnText("添加颜色","Add color")).onClick(() => {
					this.settings.textColors.push({
						name: `${ssnText("颜色","Color")} ${this.settings.textColors.length + 1}`,
						color: getRandomHexColor(),
					});
					this.updateAndRerenderSettings({});
				}),
			);

		const colorContainer = new Setting(this.containerEl).setClass(
			"bg-color-settings",
		);
		const settingsContainer = colorContainer.settingEl.createDiv();
		this.settings.textColors.forEach((textColor) =>
			this.addTextColorRow(settingsContainer, textColor),
		);
	}

	addTextColorRow(ele: HTMLElement, option: ITextColorOption) {
		const isDefault = option.color === this.settings.defaultTextColor;

		new Setting(ele)
			.setClass("single-color-setting")
			.addColorPicker((c) =>
				c.setValue(option.color).onChange((v) => {
					const wasDefault = option.color === this.settings.defaultTextColor;
					option.color = v;
					void this.settingService.updateSettings(
						wasDefault ? { defaultTextColor: v } : {},
					);
				}),
			)
			.addText((nameText) =>
				nameText
					.setPlaceholder(ssnText("颜色名称","color name"))
					.setValue(ssnLabel(option))
					.onChange((v) => {
						delete option.presetKey;
						option.name = v;
						void this.settingService.updateSettings({});
					}),
			)
			.addToggle((defaultToggle) =>
				defaultToggle
					.setTooltip(ssnText("默认文字色","Default text color"))
					.setValue(isDefault)
					.onChange(() => {
						this.updateAndRerenderSettings({
							defaultTextColor: option.color,
						});
					})
					.setDisabled(isDefault),
			)
			.addExtraButton((deleteButton) =>
				deleteButton
					.setIcon("trash")
					.setTooltip(ssnText("移除","Remove"))
					.onClick(() => {
						if (this.settings.textColors.length <= 1) return;
						this.settings.textColors.remove(option);
						const nextDefault =
							this.settings.defaultTextColor === option.color
								? this.settings.textColors[0]?.color
								: this.settings.defaultTextColor;
						this.updateAndRerenderSettings({
							defaultTextColor:
								nextDefault ?? DEFAULT_SETTINGS.defaultTextColor,
						});
					})
					.setDisabled(isDefault || this.settings.textColors.length <= 1),
			);
	}

	disabledDimensionSetting(value: boolean) {
		if (!this.dimensionsSettingComponent) return;
		this.disableSettingComponent(
			this.dimensionsSettingComponent,
			this.dimensionsSettingComponent.inputEl,
			value,
		);
	}

	disabledResizableSetting(value: boolean) {
		if (!this.resizableSettingComponent) return;
		this.disableSettingComponent(
			this.resizableSettingComponent,
			this.resizableSettingComponent.toggleEl,
			value,
		);
	}

	disableSettingComponent<T>(
		settingComponent: ValueComponent<T>,
		inputEl: HTMLElement,
		value: boolean,
	): ValueComponent<T> {
		settingComponent.setDisabled(value);
		if (value) {
			inputEl.addClass("disabled-setting");
		} else {
			inputEl.removeClass("disabled-setting");
		}
		return settingComponent;
	}
}
