import './monacoSetup';
import React from 'react';
import { createRoot } from 'react-dom/client';
import { ConfigProvider, theme as antdTheme } from 'antd';
import App from './App';
import './styles.css';
import 'virtual:uno.css';
import { ensureVscLanguage } from './vscMonarch';
import { useConfig } from './config';
import { applyTheme } from './theme';
import { ThemeName } from './theme';

applyTheme(useConfig.getState().theme);
ensureVscLanguage();

// 把编辑器原有的 VS Code 风格配色映射成 antd 主题令牌
function getAntdTheme(t: ThemeName) {
  const isDark = t !== 'light';
  return {
    algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
    token: {
      colorPrimary: isDark ? '#0078d4' : '#0066bf',
      colorInfo: isDark ? '#0078d4' : '#0066bf',
      colorBgBase: isDark ? '#1e1e1e' : '#ffffff',
      colorBgContainer: isDark ? '#252526' : '#ffffff',
      colorBgElevated: isDark ? '#252526' : '#ffffff',
      colorBorder: isDark ? '#3c3c3c' : '#cecece',
      colorBorderSecondary: isDark ? '#2b2b2b' : '#e5e5e5',
      colorText: isDark ? '#cccccc' : '#1f1f1f',
      colorTextSecondary: isDark ? '#9d9d9d' : '#6c6c6c',
      colorTextTertiary: isDark ? '#6e6e6e' : '#9d9d9d',
      borderRadius: 4,
      fontSize: 13,
      controlHeight: 30,
      wireframe: false,
    },
  };
}

function ThemedRoot() {
  const themeName = useConfig((s) => s.theme);
  return (
    <ConfigProvider theme={getAntdTheme(themeName)}>
      <App />
    </ConfigProvider>
  );
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemedRoot />
  </React.StrictMode>
);
