# 主题系统

本文说明 Valita 的主题机制：引擎负责业务逻辑，主题只负责 UI 结构与外观。一个主题由一组
**组件 HTML + 组件逻辑（lua|js）+ theme.css** 构成，并通过 `theme.json` 清单描述。

## 本文内容

- [设计理念](#设计理念)
- [目录结构](#目录结构)
- [theme.json 清单](#themejson-清单)
- [组件槽位](#组件槽位)
- [组件 HTML 与声明式交互](#组件-html-与声明式交互)
- [组件逻辑（lua / js）](#组件逻辑lua--js)
- [主题内联进 JS（构建期）](#主题内联进-js构建期)
- [自定义新主题](#自定义新主题)

## 设计理念

Valita 采用「引擎持有逻辑、主题负责外观」的分层：

- **引擎**：实现对话、立绘、背景、音频、视频、存档、跳转等业务能力，并通过全局函数暴露。
- **主题**：提供 UI 的 HTML 结构、CSS 样式与少量纯展示逻辑，通过 `themeApi` 与引擎交互，
  不实现业务。这样可以在不改动引擎的情况下，完全重做界面外观。

这种分层带来的直接好处是 **主题可编译进 JS**（见[主题内联进 JS](#主题内联进-js构建期)），
分发时无需携带 `themes/` 目录。

## 目录结构

```
themes/
├── default/                # 默认（暗色）主题
│   ├── theme.json          # 主题清单
│   ├── theme.css           # 主题样式（覆盖引擎基础样式）
│   └── components/         # 各 UI 组件
│       ├── dialog.html      # 对话框结构
│       ├── dialog.lua       # 对话框逻辑（纯展示特效）
│       ├── controlbar.html
│       ├── controlbar.lua
│       ├── title.html / title.lua
│       ├── history.html / history.lua
│       ├── settings.html / settings.lua
│       ├── cg.html / cg.lua
│       └── choice.html / choice.lua
└── light/                  # 亮色主题（仅覆盖 css，复用 default 组件）
    ├── theme.json
    └── theme.css
```

## theme.json 清单

```json
{
  "name": "default",
  "apiVersion": "1.0.0",
  "description": "Valita 引擎默认主题",
  "design": { "width": 1280, "height": 720 },
  "components": {
    "dialog":     { "html": "components/dialog.html",     "logic": "components/dialog.lua" },
    "controlbar": { "html": "components/controlbar.html", "logic": "components/controlbar.lua" },
    "choice":     { "html": "components/choice.html",     "logic": "components/choice.lua" }
  }
}
```

| 字段 | 类型 | 说明 |
| --- | --- | --- |
| `name` | string | 主题名，应与目录名一致。 |
| `apiVersion` | string | 主题契约版本（如 `1.0.0`）。引擎内部重构时不得破坏该契约。 |
| `description` | string | 主题描述。 |
| `design` | `{width,height}` | 可选。若指定，加载主题时覆盖 `cfg.designWidth/Height` 并重排舞台 `fitStage()`。 |
| `components` | object | 组件映射：`组件名 → { html, logic }`。 |

### components 字段

`components` 下每个键对应引擎的一个 UI 槽位（见[组件槽位](#组件槽位)）。`html` 与 `logic` 路径
**相对于主题目录解析**，因此亮色主题可写为 `"../default/components/dialog.html"` 直接复用默认组件结构：

```json
{
  "components": {
    "dialog":     { "html": "../default/components/dialog.html",     "logic": "../default/components/dialog.lua" },
    "controlbar": { "html": "../default/components/controlbar.html", "logic": "../default/components/controlbar.lua" }
  }
}
```

`logic` 的扩展名决定运行方式：`.lua` 经 wasmoon 运行，`.js` 需导出 `init(api, root, ctx)` 供引擎动态 `import`。

## 组件槽位

引擎为每个主题组件预留一个 DOM 槽位，加载主题时把组件 HTML 注入其中：

| 组件名 | 对应槽位 / 说明 |
| --- | --- |
| `dialog` | 对话框容器（`.dialog-wrapper`）。注入后引擎把 `name-tag` / `message` / `next-indicator` 重指到主题节点。 |
| `controlbar` | 控制栏（`.control-bar`）。 |
| `title` | 标题屏菜单（`.title-screen`）。 |
| `history` | 历史面板（`#history-panel`）。 |
| `settings` | 设置面板（`#settings-panel`）。 |
| `cg` | CG 鉴赏画廊（`.cg-gallery`）。 |
| `choice` | 选项覆盖层（`.choice-container`）。 |

若某槽位主题未提供 HTML，引擎回退到内置实现（暗色基础样式）。

## 组件 HTML 与声明式交互

组件的 HTML 只描述结构，交互通过 `data-action` 声明式绑定到引擎 `themeApi`，无需手写事件监听。

```html
<div class="dialog-box" data-action="advance">
  <div class="name-tag"></div>
  <div class="message"></div>
  <div class="next-indicator" data-action="advance">▼</div>
</div>
```

`bindActions(root)` 会扫描 `[data-action]` 并绑定：

| 声明 | 等价调用 |
| --- | --- |
| `data-action="advance"` | `api.advance()`（推进剧情） |
| `data-action="control" data-control="skip"` | `api.control('skip')` |
| `data-action="openHistory"` | `api.openHistory()` |
| `data-action="closeHistory"` | `api.closeHistory()` |
| `data-action="openSettings"` | `api.openSettings()` |
| `data-action="closeSettings"` | `api.closeSettings()` |
| `data-action="openCG"` | `api.openCG()` |
| `data-action="closeCG"` | `api.closeCG()` |

可选属性：

- `data-event`：事件名，默认 `click`。
- `data-arg`：逗号分隔的参数，传给对应 `api` 方法。

## 组件逻辑（lua / js）

组件逻辑**只负责 UI 自身特效**，不实现业务（显示立绘、对话等业务由引擎指令驱动）。
逻辑在组件首次挂载时执行一次（重复挂载去重）。

### Lua 逻辑

Lua 经 wasmoon 在 WebAssembly 中运行，沙箱仅暴露三个全局：`api`、`root`、`comp`。
`api` 即 `themeApi`，`root` 为挂载该组件的 DOM 元素，`comp` 为组件名。

```lua
api.events.on('onDialog', function(text, name)
  print('[lua-theme] onDialog:', name, '->', text)
end)
print('[lua-theme] dialog.lua loaded OK')
```

> Lua 运行时的完整 API 见 [Lua 运行时](./lua.md)。

### JavaScript 逻辑

组件逻辑若为 `.js`，需导出 `init` 函数：

```js
export function init(api, root, ctx) {
  console.log('[js-theme]', ctx.comp, 'mounted', root);
}
```

引擎通过 Blob 动态 `import` 该模块并调用 `init(api, root, { comp })`。

## 主题内联进 JS（构建期）

开发模式与构建模式走两条路径：

- **开发模式**：引擎通过 `fetch('/themes/<name>/theme.json')` 及组件文件实时加载，便于热改。
- **构建模式**：`scripts/inline-themes.mjs` 读取 `themes/` 下所有主题的 html / 逻辑 / css 为字符串，
  生成 `src/engine/themes.inline.ts`，其中对每个主题调用 `registerInlinedTheme(name, manifest, registry, css)`。
  `index.ts` 在构建期（`__INLINE_THEMES__` 为真）动态 `import('./themes.inline')` 注册主题，
  随后 `loadTheme` 直接走内联注册表，**全程不再发任何网络请求**。

因此分发构建产物时：

- 不需要携带 `themes/` 目录；
- 修改主题后需重新 `npm run build`（或 `npm run build:themes`）才会生效。

## 自定义新主题

1. 在 `themes/` 下新建 `<your-theme>/`，放置 `theme.json` 与 `theme.css`；
2. 组件可复用默认主题（`"../default/components/xxx.html"`），亦可自建；
3. 在 `engine.config.json` 的 `app.theme` 指向 `<your-theme>`；
4. 重新构建即可。

## 后续步骤

- 用 Lua 编写主题逻辑：[Lua 运行时](./lua.md)
- 查看完整配置项：[配置文件](./config.md)
