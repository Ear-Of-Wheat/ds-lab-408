export type ThemeId = 'dark-lab' | 'warm-blueprint';

export interface ThemeMeta {
  id: ThemeId;
  name: string;
  shortName: string;
  description: string;
}

export const THEMES: Record<ThemeId, ThemeMeta> = {
  'dark-lab': {
    id: 'dark-lab',
    name: '极客暗夜实验室',
    shortName: '暗夜实验室',
    description: '深空暗夜点阵画布，冷青指针发光与琥珀代码聚焦',
  },
  'warm-blueprint': {
    id: 'warm-blueprint',
    name: '暖纸手账与工科蓝图',
    shortName: '工科蓝图纸',
    description: '暖米坐标方格纸纹理，钴蓝工程制图与高可读纸感墨色',
  },
};

export const DEFAULT_THEME: ThemeId = 'dark-lab';

export function applyThemeToDocument(theme: ThemeId): void {
  if (typeof document !== 'undefined') {
    document.documentElement.setAttribute('data-theme', theme);
  }
}
