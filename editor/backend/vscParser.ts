// Valita Script (.vsc) 解析器：后端侧唯一实现，供场景大纲树 (/api/scene)、LSP 诊断与跳转复用。
import { VSC_COMMANDS } from './commands';

export interface VscNode {
  line: number;
  kind: 'comment' | 'label' | 'command' | 'choiceItem' | 'meta';
  name: string;
  raw: string;
  args: string[];
  children?: VscNode[];
}

export interface VscLabelGroup {
  line: number;
  name: string;
  children: VscNode[];
}

export interface SceneTree {
  file: string;
  groups: VscLabelGroup[];
  labelCount: number;
  commandCount: number;
}

const KNOWN = new Map(VSC_COMMANDS.map((c) => [c.name.replace(':', ''), c]));
const JUMPERS = new Set(['goto', 'jump']);

/** 取出一行中的参数：双引号整体、-> 目标、k=v、裸词 */
function extractArgs(rest: string): string[] {
  const args: string[] = [];
  const re = /"([^"]*)"|([^\s]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(rest))) args.push(m[1] ?? m[2]);
  return args;
}

export function parseVsc(content: string): SceneTree {
  const lines = content.split('\n');
  const preamble: VscNode[] = [];
  const groups: VscLabelGroup[] = [];
  let current: VscLabelGroup | null = null;
  let lastChoice: VscNode | null = null;
  let commandCount = 0;

  lines.forEach((raw, i) => {
    const line = i + 1;
    const trimmed = raw.trim();
    if (!trimmed) return;
    if (trimmed.startsWith('//') || trimmed.startsWith('#')) {
      (current ? current.children : preamble).push({ line, kind: 'comment', name: trimmed.slice(0, 24), raw, args: [] });
      return;
    }
    const label = trimmed.match(/^:([A-Za-z_]\w*)/);
    if (label) {
      current = { line, name: label[1], children: [] };
      groups.push(current);
      lastChoice = null;
      return;
    }
    const cmd = trimmed.match(/^@([A-Za-z_]\w*)\s*(.*)$/);
    if (cmd) {
      commandCount++;
      const name = cmd[1];
      const node: VscNode = {
        line,
        kind: name === 'meta' ? 'meta' : 'command',
        name: '@' + name,
        raw: trimmed,
        args: extractArgs(cmd[2] || ''),
      };
      if (name === 'choice') node.children = [];
      (current ? current.children : preamble).push(node);
      lastChoice = name === 'choice' ? node : null;
      return;
    }
    // 选项项：  "文本" -> target
    const item = trimmed.match(/^"([^"]*)"\s*->\s*([A-Za-z_]\w*)/);
    if (item && lastChoice) {
      const node: VscNode = { line, kind: 'choiceItem', name: item[1], raw: trimmed, args: [item[2]] };
      lastChoice.children!.push(node);
    }
  });

  if (preamble.length > 0) {
    groups.unshift({ line: 1, name: '(脚本头部)', children: preamble });
  }
  return { file: '', groups, labelCount: groups.filter((g) => !g.name.startsWith('(')).length, commandCount };
}

export interface VscDiagnostic {
  line: number;
  start: number;
  end: number;
  message: string;
  severity: 1 | 2 | 3; // 1 error, 2 warning, 3 info
}

function colOf(raw: string, token: string, fallback: number): number {
  const idx = raw.indexOf(token);
  return idx >= 0 ? idx : fallback;
}

/** 语义检查：未知指令、跳转目标不存在、@if/@endif 不配对 */
export function analyzeVsc(content: string, knownSceneFiles: string[] = []): VscDiagnostic[] {
  const lines = content.split('\n');
  const labels = new Set<string>();
  const out: VscDiagnostic[] = [];

  lines.forEach((raw) => {
    const m = raw.trim().match(/^:([A-Za-z_]\w*)/);
    if (m) labels.add(m[1]);
  });

  const scenes = new Set(knownSceneFiles.map((f) => f.replace(/\.vsc$/i, '')));
  let ifDepth = 0;
  let ifLine = 0;

  lines.forEach((raw, i) => {
    const line = i + 1;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.startsWith('//') || trimmed.startsWith('#')) return;

    const cmd = trimmed.match(/^@([A-Za-z_]\w*)\s*(.*)$/);
    if (cmd) {
      const name = cmd[1];
      const knownEntry = KNOWN.get('@' + name);
      if (!knownEntry) {
        out.push({ line, start: 0, end: trimmed.length, message: `未知指令 @${name}`, severity: 1 });
      }
      const rest = cmd[2] || '';
      if (JUMPERS.has(name)) {
        const target = (rest.match(/([A-Za-z_]\w*)/) || [])[1];
        if (!target) {
          out.push({ line, start: 0, end: trimmed.length, message: `@${name} 缺少跳转目标标签`, severity: 1 });
        } else if (!labels.has(target)) {
          out.push({ line, start: colOf(raw, target, 0), end: colOf(raw, target, 0) + target.length, message: `跳转目标 :${target} 不存在`, severity: 1 });
        }
      }
      if (name === 'choice') {
        const targets = [...rest.matchAll(/->\s*([A-Za-z_]\w*)/g)].map((x) => x[1]);
        for (const t of targets) {
          if (!labels.has(t)) {
            out.push({ line, start: colOf(raw, t, 0), end: colOf(raw, t, 0) + t.length, message: `选项目标 :${t} 不存在`, severity: 1 });
          }
        }
      }
      if (name === 'scene') {
        const target = (rest.match(/"([^"]*)"/) || [])[1];
        if (target && knownSceneFiles.length > 0 && !scenes.has(target.replace(/\.vsc$/i, ''))) {
          out.push({ line, start: 0, end: trimmed.length, message: `场景文件 ${target} 不存在`, severity: 2 });
        }
      }
      if (name === 'if') {
        ifDepth++;
        ifLine = line;
      }
      if (name === 'endif') {
        if (ifDepth === 0) {
          out.push({ line, start: 0, end: trimmed.length, message: '多余的 @endif', severity: 2 });
        } else ifDepth--;
      }
      // 引号配对
      const quotes = (rest.match(/"/g) || []).length;
      if (quotes % 2 === 1) {
        out.push({ line, start: 0, end: trimmed.length, message: '引号未闭合', severity: 1 });
      }
      return;
    }
    const item = trimmed.match(/^"([^"]*)"\s*->\s*([A-Za-z_]\w*)/);
    if (item && !labels.has(item[2])) {
      out.push({ line, start: colOf(raw, item[2], 0), end: colOf(raw, item[2], 0) + item[2].length, message: `选项目标 :${item[2]} 不存在`, severity: 1 });
    }
  });

  if (ifDepth > 0) {
    out.push({ line: ifLine, start: 0, end: 3, message: `@if (第 ${ifLine} 行) 未闭合，缺少 @endif`, severity: 2 });
  }
  return out;
}

/** 供「跳转到定义」：返回文本中所有标签定义位置 */
export function findLabels(content: string): { name: string; line: number }[] {
  const out: { name: string; line: number }[] = [];
  content.split('\n').forEach((raw, i) => {
    const m = raw.trim().match(/^:([A-Za-z_]\w*)/);
    if (m) out.push({ name: m[1], line: i + 1 });
  });
  return out;
}
