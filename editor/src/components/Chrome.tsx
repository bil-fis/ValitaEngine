import { useEffect } from 'react';
import { useEditorStore } from '../store';
import { useConfig } from '../config';
import TitleBar from './TitleBar';
import ActivityBar from './ActivityBar';
import StatusBar from './StatusBar';
import SettingsPage from './SettingsPage';

export default function Chrome({ children }: { children: React.ReactNode }) {
  const view = useEditorStore((s) => s.view);
  const theme = useConfig((s) => s.theme);
  const setTheme = useConfig((s) => s.setTheme);
  const saveActive = useEditorStore((s) => s.saveActive);
  const requestFormat = useEditorStore((s) => s.requestFormat);

  // 全局快捷键（capture 阶段，优先于 Monaco 自身绑定）
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && (e.key === 's' || e.key === 'S')) {
        e.preventDefault();
        void saveActive();
      } else if (e.altKey && e.shiftKey && (e.key === 'F' || e.key === 'f')) {
        e.preventDefault();
        requestFormat();
      }
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [saveActive, requestFormat]);

  return (
    <div className="chrome">
      <TitleBar
        theme={theme}
        onToggleTheme={() => setTheme(theme === 'light' ? 'dark' : 'light')}
      />
      <div className="ide-body">
        <ActivityBar />
        <div className="content">
          {view === 'settings' ? (
            <SettingsPage theme={theme} setTheme={setTheme} />
          ) : (
            children
          )}
        </div>
      </div>
      <StatusBar />
    </div>
  );
}
