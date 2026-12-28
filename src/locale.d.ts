declare function ssnText(zh: string, en: string): string;
declare function ssnLabel(entry: {name?: string; value?: string; presetKey?: string}): string;
declare function ssnPaperDefaults(): import("./core/interfaces/BackgroundColorInterface").IBackgroundColor[];
declare function ssnInkDefaults(): import("./core/constants/defaultTextColorSettings").ITextColorOption[];
