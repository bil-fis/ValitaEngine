# Valita Editor — 项目详细方案文档

> 状态：M0–M1 已实现（编辑器 UI + 本地后端 harness 可用）。M2–M6 规划中。
> 目标：一个类 Unity 的浏览器视觉小说编辑器，web 为主、Electron 可选封装，通过本地后端 harness 访问磁盘文件与引擎预览。

## 本地运行

```bash
cd editor
npm install
npm run dev:all      # 同时拉起后端(动态端口)与前端(:5180)
# 打开 http://localhost:5180
```

- 后端随机分配 HTTP 端口并写入 `public/backend-port.json`；LSP 在另一动态端口（同进程），前端自动发现。
- 工程持久化在 `editor/workspace/`（已 gitignore）。首次启动自动种子两个示例工程。
- 编辑器内：左侧文件树打开 `scenes/*.vsc` → 中间编辑 + 右侧「场景大纲」；`Ctrl/Cmd+S` 保存（写盘），「构建」生成 `dist/`；点中间「预览」tab 运行工程内 `engine/`。
- 仅前端（无后端）时：`npm run dev`，预览会提示「预览服务未启动」。



---

## 1. 概述与目标

Valita Editor 是 ValitaEngine 的配套创作工具，解决「用文本/可视化方式编剧本、管主题、写插件、一键预览发布」的需求。

- **项目中心**：平铺卡片网格，每张卡片含大图缩略、名称/作者/版本；「+」卡片用于新建/导入工程。
- **工作区**：顶部 header 菜单栏；左侧文件浏览器；右侧选项卡编辑窗格（场景设计选项卡 = 左脚本树 / 右实时预览；代码选项卡 = Monaco 编辑任意文件）。
- **语言智能**：真 LSP（`.vsc` 指令补全/悬停/诊断/跳转），同时产出 VSCode / IDEA 插件复用同一语言服务器。
- **创作辅助**：新建主题、JS 插件、Lua canvas 特效（addon）、资源导入、`.vep` 可视化编辑。
- **预览/发布**：预览使用**工程内 `engine/`**（本地起开发服务器承载工程目录）；发布时把引擎拷入工程 `engine/`、产物输出 `dist/`。

---

## 2. 技术栈总览

| 层 | 选型 | 说明 |
|---|---|---|
| 外壳 | web 为主 + Electron 可选封装 | Electron 仅做「后端+前端」的桌面壳，二者共用后端代码 |
| 前端 | React 18 + TypeScript + Vite | 重度 IDE 类 UI，Monaco 生态成熟 |
| 后端 harness | Express（开发期挂 Vite middleware，生产/Electron 独立进程） | 单一 `apiRouter` 两种挂载，FS/项目/预览/LSP 通道 |
| 项目库 | better-sqlite3 → `projects.db` | 编辑器侧的「本地数据库文件」，存导入工程注册表 |
| 编辑器内核 | Monaco + `@monaco-editor/react` | JS/JSON/HTML/CSS/Lua 高亮内置；`.vsc` 用 Monarch 语法 |
| 语言服务 | `@valita/vsc-lsp`（vscode-languageserver + ws），monaco-languageclient | 独立 Node 进程 + WebSocket；VSCode/IDEA 复用 |
| 状态管理 | zustand | 细粒度切片，适合多面板共享状态 |
| 预览 | 使用**工程内 `engine/`**（本地 dev server 承载工程目录，`?project=&scene=`），发布走 `engine/`+`dist/` | 引擎入口加预览薄层按工程路径加载 |
| Lua 运行时 | wasmoon（已在依赖） | 主题 Lua 与 addon Lua 各用独立 VM 实例 |

---

## 3. 系统架构

```
┌─────────────────────────┐         HTTP/WS          ┌──────────────────────────┐
│  React 编辑器 (前端)      │ ───────────────────────▶ │  本地后端 harness (Node)    │
│  editor/ (Vite)          │ ◀─────────────────────── │  Express apiRouter         │
└─────────────────────────┘                          │  ├─ FS API (限工程根内)     │
        │ Monaco                                          │  ├─ projects.db (SQLite)   │
        │ monaco-languageclient                           │  ├─ 预览服务（承载工程 engine/）       │
        ▼                                                │  └─ spawn .vsc LSP (WS)    │
┌─────────────────────────┐                          └──────────────────────────┘
│  .vsc LSP 服务器 (Node)   │ ◀── stdio ── VSCode / IDEA 扩展（同一服务器，三端复用）
└─────────────────────────┘
预览窗格：<webview>/iframe → http://127.0.0.1:<previewPort>/?project=<工程绝对路径>&scene=<场景相对路径>（预览端口由后端起开发服务器承载工程内 engine/）
```

- 前端**不直接碰文件系统**，所有特权操作经后端 API。
- 后端仅绑 `127.0.0.1`（本地应用，不外网）。
- 引擎预览是引擎自身，编辑器不重实现渲染。

---

## 4. 游戏工程模型

导入的「工程」= 符合下列样板的文件夹，根目录含 `*.vep` 工程文件（编辑器据此识别为项目）。

```
<游戏名称>/
├── <游戏名称>.vep        # 工程文件（真相源）：app / plugins / resource + author/version/thumbnail/addons
├── engine/              # 项目本地引擎（来自 valita-engine 包/版本）；预览与发布均以此为准
├── resources/           # 资源根；脚本 `bg/bg1.png` → <工程>/resources/bg/bg1.png
├── scenes/              # 场景/剧本；scenes/章节/xxx.vsc（或 .js）
├── ui/                  # 自定义页面等 UI 扩展（registerPage 构建器、HUD）
├── theme/               # 用户自定义主题（html+lua+css+json）；引擎内置 default 可复用
├── plugins/             # 用户 JS 插件（自定义指令 / 页面 / 生命周期钩子）
├── addons/              # 用户 Lua canvas 特效（独立 VM，加载后释放）
├── dist/                # 构建产物
└── package.json         # npm 打包
```

### 4.1 `.vep` schema（工程级真相源）

```json
{
  "app": {
    "name": "心之彼端",
    "theme": "default",
    "title": "心之彼端",
    "letterbox": "#000000",
    "window": { "width": 1280, "height": 720 }
  },
  "plugins":  ["tyranoCompat"],            // 启用的 JS 插件名（对应 plugins/<name>）
  "addons":   ["sakuraParticle"],          // 启用的 Lua 特效名（对应 addons/<name>）
  "resource": {
    "imagePrefix": "resources",
    "audioPrefix": "resources/audio",
    "videoPrefix": "resources/video"
  },
  "engine": {
    "textSpeed": 30,
    "autoMode": true,
    "saveSlot": 10
  },
  "author":  "林晚晚ss",
  "version": "0.1.0",
  "thumbnail": "auto"                      // auto | upload | cover | none（用户可配置）
}
```

- 编辑器**只改 `.vep`**；`.vep` 是整个工程的「描述 + 配置」单一来源（见第 14 节）。预览/构建时把 `.vep`（app/plugins/resource/addons/engine）合并生成为工程内 `engine.config.json`（其余字段用引擎默认）；`engine.config.json` 由构建生成、**不直接手改**。
- 资源解析：预览时 `ResourceConfig.imagePrefix = <工程绝对路径>/resources`，脚本 `bg/bg1.png` 映射到该目录（复用引擎 `resolveResourceUrl`）。
- `scenes/` 的 `.vsc` 经 `LoadVsc` 从文件读取（复用 `src/dsl`）；`.js` 场景作为代码处理。

### 4.2 文件夹职责

| 文件夹 | 职责 | 编辑器支持 |
|---|---|---|
| `engine/` | 项目本地引擎（valita-engine 包/版本）；预览与发布唯一基准 | 预览与构建均使用；随引擎版本升级 |
| `resources/` | 图片/音频/视频资源 | 资源导入、预览前缀 |
| `scenes/` | 剧本 `.vsc` / `.js`（可分子目录=章节） | 场景设计选项卡、代码选项卡 |
| `ui/` | 自定义页面（HUD / screen-layer） | 代码编辑、预览注入 |
| `theme/` | 用户主题（覆盖/扩展内置 default） | 新建主题向导、主题预览 |
| `plugins/` | JS 插件（自定义指令/页面/钩子） | 新建插件向导、启用管理 |
| `addons/` | Lua canvas 特效 | 新建 addon 向导、启用管理、独立 VM 加载 |
| `dist/` | 构建产物 | 只读展示 |
| `package.json` | npm 打包脚本 | 编辑/生成 |

---

## 5. 后端 harness（Express Router + 双挂载 + 安全）

### 5.1 挂载方式

单一 `apiRouter`（Express Router），两种挂载：

- **开发期**：`editor/vite.config.ts` 中 `configureServer(server)` 把 `apiRouter` 挂到 Vite dev server 中间件（`/api`、`/lsp-ws`）。同源、无 CORS、零额外进程、HMR 正常。
- **生产 / Electron**：独立 `node server/index.ts`，`express.static('dist/editor')` + 挂载同一 `apiRouter`，`listen(127.0.0.1, port)`；Electron 主进程 `require('./server')` 后 `win.loadURL`。

### 5.2 安全细则（防攻击）

- **路径越权防护**：任意 `path` 先 `decodeURIComponent` → `path.resolve(root, rel)`，断言 `resolved.startsWith(root + sep)`；拒绝 `..`、编码绕过（`%2e%2e`）、绝对路径。可选 `fs.realpath` 校验拒绝指向根外符号链接。
- **根白名单**：允许根来自 `projects.db` 的 `path`；`?project=` 必须命中已注册工程，否则 403。
- **写入限制**：`express.json({ limit: '5mb' })`；写入仍走根内解析 + 扩展名白名单（`.vsc/.js/.ts/.json/.html/.lua/.css/.png/.jpg/.mp3/.ogg/.mp4`）；禁止改写引擎运行时核心文件。
- **无危险调用**：不对任意输入 `exec`/`eval`；子进程（LSP/引擎）用固定命令 + 数组参数（`shell:false`）。
- **预览服务**：由后端起本地 dev server 承载工程内 `engine/`（同源、绑 `127.0.0.1`），不代理任何外站；注入 query 净化。
- **网络暴露**：绑 `127.0.0.1`；独立模式加 `helmet` 安全头、同源 CORS、`express-rate-limit`。
- **LSP 隔离**：addon/主题 Lua 跑在受限 VM，无 Node/fs 权限。

### 5.3 API 一览

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/api/fs/list?path=` | 目录树（过滤 `node_modules`/`.git`） |
| GET | `/api/fs/read?path=` | 读文本（大文件可 `?range=`） |
| POST | `/api/fs/write` | 写文件（建父目录） |
| POST | `/api/fs/mkdir` `/rename` `/remove` | 建/改名/删 |
| GET/POST/DELETE | `/api/projects` `/api/projects/:id` | 注册表 CRUD（导入=写记录；按 `path` 去重） |
| GET | `/api/preview?project=&scene=` | 预览（承载工程内 `engine/` 的开发服务器） |
| WS | `/api/lsp-ws`（或独立端口） | `.vsc` 语言服务通道 |

---

## 6. 项目中心（Project Hub）

- 启动时从 `projects.db` 读全部工程，渲染平铺卡片网格；「+」为卡片样式（新建向导 / 导入文件夹）。
- 卡片内容：**大图缩略** + 底部名称/作者/版本（取自 `.vep`）。
- 缩略图策略（`.vep.thumbnail`）：`auto`（引擎截图，Electron 用 `webview.capturePage()`，纯 web 降级 `cover`/`upload`）/ `upload`（用户上传图）/`cover`（取 `theme/` 封面）/`none`（占位）。
- 点击卡片 → 打开工作区并定位到该工程根。

---

## 7. 工作区 UI

- **header 菜单栏**：文件 / 编辑 / 视图 / 项目 / 工具 / 帮助（菜单项后续映射到 API 与向导）。
- **左侧文件浏览器**：工程根树（`engine/resources/scenes/ui/theme/plugins/addons/.vep/package.json`），展开/选中/右键（新建/重命名/删除/在选项卡打开）。
- **右侧选项卡编辑窗格**：
  - **场景设计选项卡**（每个 `.vsc` 一个）：左=解析出的节点树（复用 `src/dsl/vscParser.ts`），右=实时预览（工程内 `engine/` 开发服务器 `?project=&scene=`）；改脚本→防抖重编译→预览刷新；节点选中可定位/编辑。
  - **代码选项卡**：Monaco 编辑任意文件（`.vsc/.js/.json/.html/.lua/.css`），高亮 + 语言提示。
  - 切选项卡 = 切文件。

---

## 8. LSP（`.vsc` 语言服务器，三端复用）

`@valita/vsc-lsp` = 独立可复用包，同一服务器三种客户端：

```
.vsc LSP 服务器 (vscode-languageserver + ws)
 ├─ Web 编辑器   : monaco-languageclient → ws://127.0.0.1:<port>
 ├─ VSCode 插件  : vscode-languageclient → stdio（扩展 spawn 它）
 └─ IDEA 插件    : IntelliJ LSP 支持 / LSP4IJ → stdio
```

- 服务器进程：Node + `ws` + `vscode-languageserver`，自身起 WebSocket 端点；后端在编辑器启动时 `spawn` 并管生命周期（无 stdio 桥）。直接读盘做跨文件分析。
- **LSP 端口**：后端**动态分配空闲端口**作为 WS 端点（对应第 14 节决策），前端连接时由后端下发，避免固定端口冲突。
- 能力：补全（`@` 指令 + 字段）、悬停（文档来自 `docs/api` 与 `script.md`）、诊断（未知指令/类型错/`@jump` 指向不存在 `:label`/变量未声明）、跳转/重命名 `:label`。
- 复用 `src/dsl/vscParser.ts` 建 AST，不重写解析逻辑。
- VSCode / IDEA 扩展是薄客户端，用户不装编辑器也能用。

---

## 9. 插件系统

### 9.1 `plugins/`（JS 自定义插件）

- 格式：`plugins/<name>/index.js`（或 `.ts` 经构建）+ 可选 `manifest.json`（`name/version/description/main`）。
- 入口约定：`export function init(engineApi) { ... }`，`engineApi` 暴露 `registerInstructionHandler` / `registerPage` / `engineOpenScreen` / `getValue` 等（即 `window.ve` 与引擎全局）。
- 启用：`.vep.plugins` 列出启用的插件名；引擎 `initPlugins()` 仅加载 `plugins/` 下被启用的（复用现有 `pluginList`/`pluginHandlers` 机制）。
- 用途：自定义指令、自定义页面、生命周期钩子、UI 扩展。

### 9.2 `addons/`（Lua canvas 特效）

- 格式：文件夹 + `manifest.json` + Lua 入口文件，强制 Lua。
- `addons/<name>/manifest.json`：
  ```json
  {
    "name": "sakuraParticle",
    "version": "1.0.0",
    "description": "樱花粒子背景特效",
    "entry": "effect.lua",
    "hooks": ["effect:particle", "effect:quake"],
    "author": "..."
  }
  ```
- `addons/<name>/effect.lua`：通过引擎暴露的受限 Lua API 注册特效实现，例如：
  ```lua
  engine.registerEffect('particle', function(canvas, ctx, dt, params)
    -- 在 canvas 上绘制粒子
  end)
  ```
- **Lua VM 设计（已确认 · 注册即释放）**：每个 addon 用**独立 wasmoon VM 实例**（与主题 Lua VM 隔离，避免全局污染）；加载 `manifest.json` → 运行入口 Lua，Lua 经白名单 `engine` API（如 `engine.registerEffect(name, fn)`）把特效实现注册进引擎；注册时 Lua 闭包经 FFI 桥接为持久 **JS Canvas 回调**存入引擎特效表 → **立即关闭该 VM**（回收 wasm 内存）。运行时特效由 JS 回调驱动，不再依赖 Lua VM，多 addon 也不叠加内存开销。
- **作用范围（已确认 · 仅 canvas 特效）**：仅暴露白名单 `engine` API（effect / quake / camera / lens 等画面层 hook），无 Node/fs 权限；**不**开放对话/UI/指令层 hook。
- 启用：`.vep.addons` 列出启用的 addon 名。

---

## 10. 状态管理（zustand）

切片直接映射工程模型：

- `projects`：列表 / 当前工程 id / 导入。
- `fsTree`：按工程根展开状态。
- `editorTabs`：打开文档（path、dirty、mode: code|sceneDesign、activeId）。
- `sceneDesign`：当前场景节点树、选中节点、预览刷新令牌。
- `preview`：工程内 `engine/` 预览开发服务器 URL（`?project=&scene=`）、运行态。
- `lsp`：WS 连接状态。
- `settings`：缩略图策略等。

数据流：`/api/fs/*` → 写 store → 组件订阅；编辑防抖写回 `POST /api/fs/write` → 触发预览重编译。

---

## 11. 预览与发布

- **预览（MVP）**：使用**工程内 `engine/`**——后端起一个开发服务器承载工程目录，引擎入口加预览薄层，按 `?project=` 把 `ResourceConfig` 指向 `<工程>/resources`、从 `.vep` 读 app/plugins/resource/addons/engine 合并生成 `engine.config.json`、加载 `scenes/`、`ui/`、`theme/`、`plugins/`、`addons/`；`:3000` 仅用于引擎本体开发调试，绝不作为预览源。
- **发布**：构建时把引擎运行时拷入 `<工程>/engine/`、产物输出 `<工程>/dist/`、生成 `package.json` 脚本（沿用 `engine/` 与现有构建流程）。

---

## 12. 阶段路线图（M0–M6）

- **M0 脚手架**：`editor/`（Vite+React+TS）；后端 harness（Express Router + 双挂载 + 安全）；`projects.db`；项目中心（读 `.vep` 取名称/作者/版本 + 缩略图策略）；导入文件夹（校验 `*.vep`）；Monaco + `.vsc` Monarch 语法。
- **M1 文件浏览器 + 代码选项卡**：映射新树（含 `plugins/`、`addons/`）；打开 `.vsc/.js/.json/.lua/.css` 编辑/保存（经安全 API）。
- **M2 场景设计选项卡**：解析 `scenes/*.vsc` 节点树 + 预览到工程内 `engine/` 开发服务器（`?project=&scene=`）。
- **M3 LSP**：`@valita/vsc-lsp`（独立+WS）+ `monaco-languageclient`；随后补 **VSCode / IDEA** 客户端插件。
- **M4 创作向导**：新建主题（`theme/<name>/*`）、新建 JS 插件（`plugins/<name>/`）、新建 Lua addon（`addons/<name>/`，含 manifest 模板）、新建场景（`scenes/章节/xxx.vsc`）、资源导入 `resources/`、`.vep` 可视化编辑。
- **M5 构建/发布**：引擎拷 `engine/`、产物 `dist/`、`package.json` 脚本。
- **M6 收尾**：缩略图策略 UI、设置面板、工程导出。

---

## 13. 安全与威胁模型

| 威胁 | 缓解 |
|---|---|
| 路径遍历读/写工程外文件 | 根白名单 + `resolve`+前缀断言 + 拒绝 `..`/编码绕过/根外符号链接 |
| 任意命令执行 | 无 `exec`/`eval` 于用户输入；子进程固定命令+数组参数 |
| Lua 越权（插件/addon 碰 fs/Node） | 受限 wasmoon VM，仅白名单 `engine` API，无 Node/fs |
| 预览 XSS / 外站代理 | 预览由后端承载工程内 `engine/`（本地 dev server），不代理外站；注入 query 净化 |
| 服务外网暴露 | 绑 `127.0.0.1`；独立模式 helmet/同源 CORS/限流 |
| 超大请求 DoS | `express.json` 体积限制 + 限流 |

---

## 14. 设计决策记录（已确认）

全部关键决策均已确认：

- **`.vep` 定位**：整个工程的「描述 + 配置」单一来源；除工程结构描述外，可携带 `engine` 字段，构建时生成为工程内 `engine.config.json`。
- **预览引擎来源**：预览**必须**使用工程内 `engine/`，`:3000` 仅用于引擎本体开发调试。
- **LSP 端口**：后端动态分配空闲端口（避免固定端口冲突）。
- **addons Lua VM**：注册即释放（加载期桥接 Lua 闭包为持久 JS Canvas 回调，随后关闭 wasmoon VM）。
- **addons 钩子**：覆盖式 hook（白名单 `engine` API，注册同名实现替换默认特效）。
- **addons 作用范围**：仅 canvas 动画/特效（effect / quake / camera / lens）。
