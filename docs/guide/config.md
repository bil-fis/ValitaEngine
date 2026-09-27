# 配置文件

本文详细说明 `engine.config.json` 中每一个配置项的作用、类型与默认值。该文件在页面加载（`window.onload`）时由 `core.initConfig()` 读取，用于初始化舞台、主题、标题与留白颜色。

## 本文内容

- [文件位置与读取时机](#文件位置与读取时机)
- [app 段](#app-段)
- [plugins 段](#plugins-段)
- [resource 段](#resource-段)
- [主题与留白示例](#主题与留白示例)

## 文件位置与读取时机

配置文件位于仓库根目录 `engine.config.json`。引擎在 `window.onload` 中调用 `initConfig()`，
通过 `fetch('engine.config.json')` 读取并写入运行时配置对象 `cfg`。

> 注意：`initConfig()` 当前只解析 `app` 子树。`plugins` 与 `resource` 段不在此函数内解析，
> 而是由 `state.ts` 的默认值提供（插件仍会按 `plugins` 列表顺序加载，资源前缀可被用户脚本覆盖）。

## app 段

`app` 段控制引擎的初始化表现。下表列出全部字段。

| 字段 | 类型 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `app.name` | string | `Valita Engine` | 应用名称，仅用于展示（例如版本信息）。 |
| `app.version` | string | `0.0.1` | 版本号，仅用于展示。 |
| `app.theme` | string | `default` | 启用的主题名，对应 `themes/<name>/` 目录。引擎据此调用 `loadTheme()`。 |
| `app.title` | string | `Valita Engine` | 浏览器页面标题，引擎写入 `document.title`。 |
| `app.letterbox` | string | `#000` | 留白（letterbox 黑边）颜色，支持任意 CSS 颜色值（`#rrggbb`、`rgb()`、`#rrggbbaa` 半透明等）。该值经 `index.ts` 注入到 CSS 变量 `--vt-letterbox`，优先级高于任何样式表，**始终生效**。 |
| `app.window.width` | number | `1280` | 设计分辨率宽度（逻辑像素）。舞台按此尺寸等比缩放铺满窗口。 |
| `app.window.height` | number | `720` | 设计分辨率高度（逻辑像素）。 |
| `app.window.resizable` | boolean | `true` | 窗口是否可缩放（在 Electron 桌面壳中生效，浏览器中由 CSS `scale` 自适应）。 |

### 设计分辨率说明

`app.window.width` / `height` 定义的是**设计分辨率**，而非实际显示尺寸。引擎在 `fitStage()` 中
按 `min(窗口宽/设计宽, 窗口高/设计高)` 计算缩放比，等比缩放整个 `#valita-stage` 并居中，
四周留下的空隙即为 `app.letterbox` 所控制的颜色。所有坐标（立绘、图片层、UI 偏移）均基于设计分辨率，
由引擎自动换算到屏幕坐标。

### 留白颜色

`app.letterbox` 的值被写入 `:root` 上的内联样式 `--vt-letterbox`。`valita.main.css` 中
`html, body` 的 `background` 使用该变量。因此即便主题 CSS 想覆盖背景色，也无法盖过 `--vt-letterbox`

```json
{ "app": { "letterbox": "#1a1a2e" } }
```

```json
{ "app": { "letterbox": "rgb(20, 20, 40)" } }
```

```json
{ "app": { "letterbox": "#00000080" } }
```

## plugins 段

`plugins` 是一个脚本路径数组，引擎初始化后由 `initPlugins()` 按序加载（通过 `<script>` 标签注入，
全部 `onload` 后 `Promise` 才 resolve）。

```json
"plugins": [
  "plugins/ksConverter.js",
  "plugins/tyranoCompat.js"
]
```

- `plugins/ksConverter.js`：提供 `KSConverter`，把 `.ks` 文本转换为 Valita 指令数组。
- `plugins/tyranoCompat.js`：TyranoScript 兼容层，注册 Tyrano 风格的配置/按键/宏加载函数。

> 插件加载完成后，其暴露的全局（如 `KSConverter`）才可用，因此用户脚本通常在 `initPlugins()` 之后调用。

## resource 段

`resource` 定义各类资源的 URL 前缀，供 `utils.resolveResourceUrl` 等函数解析相对路径。
默认值如下，用户脚本可在运行时覆盖 `window.ResourceConfig`。

```json
"resource": {
  "bgPrefix":     "./data/bgimage/",
  "fgPrefix":     "./data/fgimage/",
  "bgmPrefix":    "./data/bgm/",
  "voicePrefix":  "./data/sound/voice/",
  "sndPrefix":    "./data/sound/",
  "videoPrefix":  "./data/video/",
  "imagePrefix":  "./data/image/"
}
```

| 前缀 | 用途 |
| --- | --- |
| `bgPrefix` | 背景图片 |
| `fgPrefix` | 前景/立绘图片 |
| `bgmPrefix` | 背景音乐 |
| `voicePrefix` | 角色语音 |
| `sndPrefix` | 音效 |
| `videoPrefix` | 视频 |
| `imagePrefix` | 通用图片层 |

当指令中的资源 URL 不以 `http`、`//` 或 `./` 开头时，引擎自动拼接对应前缀。例如
`bg('background.jpg')` 在 `bgPrefix` 为 `./data/bgimage/` 时解析为 `./data/bgimage/background.jpg`。

## 主题与留白示例

```json
{
  "app": {
    "theme": "light",
    "title": "我的视觉小说",
    "letterbox": "#1a1a2e"
  }
}
```

- 将 `app.theme` 改为 `"light"` 即可切换到亮色主题（复用 `default` 的组件结构，仅以亮色 `theme.css` 覆盖外观）。
- 将 `app.letterbox` 改为任意颜色即可改变游戏画面四周的留白颜色。

## 后续步骤

- 自定义界面外观：[主题系统](./theme.md)
- 了解脚本指令：[脚本系统](./script.md)
