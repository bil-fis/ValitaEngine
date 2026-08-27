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