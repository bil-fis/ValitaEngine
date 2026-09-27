/**
 * vite-plugin-valita.js — 让 Vite 认识 .vsc（Valita DSL）文件
 *
 * 两种模式：
 *  - HMR 模式（vite dev / 编辑器）：文本即源，模块内 parseVsc 解析，改动即热更
 *  - Compile 模式（生产构建）：构建期 compileVsc 编为 VSB 二进制，运行时只解码不解析
 *
 * 模式判定：mode==='auto' 时跟随 process.env.NODE_ENV（dev=hmr, build=compile）；
 * 也可显式传 mode: 'hmr' | 'compile'。
 *
 * 用法（vite.config.js）：
 *   import { valitaScript } from './bundler/vite-plugin-valita.js';
 *   plugins: [ valitaScript() ]
 *
 * 业务侧引入：
 *   import script from './game.vsc';      // 默认导出 = Instruction[]
 *   defineScript('game', script); startGame();
 */
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseVsc, compileVsc } from '../src/dsl/index.ts';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DSL_ID = 'valita-dsl';

export function valitaScript(options = {}) {
  const mode = options.mode || 'auto';
  return {
    name: 'valita-script',
    enforce: 'pre',
    resolveId(id) {
      if (id === DSL_ID) return path.resolve(__dirname, '../src/dsl/index.ts');
      return null;
    },
    transform(code, id) {
      if (!id.endsWith('.vsc')) return null;
      const useCompile =
        mode === 'compile' ||
        (mode === 'auto' && process.env.NODE_ENV === 'production');

      if (useCompile) {
        const bytes = compileVsc(code);
        const arr = Array.from(bytes).join(',');
        return {
          code:
            `import { decodeVsb } from '${DSL_ID}';\n` +
            `export default decodeVsb(new Uint8Array([${arr}])).instructions;\n`,
          map: null,
        };
      }

      // HMR 模式：文本内联，浏览器内解析，支持热更
      return {
        code:
          `import { parseVsc } from '${DSL_ID}';\n` +
          `const __src = ${JSON.stringify(code)};\n` +
          `const __parsed = parseVsc(__src);\n` +
          `export const meta = __parsed.meta;\n` +
          `export default __parsed.instructions;\n` +
          `if (import.meta.hot) import.meta.hot.accept();\n`,
        map: null,
      };
    },
  };
}
