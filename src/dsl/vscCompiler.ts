/**
 * vscCompiler.ts — DSL 文本 -> VSB 二进制（Compile 模式用）
 *
 * 复用 parseVsc，再经 encodeVsb 编码为紧凑二进制数组。
 */
import { parseVsc } from './vscParser.ts';
import { encodeVsb } from './vscBinary.ts';

/**
 * 将 DSL 文本编译为 VSB 二进制 Uint8Array。
 */
export function compileVsc(text: string): Uint8Array {
  const { meta, instructions } = parseVsc(text);
  return encodeVsb(meta, instructions);
}

/**
 * 将 DSL 文本编译为 base64 字符串（便于在不支持二进制资源的场景内联）。
 */
export function compileVscToBase64(text: string): string {
  const bytes = compileVsc(text);
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return typeof btoa !== 'undefined'
    ? btoa(bin)
    : Buffer.from(bin, 'binary').toString('base64');
}
