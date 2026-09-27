// @valita/valita-lsp：多语言语言服务器（.vsc / js / ts / html / css / lua / markdown）。
// 同一实现三种客户端接入：
//  1) Web 编辑器 —— 后端起 WS 端点（动态端口），前端 lspClient.ts 连接；
//  2) VSCode 插件 —— spawn `node lspServer.js --stdio`；
//  3) IDEA 插件 —— 同上 stdio（LSP4IJ）。
import { WebSocketServer } from 'ws';
import { createConnection, TextDocuments } from 'vscode-languageserver/node';
import { TextDocument } from 'vscode-languageserver-textdocument';
import { AbstractMessageReader, AbstractMessageWriter } from 'vscode-jsonrpc/node';
import type { DataCallback, MessageReader, MessageWriter, Message, Disposable } from 'vscode-jsonrpc/node';
import type { Connection } from 'vscode-languageserver';
import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as ts from 'typescript';
import { VSC_COMMANDS } from './commands';
import { analyzeVsc, findLabels } from './vscParser';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE = path.join(__dirname, '..', 'workspace');

// —— 诊断 / 编辑的通用形状 ——
interface Pos {
  line: number;
  character: number;
}
interface Diag {
  severity: number;
  message: string;
  range: { start: Pos; end: Pos };
}
interface TextEdit {
  range: { start: Pos; end: Pos };
  text: string;
}

// 用 ws 适配 LSP 的 MessageReader/Writer（ws 收发 JSON 字符串，不经 Content-Length 分帧）。
class WsReader extends AbstractMessageReader implements MessageReader {
  private cb: DataCallback | null = null;
  constructor(private socket: import('ws').WebSocket) {
    super();
    socket.on('message', (data: Buffer | ArrayBuffer) => {
      try {
        const text = typeof data === 'string' ? data : data.toString('utf-8');
        this.cb?.(JSON.parse(text) as Message);
      } catch (e) {
        this.fireError(e as Error);
      }
    });
    socket.on('error', (e: Error) => this.fireError(e));
    socket.on('close', () => this.fireClose());
  }
  listen(cb: DataCallback): Disposable {
    this.cb = cb;
    return { dispose: () => (this.cb = null) };
  }
  dispose() {
    this.cb = null;
  }
}

class WsWriter extends AbstractMessageWriter implements MessageWriter {
  constructor(private socket: import('ws').WebSocket) {
    super();
  }
  write(msg: Message): Promise<void> {
    this.socket.send(JSON.stringify(msg));
    return Promise.resolve();
  }
  end(): void {
    /* ws 由外层管理 */
  }
  dispose() {
    /* ws 由外层管理 */
  }
}

const KNOWN = new Map(VSC_COMMANDS.map((c) => [c.name.replace(':', ''), c]));

/** 当前连接所属工程（编辑器同一时刻只打开一个工程，故按连接级别传递） */
let connectionProject = '';

/** 语言 id（按 uri 记忆，didChange 不带 languageId） */
const langOf = new Map<string, string>();

// —— TypeScript / JavaScript 语言服务（真实语义诊断 + 补全 + 悬停 + 格式化）——
const tsFiles = new Map<string, string>();
const tsHost: ts.LanguageServiceHost = {
  getScriptFileNames: () => Array.from(tsFiles.keys()),
  getScriptVersion: () => '1',
  getScriptSnapshot: (fn) => {
    if (tsFiles.has(fn)) return ts.ScriptSnapshot.fromString(tsFiles.get(fn)!);
    const c = ts.sys.readFile(fn);
    return c ? ts.ScriptSnapshot.fromString(c) : undefined;
  },
  getCurrentDirectory: () => process.cwd(),
  getCompilationSettings: () => ({
    allowJs: true,
    target: ts.ScriptTarget.ESNext,
    moduleResolution: ts.ModuleResolutionKind.NodeJs,
    allowNonTsExtensions: true,
    noLib: false,
    lib: ['lib.es2020.d.ts', 'lib.dom.d.ts'],
    types: [],
  }),
  getDefaultLibFileName: (o) => ts.getDefaultLibFilePath(o),
  fileExists: (fn) => tsFiles.has(fn) || ts.sys.fileExists(fn),
  readFile: (fn) => (tsFiles.has(fn) ? tsFiles.get(fn)! : ts.sys.readFile(fn)),
  readDirectory: ts.sys.readDirectory,
  directoryExists: ts.sys.directoryExists,
  getDirectories: ts.sys.getDirectories,
  realpath: ts.sys.realpath,
};
const tsSvc = ts.createLanguageService(tsHost, ts.createDocumentRegistry());

const TS_KIND: Record<string, number> = {
  function: 3,
  method: 2,
  constructor: 4,
  field: 5,
  variable: 6,
  class: 7,
  interface: 8,
  module: 9,
  property: 10,
  let: 6,
  const: 6,
  var: 6,
  parameter: 6,
  enum: 13,
  enumMember: 20,
  keyword: 14,
  type: 22,
  'type parameter': 22,
  string: 15,
};

/** 文本偏移 → 行列（TS 的 SourceFile 没暴露反向 API，自实现更稳） */
function offsetAt(text: string, line: number, character: number): number {
  const lines = text.split('\n');
  let o = 0;
  for (let i = 0; i < line && i < lines.length; i++) o += lines[i].length + 1;
  return o + character;
}
/** 偏移 → 行列 */
function posAt(text: string, offset: number): Pos {
  let line = 0;
  let col = 0;
  for (let i = 0; i < offset && i < text.length; i++) {
    if (text[i] === '\n') {
      line++;
      col = 0;
    } else col++;
  }
  return { line, character: col };
}

function tsDiagnostics(uri: string, text: string): Diag[] {
  tsFiles.set(uri, text);
  const sf = tsSvc.getProgram()?.getSourceFile(uri);
  const list = [...tsSvc.getSyntacticDiagnostics(uri), ...tsSvc.getSemanticDiagnostics(uri)];
  const out: Diag[] = [];
  for (const d of list) {
    if (d.start == null) continue;
    const a = sf ? ts.getLineAndCharacterOfPosition(sf, d.start) : { line: 0, character: 0 };
    const b = sf ? ts.getLineAndCharacterOfPosition(sf, d.start + (d.length ?? 0)) : { line: 0, character: 0 };
    out.push({
      severity: d.category === ts.DiagnosticCategory.Error ? 1 : 2,
      message: ts.flattenDiagnosticMessageText(d.messageText, '\n'),
      range: { start: a, end: b },
    });
  }
  return out;
}

function tsCompletion(uri: string, text: string, position: Pos): any[] {
  tsFiles.set(uri, text);
  const sf = tsSvc.getProgram()?.getSourceFile(uri);
  if (!sf) return [];
  const c = tsSvc.getCompletionsAtPosition(uri, offsetAt(text, position.line, position.character), {});
  if (!c) return [];
  return c.entries.map((e) => ({
    label: e.name,
    kind: TS_KIND[e.kind] ?? 15,
    detail: e.kind,
    sortText: e.sortText,
    insertText: e.insertText,
  }));
}

function tsHover(uri: string, text: string, position: Pos): any {
  tsFiles.set(uri, text);
  const sf = tsSvc.getProgram()?.getSourceFile(uri);
  if (!sf) return null;
  const info = tsSvc.getQuickInfoAtPosition(uri, offsetAt(text, position.line, position.character));
  if (!info) return null;
  const doc = ts.displayPartsToString(info.displayParts);
  return { contents: { kind: 'markdown', value: '```typescript\n' + doc + '\n```' } };
}

const HTML_VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'param', 'source', 'track', 'wbr']);
function htmlDiagnostics(text: string): Diag[] {
  const out: Diag[] = [];
  const re = /<(\/?)([a-zA-Z][a-zA-Z0-9-]*)\b[^>]*?(\/?)>/g;
  const stack: { name: string; pos: Pos }[] = [];
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const full = m[0];
    const closing = m[1] === '/';
    const name = m[2].toLowerCase();
    const selfClose = m[3] === '/';
    const start = m.index;
    const end = start + full.length;
    const posS = posAt(text, start);
    const posE = posAt(text, end);
    if (selfClose || HTML_VOID.has(name)) continue;
    if (!closing) stack.push({ name, pos: posS });
    else {
      const top = stack.pop();
      if (!top || top.name !== name)
        out.push({ severity: 2, message: `标签不匹配：期望 </${top ? top.name : ''}> 但遇到 </${name}>`, range: { start: posS, end: posE } });
    }
  }
  while (stack.length) {
    const t = stack.pop()!;
    out.push({ severity: 2, message: `未闭合标签 <${t.name}>`, range: { start: t.pos, end: t.pos } });
  }
  return out;
}

function cssDiagnostics(text: string): Diag[] {
  const out: Diag[] = [];
  let depth = 0;
  let line = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\n') line++;
    else if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth < 0) {
        out.push({ severity: 2, message: '多余的 }', range: { start: { line, character: 0 }, end: { line, character: 1 } } });
        depth = 0;
      }
    }
  }
  if (depth > 0) out.push({ severity: 2, message: `缺少 ${depth} 个 }`, range: { start: { line: 0, character: 0 }, end: { line: 0, character: 1 } } });
  return out;
}

const LUA_PAIR: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
function luaDiagnostics(text: string): Diag[] {
  const out: Diag[] = [];
  const open: { ch: string; line: number; col: number }[] = [];
  let line = 0;
  let col = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\n') {
      line++;
      col = 0;
    } else col++;
    if (ch === '(' || ch === '[' || ch === '{') open.push({ ch, line, col });
    else if (ch === ')' || ch === ']' || ch === '}') {
      const top = open.pop();
      if (!top || top.ch !== LUA_PAIR[ch])
        out.push({ severity: 2, message: `括号不匹配 ${ch}`, range: { start: { line, character: col - 1 }, end: { line, character: col } } });
    }
  }
  while (open.length) {
    const t = open.pop()!;
    out.push({ severity: 2, message: `未闭合 ${t.ch}`, range: { start: { line: t.line, character: t.col - 1 }, end: { line: t.line, character: t.col } } });
  }
  return out;
}

// —— 各语言通用补全词表（轻量，不依赖重型第三方服务）——
const KW: Record<string, string[]> = {
  html: ['html', 'head', 'body', 'div', 'span', 'p', 'a', 'img', 'script', 'style', 'link', 'meta', 'button', 'ul', 'ol', 'li', 'table', 'tr', 'td', 'section', 'header', 'footer', 'nav', 'main'],
  css: ['color', 'background', 'font-size', 'margin', 'padding', 'display', 'position', 'width', 'height', 'border', 'flex', 'grid', 'text-align', 'opacity', 'transition'],
  lua: ['function', 'end', 'if', 'then', 'else', 'elseif', 'for', 'while', 'do', 'local', 'return', 'and', 'or', 'not', 'nil', 'true', 'false', 'table', 'string', 'print'],
};

function wholeDocEdit(text: string, newText: string): TextEdit[] {
  const lines = text.split('\n');
  return [{ range: { start: { line: 0, character: 0 }, end: { line: lines.length - 1, character: lines[lines.length - 1].length } }, text: newText }];
}

function formatCss(text: string): string {
  let depth = 0;
  let out = '';
  let lineStart = true;
  const indent = () => '  '.repeat(depth);
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '}') {
      depth = Math.max(0, depth - 1);
      out = out.replace(/\s+$/, '\n' + indent()) + '}\n';
      lineStart = true;
    } else if (c === '{') {
      out += (lineStart ? '' : ' ') + '{\n';
      depth++;
      lineStart = true;
    } else if (c === ';') {
      out += ';\n';
      lineStart = true;
    } else {
      if (lineStart && c !== ' ' && c !== '\n' && c !== '\t') {
        out += indent();
        lineStart = false;
      }
      out += c;
    }
  }
  return out.trim() + '\n';
}

function formatHtml(text: string): string {
  const tokens = text.replace(/>\s*</g, '><').match(/<[^>]+>|[^<]+/g) || [];
  const block = new Set(['html', 'head', 'body', 'div', 'section', 'article', 'ul', 'ol', 'li', 'table', 'tr', 'td', 'th', 'header', 'footer', 'nav', 'main', 'p', 'script', 'style', 'pre', 'blockquote', 'form', 'button']);
  let depth = 0;
  const out: string[] = [];
  for (const t of tokens) {
    if (t.startsWith('<')) {
      const close = t.startsWith('</');
      const self = t.endsWith('/>') || /^<(br|img|hr|input|meta|link|area|base|col|embed|source|track|wbr)\b/i.test(t);
      const name = (t.match(/^<\/?\s*([a-zA-Z0-9-]+)/) || [])[1]?.toLowerCase();
      if (close) {
        depth = Math.max(0, depth - 1);
        out.push('  '.repeat(depth) + t);
      } else {
        out.push('  '.repeat(depth) + t);
        if (!self && name && block.has(name)) depth++;
      }
    } else {
      const trimmed = t.trim();
      if (trimmed) out.push('  '.repeat(depth) + trimmed);
    }
  }
  return out.join('\n');
}

function prettyJson(text: string): string {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

function tsFormat(uri: string, text: string): TextEdit[] {
  tsFiles.set(uri, text);
  const sf = tsSvc.getProgram()?.getSourceFile(uri);
  if (!sf) return [];
  const edits = tsSvc.getFormattingEditsForDocument(uri, {
    tabSize: 2,
    indentSize: 2,
    convertTabsToSpaces: true,
    insertSpaceAfterCommaDelimiter: true,
    insertSpaceAfterSemicolonInForStatements: true,
  } as ts.FormatCodeSettings);
  return edits.map((e) => {
    const a = ts.getLineAndCharacterOfPosition(sf, e.span.start);
    const b = ts.getLineAndCharacterOfPosition(sf, e.span.start + e.span.length);
    return { range: { start: a, end: b }, text: e.newText };
  });
}

// —— 语言分发 ——
function analyzeByLang(uri: string, lang: string, text: string): Diag[] {
  switch (lang) {
    case 'vsc':
      return analyzeVsc(text).map((d) => ({
        severity: d.severity,
        message: d.message,
        range: { start: { line: Math.max(0, d.line - 1), character: d.start }, end: { line: Math.max(0, d.line - 1), character: Math.max(d.end, d.start + 1) } },
      }));
    case 'javascript':
    case 'typescript':
      return tsDiagnostics(uri, text);
    case 'html':
      return htmlDiagnostics(text);
    case 'css':
      return cssDiagnostics(text);
    case 'lua':
      return luaDiagnostics(text);
    case 'json':
    case 'markdown':
    default:
      return [];
  }
}

function completeByLang(uri: string, lang: string, text: string, position: Pos): any[] {
  if (lang === 'vsc') return vscCompletion(text, position);
  if (lang === 'javascript' || lang === 'typescript') return tsCompletion(uri, text, position);
  const list = KW[lang];
  if (list) return list.map((k) => ({ label: k, kind: 15, detail: `${lang} 关键字` }));
  return [];
}

function hoverByLang(uri: string, lang: string, text: string, position: Pos): any {
  if (lang === 'vsc') return vscHover(text, position);
  if (lang === 'javascript' || lang === 'typescript') return tsHover(uri, text, position);
  return null;
}

function formatByLang(uri: string, lang: string, text: string): TextEdit[] {
  switch (lang) {
    case 'javascript':
    case 'typescript':
      return tsFormat(uri, text);
    case 'json':
      return wholeDocEdit(text, prettyJson(text));
    case 'html':
      return wholeDocEdit(text, formatHtml(text));
    case 'css':
      return wholeDocEdit(text, formatCss(text));
    default:
      return [];
  }
}

// —— .vsc 专属逻辑（补全 / 悬停 / 定义跳转）——
function wordAt(text: string, position: { line: number; character: number }) {
  const line = text.split('\n')[position.line] ?? '';
  const left = line.slice(0, position.character).match(/[\w$]*$/)?.[0] ?? '';
  const right = line.slice(position.character).match(/^[\w$]*/)?.[0] ?? '';
  return { word: left + right, startCol: position.character - left.length, endCol: position.character + right.length, line };
}

function vscCompletion(text: string, position: Pos): any[] {
  const { line } = wordAt(text, position);
  const trimmed = line.trimStart();
  const jump = trimmed.match(/^@(goto|jump)\s+([\w$]*)$/);
  if (jump) return findLabels(text).map((l) => ({ label: l.name, kind: 6, detail: `标签（第 ${l.line} 行）`, insertText: l.name }));
  const choiceItem = trimmed.match(/^"[^"]*"\s*->\s*([\w$]*)$/);
  if (choiceItem) return findLabels(text).map((l) => ({ label: l.name, kind: 6, detail: `标签（第 ${l.line} 行）`, insertText: l.name }));
  const isLabel = trimmed.startsWith(':');
  return VSC_COMMANDS.filter((c) => (isLabel ? c.name.startsWith(':') : c.name.startsWith('@'))).map((c) => ({
    label: c.name,
    kind: 15,
    detail: c.detail,
    insertText: c.snippet,
    insertTextFormat: 2,
  }));
}

function vscHover(text: string, position: Pos): any {
  const { line } = wordAt(text, position);
  const m = line.match(/(@[\w]+|:[\w]+)/);
  const raw = m?.[1];
  const key2 = raw?.replace(':', '');
  const found = key2 ? KNOWN.get(key2) : undefined;
  if (found) return { contents: { kind: 'markdown', value: `**${found.name}**\n\n${found.detail}` } };
  const labelTok = line.trim().match(/^:([\w]+)/);
  if (labelTok) {
    const labels = findLabels(text).filter((l) => l.name === labelTok[1]);
    if (labels.length) return { contents: { kind: 'markdown', value: `**标签 :${labelTok[1]}**（第 ${labels[0].line} 行）\n\n跳转目标：\`goto\`/\`jump\`/\`->\`` } };
  }
  return null;
}

/** 扫描某工程所有 .vsc，建立 标签 → {file,line} 与 场景 → {file,line} 索引，支撑跨文件跳转 */
async function projectIndex(projectId: string) {
  const labels = new Map<string, { file: string; line: number }>();
  const scenes = new Map<string, { file: string; line: number }>();
  const base = path.join(WORKSPACE, projectId, 'scenes');
  async function walk(sub: string) {
    let entries;
    try {
      entries = await readdir(path.join(base, sub), { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const rel = sub ? `${sub}/${e.name}` : e.name;
      if (e.isDirectory()) {
        await walk(rel);
        continue;
      }
      if (!e.name.endsWith('.vsc')) continue;
      const file = `scenes/${rel}`;
      let content = '';
      try {
        content = await readFile(path.join(base, rel), 'utf-8');
      } catch {
        continue;
      }
      const fileLabels = findLabels(content);
      for (const l of fileLabels) labels.set(l.name, { file, line: l.line });
      const start = fileLabels.find((l) => l.name === 'start');
      if (!scenes.has(rel.replace(/\.vsc$/, ''))) scenes.set(rel.replace(/\.vsc$/, ''), { file, line: start ? start.line : 1 });
    }
  }
  await walk('');
  return { labels, scenes };
}

function attach(connection: Connection) {
  const documents = new TextDocuments(TextDocument);
  documents.listen(connection);

  // 工程切换时由前端通知（避免覆盖 TextDocuments 的 didOpen 处理）
  connection.onNotification('workspace/didChangeProject', (p: { project?: string }) => {
    if (p?.project) connectionProject = p.project;
  });

  connection.onInitialize((params) => {
    connectionProject = (params.initializationOptions as { project?: string } | undefined)?.project || '';
    return {
      capabilities: {
        textDocumentSync: 1,
        completionProvider: { triggerCharacters: ['@', ':', '"', '.', '<', '/'] },
        hoverProvider: true,
        definitionProvider: true,
        documentFormattingProvider: true,
      },
    };
  });

  async function validate(doc: TextDocument) {
    const lang = langOf.get(doc.uri) || doc.languageId;
    const diags = analyzeByLang(doc.uri, lang, doc.getText());
    connection.sendDiagnostics({ uri: doc.uri, diagnostics: diags });
  }

  documents.onDidOpen((e) => {
    const lang = e.document.languageId;
    langOf.set(e.document.uri, lang);
    if (lang === 'javascript' || lang === 'typescript') tsFiles.set(e.document.uri, e.document.getText());
    void validate(e.document);
  });
  documents.onDidChangeContent((e) => {
    const lang = e.document.languageId;
    langOf.set(e.document.uri, lang);
    if (lang === 'javascript' || lang === 'typescript') tsFiles.set(e.document.uri, e.document.getText());
    void validate(e.document);
  });

  connection.onCompletion((params) => {
    const doc = documents.get(params.textDocument.uri);
    if (!doc) return [];
    const lang = langOf.get(doc.uri) || doc.languageId;
    return completeByLang(doc.uri, lang, doc.getText(), params.position);
  });

  connection.onHover((params) => {
    const doc = documents.get(params.textDocument.uri);
    if (!doc) return null;
    const lang = langOf.get(doc.uri) || doc.languageId;
    return hoverByLang(doc.uri, lang, doc.getText(), params.position);
  });

  connection.onDefinition(async (params) => {
    const doc = documents.get(params.textDocument.uri);
    if (!doc) return null;
    const lang = langOf.get(doc.uri) || doc.languageId;
    if (lang !== 'vsc') return null;
    const text = doc.getText();
    const { word, line } = wordAt(text, params.position);
    const ctx = line.trimStart();
    const isTarget = /^@(goto|jump|scene)\s/.test(ctx) || /^"[^"]*"\s*->\s*[\w$]*$/.test(ctx.trim());
    if (!isTarget || !word) return null;
    const projectId = connectionProject;
    const curFile = params.textDocument.uri.replace(/^file:\/\//, '').replace(/^\/+/, '');

    const sceneRef = ctx.match(/^@scene\s+"([^"]*)"/);
    if (sceneRef) {
      const idx = await projectIndex(projectId);
      const sc = idx.scenes.get(sceneRef[1].replace(/\.vsc$/i, ''));
      if (!sc) return null;
      return { file: sc.file, line: sc.line, range: { start: { line: sc.line - 1, character: 0 }, end: { line: sc.line - 1, character: 6 } } };
    }

    const idx = await projectIndex(projectId);
    const lab = idx.labels.get(word);
    if (!lab) return null;
    const file = lab.file || curFile;
    return {
      file,
      line: lab.line,
      range: { start: { line: lab.line - 1, character: 0 }, end: { line: lab.line - 1, character: word.length + 1 } },
    };
  });

  connection.onDocumentFormatting((params) => {
    const doc = documents.get(params.textDocument.uri);
    if (!doc) return [];
    const lang = langOf.get(doc.uri) || doc.languageId;
    return formatByLang(doc.uri, lang, doc.getText());
  });

  connection.listen();
}

function attachLspConnection(socket: import('ws').WebSocket) {
  attach(createConnection(new WsReader(socket) as MessageReader, new WsWriter(socket) as MessageWriter));
}

/** 供 Vite 中间件复用：返回不监听端口的 WS 服务器，由调用方挂到 httpServer 的 /lsp 升级上 */
export function createLspServer(): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });
  wss.on('connection', (socket) => attachLspConnection(socket));
  return wss;
}

export async function startLsp(): Promise<number> {
  const envPort = process.env.VALITA_LSP_PORT ? parseInt(process.env.VALITA_LSP_PORT, 10) : 0;
  const wss = new WebSocketServer({ port: envPort, host: '127.0.0.1' });
  wss.on('connection', (socket) => attachLspConnection(socket));
  await new Promise<void>((r) => wss.on('listening', () => r()));
  const port = (wss.address() as { port: number }).port;
  console.log(`[valita-lsp] 多语言语言服务器已启动（vsc/js/ts/html/css/lua/markdown），端口 ${port}`);
  return port;
}

// stdio 模式（VSCode / IDEA 插件复用同一服务器）
if (process.argv.slice(2).includes('--stdio')) {
  attach(createConnection());
}
