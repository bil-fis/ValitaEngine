import { defineConfig } from 'vite';
import { copyFileSync, mkdirSync, existsSync } from 'fs';
import { dirname, resolve } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: '.',
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    lib: {
      entry: {
        'engine/valita.main': resolve(__dirname, 'src/engine/index.ts'),
      },
      formats: ['iife'],
      name: 'ValitaEngine',
    },
    rollupOptions: {
      output: {
        entryFileNames: '[name].js',
        assetFileNames: 'engine/css/valita.main.[ext]',
      },
    },
  },
  server: {
    port: 3000,
  },
  plugins: [
    {
      name: 'dev-serve',
      configureServer(server) {
        // dev 模式下，将 engine/xxx 的请求映射到 src/ 目录
        server.middlewares.use((req, res, next) => {
          const url = req.url || '';
          // engine/valita.main.js → src/engine/valita.main.js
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
          ['userscripts/main.js', 'dist/userscripts/main.js'],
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
        ];
        files.forEach(([src, dest]) => {
          const dir = resolve(__dirname, dest).replace(/[\\/][^\\/]+$/, '');
          if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
          if (existsSync(resolve(__dirname, src))) {
            if (src === 'index.html') {
              // 构建产物中将 TS 模块引用替换为编译后的 JS
              let html = require('fs').readFileSync(resolve(__dirname, src), 'utf8');
              html = html.replace(
                '<script type="module" src="/src/engine/index.ts"></script>',
                '<script src="engine/valita.main.js"></script>'
              );
              require('fs').writeFileSync(resolve(__dirname, dest), html, 'utf8');
            } else {
              copyFileSync(resolve(__dirname, src), resolve(__dirname, dest));
            }
          }
        });
      },
    },
  ],
});