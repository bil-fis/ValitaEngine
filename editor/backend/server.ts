import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { existsSync, realpathSync } from 'node:fs';
import { mkdir, readFile, writeFile, cp, stat, readdir, rm, unlink, rename } from 'node:fs/promises';
import { VSC_COMMANDS } from './commands';
import { parseVsc, analyzeVsc, findLabels } from './vscParser';
import { buildZip } from './zip';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE = path.join(__dirname, '..', 'workspace');
const REGISTRY = path.join(WORKSPACE, '.projects.json');
const ENGINE_TPL = path.join(__dirname, 'engine');
const ENGINE_CACHE = path.join(WORKSPACE, '.engine-cache');
const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const REPO_ROOT = path.join(__dirname, '..', '..');
// 发布态（electron/独立包）下用于托管编辑器前端的目录；未设置时回退到 editor/dist
const EDITOR_DIST = path.join(__dirname, '..', 'dist');

interface ProjectMeta {
  id: string;
  name: string;
  title: string;
  author: string;
  version: string;
  theme: string;
  engine: Record<string, unknown>;
  thumbnailMode: 'auto' | 'upload' | 'cover' | 'none';
  /** 外部工程：用户在本机任意位置选择的绝对目录（放弃内置 workspace） */
  dir?: string;
  /** 空白工程：不写入示例剧本，仅最小骨架 */
  blank?: boolean;
  /** 引擎版本：'builtin' 表示用编辑器内置引擎；否则为 GitHub 的 tag 名或 commit sha */
  engineVersion?: string;
  /** 游戏 Logo 路径（相对工程根，如 resources/logo.png）；为空则用引擎内置 logo */
  logo?: string;
  /** 打包配置（Electron 等）：type / icon / out / platforms，以及用户可扩展的 electron 配置 */
  bundle?: Record<string, unknown>;
}

const MIME: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.vsc': 'text/plain; charset=utf-8',
  '.lua': 'text/plain; charset=utf-8',
  '.wasm': 'application/wasm',
  '.map': 'application/json',
};

// 上传资源的魔数校验（扩展名之外再查内容签名，防止伪装扩展名上传可执行内容）
function checkMagic(ext: string, buf: Buffer): boolean {
  const head = (s: string) => buf.subarray(0, s.length).toString('latin1') === s;
  const hex = (h: string) => {
    const b = Buffer.from(h, 'hex');
    return buf.subarray(0, b.length).equals(b);
  };
  switch (ext) {
    case '.png': return hex('89504e47');
    case '.jpg':
    case '.jpeg': return hex('ffd8ff');
    case '.webp': return head('RIFF') && buf.subarray(8, 12).toString('latin1') === 'WEBP';
    case '.svg': return head('<svg') || head('<?xml');
    case '.gif': return head('GIF8');
    case '.mp3': return hex('494433') || hex('fffb') || hex('fff3') || hex('fffa') || hex('ffa3');
    case '.ogg': return hex('4f676753');
    case '.wav': return head('RIFF') && buf.subarray(8, 12).toString('latin1') === 'WAVE';
    case '.mp4': return buf.length > 12 && buf.subarray(4, 8).toString('latin1') === 'ftyp';
    case '.webm': return hex('1a45dfa3');
    case '.lua':
    case '.vsc':
    case '.json':
    case '.js':
    case '.css':
    case '.html': return true; // 文本类不查魔数
    default: return true;
  }
}

const SAMPLE_SCENE = (m: ProjectMeta) => `# ${m.title}
@meta title="${m.title}" author="${m.author}"

:start
@bg "bg/room.jpg" time=1000
@playBgm "audio/theme.ogg" loop=true
@narrator "清晨的光线透过窗帘，照在书桌上。"
@say "主角" "今天也要加油啊。"
@choice
  "和她打招呼" -> greet
  "默默看书" -> read

:greet
@say "主角" "啊，早上好！"
@setValue affection = 5
@goto secret

:read
@narrator "你继续沉浸在书里。"
@goto secret

:secret
@narrator "你与她的心更近了一步。"
@click
`;

const SAMPLE_USERSCRIPT = `// 用户脚本 main.js
window.ve = window.ve || {};
`;

function rid() {
  return 'p_' + Math.random().toString(36).slice(2, 9);
}

async function readRegistry(): Promise<ProjectMeta[]> {
  try {
    return JSON.parse(await readFile(REGISTRY, 'utf-8')) as ProjectMeta[];
  } catch {
    // 损坏时回退到上一版备份，避免直接丢失全部工程列表
    try {
      return JSON.parse(await readFile(REGISTRY + '.bak', 'utf-8')) as ProjectMeta[];
    } catch {
      return [];
    }
  }
}

// 进程内写锁：多窗口/并发写注册表时串行化，避免读-改-写竞争导致损坏
let _registryLock: Promise<void> = Promise.resolve();
async function writeRegistry(list: ProjectMeta[]) {
  const next = _registryLock.then(async () => {
    if (existsSync(REGISTRY)) {
      try { await rename(REGISTRY, REGISTRY + '.bak'); } catch { /* 忽略 */ }
    }
    const tmp = REGISTRY + '.tmp';
    await writeFile(tmp, JSON.stringify(list, null, 2));
    await rename(tmp, REGISTRY); // 原子替换
  });
  _registryLock = next.catch(() => undefined);
  return next;
}

async function writeEngineConfig(dir: string, m: ProjectMeta) {
  const cfg = {
    app: { name: m.name, title: m.title, theme: m.theme, logo: m.logo },
    resource: { imagePrefix: 'resources', audioPrefix: 'resources/audio', videoPrefix: 'resources/video' },
    author: m.author,
    version: m.version,
    engine: m.engine,
    addons: [],
    // 打包节：默认 electron；图标优先用游戏 logo，可被 .vep 的 bundle 覆盖
    bundle: (m.bundle as Record<string, unknown>) || { type: 'electron', icon: m.logo || './icon.png', out: '' },
  };
  await writeFile(path.join(dir, 'engine.config.json'), JSON.stringify(cfg, null, 2));
}

function builtinSha(): string {
  try {
    return spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: path.join(__dirname, '..', '..'), encoding: 'utf-8' }).stdout.trim();
  } catch {
    return '';
  }
}

/** 把内置引擎物化到全局缓存（按 sha 去重），再复制到目标目录，避免每个工程重复复制且保证版本一致 */
async function copyEngineInto(targetDir: string) {
  const ver = builtinSha() || 'builtin';
  const cacheDir = path.join(ENGINE_CACHE, ver);
  if (!existsSync(cacheDir)) await cp(ENGINE_TPL, cacheDir, { recursive: true });
  await cp(cacheDir, targetDir, { recursive: true, force: true });
}

/** 写入 engine.lock：固定当前工程锁定的引擎版本，支撑后续版本切换与一致性校验 */
async function writeEngineLock(dir: string, m: ProjectMeta) {
  const lock = {
    engineVersion: m.engineVersion || 'builtin',
    sha: builtinSha() || 'builtin',
    resolvedAt: new Date().toISOString(),
    source: 'builtin',
  };
  await writeFile(path.join(dir, 'engine.lock'), JSON.stringify(lock, null, 2));
}

/** 找到入口场景（优先 main.vsc，其次含 :start/:main 标签的 .vsc） */
async function findEntryScene(dir: string): Promise<string | null> {
  const sc = path.join(dir, 'scenes');
  if (!existsSync(sc)) return null;
  const vsc = (await readdir(sc)).filter((e) => e.endsWith('.vsc')).sort();
  if (vsc.includes('main.vsc')) return 'main.vsc';
  for (const f of vsc) {
    const txt = await readFile(path.join(sc, f), 'utf-8').catch(() => '');
    if (/^\s*:(start|main)\b/m.test(txt)) return f;
  }
  return vsc[0] || null;
}

/**
 * 生成胶水代码 userscripts/main.js：把入口场景编译产物接入引擎并启动游戏。
 * 用户已自行接线（含 LoadVsc / startGame）时跳过，避免覆盖自定义逻辑。
 */
async function generateGlue(dir: string) {
  const us = path.join(dir, 'userscripts');
  await mkdir(us, { recursive: true });
  const mainJs = path.join(us, 'main.js');
  const existing = existsSync(mainJs) ? await readFile(mainJs, 'utf-8') : '';
  if (/LoadVsc|startGame\(/.test(existing)) return; // 用户已自行接线
  const entry = (await findEntryScene(dir)) || 'main.vsc';
  const code = `// 自动生成的胶水代码：导入入口场景并启动游戏（可手动修改）
import script from '../scenes/${entry}';
if (typeof LoadVsc === 'function') LoadVsc('game', script);
if (typeof startGame === 'function') startGame();
`;
  await writeFile(mainJs, code);
}

/** 派生引擎打包器（bundler/pack.js），返回 stdout/stderr 合并日志 */
function runPack(projectDir: string, outDir: string): Promise<{ log: string[] }> {
  return new Promise((resolve, reject) => {
    const packPath = path.join(REPO_ROOT, 'bundler', 'pack.js');
    const args = [packPath, '--project', projectDir, '--out', outDir];
    // 发布态（应用内不含引擎源码 src/engine）时，走预构建引擎副本 engine-dist 离线打包
    const hasEngineSrc = existsSync(path.join(REPO_ROOT, 'src', 'engine'));
    if (!hasEngineSrc) {
      const engineDist = path.join(REPO_ROOT, 'backend', 'engine-dist');
      if (existsSync(engineDist)) args.push('--engine-dist', engineDist);
    }
    const child = spawn(process.execPath, args, {
      cwd: REPO_ROOT,
      env: { ...process.env },
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    const log: string[] = [];
    const onData = (b: Buffer) => log.push(b.toString());
    child.stdout?.on('data', onData);
    child.stderr?.on('data', onData);
    child.on('error', (e) => reject({ message: (e as Error).message, log }));
    child.on('close', (code) => {
      if (code === 0) resolve({ log });
      else reject({ message: `pack.js 退出码 ${code}`, log });
    });
  });
}

async function ensureWorkspace(m: ProjectMeta) {
  const dir = m.dir || path.join(WORKSPACE, m.id);
  // 幂等：目录/引擎/配置每次都对齐元信息；用户文件仅在缺失时生成，避免覆盖
  await mkdir(dir, { recursive: true });
  await mkdir(path.join(dir, 'engine'), { recursive: true });
  try {
    await copyEngineInto(path.join(dir, 'engine'));
  } catch (e) {
    // Windows 下引擎文件可能被预览进程占用，跳过复制不影响启动
    console.warn('[valita-backend] 引擎运行时复制跳过（文件被占用）:', (e as Error).message);
  }
  await writeEngineLock(dir, m);
  await writeEngineConfig(dir, m);
  const vep = {
    app: { name: m.name, title: m.title, theme: m.theme, logo: m.logo },
    author: m.author,
    version: m.version,
    thumbnail: m.thumbnailMode,
    engine: m.engine,
    engineVersion: m.engineVersion,
    schemaVersion: 1,
    id: m.id,
  };
  if (!existsSync(path.join(dir, '.vep'))) {
    await writeFile(path.join(dir, '.vep'), JSON.stringify(vep, null, 2));
  }
  for (const sub of ['scenes', 'userscripts', 'ui', `theme/${m.theme}`, 'plugins', 'addons', 'resources/bg', 'resources/audio', 'resources/video']) {
    await mkdir(path.join(dir, sub), { recursive: true });
  }
  // 工程 .gitignore 模板：engine.config.json / dist / 临时文件无需提交，避免误提交生成物
  const gi = path.join(dir, '.gitignore');
  if (!existsSync(gi)) {
    await writeFile(gi, ['# Valita 工程（由引擎生成，无需提交）', 'engine.config.json', 'dist/', '.stage_*', ''].join('\n'));
  }
  if (!existsSync(path.join(dir, 'scenes', 'main.vsc')))
    await writeFile(
      path.join(dir, 'scenes', 'main.vsc'),
      m.blank
        ? `# ${m.title}\n@meta title="${m.title}" author="${m.author}"\n\n:start\n@narrator "开始你的故事。"\n@click\n`
        : SAMPLE_SCENE(m),
    );
  if (!existsSync(path.join(dir, 'userscripts', 'main.js'))) await writeFile(path.join(dir, 'userscripts', 'main.js'), SAMPLE_USERSCRIPT);
}

async function seedIfEmpty() {
  await mkdir(WORKSPACE, { recursive: true });
  const list = await readRegistry();
  if (list.length > 0) {
    for (const m of list) await ensureWorkspace(m);
    return;
  }
  const demos: ProjectMeta[] = [
    { id: 'p_seed1', name: '心之彼端', title: '心之彼端', author: '林晚晚ss', version: '0.1.0', theme: 'default', engine: { textSpeed: 30, autoMode: true, saveSlot: 10 }, thumbnailMode: 'auto' },
    { id: 'p_seed2', name: '星海航线', title: '星海航线', author: '夜航', version: '0.2.0', theme: 'default', engine: { textSpeed: 24, autoMode: false, saveSlot: 8 }, thumbnailMode: 'auto' },
  ];
  for (const m of demos) await ensureWorkspace(m);
  await writeRegistry(demos);
}

// —— 构建日志（输出面板用） ——
const BUILD_LOG = new Map<string, string[]>();

function logBuild(id: string, line: string) {
  const lines = BUILD_LOG.get(id) ?? [];
  lines.push(`[${new Date().toLocaleTimeString('zh-CN', { hour12: false })}] ${line}`);
  BUILD_LOG.set(id, lines.slice(-300));
}

async function projectDir(id: string): Promise<string | null> {
  const list = await readRegistry();
  const m = list.find((x) => x.id === id);
  if (!m) return null;
  return m.dir || safeJoin(WORKSPACE, id);
}

/** 工程内 scenes/ 下的 .vsc 相对路径列表（如 main.vsc / ch1/open.vsc） */
async function sceneFiles(dir: string): Promise<string[]> {
  const out: string[] = [];
  async function walk(sub: string) {
    let entries;
    try {
      entries = await readdir(path.join(dir, 'scenes', sub), { withFileTypes: true });
    } catch {
      return;
    }
    for (const e of entries) {
      const rel = sub ? `${sub}/${e.name}` : e.name;
      if (e.isDirectory()) await walk(rel);
      else if (e.name.endsWith('.vsc')) out.push(rel);
    }
  }
  await walk('');
  return out;
}

// —— Git 工作区状态（类 VSCode：M 修改 / U 未跟踪 / A 新增 / D 删除 / R 重命名 / C 复制 / I 忽略）——
type GitCode = 'M' | 'U' | 'A' | 'D' | 'R' | 'C' | 'I';

function mapGitXY(xy: string): GitCode {
  const x = xy[0];
  switch (x) {
    case '?':
      return 'U';
    case 'A':
      return 'A';
    case 'M':
      return 'M';
    case 'D':
      return 'D';
    case 'R':
      return 'R';
    case 'C':
      return 'C';
    case '!':
      return 'I';
    default: {
      // X 为空格表示仅暂存区变化，取 Y
      const y = xy[1];
      if (y === 'M') return 'M';
      if (y === 'D') return 'D';
      if (y === 'A') return 'A';
      return '';
    }
  }
}

/** 在工程根目录执行 git status，返回分支、领先/落后数与 相对路径→状态 映射 */
function gitStatus(dir: string): { branch: string; ahead: number; behind: number; map: Map<string, GitCode> } {
  try {
    const r = spawnSync('git', ['status', '--porcelain=v1', '-b', '--untracked-files=normal'], {
      cwd: dir,
      encoding: 'utf-8',
      maxBuffer: 8 * 1024 * 1024,
    });
    if (r.status !== 0 || !r.stdout) return { branch: '', ahead: 0, behind: 0, map: new Map() };
    const map = new Map<string, GitCode>();
    let branch = '';
    let ahead = 0;
    let behind = 0;
    for (const ln of r.stdout.split('\n')) {
      if (!ln) continue;
      if (ln.startsWith('## ')) {
        const rest = ln.slice(3);
        branch = rest.split(/\.{3}/)[0].trim();
        const ah = rest.match(/ahead (\d+)/);
        const bh = rest.match(/behind (\d+)/);
        ahead = ah ? parseInt(ah[1], 10) : 0;
        behind = bh ? parseInt(bh[1], 10) : 0;
        continue;
      }
      const xy = ln.slice(0, 2);
      let p = ln.slice(3);
      if (xy[0] === 'R' && p.includes(' -> ')) p = p.split(' -> ')[1]; // 重命名取新路径
      const code = mapGitXY(xy);
      if (code) map.set(p, code);
    }
    return { branch, ahead, behind, map };
  } catch {
    return { branch: '', ahead: 0, behind: 0, map: new Map() };
  }
}

// —— 文件树 ——
async function buildTree(dir: string, rel = '', git?: Map<string, GitCode>): Promise<any[]> {
  const entries = await readdir(dir, { withFileTypes: true });
  const out: any[] = [];
  for (const e of entries) {
    if (e.name === '.projects.json' || e.name === 'node_modules' || e.name === '.git') continue;
    const childRel = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) {
      out.push({ name: e.name, path: childRel, type: 'dir', git: git?.get(childRel), children: await buildTree(path.join(dir, e.name), childRel, git) });
    } else {
      out.push({ name: e.name, path: childRel, type: 'file', git: git?.get(childRel) });
    }
  }
  return out;
}

// —— 工具 ——
function json(res: http.ServerResponse, body: unknown, status = 200) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(body));
}

// 根真实路径缓存（解析符号链接，避免越权）
const _rootReal = new Map<string, string>();
function rootReal(root: string): string {
  let r = _rootReal.get(root);
  if (!r) {
    try { r = realpathSync(root); } catch { r = root; }
    _rootReal.set(root, r);
  }
  return r;
}
function safeJoin(root: string, rel: string): string | null {
  const full = path.resolve(root, rel);
  // 解析符号链接后的真实路径；不存在时退回词法路径（词法路径已无法逃出 root）
  let real: string;
  try { real = realpathSync(full); } catch { real = full; }
  const base = rootReal(root);
  // Windows 大小写/分隔符、UNC 归一化后再比较
  const norm = (p: string) => (process.platform === 'win32' ? p.replace(/\\/g, '/').toLowerCase() : p);
  const nReal = norm(real);
  const nBase = norm(base);
  if (nReal === nBase || nReal.startsWith(nBase + '/')) return full;
  return null;
}

function readBody(req: http.IncomingMessage): Promise<string> {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (c) => (data += c));
    req.on('end', () => resolve(data));
  });
}

/** 递归删除 */
async function removeDir(target: string) {
  const st = await stat(target).catch(() => null);
  if (!st) return;
  if (st.isDirectory()) {
    for (const e of await readdir(target, { withFileTypes: true })) await removeDir(path.join(target, e.name));
    await rm(target, { recursive: true, force: true }).catch(() => undefined);
    return;
  }
  await unlink(target).catch(() => undefined);
}

/** 跨平台枚举本机磁盘（Windows 盘符 / Unix 根与家目录），供文件夹选择器侧栏使用 */
async function getDrives(): Promise<{ name: string; path: string }[]> {
  if (process.platform === 'win32') {
    const out: { name: string; path: string }[] = [];
    for (const l of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
      const root = `${l}:\\`;
      try {
        await stat(root);
        out.push({ name: `(${l}:) 本地磁盘`, path: root });
      } catch {
        /* 该盘不存在 */
      }
    }
    return out;
  }
  const roots = ['/'];
  if (process.platform === 'darwin') roots.push('/Volumes', os.homedir());
  else roots.push(os.homedir());
  return roots.map((r) => ({ name: r, path: r }));
}

/** 是否为磁盘根（无父目录） */
function isDriveRoot(p: string): boolean {
  return path.dirname(p) === p;
}

/** 列出目录下的子目录（文件夹选择器主体） */
async function listDirs(p: string): Promise<{ path: string; parent: string | null; drives: { name: string; path: string }[]; dirs: { name: string; path: string }[] }> {
  if (!p) {
    return { path: '', parent: null, drives: await getDrives(), dirs: [] };
  }
  const full = path.resolve(p);
  let entries;
  try {
    entries = await readdir(full, { withFileTypes: true });
  } catch {
    return { path: full, parent: null, drives: [], dirs: [] };
  }
  const dirs = entries
    .filter((e) => e.isDirectory())
    .map((e) => ({ name: e.name, path: path.join(full, e.name) }))
    .sort((a, b) => a.name.localeCompare(b.name));
  return { path: full, parent: isDriveRoot(full) ? null : path.dirname(full), drives: [], dirs };
}

// —— 渲染预览服务：轻量 Markdown → HTML（不依赖第三方库）——
function escapeHtml(s: string): string {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function inlineMd(s: string): string {
  let t = escapeHtml(s);
  t = t.replace(/`([^`]+)`/g, (_, c) => `<code>${c}</code>`);
  t = t.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/(^|[^*])\*([^*\n]+?)\*(?!\*)/g, '$1<em>$2</em>');
  t = t.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_, a, h) => `<a href="${h}" target="_blank" rel="noreferrer">${a}</a>`);
  return t;
}
function renderMarkdown(md: string): string {
  const lines = md.replace(/\r\n/g, '\n').split('\n');
  const out: string[] = [];
  let i = 0;
  let inCode = false;
  let codeBuf: string[] = [];
  const BLOCK = /^(#{1,6}\s|>\s?|\s*([-*+])\s+|\s*\d+\.\s+|```|(---|\*\*\*|___)\s*$)/;
  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith('```')) {
      if (inCode) {
        out.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
        codeBuf = [];
        inCode = false;
      } else inCode = true;
      i++;
      continue;
    }
    if (inCode) {
      codeBuf.push(line);
      i++;
      continue;
    }
    if (/^#{1,6}\s/.test(line)) {
      const lv = line.match(/^#+/)![0].length;
      out.push(`<h${lv}>${inlineMd(line.replace(/^#+\s/, ''))}</h${lv}>`);
      i++;
      continue;
    }
    if (/^\s*([-*+])\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*([-*+])\s+/.test(lines[i])) {
        items.push(`<li>${inlineMd(lines[i].replace(/^\s*([-*+])\s+/, ''))}</li>`);
        i++;
      }
      out.push(`<ul>${items.join('')}</ul>`);
      continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+\.\s+/.test(lines[i])) {
        items.push(`<li>${inlineMd(lines[i].replace(/^\s*\d+\.\s+/, ''))}</li>`);
        i++;
      }
      out.push(`<ol>${items.join('')}</ol>`);
      continue;
    }
    if (/^>\s?/.test(line)) {
      out.push(`<blockquote>${inlineMd(line.replace(/^>\s?/, ''))}</blockquote>`);
      i++;
      continue;
    }
    if (/^(---|\*\*\*|___)\s*$/.test(line)) {
      out.push('<hr/>');
      i++;
      continue;
    }
    if (line.trim() === '') {
      i++;
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() !== '' && !BLOCK.test(lines[i])) {
      para.push(inlineMd(lines[i]));
      i++;
    }
    out.push(`<p>${para.join('<br/>')}</p>`);
  }
  if (inCode && codeBuf.length) out.push(`<pre><code>${escapeHtml(codeBuf.join('\n'))}</code></pre>`);
  return `<!doctype html><html><head><meta charset="utf-8"><style>body{font-family:system-ui,sans-serif;max-width:760px;margin:24px auto;padding:0 16px;line-height:1.6}code{background:#f3f3f3;padding:1px 4px;border-radius:4px}pre{background:#f6f8fa;padding:12px;border-radius:8px;overflow:auto}blockquote{border-left:3px solid #ccc;margin:0;padding-left:12px;color:#555}</style></head><body>${out.join('\n')}</body></html>`;
}

// —— 引擎版本：内置 + GitHub tags/commits（tag 置前，带缓存）——
const GH_REPO = 'bil-fis/ValitaEngine';
interface EngineVersion {
  ref: string;
  sha: string;
  label: string;
  kind: 'tag' | 'commit' | 'builtin';
  date?: string;
  message?: string;
}
let _evCache: { at: number; data: { builtin: EngineVersion; versions: EngineVersion[] } } | null = null;

async function ghFetch(url: string): Promise<any> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 8000);
  try {
    const r = await fetch(url, {
      headers: { 'User-Agent': 'valita-editor', Accept: 'application/vnd.github+json' },
      signal: ctrl.signal,
    });
    if (!r.ok) throw new Error('GitHub ' + r.status);
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

async function getEngineVersions(): Promise<{ builtin: EngineVersion; versions: EngineVersion[] }> {
  const repoRoot = path.join(__dirname, '..', '..');
  let builtinSha = '';
  try {
    builtinSha = spawnSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: repoRoot, encoding: 'utf-8' }).stdout.trim();
  } catch {
    /* 无 git 环境时忽略 */
  }
  const builtin: EngineVersion = {
    ref: 'builtin',
    sha: builtinSha,
    label: builtinSha ? `内置（当前 ${builtinSha}）` : '内置（当前）',
    kind: 'builtin',
  };

  const now = Date.now();
  if (_evCache && now - _evCache.at < 5 * 60 * 1000) return _evCache.data;

  try {
    const [tags, commits] = await Promise.all([
      ghFetch(`https://api.github.com/repos/${GH_REPO}/tags?per_page=100`),
      ghFetch(`https://api.github.com/repos/${GH_REPO}/commits?per_page=100`),
    ]);
    const bySha = new Map<string, { date?: string; message?: string }>();
    for (const c of commits as any[]) {
      bySha.set(c.sha, {
        date: c.commit?.author?.date || c.commit?.committer?.date,
        message: (c.commit?.message || '').split('\n')[0],
      });
    }
    const tagSet = new Set<string>();
    const versions: EngineVersion[] = [];
    for (const t of tags as any[]) {
      tagSet.add(t.commit.sha);
      const meta = bySha.get(t.commit.sha);
      versions.push({ ref: t.name, sha: t.commit.sha, label: t.name, kind: 'tag', date: meta?.date, message: meta?.message });
    }
    for (const c of commits as any[]) {
      if (tagSet.has(c.sha)) continue;
      const meta = bySha.get(c.sha);
      versions.push({ ref: c.sha, sha: c.sha, label: c.sha.slice(0, 7), kind: 'commit', date: meta?.date, message: meta?.message });
    }
    // tag 在前，其余 commit 在后；同类按日期倒序
    versions.sort((a, b) => {
      if (a.kind !== b.kind) return a.kind === 'tag' ? -1 : 1;
      return (b.date || '').localeCompare(a.date || '');
    });
    const data = { builtin, versions };
    _evCache = { at: now, data };
    return data;
  } catch {
    // 网络失败：仅返回内置引擎
    return { builtin, versions: [] };
  }
}

// —— API ——
async function api(u: URL, req: http.IncomingMessage, res: http.ServerResponse) {
  if (u.pathname === '/api/projects' && req.method === 'GET') {
    const list = await readRegistry();
    return json(
      res,
      list.map((m) => ({ id: m.id, name: m.name, title: m.title, author: m.author, version: m.version, theme: m.theme, thumbnailMode: m.thumbnailMode })),
    );
  }
  if (u.pathname === '/api/tree' && req.method === 'GET' && u.searchParams.get('project')) {
    const dir = await projectDir(u.searchParams.get('project')!);
    if (!dir) return json(res, { error: 'bad project' }, 400);
    const g = gitStatus(dir);
    return json(res, await buildTree(dir, '', g.map));
  }
  // —— Git 状态（分支 / 领先落后，供状态栏）——
  if (u.pathname === '/api/git-status' && req.method === 'GET' && u.searchParams.get('project')) {
    const dir = await projectDir(u.searchParams.get('project')!);
    if (!dir) return json(res, { error: 'bad project' }, 400);
    const g = gitStatus(dir);
    return json(res, { branch: g.branch, ahead: g.ahead, behind: g.behind, tracked: g.map.size });
  }
  // —— 引擎版本列表（内置 + GitHub tags/commits）——
  if (u.pathname === '/api/engine-versions' && req.method === 'GET') {
    return json(res, await getEngineVersions());
  }
  if (u.pathname === '/api/file' && req.method === 'GET' && u.searchParams.get('project') && u.searchParams.get('path')) {
    const dir = await projectDir(u.searchParams.get('project')!);
    if (!dir) return json(res, { error: 'bad project' }, 400);
    const file = safeJoin(dir, u.searchParams.get('path')!);
    if (!file) return json(res, { error: 'bad path' }, 400);
    const content = await readFile(file, 'utf-8');
    return json(res, { content });
  }
  if (u.pathname === '/api/projects' && req.method === 'POST') {
    const body = JSON.parse(await readBody(req)) as Partial<ProjectMeta>;
    if (!body.name || !body.title) return json(res, { error: 'name/title required' }, 400);
    const m: ProjectMeta = {
      id: rid(),
      name: body.name,
      title: body.title,
      author: body.author || '',
      version: body.version || '0.1.0',
      theme: body.theme || 'default',
      engine: (body.engine as Record<string, unknown>) || { textSpeed: 30, autoMode: false, saveSlot: 10 },
      thumbnailMode: 'auto',
      engineVersion: body.engineVersion,
      logo: body.logo,
      bundle: body.bundle,
    };
    await ensureWorkspace(m);
    const list = await readRegistry();
    list.push(m);
    await writeRegistry(list);
    return json(res, m, 201);
  }
  // —— 在用户选择的本机任意目录创建工程（放弃内置 workspace）——
  if (u.pathname === '/api/projects/at' && req.method === 'POST') {
    const body = JSON.parse(await readBody(req)) as { name?: string; title?: string; author?: string; version?: string; theme?: string; dir?: string; blank?: boolean; engine?: Record<string, unknown>; engineVersion?: string; logo?: string };
    if (!body.name || !body.title || !body.dir) return json(res, { error: 'name/title/dir required' }, 400);
    if (!path.isAbsolute(body.dir)) return json(res, { error: 'dir 必须为绝对路径' }, 400);
    const target = path.resolve(body.dir);
    if (target === __dirname || target.startsWith(__dirname + path.sep)) return json(res, { error: '不能选择后端程序目录' }, 400);
    let entries: string[] = [];
    try {
      entries = await readdir(target);
    } catch {
      /* 目录不存在 → 允许创建 */
    }
    if (entries.length > 0) return json(res, { error: '目标目录非空，请选择空文件夹' }, 400);
    await mkdir(target, { recursive: true });
    const m: ProjectMeta = {
      id: rid(),
      name: body.name,
      title: body.title,
      author: body.author || '',
      version: body.version || '0.1.0',
      theme: body.theme || 'default',
      engine: (body.engine as Record<string, unknown>) || { textSpeed: 30, autoMode: false, saveSlot: 10 },
      thumbnailMode: 'auto',
      dir: target,
      blank: !!body.blank,
      engineVersion: body.engineVersion,
      logo: body.logo,
      bundle: body.bundle,
    };
    await ensureWorkspace(m);
    const list = await readRegistry();
    list.push(m);
    await writeRegistry(list);
    return json(res, m, 201);
  }
  // —— 文件夹选择：枚举本机磁盘与子目录（macOS 风格选择器后端）——
  if (u.pathname === '/api/dirs' && req.method === 'GET') {
    return json(res, await listDirs(u.searchParams.get('path') || ''));
  }
  if (u.pathname === '/api/mkdir' && req.method === 'POST') {
    const body = JSON.parse(await readBody(req)) as { path?: string; name?: string };
    if (!body.path || !body.name) return json(res, { error: 'path/name required' }, 400);
    const target = path.resolve(body.path, body.name.trim());
    if (target === __dirname || target.startsWith(__dirname + path.sep)) return json(res, { error: '不能在后端的程序目录内创建' }, 400);
    await mkdir(target, { recursive: true });
    return json(res, { path: target, ok: true }, 201);
  }
  if (u.pathname === '/api/file' && req.method === 'PUT') {
    const dir = await projectDir(u.searchParams.get('project')!);
    if (!dir) return json(res, { error: 'bad project' }, 400);
    const file = safeJoin(dir, u.searchParams.get('path')!);
    if (!file) return json(res, { error: 'bad path' }, 400);
    const content = await readBody(req);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, content);
    if (u.searchParams.get('path') === '.vep') {
      try {
        const vep = JSON.parse(content);
        const list = await readRegistry();
        const idx = list.findIndex((x) => x.id === u.searchParams.get('project'));
        if (idx >= 0) {
          list[idx] = { ...list[idx], name: vep.app?.name || list[idx].name, title: vep.app?.title || list[idx].title, theme: vep.app?.theme || list[idx].theme, engine: vep.engine || list[idx].engine, author: vep.author ?? list[idx].author, version: vep.version || list[idx].version };
          await writeRegistry(list);
          await writeEngineConfig(dir, list[idx]);
        }
      } catch {
        /* 忽略无效 vep */
      }
    }
    return json(res, { ok: true });
  }
  // —— 文件系统操作（资源管理器右键菜单：新建/重命名/删除） ——
  if (u.pathname === '/api/fs' && req.method === 'POST') {
    const dir = await projectDir(u.searchParams.get('project') || '');
    if (!dir) return json(res, { error: 'bad project' }, 400);
    const body = JSON.parse(await readBody(req)) as {
      op: 'newfile' | 'newdir' | 'rename' | 'delete';
      path?: string;
      from?: string;
      to?: string;
      content?: string;
    };
    if (body.op === 'newfile' || body.op === 'newdir') {
      const target = safeJoin(dir, body.path || '');
      if (!target || !path.basename(target)) return json(res, { error: 'bad path' }, 400);
      if (body.op === 'newdir') {
        await mkdir(target, { recursive: true });
      } else {
        if (existsSync(target)) return json(res, { error: '已存在同名文件' }, 400);
        await mkdir(path.dirname(target), { recursive: true });
        await writeFile(target, body.content ?? '');
      }
      return json(res, { ok: true, path: body.path }, 201);
    }
    if (body.op === 'rename') {
      const from = safeJoin(dir, body.from || '');
      const to = safeJoin(dir, body.to || '');
      if (!from || !to || from === to) return json(res, { error: 'bad path' }, 400);
      if (existsSync(to)) return json(res, { error: '目标已存在' }, 400);
      await mkdir(path.dirname(to), { recursive: true });
      await rename(from, to);
      return json(res, { ok: true });
    }
    if (body.op === 'delete') {
      const target = safeJoin(dir, body.path || '');
      if (!target || target === dir) return json(res, { error: 'bad path' }, 400);
      await removeDir(target);
      return json(res, { ok: true });
    }
    return json(res, { error: 'unknown op' }, 400);
  }
  if (u.pathname === '/api/preview') {
    const id = u.searchParams.get('project') || '';
    const scene = u.searchParams.get('scene') || 'main.vsc';
    const list = await readRegistry();
    const m = list.find((x) => x.id === id);
    if (!m) return json(res, { error: 'unknown project' }, 404);
    await ensureWorkspace(m);
    return json(res, { url: `/p/${id}/engine/index.html?scene=${encodeURIComponent(scene)}` });
  }
  // —— M5：真实构建/发布 ——
  if (u.pathname === '/api/build' && req.method === 'POST') {
    const id = u.searchParams.get('project') || '';
    const dir = await projectDir(id);
    if (!dir) return json(res, { error: 'bad project' }, 400);
    BUILD_LOG.set(id, []);
    try {
      const m = (await readRegistry()).find((x) => x.id === id)!;
      const vepPath = path.join(dir, '.vep');
      let vep: Record<string, any> = {};
      try {
        vep = JSON.parse(await readFile(vepPath, 'utf-8'));
      } catch {
        /* 缺失时用注册表信息 */
      }
      logBuild(id, `开始构建 ${m.title} (${m.id})`);

      const dist = path.join(dir, 'dist');
      await removeDir(dist);
      await mkdir(dist, { recursive: true });
      logBuild(id, '清理 dist/');

      const skip = new Set(['dist', '.projects.json', 'node_modules', '.git']);
      let copied = 0;
      for (const e of await readdir(dir, { withFileTypes: true })) {
        if (skip.has(e.name) || e.name.startsWith('.stage_')) continue;
        await cp(path.join(dir, e.name), path.join(dist, e.name), { recursive: true });
        copied++;
        logBuild(id, `复制 ${e.name}${e.isDirectory() ? '/' : ''}`);
      }

      // 引擎缺失时按 advice 补拷（发布基准必须是工程内 engine/）
      const engineDir = path.join(dist, 'engine');
      if (!existsSync(path.join(engineDir, 'index.html'))) {
        await copyEngineInto(engineDir);
        await mkdir(path.join(dir, 'engine'), { recursive: true });
        await copyEngineInto(path.join(dir, 'engine'));
        logBuild(id, 'engine/ 缺失，已注入引擎运行时');
      }

      await writeEngineConfig(dist, { ...m, theme: vep.app?.theme || m.theme, engine: vep.engine ?? m.engine });
      logBuild(id, '生成 engine.config.json');

      // 语义检查
      const scenes = await sceneFiles(dir);
      let problems = 0;
      for (const rel of scenes) {
        const diags = analyzeVsc(await readFile(path.join(dir, 'scenes', rel), 'utf-8'), scenes);
        for (const d of diags) {
          problems++;
          logBuild(id, `scenes/${rel}:${d.line} ${d.severity === 1 ? '错误' : '警告'} ${d.message}`);
        }
      }
      logBuild(id, `场景检查：${scenes.length} 个文件，${problems} 个问题`);

      // 发布脚本
      const pkg = {
        name: (vep.app?.name || m.name).replace(/\s+/g, '-'),
        version: vep.version || m.version,
        private: true,
        description: vep.app?.title || m.title,
        author: vep.author || m.author,
        scripts: {
          start: 'npx --yes serve . -l 4173',
          preview: 'npx --yes serve . -l 4173',
          'build:web': 'npx --yes vite build',
        },
      };
      await writeFile(path.join(dist, 'package.json'), JSON.stringify(pkg, null, 2));
      logBuild(id, '生成 package.json');
      logBuild(id, `构建完成 → dist/（${copied} 项）`);
      return json(res, { ok: true, dist: 'dist', files: copied, problems, scenes: scenes.length, log: BUILD_LOG.get(id) });
    } catch (e) {
      logBuild(id, `构建失败：${(e as Error).message}`);
      return json(res, { ok: false, error: (e as Error).message, log: BUILD_LOG.get(id) }, 500);
    }
  }
  if (u.pathname === '/api/build/log' && req.method === 'GET') {
    const id = u.searchParams.get('project') || '';
    return json(res, { lines: BUILD_LOG.get(id) ?? [] });
  }

  // —— M5：Electron 跨平台打包（调用引擎打包器 bundler/pack.js）——
  if (u.pathname === '/api/package' && req.method === 'POST') {
    const id = u.searchParams.get('project') || '';
    const dir = await projectDir(id);
    if (!dir) return json(res, { error: 'bad project' }, 400);
    const list = await readRegistry();
    const m = list.find((x) => x.id === id);
    if (!m) return json(res, { error: 'unknown project' }, 404);

    // 1) 引擎版本注入校验：比对 engine.lock 与工程期望版本
    let lock: Record<string, any> = {};
    try {
      lock = JSON.parse(await readFile(path.join(dir, 'engine.lock'), 'utf-8'));
    } catch {
      /* 无 lock */
    }
    const desired = m.engineVersion || 'builtin';
    const versionOk = !lock.engineVersion || lock.engineVersion === desired;

    // 2) vep → engine.config.json（确保存在且含 bundle 节）
    const cfgPath = path.join(dir, 'engine.config.json');
    if (!existsSync(cfgPath)) {
      await writeEngineConfig(dir, m);
    } else {
      try {
        const cfg = JSON.parse(await readFile(cfgPath, 'utf-8'));
        if (!cfg.bundle) {
          cfg.bundle = { type: 'electron', icon: (cfg.app && cfg.app.logo) || './icon.png', out: '' };
          await writeFile(cfgPath, JSON.stringify(cfg, null, 2));
        }
      } catch {
        /* 忽略损坏配置 */
      }
    }

    // 3) 复制用户脚本/lua/插件等到工程根（与 engine/ 同级；运行时按 ../scenes ../userscripts 等相对路径解析）
    //    工程目录本身已包含这些文件，这里仅做一致性兜底（缺失子目录则创建）
    for (const sub of ['scenes', 'userscripts', 'plugins', 'addons', 'resources', 'theme']) {
      await mkdir(path.join(dir, sub), { recursive: true });
    }

    // 4) 生成胶水代码（把用户入口场景接入引擎并启动）
    await generateGlue(dir);

    // 5) 调用引擎打包器产出 Electron 跨平台发布版本
    const outDir = path.join(dir, 'release');
    try {
      const { log } = await runPack(dir, outDir);
      return json(res, { ok: true, versionOk, out: outDir, log });
    } catch (e: any) {
      return json(res, { ok: false, versionOk, error: e?.message || String(e), log: e?.log || [] }, 500);
    }
  }

  // —— M2：场景节点树 ——
  if (u.pathname === '/api/scene' && req.method === 'GET') {
    const id = u.searchParams.get('project') || '';
    const rel = u.searchParams.get('path') || 'main.vsc';
    const dir = await projectDir(id);
    if (!dir) return json(res, { error: 'bad project' }, 400);
    const file = safeJoin(dir, rel);
    if (!file) return json(res, { error: 'bad path' }, 400);
    try {
      const content = await readFile(file, 'utf-8');
      const tree = parseVsc(content);
      return json(res, { ...tree, file: rel, diagnostics: analyzeVsc(content, await sceneFiles(dir)) });
    } catch {
      return json(res, { error: 'read failed' }, 404);
    }
  }
  // 编辑器实时内容（未保存也能出大纲/诊断）
  if (u.pathname === '/api/scene' && req.method === 'POST') {
    const body = JSON.parse(await readBody(req)) as { project: string; path: string; content: string };
    const dir = await projectDir(body.project);
    if (!dir) return json(res, { error: 'bad project' }, 400);
    const tree = parseVsc(body.content);
    return json(res, { ...tree, file: body.path, diagnostics: analyzeVsc(body.content, await sceneFiles(dir)) });
  }

  // —— M3：诊断兜底（LSP 不可用时的轻量通道） ——
  if (u.pathname === '/api/diagnostics' && req.method === 'POST') {
    const body = JSON.parse(await readBody(req)) as { project: string; path: string; content: string };
    const dir = await projectDir(body.project);
    if (!dir) return json(res, { error: 'bad project' }, 400);
    return json(res, { diagnostics: analyzeVsc(body.content, await sceneFiles(dir)) });
  }
  if (u.pathname === '/api/labels' && req.method === 'GET') {
    const id = u.searchParams.get('project') || '';
    const rel = u.searchParams.get('path') || '';
    const dir = await projectDir(id);
    if (!dir) return json(res, { error: 'bad project' }, 400);
    const file = safeJoin(dir, rel);
    if (!file) return json(res, { error: 'bad path' }, 400);
    try {
      return json(res, { labels: findLabels(await readFile(file, 'utf-8')) });
    } catch {
      return json(res, { labels: [] });
    }
  }

  // —— M4：创作向导脚手架 ——
  if (u.pathname === '/api/scaffold' && req.method === 'POST') {
    const body = JSON.parse(await readBody(req)) as { project: string; kind: string; name: string; chapter?: string };
    const dir = await projectDir(body.project);
    if (!dir) return json(res, { error: 'bad project' }, 400);
    const created: string[] = [];
    const put = async (rel: string, content: string) => {
      const file = safeJoin(dir, rel);
      if (!file) throw new Error('bad path');
      await mkdir(path.dirname(file), { recursive: true });
      await writeFile(file, content);
      created.push(rel);
    };
    const name = body.name.replace(/[\\/:*?"<>|]/g, '').trim();
    if (!name) return json(res, { error: 'name required' }, 400);

    if (body.kind === 'scene') {
      const chapter = (body.chapter || '').replace(/[\\/:*?"<>|]/g, '').trim();
      const rel = chapter ? `scenes/${chapter}/${name}.vsc` : `scenes/${name}.vsc`;
      await put(
        rel,
        `# ${name}\n@meta title="${name}"\n\n:start\n@narrator "在这里开始你的故事。"\n@click\n`,
      );
    } else if (body.kind === 'theme') {
      await put(`theme/${name}/theme.json`, JSON.stringify({ name, extends: 'default', colors: { primary: '#2563eb' } }, null, 2));
      await put(
        `theme/${name}/style.css`,
        `.vn-dialogue {\n  background: rgba(0, 0, 0, 0.55);\n  border-radius: 10px;\n}\n`,
      );
      await put(
        `theme/${name}/layout.html`,
        `<div class="vn-dialogue">\n  <div class="vn-name" data-bind="name"></div>\n  <div class="vn-text" data-bind="text"></div>\n</div>\n`,
      );
      await put(`theme/${name}/effect.lua`, `-- ${name} · 主题 Lua 钩子\nreturn {\n  onEnter = function() end,\n}\n`);
    } else if (body.kind === 'plugin') {
      await put(
        `plugins/${name}/manifest.json`,
        JSON.stringify({ name, version: '1.0.0', description: `${name} 插件`, main: 'index.js' }, null, 2),
      );
      await put(
        `plugins/${name}/index.js`,
        `// ${name} · JS 插件\n// 启用：在 .vep 的 plugins 数组中添加 "${name}"\nexport function init(api) {\n  // api.registerInstructionHandler('myCmd', async (args) => {});\n  // api.registerPage('myPage', { render(root) {} });\n  console.log('[plugin:${name}] init');\n}\n`,
      );
    } else if (body.kind === 'addon') {
      await put(
        `addons/${name}/manifest.json`,
        JSON.stringify({ name, version: '1.0.0', description: `${name} canvas 特效`, entry: 'effect.lua', hooks: ['effect:particle'], author: '' }, null, 2),
      );
      await put(
        `addons/${name}/effect.lua`,
        `-- ${name} · Lua canvas 特效（仅画面层 hook，无 fs/Node 权限）\nengine.registerEffect('particle', function(canvas, ctx, dt, params)\n  -- 示例：绘制粒子\nend)\n`,
      );
    } else {
      return json(res, { error: 'unknown kind' }, 400);
    }
    return json(res, { ok: true, created }, 201);
  }

  // —— M4：资源导入（原始二进制，base64 由前端转换） ——
  if (u.pathname === '/api/upload' && req.method === 'POST') {
    const id = u.searchParams.get('project') || '';
    const rel = u.searchParams.get('path') || '';
    const dir = await projectDir(id);
    if (!dir) return json(res, { error: 'bad project' }, 400);
    const file = safeJoin(dir, rel);
    if (!file) return json(res, { error: 'bad path' }, 400);
    const ext = path.extname(file).toLowerCase();
    const ALLOWED = new Set(['.png', '.jpg', '.jpeg', '.webp', '.svg', '.mp3', '.ogg', '.wav', '.mp4', '.webm', '.lua', '.vsc', '.json', '.js', '.css', '.html']);
    if (!ALLOWED.has(ext)) return json(res, { error: 'extension not allowed' }, 400);
    const raw = await readBody(req);
    const buf = Buffer.from(raw, 'base64');
    if (buf.length > 50 * 1024 * 1024) return json(res, { error: 'file too large' }, 413);
    if (!checkMagic(ext, buf)) return json(res, { error: 'file content mismatch extension' }, 400);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, buf);
    return json(res, { ok: true, path: rel, size: buf.length }, 201);
  }

  // —— M6：工程元数据（缩略图策略等） ——
  if (u.pathname === '/api/project-meta' && req.method === 'GET') {
    const id = u.searchParams.get('project') || '';
    const list = await readRegistry();
    const m = list.find((x) => x.id === id);
    if (!m) return json(res, { error: 'unknown project' }, 404);
    return json(res, m);
  }
  if (u.pathname === '/api/project-meta' && req.method === 'PUT') {
    const id = u.searchParams.get('project') || '';
    const body = JSON.parse(await readBody(req)) as Partial<ProjectMeta>;
    const list = await readRegistry();
    const idx = list.findIndex((x) => x.id === id);
    if (idx < 0) return json(res, { error: 'unknown project' }, 404);
    const next: ProjectMeta = {
      ...list[idx],
      name: body.name ?? list[idx].name,
      title: body.title ?? list[idx].title,
      author: body.author ?? list[idx].author,
      version: body.version ?? list[idx].version,
      theme: body.theme ?? list[idx].theme,
      engine: body.engine ?? list[idx].engine,
      thumbnailMode: body.thumbnailMode ?? list[idx].thumbnailMode,
      engineVersion: body.engineVersion ?? list[idx].engineVersion,
      logo: body.logo ?? list[idx].logo,
      bundle: body.bundle ?? list[idx].bundle,
    };
    list[idx] = next;
    await writeRegistry(list);
    const dir = path.join(WORKSPACE, id);
    await ensureWorkspace(next);
    await writeEngineConfig(dir, next);
    return json(res, next);
  }

  // —— M6：工程导出 zip ——
  if (u.pathname === '/api/export' && req.method === 'GET') {
    const id = u.searchParams.get('project') || '';
    const dir = await projectDir(id);
    if (!dir) return json(res, { error: 'bad project' }, 400);
    const list = await readRegistry();
    const m = list.find((x) => x.id === id)!;
    const files: { name: string; data: Buffer }[] = [];
    const walk = async (abs: string, rel: string) => {
      for (const e of await readdir(abs, { withFileTypes: true })) {
        if (e.name === 'node_modules' || e.name === '.git' || e.name === 'dist') continue;
        const childAbs = path.join(abs, e.name);
        const childRel = rel ? `${rel}/${e.name}` : e.name;
        if (e.isDirectory()) await walk(childAbs, childRel);
        else files.push({ name: childRel, data: await readFile(childAbs) });
      }
    };
    await walk(dir, `${m.name}/`);
    const zip = buildZip(files);
    res.writeHead(200, {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${encodeURIComponent(m.name)}.zip"`,
      'Content-Length': zip.length,
    });
    res.end(zip);
    return;
  }

  // —— 语言词典（Monaco 兜底 + 文档站共用） ——
  if (u.pathname === '/api/vsc-commands' && req.method === 'GET') {
    return json(res, VSC_COMMANDS);
  }

  // —— M2 增强：全局搜索（文件名 + 文件内容）——
  if (u.pathname === '/api/search' && req.method === 'GET') {
    const id = u.searchParams.get('project') || '';
    const q = (u.searchParams.get('q') || '').trim();
    const dir = await projectDir(id);
    if (!dir) return json(res, { error: 'bad project' }, 400);
    if (!q) return json(res, { results: [] });
    const SKIP = new Set(['node_modules', '.git', 'dist']);
    const TEXT_EXT = new Set(['.vsc', '.js', '.ts', '.json', '.css', '.html', '.lua', '.md', '.txt', '.vep']);
    const results: { file: string; line: number; text: string; type: 'content' | 'name' }[] = [];
    const walk = async (sub: string) => {
      if (results.length > 300) return;
      let entries;
      try {
        entries = await readdir(path.join(dir, sub), { withFileTypes: true });
      } catch {
        return;
      }
      for (const e of entries) {
        if (e.name.startsWith('.') || SKIP.has(e.name)) continue;
        const rel = sub ? `${sub}/${e.name}` : e.name;
        if (results.length > 300) return;
        if (e.isDirectory()) {
          await walk(rel);
          continue;
        }
        if (e.name.toLowerCase().includes(q.toLowerCase())) results.push({ file: rel, line: 0, text: e.name, type: 'name' });
        if (TEXT_EXT.has(path.extname(e.name).toLowerCase())) {
          try {
            const txt = await readFile(path.join(dir, rel), 'utf-8');
            txt.split('\n').forEach((ln, i) => {
              if (ln.toLowerCase().includes(q.toLowerCase())) results.push({ file: rel, line: i + 1, text: ln.trim().slice(0, 200), type: 'content' });
            });
          } catch {
            /* 跳过不可读文件 */
          }
        }
      }
    };
    await walk('');
    return json(res, { results: results.slice(0, 300) });
  }

  // —— M6 增强：已安装扩展（插件/特效）列表 ——
  if (u.pathname === '/api/extensions' && req.method === 'GET') {
    const id = u.searchParams.get('project') || '';
    const dir = await projectDir(id);
    if (!dir) return json(res, { error: 'bad project' }, 400);
    const out: Array<{ kind: string; dir: string; name: string; version: string; description: string; enabled: boolean }> = [];
    let vep = { plugins: [] as string[], addons: [] as string[] };
    try {
      const v = JSON.parse(await readFile(path.join(dir, '.vep'), 'utf-8'));
      vep = { plugins: v.plugins || [], addons: v.addons || [] };
    } catch {
      /* 无 .vep */
    }
    const scan = async (kind: 'plugins' | 'addons') => {
      let entries;
      try {
        entries = await readdir(path.join(dir, kind), { withFileTypes: true });
      } catch {
        return;
      }
      for (const e of entries) {
        if (!e.isDirectory()) continue;
        let manifest: Record<string, string> = {};
        try {
          manifest = JSON.parse(await readFile(path.join(dir, kind, e.name, 'manifest.json'), 'utf-8'));
        } catch {
          /* 无 manifest */
        }
        out.push({
          kind,
          dir: e.name,
          name: manifest.name || e.name,
          version: manifest.version || '',
          description: manifest.description || '',
          enabled: (kind === 'plugins' ? vep.plugins : vep.addons).includes(e.name),
        });
      }
    };
    await scan('plugins');
    await scan('addons');
    return json(res, { extensions: out });
  }

  // —— 渲染预览服务：Markdown / HTML → 预览 HTML ——
  if (u.pathname === '/api/render' && req.method === 'POST') {
    const body = JSON.parse(await readBody(req)) as { project?: string; path?: string; content?: string; lang?: 'markdown' | 'html' };
    let content = body.content ?? '';
    if (!content && body.path) {
      const dir = body.project ? await projectDir(body.project) : null;
      const file = dir ? safeJoin(dir, body.path) : null;
      if (file) content = (await readFile(file, 'utf-8').catch(() => '')) as string;
    }
    if (body.lang === 'html') return json(res, { html: content });
    return json(res, { html: renderMarkdown(content) });
  }

  res.statusCode = 404;
  res.end('not found');
}

let PORT = 0;

async function serveStatic(u: URL, res: http.ServerResponse) {
  const id = u.pathname.split('/').filter(Boolean)[0];
  if (!id) {
    res.statusCode = 404;
    return res.end('not found');
  }
  const projDir = await projectDir(id);
  if (!projDir || !existsSync(projDir)) {
    res.statusCode = 404;
    return res.end('unknown project');
  }
  let rel = u.pathname.split('/').filter(Boolean).slice(1).join('/');
  // 工程根 → 重定向到引擎入口，保证 ../engine.config.json 等相对路径可解析
  if (rel === '') {
    const scene = u.searchParams.get('scene');
    res.writeHead(302, { Location: `/${id}/engine/index.html${scene ? `?scene=${encodeURIComponent(scene)}` : ''}` });
    return res.end();
  }
  const filePath = safeJoin(projDir, rel);
  if (!filePath) {
    res.statusCode = 403;
    return res.end('forbidden');
  }
  try {
    const st = await stat(filePath);
    if (st.isDirectory()) return serveFile(path.join(filePath, 'index.html'), res);
    return serveFile(filePath, res);
  } catch {
    return serveFile(path.join(projDir, 'engine', 'index.html'), res);
  }
}

/** 发布态托管编辑器前端（SPA）：命中文件则返回，否则回退 index.html */
async function serveFrontend(u: URL, res: http.ServerResponse, feDir: string) {
  let rel = decodeURIComponent(u.pathname.split('?')[0]);
  if (rel === '/' || rel === '') rel = '/index.html';
  const filePath = safeJoin(feDir, rel);
  if (filePath && existsSync(filePath)) {
    const st = await stat(filePath);
    if (!st.isDirectory()) return serveFile(filePath, res);
  }
  return serveFile(path.join(feDir, 'index.html'), res);
}

async function serveFile(filePath: string, res: http.ServerResponse) {
  const buf = await readFile(filePath);
  const ext = path.extname(filePath).toLowerCase();
  res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
  res.end(buf);
}

async function handler(req: http.IncomingMessage, res: http.ServerResponse) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  if (req.method === 'OPTIONS') {
    res.statusCode = 204;
    res.end();
    return;
  }
  const u = new URL(req.url || '/', `http://${req.headers.host}`);
  if (u.pathname.startsWith('/api/')) return api(u, req, res);
  if (u.pathname.startsWith('/p/')) {
    // 同源静态资源前缀（预览/资源），去掉 /p 后复用工程静态服务
    const nu = new URL(u.pathname.slice(2) + u.search, `http://${req.headers.host}`);
    return serveStatic(nu, res);
  }
  // 发布态（electron/独立包）：存在前端目录则由其托管 SPA（/api、/p 已优先匹配）
  const feDir = process.env.VALITA_FRONTEND_DIR ? path.resolve(process.env.VALITA_FRONTEND_DIR) : EDITOR_DIST;
  if (feDir && existsSync(feDir)) return serveFrontend(u, res, feDir);
  if (u.pathname === '/' || u.pathname === '') {
    res.writeHead(302, { Location: '/api/projects' });
    return res.end();
  }
  return serveStatic(u, res);
}

async function initWorkspace() {
  await mkdir(PUBLIC_DIR, { recursive: true });
  await seedIfEmpty();
}

export async function startBackend(): Promise<number> {
  if (__started) return PORT;
  __started = true;
  // 端口优先取环境变量（Vite 开发代理使用固定端口，避免随机端口缓存导致 Failed to fetch）；
  // 未指定时随机分配（独立运行 / Electron）。
  const envPort = process.env.VALITA_BACKEND_PORT ? parseInt(process.env.VALITA_BACKEND_PORT, 10) : 0;
  const server = http.createServer((req, res) => handler(req, res).catch((e) => {
    if (!res.headersSent) {
      res.statusCode = 500;
      res.end(String(e));
    }
  }));
  await new Promise<void>((resolve) => server.listen(envPort, '127.0.0.1', () => resolve()));
  PORT = (server.address() as { port: number }).port;

  let lspPort = 0;
  try {
    const { startLsp } = await import('./lspServer');
    lspPort = await startLsp();
  } catch (e) {
    console.warn('[valita-backend] LSP 启动失败（已跳过）:', (e as Error).message);
  }

  await writeFile(path.join(PUBLIC_DIR, 'backend-port.json'), JSON.stringify({ port: PORT, lspPort }));
  console.log(`[valita-backend] http://127.0.0.1:${PORT}  lsp:${lspPort || 'off'}  workspace:${WORKSPACE}`);
  return PORT;
}

let __started = false;

void startBackend();
