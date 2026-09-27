# 打包与发布（Electron 桌面应用）

本文说明如何把一个 Valita 游戏工程打包成跨平台桌面应用（Windows / Linux / macOS），并以 asar 形式分发。

## 1. 配置：engine.config.json 的 `bundle` 节

每个工程（以及仓库根的 `engine.config.json`）都可以包含 `bundle` 节，用于描述打包方式：

```json
{
  "app": { "name": "my-game", "title": "我的游戏", "logo": "resources/logo.png" },
  "bundle": {
    "type": "electron",
    "icon": "./icon.png",
    "out": "release",
    "platforms": "win,linux,mac"
  }
}
```

| 字段 | 说明 |
| --- | --- |
| `type` | 打包目标类型，目前固定为 `electron` |
| `icon` | 游戏图标路径（相对工程根）。同时用于：① HTML 的 `<link rel="icon">`；② Electron `BrowserWindow` 窗口图标；③ 安装包图标（传给 electron-builder）。支持 png；Windows 安装包建议提供 `.ico` |
| `out` | 发布产物输出目录（相对工程根），默认 `release/` |
| `platforms` | 期望平台列表，逗号分隔：`win,linux,mac`。**注意**：electron-builder 只能在「当前宿主机对应平台」稳定产出安装包，其它平台需在对应系统或 CI 上分别运行 |

> 用户可在 `bundle` 节下继续追加任意 electron-builder 配置字段（如 `win` / `linux` / `mac` 的 `target`、`copyright` 等），打包器会原样透传。

## 2. 编辑器内的打包流程

在编辑器中打开工程，执行「构建 / 发布 → 打包为桌面应用」，后端 `/api/package` 会依次完成：

1. **引擎版本校验**：读取工程的 `engine.lock`，与工程期望的 `engineVersion` 比对，返回 `versionOk`。若不一致会提示用户（例如需要切换引擎版本）。
2. **vep → engine.config.json**：若工程内还没有 `engine.config.json`，由 `.vep` 生成；若已有但缺 `bundle` 节，则补写默认 `bundle`。
3. **资源就位**：确保 `scenes/ userscripts/ plugins/ addons/ resources/ theme/` 等目录存在（用户脚本、lua 特效、插件等随工程一起）。
4. **生成胶水代码**：写入/补齐 `userscripts/main.js`，把入口场景接入引擎并启动：
   ```js
   import script from '../scenes/main.vsc';
   if (typeof LoadVsc === 'function') LoadVsc('game', script);
   if (typeof startGame === 'function') startGame();
   ```
   若用户已自行接线（文件内含 `LoadVsc` / `startGame(`），则跳过以避免覆盖自定义逻辑。
5. **调用引擎打包器**：派生 `node bundler/pack.js --project <工程目录> --out <输出目录>`。

## 3. 引擎打包器 bundler/pack.js

`bundler/pack.js` 是引擎侧的打包程序，也可命令行直接调用：

```bash
npm i -D electron-builder        # 首次需要
npm run pack -- --project <工程目录> [--out <输出目录>] [--platforms win,linux,mac]
```

### 内部步骤

1. **解析配置**：读取工程 `engine.config.json` 的 `bundle` 与 `app`。
2. **项目级引擎构建**：用 Vite 以 `src/engine/index.ts`（引擎入口）和 `userscripts/main.js`（用户游戏入口）为输入，执行**项目级构建**——用户的 `.vsc` 经 `valitaScript` 插件编译进单文件 `dist/engine/valita.main.js`。这样每个游戏都自带一份编译好的引擎+剧本，运行时不依赖外部解析。
3. **复制引擎静态资源**（与根 `vite.config.js` 的 copy-static 一致）：引擎 CSS、wasmoon 的 `glue.wasm`、OGV 视频解码运行时、字体、控件图标、语言包、插件（`ksConverter` / `tyranoCompat`）等。
4. **注入图标与标题**：生成 `dist/index.html`，把 `<title>` 设为 `app.title`，并写入 `<link rel="icon" href="<图标>">`；页面加载 `engine/valita.main.js`。
5. **准备 Electron 入口**：复制 `bundler/main.js` → `dist/main.js`，并写入 `dist/package.json`（`main: main.js`）。
6. **electron-builder 打包**：把 `dist/`（含 `index.html` / `engine/` / `scenes/` / `resources/` / `userscripts/` / `plugins/` / `addons/` / `theme/` / `engine.config.json` / `main.js`）打成 asar，输出到 `out/`。

### 产物目录结构（dist/ 即应用内容）

```
dist/
├── index.html              # 入口，加载 engine/valita.main.js
├── engine/
│   ├── valita.main.js      # 编译后的引擎 + 用户剧本（单文件）
│   ├── valita.main.css
│   ├── glue.wasm           # wasmoon Lua 运行时
│   ├── scriptGen.js
│   ├── font/  img/  languages/  css/
├── ogv/                    # 视频软解码运行时
├── plugins/                # ksConverter / tyranoCompat
├── scenes/  resources/  userscripts/  addons/  theme/
├── engine.config.json
├── main.js                 # Electron 入口
└── package.json            # main: main.js
```

## 4. Electron 启动脚本 bundler/main.js

- **dev 模式**：`electron bundler/main.js --dev` 加载 `http://localhost:3000/`（Vite 引擎），并打开 DevTools。
- **生产模式**：打包后的 `main.js` 随应用分发，自动 `loadFile` 应用内的 `index.html`（asar 内可正常加载），**不打开 DevTools**。
- 启动时会读取应用内 `engine.config.json`：用 `app.window.{width,height,resizable}` 设置窗口、用 `app.title` 设置标题、用 `bundle.icon` 设置窗口图标。

## 5. 跨平台说明

- electron-builder 默认**只在当前宿主机平台**产出安装包；要一次得到 win/linux/mac 三端，请在各自系统或 CI 矩阵上分别运行（可传 `--platforms` 指定）。
- Windows 安装包图标推荐 `.ico`；png 可工作但 electron-builder 会告警。
- 首次运行需联网下载对应平台的 electron 二进制（由 electron / electron-builder 管理）。

## 6. 编辑器自身的发布（预览版）

见 README 的「发布编辑器」一节。核心两步：

- `npm run editor:init`：构建引擎并复制到 `editor/backend/engine-dist/`，写入 `engine.version.json`（head 哈希 + 引擎版本）。
- `npm run editor:build`：构建前端 + 文档，暂存 `editor/app/`，再经 `electron-builder` 打成 asar，产物 `editor/release/`。

发布的编辑器 `editor/app/version.json` 自带编译时的 head 哈希与引擎版本，便于回溯。
electron / electron-builder 二进制经 `ELECTRON_MIRROR` / `ELECTRON_BUILDER_BINARIES_MIRROR`（默认 gh-proxy 镜像）下载。

编辑器主进程见 `editor/electron/main.js`：启动后端（`backend/server.ts`，经本地 tsx）后同源加载其托管的
前端 SPA（后端按 `VALITA_FRONTEND_DIR` 或 `editor/dist` 提供前端），避免 file:// 与 CORS 问题。
