// bundler/main.js — ValitaEngine Electron 启动脚本（同时用于 dev 与打包后的生产态）
//
// dev 模式：  electron bundler/main.js --dev   → 加载 http://localhost:3000/（Vite 引擎）
// 生产模式：  打包后 main.js 随应用分发，自动加载应用内的 index.html（asar 内可正常 loadFile）
import { app, BrowserWindow, Menu } from 'electron';
import path from 'node:path';
import fs from 'node:fs';

// 自动播放音频（视觉小说常见需求）
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
// 隐藏默认菜单栏
Menu.setApplicationMenu(null);

// dev 模式：环境变量 VALITA_DEV=1 或带 --dev 参数
const isDev = process.env.VALITA_DEV === '1' || process.argv.includes('--dev');

/** 读取应用内的 engine.config.json（asar 内 app.getAppPath() 指向包内根） */
function loadConfig() {
  try {
    const p = path.join(app.getAppPath(), 'engine.config.json');
    if (fs.existsSync(p)) return JSON.parse(fs.readFileSync(p, 'utf-8'));
  } catch {
    /* 用默认配置 */
  }
  return {};
}

/** 解析用户指定的图标（bundle.icon 优先于 app.logo），返回绝对路径或 undefined */
function resolveIcon(cfg) {
  const icon = (cfg.bundle && cfg.bundle.icon) || (cfg.app && cfg.app.logo);
  if (!icon) return undefined;
  const abs = path.isAbsolute(icon) ? icon : path.join(app.getAppPath(), icon);
  return fs.existsSync(abs) ? abs : undefined;
}

function createWindow() {
  const cfg = loadConfig();
  const appCfg = cfg.app || {};
  const w = appCfg.window || {};
  const icon = resolveIcon(cfg);

  const win = new BrowserWindow({
    width: w.width || 1280,
    height: w.height || 720,
    resizable: w.resizable !== false,
    // 窗口图标（Linux 有效；安装包图标由打包器按 bundle.icon 生成）
    ...(icon ? { icon } : {}),
    webPreferences: {
      // 视觉小说运行时需要访问本地文件/Node 能力；仅加载本地应用内容，非远程不可信页面
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  win.setTitle(appCfg.title || appCfg.name || 'Valita Game');

  if (isDev) {
    win.loadURL('http://localhost:3000/');
    win.webContents.openDevTools();
  } else {
    // 打包后：加载应用内的 index.html（生产态，不再打开 DevTools）
    const html = path.join(app.getAppPath(), 'index.html');
    if (fs.existsSync(html)) win.loadFile(html);
    else win.loadURL('http://localhost:3000/');
  }
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  app.quit();
});
