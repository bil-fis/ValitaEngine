/**
 * vscParser.ts — Valita DSL（.vsc）文本解析器
 *
 * 语法（作者视角）：
 *   // 或 #     注释行（整行）
 *   空行         忽略
 *   :name       标签锚点  -> { type:'label', name }
 *   @title "..." 元数据（title/author/version/summary/engine/name）归入 meta
 *   @cmd 位置参数 "字符串" key=value ...   指令，位置参数按类型映射到字段，
 *               key=value 中“展示类参数”归入 option（button/glink 归入 options）
 *   @choice "提示"?      选择块，其下每行 `- "文本" -> label`
 *   @if 条件 -> label    条件跳转（简写）
 *   @if 条件             条件块（内联），以 @else / @endif 结束，自动展开为标签
 *
 * 解析产物与引擎 scriptGen 产出的指令形状完全一致，可直接 defineScript 执行。
 */

// 元数据键
const META_KEYS = new Set(['title', 'author', 'version', 'summary', 'engine', 'name']);

// DSL 命令别名 -> 引擎指令类型
const TYPE_ALIASES: Record<string, string> = {
  char: 'showCharacter',
  tween: 'anim',
  jmp: 'jump',
};

// 使用 options 容器（而非 option）的指令
const BUTTONLIKE = new Set(['button', 'glink']);

// 归入 option/options 的“展示类”参数键
const OPTION_KEYS = new Set([
  'method', 'time', 'fade', 'loop', 'volume', 'fadein', 'fadeout', 'buf',
  'position', 'left', 'top', 'width', 'height', 'reflect', 'cross', 'status',
  'costume', 'wait', 'image', 'effect', 'intensity', 'strength', 'noise',
  'scanline', 'x', 'y', 'scale', 'rot', 'reset', 'muted', 'duration',
]);

// 可省略 = 直接写成的布尔参数（如 bgm "x" loop）
const BOOL_OPTION_KEYS = new Set(['loop', 'wait', 'reset', 'muted', 'reflect', 'cross']);

// key 别名
const ALIASES: Record<string, string> = {
  fade: 'time',
};

// 位置参数映射（按 DSL 命令名）
const POSITIONAL: Record<string, string[]> = {
  say: ['name', 'text', 'voice'],
  bg: ['url'],
  bgm: ['url'],
  voice: ['url'],
  snd: ['url'],
  playse: ['url'],
  bgmovie: ['url'],
  video: ['url'],
  loadcss: ['url'],
  loadjs: ['url'],
  char: ['name'],
  showCharacter: ['name'],
  hideCharacter: ['name'],
  jump: ['label'],
  jmp: ['label'],
  call: ['file', 'label'],
  if: ['cond'],
  setValue: ['key', 'value'],
  setSwitch: ['key', 'value'],
  pushValue: ['key', 'value'],
  wait: ['duration'],
  anim: ['name', 'anim'],
  charFace: ['name', 'face'],
  mask: ['color'],
  setCharacter: ['name'],
  regCharacter: ['name'],
  setCostume: ['name', 'costume'],
  moveChar: ['name'],
  shakeChar: ['name'],
  button: ['name'],
  glink: ['name'],
  openScreen: ['name'],
  unlockCG: ['id'],
  label: ['name'],
};

// ---------------------------------------------------------------------------
// 词法
// ---------------------------------------------------------------------------

interface Token {
  kind: 'string' | 'word' | 'kv';
  value: string; // word/string 的值
  key?: string; // kv 的键
}

function tokenize(line: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  const n = line.length;
  while (i < n) {
    const c = line[i];
    if (c === ' ' || c === '\t') {
      i++;
      continue;
    }
    if (c === '"' || c === "'") {
      const quote = c;
      i++;
      let s = '';
      while (i < n && line[i] !== quote) {
        if (line[i] === '\\' && i + 1 < n) {
          s += line[i + 1];
          i += 2;
        } else {
          s += line[i];
          i++;
        }
      }
      i++; // 闭合引号
      tokens.push({ kind: 'string', value: s });
      continue;
    }
    // 读到空格或 '=' 为止的裸词
    let w = '';
    while (i < n && line[i] !== ' ' && line[i] !== '\t' && line[i] !== '=') {
      w += line[i];
      i++;
    }
    if (i < n && line[i] === '=') {
      i++; // 消费 '='
      let v: Token;
      if (line[i] === '"' || line[i] === "'") {
        const quote = line[i];
        i++;
        let s = '';
        while (i < n && line[i] !== quote) {
          if (line[i] === '\\' && i + 1 < n) {
            s += line[i + 1];
            i += 2;
          } else {
            s += line[i];
            i++;
          }
        }
        i++;
        v = { kind: 'string', value: s };
      } else {
        let s = '';
        while (i < n && line[i] !== ' ' && line[i] !== '\t') {
          s += line[i];
          i++;
        }
        v = { kind: 'word', value: s };
      }
      tokens.push({ kind: 'kv', key: w, value: v.value });
      continue;
    }
    tokens.push({ kind: 'word', value: w });
  }
  return tokens;
}

function stripQuotes(s: string): string {
  s = s.trim();
  if (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith("'") && s.endsWith("'"))
  ) {
    return s.slice(1, -1);
  }
  return s;
}

function valueOf(tok: Token): any {
  if (tok.kind === 'string') return tok.value;
  const w = tok.value;
  if (w === 'true') return true;
  if (w === 'false') return false;
  if (/^-?\d+$/.test(w)) return parseInt(w, 10);
  if (/^-?\d*\.\d+$/.test(w)) return parseFloat(w);
  return w;
}

// ---------------------------------------------------------------------------
// 指令构建
// ---------------------------------------------------------------------------

function buildInstruction(dslType: string, toks: Token[]): any {
  const engType = TYPE_ALIASES[dslType] || dslType;
  const ins: any = { type: engType };
  const pos = POSITIONAL[dslType] || [];
  const container = BUTTONLIKE.has(dslType) ? 'options' : 'option';
  let pi = 0;
  for (const tok of toks) {
    if (tok.kind === 'kv') {
      let key = tok.key as string;
      if (ALIASES[key]) key = ALIASES[key];
      const val = valueOf(tok as Token);
      if (OPTION_KEYS.has(key)) {
        ins[container] = ins[container] || {};
        ins[container][key] = val;
      } else {
        ins[key] = val;
      }
    } else {
      const val = valueOf(tok);
      if (pi < pos.length) {
        ins[pos[pi]] = val;
        pi++;
      } else if (BOOL_OPTION_KEYS.has(val)) {
        ins[container] = ins[container] || {};
        ins[container][val] = true;
      } else {
        ins['arg' + (pi - pos.length)] = val;
      }
    }
  }
  return ins;
}

// ---------------------------------------------------------------------------
// 块解析（支持 @if / @choice 嵌套）
// ---------------------------------------------------------------------------

interface BlockResult {
  out: any[];
  i: number;
}

function parseBlock(
  lines: string[],
  start: number,
  stopAt: ((s: string) => boolean) | null,
  meta: Record<string, any>,
  genId: () => string
): BlockResult {
  const out: any[] = [];
  let i = start;
  while (i < lines.length) {
    const raw = lines[i];
    const t = raw.trim();
    if (t === '' || t.startsWith('//') || t.startsWith('#')) {
      i++;
      continue;
    }
    if (stopAt && stopAt(t)) {
      return { out, i };
    }
    if (t.startsWith(':')) {
      // 节锚点。`:name` 默认是一个「节」——线性流到达时不会自动进入，
      // 需显式 @jmp / @jump 切换；`:name autoin` 表示自动顺延进入该节。
      const body = t.slice(1).trim();
      const sp = body.indexOf(' ');
      const name = sp === -1 ? body : body.slice(0, sp);
      const flags = sp === -1 ? '' : body.slice(sp + 1).trim();
      const ins: any = { type: 'label', name };
      if (flags.split(/\s+/).indexOf('autoin') !== -1) ins.autoin = true;
      out.push(ins);
      i++;
      continue;
    }
    if (t.startsWith('@')) {
      const sp = t.indexOf(' ');
      const dslType = sp === -1 ? t.slice(1) : t.slice(1, sp);
      const rest = sp === -1 ? '' : t.slice(sp + 1).trim();

      if (META_KEYS.has(dslType)) {
        meta[dslType] = stripQuotes(rest);
        i++;
        continue;
      }

      if (dslType === 'meta') {
        // @meta title="..." author="..." theme="..." —— 单行元数据块（编辑器生成场景的写法）
        const toks = tokenize(rest);
        for (const tok of toks) {
          if (tok.kind === 'kv') meta[tok.key as string] = stripQuotes(tok.value);
        }
        i++;
        continue;
      }

      if (dslType === 'choice') {
        const prompt = rest;
        i++;
        const options: any[] = [];
        while (i < lines.length) {
          const cl = lines[i].trim();
          if (cl === '' || cl.startsWith('//') || cl.startsWith('#')) {
            i++;
            continue;
          }
          if (cl.startsWith('-')) {
            const optLine = cl.slice(1).trim();
            const arrow = optLine.indexOf('->');
            let txt: string;
            let target: string;
            if (arrow !== -1) {
              txt = optLine.slice(0, arrow).trim();
              target = optLine.slice(arrow + 2).trim();
            } else {
              txt = optLine;
              target = '';
            }
            options.push({ text: stripQuotes(txt), jump: target });
            i++;
            continue;
          }
          break;
        }
        const ins: any = { type: 'choice', options };
        if (prompt) ins.prompt = stripQuotes(prompt);
        out.push(ins);
        continue;
      }

      if (dslType === 'if') {
        // 简写形式：@if 条件 -> label  （可配 @else -> label / @endif）
        if (rest.includes('->')) {
          const arrow = rest.indexOf('->');
          const cond = rest.slice(0, arrow).trim();
          const thenTarget = rest.slice(arrow + 2).trim();
          let elseTarget: string | null = null;
          i++;
          while (i < lines.length) {
            const lt = lines[i].trim();
            if (lt.startsWith('@else')) {
              const ea = lt.indexOf('->');
              elseTarget = ea === -1 ? '' : lt.slice(ea + 2).trim();
              i++;
              continue;
            }
            if (lt.startsWith('@endif')) {
              i++;
              break;
            }
            break; // 其余行（如标签/指令）留给外层继续解析
          }
          out.push({
            type: 'if',
            cond,
            then: { jump: thenTarget },
            else: elseTarget ? { jump: elseTarget } : {},
          });
          continue;
        }
        // 内联块形式：@if 条件 ... @else ... @endif
        const cond = rest;
        const idThen = genId() + 'then';
        const idElse = genId() + 'else';
        const idEnd = genId() + 'end';
        i++;
        let res = parseBlock(
          lines,
          i,
          (s) => s.startsWith('@else') || s.startsWith('@endif'),
          meta,
          genId
        );
        i = res.i;
        const thenLines = res.out;
        let elseLines: any[] = [];
        if (i < lines.length && lines[i].trim().startsWith('@else')) {
          i++;
          res = parseBlock(lines, i, (s) => s.startsWith('@endif'), meta, genId);
          i = res.i;
          elseLines = res.out;
        }
        if (i < lines.length && lines[i].trim().startsWith('@endif')) i++;
        out.push({ type: 'if', cond, then: { jump: idThen }, else: { jump: idElse } });
        out.push({ type: 'label', name: idThen, autoin: true });
        for (const l of thenLines) out.push(l);
        out.push({ type: 'jump', label: idEnd });
        out.push({ type: 'label', name: idElse, autoin: true });
        for (const l of elseLines) out.push(l);
        out.push({ type: 'label', name: idEnd, autoin: true });
        continue;
      }

      // 普通命令
      const toks = tokenize(rest);
      out.push(buildInstruction(dslType, toks));
      i++;
      continue;
    }
    // 无法识别的行：跳过
    i++;
  }
  return { out, i };
}

// ---------------------------------------------------------------------------
// 入口
// ---------------------------------------------------------------------------

/**
 * 解析 DSL 文本，返回 { meta, instructions }。
 */
export function parseVsc(text: string): { meta: Record<string, any>; instructions: any[] } {
  const meta: Record<string, any> = {};
  let uid = 0;
  const lines = text.split(/\r?\n/);
  const genId = () => '__if_' + uid++ + '_';
  const { out } = parseBlock(lines, 0, null, meta, genId);
  return { meta, instructions: out };
}
