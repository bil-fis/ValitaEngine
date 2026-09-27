import { useEffect, useState } from 'react';
import { Button, Segmented, Slider, Switch } from 'antd';
import { ThemeName } from '../theme';
import { IconSun, IconMoon } from '../icons';
import { useConfig } from '../config';
import { lsp } from '../lspClient';
import { useEditorStore } from '../store';

export default function SettingsPage({
  theme,
  setTheme,
}: {
  theme: ThemeName;
  setTheme: (t: ThemeName) => void;
}) {
  const closeSettings = useEditorStore((s) => s.closeSettings);
  const fontSize = useConfig((s) => s.fontSize);
  const setFontSize = useConfig((s) => s.setFontSize);
  const autosave = useConfig((s) => s.autosave);
  const setAutosave = useConfig((s) => s.setAutosave);
  const wordWrap = useConfig((s) => s.wordWrap);
  const setWordWrap = useConfig((s) => s.setWordWrap);
  const [lspState, setLspState] = useState<'unknown' | 'online' | 'offline'>('unknown');

  useEffect(() => {
    let alive = true;
    lsp
      .ensure()
      .then(() => alive && setLspState(lsp.unavailable() ? 'offline' : 'online'))
      .catch(() => alive && setLspState('offline'));
    return () => {
      alive = false;
    };
  }, []);

  return (
    <div className="settings-page">
      <div className="settings-inner">
        <div className="settings-head">
          <Button type="text" aria-label="返回" onClick={closeSettings}>
            ←
          </Button>
          <span>设置</span>
        </div>

        <div className="settings-section">
          <div className="settings-label">外观主题</div>
          <Segmented
            value={theme}
            onChange={(v) => setTheme(v as ThemeName)}
            options={[
              { value: 'light', label: (<span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><IconSun size={14} /> 亮色</span>) },
              { value: 'dark', label: (<span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><IconMoon size={14} /> 暗色</span>) },
            ]}
          />
        </div>

        <div className="settings-section">
          <div className="settings-label">编辑器字号 · {fontSize}px</div>
          <Slider min={10} max={24} value={fontSize} onChange={(v) => setFontSize(v as number)} />
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4 }}>
            <Switch checked={autosave} onChange={setAutosave} />
            <span>停止输入 1.2 秒后自动保存</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
            <Switch checked={wordWrap} onChange={setWordWrap} />
            <span>自动换行</span>
          </div>
        </div>

        <div className="settings-section">
          <div className="settings-label">语言服务（.vsc LSP）</div>
          <div className="settings-hint">
            状态：
            {lspState === 'online' && <span className="lsp-on">已连接（补全 / 悬停 / 诊断 / 跳转）</span>}
            {lspState === 'offline' && <span className="lsp-off">未连接，回退到编辑器内置词典</span>}
            {lspState === 'unknown' && '检测中…'}
          </div>
        </div>

        <div className="settings-hint">以上设置立即生效并保存在本地浏览器。</div>
      </div>
    </div>
  );
}
