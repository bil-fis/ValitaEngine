// editor/electron/main.js — Valita 编辑器的 Electron 主进程（发布态）
//
// 启动后端（backend/server.ts，经本地 tsx 运行），再同源加载其托管的前端 SPA，
// 避免 file:// 与 CORS 问题：前端所有 /api 请求都打到同一后端端口。
import { app, BrowserWindow, Menu } from 'electron';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';

// dev 模式：env VALITA_DEV=1 或 --dev → 加载 vite 开发服务器（含 HMR）
const isDev = process.env.VALITA_DEV === '1' || process.argv.includes('--dev');

app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
Menu.setApplicationMenu(null);

function startBackend() {
  const cwd = process.cwd();
  const tsxCli = path.join(cwd, 'node_modules', 'tsx', 'dist', 'cli.mjs');
  const child = spawn(process.execPath, [tsxCli, 'backend/server.ts'], {
    cwd,
    env: {
      ...process.env,
      VALITA_BACKEND_PORT: process.env.VALITA_BACKEND_PORT || '5191',
      VALITA_LSP_PORT: process.env.VALITA_LSP_PORT || '5192',
      // 后端据此目录托管前端 SPA（发布态前端位于应用内 frontend/）
      VALITA_FRONTEND_DIR: path.join(cwd, 'frontend'),
    },
    stdio: 'inherit',
  });
  const kill = () => {
    try {
      child.kill();
    } catch {
      /* 已退出 */
    }
  };
  app.on('before-quit', kill);
  return child;
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: { nodeIntegration: false, contextIsolation: true },
  });
  if (isDev) {
    win.loadURL('http://localhost:5180/');
    win.webContents.openDevTools();
  } else {
    const port = process.env.VALITA_BACKEND_PORT || '5191';
    win.loadURL(`http://127.0.0.1:${port}/`);
  }
}

app.whenReady().then(() => {
  startBackend();
  createWindow();
});

app.on('window-all-closed', () => app.quit());
