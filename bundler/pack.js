/**
 * bundler/pack.js — ValitaEngine 引擎打包器（Electron 跨平台发布）
 *
 * 调用方式：
 *   node bundler/pack.js --project <工程目录> [--out <输出目录>] [--platforms win,linux,mac]
 * 也可由编辑器后端 /api/package 派生调用。
 *
 * 流程：
 *   1. 解析 engine.config.json（含 bundle 节：type / icon / out / platforms 等）
 *   2. 项目级构建真正的游戏引擎：把用户的 .vsc 场景经 valitaScript 编译进单文件 engine/valita.main.js
 *   3. 复制引擎静态资源（css / wasmoon glue / ogv / 字体 / 控件图 / 语言 / 插件）
 *   4. 注入游戏图标与标题到 index.html（替换 <link rel="icon"> 与 <title>）
 *   5. 准备 Electron 入口 main.js 与 package.json（main: main.js）
 *   6. 交由 electron-builder 打包成 asar，按 bundle 配置生成 win/linux/mac 发布版本
 *      Electron 应用图标 = 用户指定的 bundle.icon
 *
 * 注意：electron-builder 只能在「当前宿主机对应的平台」上稳定产出安装包；
 *       要一次生成全部三个平台，请在对应系统的 CI 上分别运行（或传 --platforms 在各自系统执行）。
 */
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { existsSync } from 'node:fs';
import { cp, writeFile, rm } from 'node:fs/promises';
import { copyFileSync, mkdirSync, readdirSync, statSync, readFileSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

const log = (...a) => console.log('[pack]', ...a);
const warn = (...a) => console.warn('[pack]', ...a);

function parseArgs(argv) {
  const o = { project: '', out: '', platforms: '', config: '', engineDist: '' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--project') o.project = argv[++i];
    else if (a === '--out') o.out = argv[++i];
    else if (a === '--config') o.config = argv[++i];
    else if (a === '--platforms') o.platforms = argv[++i];
    else if (a === '--engine-dist') o.engineDist = argv[++i];
  }
  return o;
}

/** 构建真正的游戏引擎（项目级：把用户场景编译进单文件 engine/valita.main.js） */
async function buildEngine(projectDir) {
  log('构建引擎（项目级，单文件 engine/valita.main.js）...');
  // 构建期内联主题，避免运行时再 fetch /themes/
  try {
    const mod = await import(path.join(REPO_ROOT, 'scripts/inline-themes.mjs'));
    await mod.generateInlinedThemes(REPO_ROOT);
  } catch (e) {
    warn('内联主题生成跳过：', e.message);
  }
  const { build } = await import('vite');
  const { valitaScript } = await import('./vite-plugin-valita.js');
  const usMain = path.join(projectDir, 'userscripts', 'main.js');
  if (!existsSync(usMain)) {
    // 兜底：若用户尚未接线，生成最小胶水（仅启动引擎，无特定场景）
    mkdirSync(path.dirname(usMain), { recursive: true });
    writeFileSync(usMain, `if (typeof startGame === 'function') startGame();\n`);
  }
  await build({
    root: projectDir,
    configFile: false,
    logLevel: 'warn',
    define: { __INLINE_THEMES__: 'true' },
    plugins: [valitaScript()],
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      rollupOptions: {
        input: {
          'engine/valita.main': path.join(REPO_ROOT, 'src/engine/index.ts'),
          'userscripts/main': usMain,
        },
        // electron 在 external 中保留，避免被打进浏览器包
        external: ['electron'],
        output: {
          format: 'es',
          entryFileNames: '[name].js',
          assetFileNames: 'engine/css/valita.main.[ext]',
        },
      },
    },
  });
}

/** 离线模式：复制预构建引擎（engine-dist）到工程 dist，并叠加用户文件（不依赖 src 编译） */
async function copyPrebuiltEngine(projectDir, engineDist) {
  log('使用预构建引擎（engine-dist 离线模式）:', engineDist);
  const distDir = path.join(projectDir, 'dist');
  try {
    await rm(distDir, { recursive: true, force: true });
  } catch {
    /* 安全删除 shim 限制时跳过，随后 cp --force 覆盖 */
  }
  await cp(engineDist, distDir, { recursive: true, force: true });
  for (const sub of ['scenes', 'userscripts', 'plugins', 'addons', 'resources', 'theme']) {
    const s = path.join(projectDir, sub);
    if (existsSync(s)) await cp(s, path.join(distDir, sub), { recursive: true, force: true });
  }
  const cfg = path.join(projectDir, 'engine.config.json');
  if (existsSync(cfg)) await cp(cfg, path.join(distDir, 'engine.config.json'), { force: true });
}

/** 复制引擎静态资源（与根 vite.config.js 的 copy-static 保持一致） */
function copyEngineStatic(distDir) {
  const files = [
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
    ['src/assets/img/controls/save.png', 'dist/engine/img/controls/load.png'],
    ['src/assets/img/controls/load.png', 'dist/engine/img/controls/load.png'],
    ['src/assets/img/controls/quit.png', 'dist/engine/img/controls/quit.png'],
    ['src/languages/zh-CN.js', 'dist/engine/languages/zh-CN.js'],
    ['src/styles/valita.main.css', 'dist/engine/css/valita.main.css'],
    ['node_modules/wasmoon/dist/glue.wasm', 'dist/engine/glue.wasm'],
  ];
  for (const [src, dest] of files) {
    const s = path.resolve(REPO_ROOT, src);
    if (!existsSync(s)) continue;
    const d = path.resolve(distDir, dest);
    mkdirSync(path.dirname(d), { recursive: true });
    copyFileSync(s, d);
  }
  // ogv 运行时（视频解码 wasm / worker）
  const ogvSrc = path.resolve(REPO_ROOT, 'node_modules/ogv/dist');
  if (existsSync(ogvSrc)) copyDirSync(ogvSrc, path.resolve(distDir, 'ogv'));
}

function copyDirSync(src, dest) {
  if (!existsSync(src)) return;
  mkdirSync(dest, { recursive: true });
  for (const name of readdirSync(src)) {
    const s = path.resolve(src, name);
    const d = path.resolve(dest, name);
    if (statSync(s).isDirectory()) copyDirSync(s, d);
    else copyFileSync(s, d);
  }
}

/** 解析用户图标绝对路径 */
function resolveIcon(projectDir, icon) {
  if (!icon) return undefined;
  const abs = path.isAbsolute(icon) ? icon : path.join(projectDir, icon);
  return existsSync(abs) ? abs : undefined;
}

/** electron-builder 只接受 png/ico 图标；若默认图标是 jpg，用 ffmpeg 转 png（无 ffmpeg 则原样回退） */
function toPngForBuilder(icon) {
  if (!icon || !/\.jpe?g$/i.test(icon)) return icon;
  const png = icon.replace(/\.jpe?g$/i, '.png');
  try {
    spawnSync('ffmpeg', ['-y', '-i', icon, png], { stdio: 'ignore' });
    if (existsSync(png)) return png;
  } catch {
    /* 忽略，回退原图标 */
  }
  return icon;
}

/** 注入图标与标题到 index.html，并加载 engine/valita.main.js */
function writeGameHtml(distDir, app, icon) {
  const title = app.title || app.name || 'Valita Game';
  const iconRel = icon
    ? path.relative(distDir, icon).split(path.sep).join('/')
    : '';
  const iconTag = iconRel ? `<link rel="icon" type="image/png" href="${iconRel}">` : '';
  const html = `<!doctype html>
<html lang="zh">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
${iconTag}
</head>
<body>
<script type="module" src="engine/valita.main.js"></script>
</body>
</html>`;
  writeFileSync(path.resolve(distDir, 'index.html'), html);
}

async function electronBuild(distDir, outDir, { app, bundle, icon }) {
  let eb;
  try {
    eb = await import('electron-builder');
  } catch {
    throw new Error('未安装 electron-builder，请先运行: npm i -D electron-builder');
  }
  const { Platform, build: ebBuild } = eb;
  const appId = 'com.valita.' + (app.name || 'game').replace(/[^a-zA-Z0-9]/g, '');
  const productName = app.title || app.name || 'Valita Game';
  const requested = (bundle.platforms || '').split(',').map((s) => s.trim()).filter(Boolean);
  const map = { win: Platform.WINDOWS, linux: Platform.LINUX, mac: Platform.MAC };
  let targets;
  if (requested.length) {
    // 注意：electron-builder 在本机通常只能产出当前平台的包，其它平台需在对应系统/CI 上运行
    targets = requested.map((p) => map[p]).filter(Boolean).map((p) => p.createTarget('dir'));
  } else {
    targets = [Platform.current().createTarget('dir')];
  }
  await ebBuild({
    targets,
    config: {
      appId,
      productName,
      main: 'main.js',
      directories: { output: outDir, app: distDir },
      files: ['**/*'],
      icon,
      win: { target: ['dir'], icon },
      linux: { target: ['dir'], icon },
      mac: { target: ['dir'], icon },
    },
  });
}

async function main() {
  const o = parseArgs(process.argv.slice(2));
  if (!o.project) {
    console.error('用法: node bundler/pack.js --project <工程目录> [--out <输出目录>] [--platforms win,linux,mac]');
    process.exit(1);
  }
  const projectDir = path.resolve(o.project);
  if (!existsSync(projectDir)) throw new Error('工程目录不存在: ' + projectDir);

  const cfgPath = o.config ? path.resolve(o.config) : path.join(projectDir, 'engine.config.json');
  let cfg = {};
  try {
    cfg = JSON.parse(readFileSync(cfgPath, 'utf-8'));
  } catch {
    warn('未找到 engine.config.json，使用默认配置');
  }
  const bundle = cfg.bundle || { type: 'electron', icon: (cfg.app && cfg.app.logo) || './icon.png', out: '' };
  const app = cfg.app || {};
  const outDir = o.out
    ? path.resolve(o.out)
    : bundle.out
      ? path.resolve(projectDir, bundle.out)
      : path.join(projectDir, 'release');

  log('工程:', projectDir);
  log('输出:', outDir);

  // 1) 项目级构建真正的引擎；或离线模式直接复制预构建引擎
  if (o.engineDist && existsSync(o.engineDist)) {
    await copyPrebuiltEngine(projectDir, o.engineDist);
  } else {
    await buildEngine(projectDir);
  }
  const distDir = path.join(projectDir, 'dist');

  // 2) 引擎静态资源
  copyEngineStatic(distDir);

  // 3) 注入图标与标题：用户指定 > 工程 logo > 引擎内置 logo.jpg（仓库根）
  const DEFAULT_LOGO = path.join(REPO_ROOT, 'logo.jpg');
  const icon = resolveIcon(projectDir, bundle.icon || app.logo);
  if (!icon && existsSync(DEFAULT_LOGO)) {
    // 复制引擎 logo 进 dist 作为默认图标（HTML favicon 与窗口图标可用 jpg）
    const dest = path.join(distDir, 'logo.jpg');
    mkdirSync(path.dirname(dest), { recursive: true });
    try {
      copyFileSync(DEFAULT_LOGO, dest);
    } catch {
      /* 忽略 */
    }
    icon = dest;
  }
  writeGameHtml(distDir, app, icon);
  if (icon) log('已使用图标:', icon);
  else warn('未找到图标文件，将使用默认图标');

  // 4) Electron 入口与 package.json
  await cp(path.join(__dirname, 'main.js'), path.join(distDir, 'main.js'), { force: true });
  await writeFile(
    path.join(distDir, 'package.json'),
    JSON.stringify(
      {
        name: (app.name || 'valita-game').replace(/\s+/g, '-').toLowerCase(),
        version: cfg.version || '0.1.0',
        main: 'main.js',
        private: true,
      },
      null,
      2,
    ),
  );

  // 5) electron-builder 打包成 asar（跨平台）；jpg 图标转 png 以兼容打包器
  await electronBuild(distDir, outDir, { app, bundle, icon: toPngForBuilder(icon) });
  log('打包完成 →', outDir);
}

main().catch((e) => {
  console.error('[pack] 失败:', e && e.message ? e.message : e);
  process.exit(1);
});
