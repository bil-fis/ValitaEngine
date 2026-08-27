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
        'engine/valita.main': resolve(__dirname, 'src/engine/valita.main.js'),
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
  resolve: {
    alias: {
      'engine/valita.main.js': resolve(__dirname, 'src/engine/valita.main.js'),
    },
  },
  plugins: [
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
          ['engine/languages/zh-CN.js', 'dist/engine/languages/zh-CN.js'],
        ];
        files.forEach(([src, dest]) => {
          const dir = resolve(__dirname, dest).replace(/[\\/][^\\/]+$/, '');
          if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
          if (existsSync(resolve(__dirname, src))) {
            copyFileSync(resolve(__dirname, src), resolve(__dirname, dest));
          }
        });
      },
    },
  ],
});