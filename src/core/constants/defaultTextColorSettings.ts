// Derived from rephila/simple-sticky-notes 1.0.7. Fork changes: see NOTICE.md.
export interface ITextColorOption {
	presetKey?: string;
	name: string;
	color: string;
}

export const DEFAULT_TEXT_COLOR = "#1a1a1a";
export const DEFAULT_LINK_COLOR = "#1a5fb4";
export const DEFAULT_LINK_COLOR_HOVER = "#134e96";
export const TEXT_COLOR_PROPERTY = "text_color";
export const OPACITY_PROPERTY = "note_opacity";
export const DEFAULT_NOTE_OPACITY = 1;

export const DEFAULT_TEXT_COLORS: ITextColorOption[] = ssnInkDefaults();
