import { useConfig } from '../config';
import { ThemeName } from '../theme';
import { IconSun, IconMoon } from '../icons';
import { Button } from 'antd';

function Swatch({ theme }: { theme: ThemeName }) {
  const light = theme === 'light';
  return (
    <div className="onb-swatch" data-theme={theme}>
      <div className="onb-swatch-title">
        <span className="onb-dot" />
        {light ? 'Valita 亮色' : 'Valita 暗色'}
      </div>
      <div className="onb-swatch-body">
        <div className="onb-line kw">@say "旁白" "你好，世界。"</div>
        <div className="onb-line str">"bg/room.jpg"</div>
        <div className="onb-line cm">// 示例剧本</div>
      </div>
    </div>
  );
}

export default function Onboarding() {
  const theme = useConfig((s) => s.theme);
  const setTheme = useConfig((s) => s.setTheme);
  const complete = useConfig((s) => s.completeOnboarding);

  return (
    <div className="onboarding" data-theme={theme}>
      <div className="onb-card">
        <div className="onb-brand">
          <span className="logo">V</span>
          <div>
            <div className="onb-title">欢迎使用 Valita Editor</div>
            <div className="onb-sub">先选择你喜欢的界面外观，随时可在设置中更改。</div>
          </div>
        </div>

        <div className="onb-themes">
          {(['light', 'dark'] as ThemeName[]).map((t) => (
            <Button
              key={t}
              block
              type={theme === t ? 'primary' : 'default'}
              onClick={() => setTheme(t)}
              style={{ height: 'auto', padding: 12, textAlign: 'left' }}
            >
              <Swatch theme={t} />
              <div className="onb-theme-name">
                {t === 'light' ? <IconSun size={15} /> : <IconMoon size={15} />}
                {t === 'light' ? '亮色' : '暗色'}
                {theme === t && <span className="onb-check">✓</span>}
              </div>
            </Button>
          ))}
        </div>

        <div className="onb-actions">
          <button className="primary" onClick={complete}>
            开始使用
          </button>
        </div>
      </div>
    </div>
  );
}
