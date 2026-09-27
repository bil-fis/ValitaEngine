# 快速开始

本文介绍如何安装 Valita Engine、在开发模式下运行、构建生产产物，并创建你的第一个剧本。

## 本文内容

- [环境要求](#环境要求)
- [安装](#安装)
- [开发模式运行](#开发模式运行)
- [构建生产产物](#构建生产产物)
- [项目结构](#项目结构)
- [第一个剧本](#第一个剧本)
- [后续步骤](#后续步骤)

## 环境要求

| 项目 | 要求 |
| --- | --- |
| Node.js | ≥ 20.19.0（推荐 LTS，如 v22 / v24） |
| 包管理器 | npm（随 Node 一同安装） |
| 浏览器 | 任意支持 ES Module 与现代 CSS 的浏览器 |

> Valita 使用 Vite 8 作为引擎构建工具，使用 VuePress 2 + vuepress-theme-plume 构建本文档。

## 安装

```bash
git clone https://github.com/bil-fis/ValitaEngine.git
cd ValitaEngine
npm install
```

`npm install` 会安装全部依赖，包括引擎运行时（Vite、ogv、wasmoon）与文档工具链（VuePress、plume 主题）。

## 开发模式运行

启动 Vite 开发服务器：

```bash
npm run dev
```

服务器默认运行在 `http://localhost:3000`。开发模式下：

- 引擎通过虚拟路径映射实时加载源码（`src/engine/index.ts` 等），修改即热更新；
- 主题通过 `fetch('/themes/<name>/...')` 实时加载，便于调试主题外观。

若要在桌面壳（Electron）中运行：

```bash
npm run electron:dev   # 需先启动一个 dev 服务器
```

Electron 窗口以 `nodeIntegration: true` 打开 `http://localhost:3000`，渲染进程可直接运行引擎。

## 构建生产产物

```bash
npm run build
```

`npm run build` 的执行流程：

1. `vite.config.js` 的 `inline-themes` 插件在打包前调用 `scripts/inline-themes.mjs`，
   把 `themes/` 下所有主题的 **组件 HTML / 逻辑（lua|js）/ theme.css** 内联进 `src/engine/themes.inline.ts`；
2. Vite 以 `lib` 模式将 `src/engine/index.ts` 打包为单文件 IIFE `dist/engine/valita.main.js`；
3. `copy-static` 插件把 `index.html`、`engine.config.json`、用户脚本、插件、字体、语言包、
   `glue.wasm` 与 `ogv` 运行时拷贝到 `dist/`；
4. 再把 `dist/engine/valita.main.js` 复制一份到仓库根的 `engine/valita.main.js`，便于非构建场景直接引用。

由于主题已在构建期内联，分发 `dist/` 时**无需携带 `themes/` 目录**，运行期不再发起任何 `fetch('/themes/...')` 请求。

> 仅重新生成主题内联文件（不跑完整构建）可用 `npm run build:themes`。

## 项目结构

```
ValitaEngine/
├── src/
│   ├── engine/             # 引擎核心（TypeScript）：core / theme / dialogue / script / character …
│   ├── plugins/            # 插件（纯 JS）：ksConverter / tyranoCompat
│   ├── styles/             # 引擎基础 CSS（valita.main.css）
│   └── assets/             # 字体、图标
├── themes/                 # 主题：default / light（html + lua + css + theme.json）
├── dist/                   # 构建产物（含内联主题）
├── engine/                 # 仓库根产物副本（engine/valita.main.js）
├── userscripts/            # 用户脚本（main.js）
├── docs/                   # 文档（VuePress + theme-plume）
├── scripts/                # 构建脚本（inline-themes.mjs）
└── engine.config.json      # 引擎配置（主题 / 标题 / 留白颜色 / 分辨率 …）
```

## 第一个剧本

编辑 `engine.config.json` 选择主题与标题：

```json
{
  "app": {
    "name": "My Game",
    "theme": "default",
    "title": "我的视觉小说",
    "letterbox": "#000000",
    "window": { "width": 1280, "height": 720 }
  }
}
```

在 `userscripts/main.js` 中编写你的启动脚本：

```js
(async function () {
  // 设置资源路径（可选，默认见 engine.config.json 的 resource 段）
  window.ResourceConfig = { ... };

  // 加载 Tyrano 风格配置（可选）
  await loadTyranoConfig();

  // 读取 .ks 剧本并转换为指令数组
  var resp = await fetch('demo/out/data/scenario/first.ks');
  var result = KSConverter.toInstructions(await resp.text());
  defineScript('game', result.instructions);

  // 启动
  goScript('game');
})();
```

若不使用 `.ks`，也可直接构造指令数组并启动：

```js
(async function () {
  var script = [
    { type: 'bg', url: 'background.jpg' },
    { type: 'say', name: 'Alice', text: '你好，世界！' },
  ];
  defineScript('game', script);
  goScript('game');
})();
```

每条指令的字段与可用类型请参考 [脚本系统](./script.md)；引擎全部 API 见 [API 文档](../api/overview.md)。

## 后续步骤

- 了解完整配置项：[配置文件](./config.md)
- 自定义界面外观：[主题系统](./theme.md)
- 用 Lua 编写主题逻辑：[Lua 运行时](./lua.md)
- 直接运行既有 Tyrano 剧本：[Tyrano 兼容](./tyrano.md)
