import { defineConfig } from 'vite';
import { copyFileSync, mkdirSync, existsSync, readFileSync, writeFileSync, readdirSync, statSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';
import { generateInlinedThemes } from './scripts/inline-themes.mjs';
import { valitaScript } from './bundler/vite-plugin-valita.js';

const __dirname = dirname(fileURLToPath(import.meta.url));

// 递归拷贝目录（用于把 ogv 的 wasm/worker 运行时资源复制到构建产物）
function copyDirSync(src, dest) {
  if (!existsSync(src)) return;
  if (!existsSync(dest)) mkdirSync(dest, { recursive: true });
  for (const name of readdirSync(src)) {
    const s = resolve(src, name);
    const d = resolve(dest, name);
    if (statSync(s).isDirectory()) copyDirSync(s, d);
    else copyFileSync(s, d);
  }
}

export default defineConfig(({ command }) => {
  const isBuild = command === 'build';
  return {
    root: '.',
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      // 用 ESM 输出 + 多入口：引擎本体 与 用户脚本(userscripts/main.js) 一起打包。
      // main.js 里 import 的 .vsc 会进入构建图并被编译内联进 dist/userscripts/main.js，
      // 而不是被原样拷贝（否则 .vsc 永远进不了构建图，dist 里找不到编译后的剧本数组）。
      rollupOptions: {
        input: {
          'engine/valita.main': resolve(__dirname, 'src/engine/index.ts'),
          'userscripts/main': resolve(__dirname, 'userscripts/main.js'),
        },
        // 仅把 electron（桌面壳，引擎运行时用不到）保留为外部，其余必须打进产物。
        external: ['electron'],
        output: {
          format: 'es',
          entryFileNames: '[name].js',
          assetFileNames: 'engine/css/valita.main.[ext]',
        },
      },
    },
    server: {
      port: 3000,
      host: true,
    },
    // 构建期注入 __INLINE_THEMES__=true，使 index.ts 动态 import 内联主题；dev 下为 false（保留 fetch 热改）
    define: {
      __INLINE_THEMES__: isBuild ? 'true' : 'false',
    },
    plugins: [
      valitaScript(),
      {
        name: 'inline-themes',
        // 在打包图构建前生成 themes.inline.ts，确保 import 可解析
        buildStart() {
          if (isBuild) generateInlinedThemes(__dirname);
        },
      },
      {
        name: 'dev-serve',
        // dev 模式下，将 engine/xxx、plugins/xxx 等运行时请求映射到 src/ 目录
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            const url = req.url || '';
            if (url.startsWith('/engine/valita.main.js')) {
              req.url = '/src/engine/index.ts';
            } else if (url.startsWith('/engine/scriptGen.js')) {
              req.url = '/src/scriptGen.js';
            } else if (url.startsWith('/plugins/ksConverter.js')) {
              req.url = '/src/plugins/ksConverter.js';
            } else if (url.startsWith('/plugins/tyranoCompat.js')) {
              req.url = '/src/plugins/tyranoCompat.js';
            } else if (url.startsWith('/engine/css/')) {
              req.url = url.replace('/engine/css/', '/src/styles/');
            } else if (url.startsWith('/engine/languages/')) {
              req.url = url.replace('/engine/languages/', '/src/languages/');
            } else if (url.startsWith('/engine/font/')) {
              req.url = url.replace('/engine/font/', '/src/assets/font/');
            } else if (url.startsWith('/engine/img/')) {
              req.url = url.replace('/engine/img/', '/src/assets/img/');
            } else if (url.startsWith('/userscripts/')) {
              req.url = url; // 保持原路径
            } else if (url.startsWith('/ogv/')) {
              // 开发模式：直接提供 ogv 的 wasm / worker 运行时资源
              const rel = url.slice('/ogv/'.length).replace(/^\/+/, '').split('?')[0];
              const base = resolve(__dirname, 'node_modules/ogv/dist');
              const filePath = resolve(base, rel);
              if (existsSync(filePath) && filePath.startsWith(base)) {
                const ext = rel.split('.').pop() || '';
                const mime = {
                  js: 'application/javascript',
                  wasm: 'application/wasm',
                  json: 'application/json',
                  data: 'application/octet-stream',
                  html: 'text/html',
                  css: 'text/css',
                }[ext] || 'application/octet-stream';
                res.setHeader('Content-Type', mime);
                res.setHeader('Access-Control-Allow-Origin', '*');
                res.end(readFileSync(filePath));
                return;
              }
            } else if (url.startsWith('/engine/glue.wasm')) {
              // 开发模式：直接提供 wasmoon 的 Lua 运行时 wasm
              const filePath = resolve(__dirname, 'node_modules/wasmoon/dist/glue.wasm');
              if (existsSync(filePath)) {
                res.setHeader('Content-Type', 'application/wasm');
                res.setHeader('Access-Control-Allow-Origin', '*');
                res.end(readFileSync(filePath));
                return;
              }
            }
            next();
          });
        },
      },
      {
        name: 'copy-static',
        closeBundle() {
          const files = [
            ['index.html', 'dist/index.html'],
            ['engine.config.json', 'dist/engine.config.json'],
            ['src/scriptGen.js', 'dist/engine/scriptGen.js'],
            ['src/plugins/ksConverter.js', 'dist/plugins/ksConverter.js'],
            ['src/plugins/tyranoCompat.js', 'dist/plugins/tyranoCompat.js'],
            ['src/assets/font/HarmonyOS_Sans_Regular.ttf', 'dist/engine/font/HarmonyOS_Sans_Regular.ttf'],
            ['src/assets/img/controls/prev.png', 'dist/engine/img/controls/prev.png'],
            ['src/assets/img/controls/next.png', 'dist/engine/img/controls/next.png'],
            ['src/assets/img/controls/skip.png', 'dist/engine/img/controls/skip.png'],
            ['src/assets/img/controls/revoice.png', 'dist/engine/img/controls/revoice.png'],
            ['src/assets/img/controls/mute.png', 'dist/engine/img/controls/mute.png'],
            ['src/assets/img/controls/history.png', 'dist/engine/img/controls/history.png'],
            ['src/assets/img/controls/settings.png', 'dist/engine/img/controls/settings.png'],
            ['src/assets/img/controls/save.png', 'dist/engine/img/controls/save.png'],
            ['src/assets/img/controls/load.png', 'dist/engine/img/controls/load.png'],
            ['src/assets/img/controls/quit.png', 'dist/engine/img/controls/quit.png'],
            ['src/languages/zh-CN.js', 'dist/engine/languages/zh-CN.js'],
            ['src/styles/valita.main.css', 'dist/engine/css/valita.main.css'],
            ['node_modules/wasmoon/dist/glue.wasm', 'dist/engine/glue.wasm'],
          ];
          files.forEach(([src, dest]) => {
            const dir = resolve(__dirname, dest).replace(/[\\/][^\\/]+$/, '');
            if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
            if (existsSync(resolve(__dirname, src))) {
              if (src === 'index.html') {
                // 构建产物中将 TS 模块引用替换为编译后的 ESM
                let html = readFileSync(resolve(__dirname, src), 'utf8');
                html = html.replace(
                  '<script type="module" src="/src/engine/index.ts"></script>',
                  '<script type="module" src="engine/valita.main.js"></script>'
                );
                writeFileSync(resolve(__dirname, dest), html, 'utf8');
              } else {
                copyFileSync(resolve(__dirname, src), resolve(__dirname, dest));
              }
            }
          });
          // 拷贝 ogv 运行时资源（wasm / worker）到 dist/ogv/
          copyDirSync(resolve(__dirname, 'node_modules/ogv/dist'), resolve(__dirname, 'dist/ogv'));
          // 额外：把打包产物复制为仓库根 engine/valita.main.js，方便直接引用
          const built = resolve(__dirname, 'dist/engine/valita.main.js');
          if (existsSync(built)) {
            copyFileSync(built, resolve(__dirname, 'engine/valita.main.js'));
          }
        },
      },
    ],
  };
});
