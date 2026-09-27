import { defineConfig, type Plugin } from 'vite';
import UnoCSS from 'unocss/vite';
import react from '@vitejs/plugin-react';
import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

// 该插件以 CJS 发布，ESM 默认导入互操作不稳定，用 createRequire 直接取 CJS 默认导出
const require = createRequire(import.meta.url);
const monacoEditorPlugin = require('vite-plugin-monaco-editor').default as (o?: any) => any;

const ROOT = path.dirname(fileURLToPath(import.meta.url));
// 固定端口：开发期由 Vite 代理到后端，避免随机端口缓存导致的「Failed to fetch」。
const BACKEND_PORT = Number(process.env.VALITA_BACKEND_PORT ?? 5191);
const LSP_PORT = Number(process.env.VALITA_LSP_PORT ?? 5192);

// 以子进程拉起编辑器后端（tsx 运行，__dirname 路径正确），并由 Vite 同源代理 /api、/p、/lsp。
function valitaBackend(): Plugin {
  return {
    name: 'valita-backend',
    configureServer(server) {
      // 优先用本地 tsx CLI（经 node 直接启动，跨平台无需 shell，kill 也可靠）；
      // 找不到时回退到 npx（Windows 下需 shell:true 才能解析 npx.cmd）。
      const tsxCli = path.join(ROOT, 'node_modules', 'tsx', 'dist', 'cli.mjs');
      const child = existsSync(tsxCli)
        ? spawn(process.execPath, [tsxCli, 'backend/server.ts'], {
            cwd: ROOT,
            env: { ...process.env, VALITA_BACKEND_PORT: String(BACKEND_PORT), VALITA_LSP_PORT: String(LSP_PORT) },
            stdio: 'inherit',
          })
        : spawn('npx', ['tsx', 'backend/server.ts'], {
            cwd: ROOT,
            env: { ...process.env, VALITA_BACKEND_PORT: String(BACKEND_PORT), VALITA_LSP_PORT: String(LSP_PORT) },
            stdio: 'inherit',
            shell: true,
          });
      const kill = () => {
        try {
          child.kill();
        } catch {
          /* 已退出 */
        }
      };
      process.on('exit', kill);
      server.httpServer?.on('close', kill);
    },
  };
}

// 编辑器独立 Vite 工程，端口避开引擎的 3000。
export default defineConfig({
  plugins: [
    UnoCSS(),
    react(),
    // 本地打包 Monaco 的 worker（不再从 CDN 加载），主编辑器实例由 src/monacoSetup.ts 通过 loader.config 指向本地包
    monacoEditorPlugin({
      languageWorkers: ['editorWorkerService', 'json', 'css', 'html', 'typescript'],
      publicPath: 'monacoeditorwork',
    }),
    valitaBackend(),
  ],
  // 相对 base：构建产物（dist/）可用 file:// 直接打开，或托管在任意子路径下都能正确加载 CSS/JS
  base: './',
  server: {
    port: 5180,
    host: true,
    proxy: {
      // 后端 API 与静态工程资源（预览/资源）统一同源代理
      '/api': { target: `http://127.0.0.1:${BACKEND_PORT}`, changeOrigin: true },
      '/p': { target: `http://127.0.0.1:${BACKEND_PORT}`, changeOrigin: true },
      // 语言服务器（WebSocket）
      '/lsp': { target: `ws://127.0.0.1:${LSP_PORT}`, ws: true, changeOrigin: true },
    },
  },
});
