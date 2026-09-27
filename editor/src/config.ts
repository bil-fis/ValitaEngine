import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { applyTheme, ThemeName } from './theme';

interface ConfigState {
  theme: ThemeName;
  onboarded: boolean;
  fontSize: number;
  autosave: boolean;
  wordWrap: boolean;
  setTheme: (t: ThemeName) => void;
  completeOnboarding: () => void;
  setFontSize: (n: number) => void;
  setAutosave: (v: boolean) => void;
  setWordWrap: (v: boolean) => void;
}

export const useConfig = create<ConfigState>()(
  persist(
    (set) => ({
      theme: 'dark',
      onboarded: false,
      fontSize: 14,
      autosave: true,
      wordWrap: true,
      setTheme: (theme) => {
        applyTheme(theme);
        set({ theme });
      },
      completeOnboarding: () => set({ onboarded: true }),
      setFontSize: (fontSize) => set({ fontSize: Math.min(24, Math.max(10, fontSize)) }),
      setAutosave: (autosave) => set({ autosave }),
      setWordWrap: (wordWrap) => set({ wordWrap }),
    }),
    {
      name: 'valita.editor.config',
    }
  )
);
