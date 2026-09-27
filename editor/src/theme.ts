export type ThemeName = 'light' | 'dark';

export function applyTheme(t: ThemeName) {
  document.documentElement.dataset.theme = t;
}
