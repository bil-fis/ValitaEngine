/**
 * vscLoader.ts — 引擎侧 DSL 加载 API（全局暴露为 window.LoadVsc 等）
 *
 * 设计：.vsc 的最终产物永远是指令数组 Instruction[]，本文件只是把它
 * 「解析 / 解码后喂给 defineScript」的便捷封装。引擎运行时依旧只认数组。
 * 本模块不反向依赖引擎，defineScript 通过全局（引擎启动时挂载到 window）调用，
 * 因此可被 Vite 插件在 Node 配置期安全导入，也可供独立编辑器复用。
 *
 * 用法（在 userscripts/main.js 里，main.js 以 ES Module 方式加载）：
 *   import script from './game.vsc';   // 默认导出 = Instruction[]
 *   LoadVsc('game', script);           // 注册剧本（HMR / Compile 模式通用）
 *   startGame();                       // 引擎已有全局函数
 *
 * 也可直接给文本或二进制：
 *   LoadVsc('game', vscText);          // 文本 → 解析
 *   LoadVsc('game', uint8Array);       // 二进制(VSB) → 解码
 */
import { parseVsc } from './vscParser.ts';
import { decodeVsb } from './vscBinary.ts';

function getDefineScript(): (name: string, arr: any[]) => void {
  const fn = (globalThis as any).defineScript;
  if (typeof fn !== 'function') {
    throw new Error('[LoadVsc] defineScript 尚未就绪：请先加载引擎（window.defineScript）。');
  }
  return fn;
}

/**
 * 加载 VSC 文本并注册为脚本。
 */
export function LoadVscText(name: string, text: string): any[] {
  const { instructions } = parseVsc(text);
  getDefineScript()(name, instructions);
  return instructions;
}

/**
 * 加载 VSB 二进制（Uint8Array）并注册为脚本。
 */
export function LoadVscBinary(name: string, bytes: Uint8Array): any[] {
  const { instructions } = decodeVsb(bytes);
  getDefineScript()(name, instructions);
  return instructions;
}

/**
 * 统一加载入口，按输入类型自动分发：
 *  - Instruction[]  → 直接 defineScript
 *  - string         → 若像 VSC 源码（含 @ 命令或换行）则解析，否则尝试按 JSON 数组文本处理
 *  - Uint8Array     → 视为 VSB 二进制解码
 */
export function LoadVsc(name: string, input: any): any[] {
  if (Array.isArray(input)) {
    getDefineScript()(name, input);
    return input;
  }
  if (input instanceof Uint8Array) {
    return LoadVscBinary(name, input);
  }
  if (typeof input === 'string') {
    const t = input.trimStart();
    if (t.startsWith('@') || input.includes('\n')) {
      return LoadVscText(name, input);
    }
    // 纯字符串但不像 VSC 源码：尝试当作 JSON 化的指令数组文本
    try {
      const arr = JSON.parse(input);
      if (Array.isArray(arr)) {
        getDefineScript()(name, arr);
        return arr;
      }
    } catch {
      // 解析失败则按 VSC 文本兜底
    }
    return LoadVscText(name, input);
  }
  throw new Error('[LoadVsc] 不支持的输入类型');
}
