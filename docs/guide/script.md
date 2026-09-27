# 脚本编写

Valita 提供**两种**驱动引擎的方式，可混用：

- **JavaScript 脚本**（`userscripts/main.js`）：直接调用引擎全局函数，用于注册剧本、自定义页面、读写变量、绑定事件等。
- **DSL 剧本**（`.vsc`）：声明式文本指令，由 Vite 插件在开发期解析、生产期编译为二进制（VSB）。

两种方式的产物都是同一套「指令数组 `Instruction[]`」，引擎运行时只认数组。本文分两节，逐一介绍可用函数与指令。

## 本文内容

- [一、JavaScript 脚本](#一javascript-脚本)
  - [1.1 启动与加载剧本](#11-启动与加载剧本)
  - [1.2 自定义页面（screen-layer）](#12-自定义页面screen-layer)
  - [1.3 变量、开关与表达式](#13-变量开关与表达式)
  - [1.4 角色、CG 与设置](#14-角色cg-与设置)
  - [1.5 流程跳转](#15-流程跳转)
  - [1.6 自定义指令（插件）](#16-自定义指令插件)
  - [1.7 全局状态对象速查](#17-全局状态对象速查)
- [二、DSL 语法（.vsc）](#二dsl-语法vsc)
  - [2.1 文件与通用语法](#21-文件与通用语法)
  - [2.2 流程控制](#22-流程控制)
  - [2.3 变量与条件](#23-变量与条件)
  - [2.4 对话与文本](#24-对话与文本)
  - [2.5 媒体](#25-媒体)
  - [2.6 角色](#26-角色)
  - [2.7 画面特效](#27-画面特效)
  - [2.8 自定义页面与 UI](#28-自定义页面与-ui)
  - [2.9 系统指令](#29-系统指令)
  - [2.10 选项参数速查](#210-选项参数速查)

---

# 一、JavaScript 脚本

引擎在加载时（`src/engine/index.ts`）把各模块的函数批量挂到 `window`，因此 `userscripts/main.js` 里可直接调用它们；同时把关键 API 聚合到 `window.ve`，脚本编写优先使用 `window.ve`。

## 1.1 启动与加载剧本

### `LoadVsc(name, input)`

统一加载入口，按输入类型自动分发，返回注册后的指令数组。

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 脚本名（上下文名），如 `'game'` |
| `input` | `Instruction[]` \| `string` \| `Uint8Array` | 指令数组 / VSC 文本 / VSB 二进制 |

- `Instruction[]` → 直接 `defineScript`；
- `string`（含 `@` 命令或换行）→ 当 VSC 源码解析；否则尝试当作 JSON 数组文本；
- `Uint8Array` → 当 VSB 二进制解码。

```js
import script from './game.vsc';   // 默认导出 = Instruction[]
LoadVsc('game', script);           // 注册（HMR / Compile 模式通用）
startGame();                        // 启动
```

### `defineScript(name, instructions)`

注册一个脚本（指令数组）。首个注册的脚本会成为当前活动上下文（`S.activeContext`）。等价于 `LoadVsc(name, arr)` 的数组分支。

```js
defineScript('game', [
  { type: 'bg', url: 'school.jpg' },
  { type: 'say', name: 'Alice', text: '你好，世界！' },
]);
```

### `goScript(name, label?)`

切换到指定脚本上下文并从 `label` 处开始执行。会保存/恢复当前上下文的脚本与指针，支持 `onLeave` / `onEnter` 钩子。

```js
goScript('game');            // 从头播放
goScript('game', 'secret');  // 从 :secret 节开始
```

### `closePage()`

返回上一个页面上下文（`ctx.previous`）。常用于 HTML 页面（见 [`loadPage`](#loadpage-name-url-options)）内的「关闭」按钮。

### `loadPage(name, url, options?)`

加载一个 HTML 页面作为独立的 `type:'html'` 上下文（`#page-<name>`），支持模板渲染（`$.templates`）与内联 `<script>`；用于独立系统界面（地图、背包等静态页面）。

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 页面上下文名 |
| `url` | `string` | HTML 文件 URL |
| `options` | `{ data?, onLoad? }` | 模板数据 / 加载完成回调 |

```js
loadPage('map', 'pages/map.html', { data: { unlocked: ['a','b'] } });
```

### `startGame()`

移除标题屏、显示对话界面、停止音频与打字机、**重置运行态**（`currentInstruction=0`、清空历史、关闭跳过模式）并从头执行当前上下文。DSL 无对应指令，通常由 `engine.config.json` 的标题菜单「New Game」调用。

### `backToTitle()`

跳回标题剧本（`cfg.titleScenarioFile`）。等价于 `jumpToScenarioLabel(titleScenarioFile, '')`。

## 1.2 自定义页面（screen-layer）

> **关键**：页面 UI 由**构建器函数**（返回 DOM 元素）定义。函数无法序列化进 `.vsc`，因此页面必须在 JS 侧注册；`.vsc` 只负责「打开 / 关闭」。

### `registerPage(name, builder)`

注册一个名为 `name` 的自定义页面。构建器 `builder()` 必须返回一个 DOM 元素（或 `null`）。注册信息存入 `window.__vePages`。

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 页面名（供 `openScreen` 引用） |
| `builder` | `() => HTMLElement \| null` | 返回页面根元素的函数 |

```js
window.registerPage('map', () => {
  const d = document.createElement('div');
  d.className = 'vt-page';
  d.innerHTML = `
    <h1>世界地图</h1>
    <button class="menu_close">关闭</button>
    <div id="map-nodes">…</div>`;
  return d;                 // 必须返回 DOM 元素
});
```

> 推荐写法：`window.ve.registerPage(name, builder)`（见 [window.ve 聚合对象](#windowve-聚合对象)）。

### `engineOpenScreen(name)`  /  `window.ve.openScreen(name)`

打开已注册的自定义页面：清空 `screen-layer` 并调用对应构建器，将返回元素挂载后显示。只操作页面层，**不影响常驻 HUD 层**。

```js
window.ve.openScreen('map');   // 或 engineOpenScreen('map')
```

### `engineCloseScreen()`  /  `window.ve.closeScreen()`

隐藏页面层（不触达 HUD 层）。

### `engineSetCustomUI(html, option)`  /  `window.ve.setCustomUI(html, option)`

注入**常驻 HUD 浮层**（独立于 `screen-layer`，不会被 `openScreen`/`closeScreen` 清空）。`html` 可为字符串或 DOM 元素。

| 参数 | 类型 | 说明 |
| --- | --- | --- |
| `html` | `string \| HTMLElement` | 浮层内容 |
| `option.block` | `boolean` | `true` 时阻断对话推进（如全屏菜单）；默认 `false` |

```js
window.ve.setCustomUI('<div id="hud-hp">HP: 100</div>');
```

### `window.ve` 聚合对象

引擎已将常用 API 聚合到 `window.ve`（脚本编写优先用这套）：

| 成员 | 对应引擎函数 | 说明 |
| --- | --- | --- |
| `ve.registerPage(name, builder)` | `registerPage` | 注册自定义页面 |
| `ve.openScreen(name)` | `engineOpenScreen` | 打开页面 |
| `ve.closeScreen()` | `engineCloseScreen` | 关闭页面 |
| `ve.setCustomUI(html, opt)` | `engineSetCustomUI` | 常驻 HUD |
| `ve.getValue(key)` | `getValue` | 读变量 |
| `ve.getSwitch(key)` | `getSwitch` | 读开关 |
| `ve.setValue(key, v)` | `engineSetValue` | 写变量 |
| `ve.pushValue(key, v)` | `enginePushValue` | 数组变量追加 |
| `ve.setSwitch(key, v)` | `engineSetSwitch` | 写开关 |
| `ve.openSettings()` | `openSettings` | 打开设置面板 |
| `ve.regCharacter(...)` | `regCharacter` | 注册角色 |
| `ve.cgList` | `cgList` | CG 鉴赏数组（可 `push`） |

### 页面内自动绑定

构建器里带以下 `class` 的元素会被自动绑定行为（见 `src/engine/context.ts` 的 `bindPageHooks`）：

| class | 行为 |
| --- | --- |
| `menu_close` | 关闭页面（`closePage`） |
| `menu_save` | 存档并关闭 |
| `menu_load` | 读档并关闭 |
| `menu_back_title` | 返回标题 |

```html
<button class="menu_close">返回</button>
<button class="menu_back_title">回标题</button>
```

## 1.3 变量、开关与表达式

引擎提供三层持久化状态，可在 JS 与 DSL 中访问：`sf.`（localStorage 持久）、`f.`（内存普通变量）、`tf.`（内存临时变量）。

### `getValue(key)`  /  `ve.getValue(key)`

读取变量。`key` 支持 `sf.x` / `f.x` / `tf.x` 前缀，否则读 `variables` 袋。

```js
const score = window.ve.getValue('f.score');     // 内存变量
const flag  = window.ve.getValue('sf.unlocked'); // 持久变量
```

### `getSwitch(key)`  /  `ve.getSwitch(key)`

读取布尔开关，返回 `boolean`。

### `engineSetValue(k, v)`  /  `ve.setValue(k, v)`

写入变量。`k` 带前缀时写入对应作用域（`sf.` 会同步 `localStorage`）。

```js
window.ve.setValue('f.score', 100);
window.ve.setValue('sf.unlocked', true);   // 持久化
```

### `enginePushValue(k, v)`  /  `ve.pushValue(k, v)`

向数组变量追加元素（不存在则先初始化为 `[]`）。

```js
window.ve.pushValue('f.visited', 'school');
```

### `engineSetSwitch(k, v)`  /  `ve.setSwitch(k, v)`

写入布尔开关（`!!v`）。

### `evalExpr(expr)`

在 `sf/f/tf` 作用域求值表达式，等价于 `new Function('sf','f','tf','return (' + expr + ')')`。用于需要动态计算的场景。

```js
const dmg = evalExpr('f.atk - f.def');
```

## 1.4 角色、CG 与设置

### `regCharacter(name, displayName, key, config)`

注册角色（含差分 / 立绘配置）。`config` 同 `setCharacter` 的 `options`（见 [2.6 角色](#26-角色)）。

```js
window.ve.regCharacter('alice', '爱丽丝', 'alice', {
  stand: 'char/alice.png',
  faces: { smile: 'char/alice_smile.png' },
});
```

### `unlockCG(id)`  /  `openCGGallery()`

解锁 / 打开 CG 鉴赏。也可直接操作 `ve.cgList.push({ id, storage: [...] })`。

```js
window.ve.unlockCG('secret_cg');   // 或 cgList.push({ id:'secret_cg', storage:['cg/1.jpg'] })
window.openCGGallery();            // 打开鉴赏界面（DSL 用 @openCG）
```

### `openSettings()`  /  `ve.openSettings()`

打开设置面板（文字速度、音量、跳过等）。DSL 用 `@showmenu`。

## 1.5 流程跳转

### `jumpToLabel(label)`

在当前脚本内跳转到 `:label` 节并立即执行（入口式，忽略 `autoin`）。

### `jumpToScenarioLabel(file, label)`

跨文件跳转到外部场景的 `:label` 节，加载前停止 BGM、显示遮罩。

```js
jumpToScenarioLabel('data/scenario/extra.ks', 'secret');
```

## 1.6 自定义指令（插件）

### `registerInstructionHandler(type, handler)`

注册新的指令类型；`handler` 接收整条指令对象，优先级高于内置实现。详见 [插件系统](../api/plugin.md)。

```js
registerInstructionHandler('myCmd', function (ins) {
  console.log('自定义指令:', ins.options);
});
```

## 1.7 全局状态对象速查

以下状态对象也暴露为全局，可读取或覆写：

| 对象 | 说明 |
| --- | --- |
| `cfg` | 运行时配置（设计分辨率、主题、标题、留白） |
| `config` | 用户配置（`typeSpeed`、`globalCharScale` 等） |
| `gameState` | 游戏状态（历史、静音、跳过模式、音量、当前行索引） |
| `variables` / `switchesState` | 变量 / 开关（`f.` / `sf.` / `tf.`） |
| `ResourceConfig` | 资源 URL 前缀（可覆盖） |
| `scriptContexts` / `callStack` / `sleepStack` | 脚本运行内部状态 |
| `sf` / `f` / `tf` | 三套变量作用域（内存 / 持久 / 临时） |
| `cgList` | CG 鉴赏数组 |

> 其余引擎模块函数（如 `showCharacter`、`playBgm`、`loadBackground`、`createButton`）同样挂到 `window`，可直接调用；完整列表见 [API 总览](../api/overview.md)。

---

# 二、DSL 语法（.vsc）

`.vsc` 是声明式文本剧本。一个最小示例：

```vsc
@title "心之彼端"

:start
@bg "school.jpg" method="fade" time=800
@bgm "ambient.ogg" loop
@say "Alice" "今天的天台，风很温柔呢。"
@jmp secret

:secret
@say "旁白" "你与她的心更近了一步。"
@openScreen map
```

## 2.1 文件与通用语法

| 写法 | 含义 |
| --- | --- |
| `// ...` 或 `# ...` | 整行注释 |
| 空行 | 忽略 |
| `@title/@author/@version/@summary/@engine/@name "..."` | 元数据，归入 `meta` |
| `@cmd 位置参数 "字符串" key=value ...` | 指令；位置参数按命令映射到字段，`key=value` 中展示类参数归入 `option`（button/glink 归入 `options`） |
| `:name [autoin]` | 节锚点（见 [2.2](#22-流程控制)） |

- **字符串**：用 `"` 或 `'` 包裹，支持 `\"` 转义。
- **数值 / 布尔**：`10`、`true`/`false` 自动识别；位置参数与 `value=` 均生效。
- **布尔简写**：`loop` `wait` `reset` `muted` `reflect` `cross` 可省略 `=true` 直接写。
- **动态值**：任意字段可写成 `{ __dyn: "表达式" }`，执行前由 `evalExpr` 在 `sf/f/tf` 作用域求值。

### 节（section）与 `autoin`

每个 `:name` 是一个**节**。默认情况下，线性流到达一个非 `autoin` 的节时**不会自动进入**——点击「下一步」不会跳进该节，必须显式 `@jmp` / `@jump` 切换；只有带 `autoin` 的节会顺延播放。脚本**入口**（第一条指令）永远进入，因此以 `:name` 开头的入口节也能正常播放。

```vsc
:start
@say "A" "你好"

:jumphere            ; 非 autoin 节，线性流不会自动进入
@say "B" "（需显式 @jmp jumphere 才播放）"

:secret
@say "旁白" "心更近了一步。"

:epilogue autoin     ; autoin：上一节结束后自动进入
@say "C" "尾声"
```

> 引擎内部 `@if` 合成的标签已自动标 `autoin`，分支控制流不受影响。

当线性流（未显式 `@jmp`/`@jump`）走到一个**非 `autoin`** 节时，当前剧情分支在此结束：引擎不会自动进入该节，而是让「下一步」指示器显示 **END**（点击不会进入该节）。要继续需显式 `@jmp`/`@jump` 到目标节。

```vsc
:start
@say "A" "你好"

:secret            ; 线性流到此停止，指示器显示 END
@say "旁白" "（需显式 @jmp secret 才进入）"
```

## 2.2 流程控制

| 指令 | 字段 | 说明 |
| --- | --- | --- |
| `:name [autoin]` | — | 节锚点 |
| `@jump label` | `label` | 跳转到 `:label` 节（入口式） |
| `@jmp label` | `label` | `jump` 的别名 |
| `@call file label` | `file?, label` | 调用外部 / 同文件节，保留返回点（`return` 返回），支持跨文件嵌套 |
| `@return` | — | 从 `call` 返回；或结束 `sleepgame` 子场景 |
| `@if 条件 -> label` | `cond, label` | 条件跳转简写（可配 `@else -> label` / `@endif`） |
| `@if 条件` … `@else` … `@endif` | — | 条件块（内联，自动展开为合成标签） |
| `@choice "提示"?` 后每行 `- "文本" -> label` | `options[]` | 选项分支，点击后跳 `opt.jump` 或调用 `opt.function`；自动暂停跳过模式 |
| `@sleepgame file label` | `file, label` | 暂停主流程打开子场景（自定义页面），`awakegame` 恢复 |
| `@awakegame` | — | 关闭子场景，恢复主流程 |

```vsc
@if f.score >= 100 -> good_end
@if metAlice && sf.visited.includes("school") -> secret

@choice "要靠近她吗？"
- "主动搭话" -> approach
- "静静看着" -> watch

:approach autoin
@say "Alice" "……你也在啊。"
```

## 2.3 变量与条件

| 指令 | 字段 | 说明 |
| --- | --- | --- |
| `@setValue key value` | `key, value` | 写变量（`value` 自动识别数字 / 布尔 / 字符串；`key` 可带 `sf./f./tf.` 前缀） |
| `@setSwitch key value` | `key, value` | 写布尔开关 |
| `@pushValue key value` | `key, value` | 向数组变量追加元素 |
| `@if 条件 ...` | `cond` | 条件分支 / 跳转，见 [2.2](#22-流程控制) |
| `@eval 代码` | `code` | 以 `new Function('sf','f','tf', code)` 执行任意 JS（高级脚本） |

条件表达式在 `sf/f/tf` 作用域求值，支持 `== != >= <= > <` 与 `&& ||`，裸变量名查 `variables` 袋：

```vsc
@setValue f.score 10
@setSwitch metAlice true
@pushValue f.visited "school"
@if f.score >= 10 && metAlice -> good_end
@eval sf.unlocked = true; window.ve.pushValue('f.log', 'ok');
```

## 2.4 对话与文本

| 指令 | 字段 | 说明 |
| --- | --- | --- |
| `@say name "文本"` | `name, text, voice?` | 立绘对白（打字机），触发 `onDialog`，等待点击 |
| `@waitClick` | — | 等待一次点击（如 `[s]` 停顿） |
| `@mtext "文本" [wait]` | `text, option{wait}` | 瞬时静态文字，可阻塞 |
| `@ptext "文本"` | `text, option` | 持久静态文字（不阻塞、不自动清除） |
| `@clearText` | — | 清空静态文字与 UI 按钮 |

## 2.5 媒体

| 指令 | 字段 | 说明 |
| --- | --- | --- |
| `@bg url` | `url, option{method,time}` | 设置背景（支持过渡） |
| `@bgNext url` | `url` | 双缓冲下一层背景 |
| `@bgSwitch` | — | 切换背景层 |
| `@bgm url` | `url, option{loop,volume,fade,fadein,fadeout,buf}` | 背景音乐 |
| `@stopBgm` | `option{fadeout,time}` | 停止 BGM |
| `@voice url` | `url` | 语音 |
| `@stopVoice` | — | 停止语音 |
| `@snd url` | `url, option{buf,volume,loop,fadein}` | 音效 |
| `@stopSnd` | — | 停止全部音效 |
| `@stopSeCmd buf` | `buf, option` | 停止指定声道音效 |
| `@video url` | `option` | 视频（阻塞播放，可点击跳过） |
| `@stopVideo` | — | 停止视频 |
| `@bgmovie url` | `url, option` | 背景视频 |
| `@bgmovieOff` | `option` | 停止背景视频 |
| `@preload first=[...] rest=[...]` | `first, rest` | 预加载图片（首屏 / 后台） |

## 2.6 角色

| 指令 | 字段 | 说明 |
| --- | --- | --- |
| `@char name` / `@showCharacter name` | `name, option{position,left,top,width,height,wait}` | 显示立绘，可阻塞等待加载 |
| `@hideCharacter name` | `name` | 隐藏立绘 |
| `@hideAllCharacters [time] [wait]` | `time?, wait?` | 批量隐藏 |
| `@setCharacter name` | `name, options` | 注册角色（差分 / 立绘配置） |
| `@setCostume name costume` | `name, costume` | 切换分层角色服装 |
| `@charFace name face` | `name, face, position?` | 切换表情 |
| `@moveChar name` | `name, option{left,top,time,effect,wait}` | 缓动移动 |
| `@shakeChar name` | `name, option` | 抖动立绘 |
| `@anim name anim` | `name, anim, options{duration,onComplete}` | 播放动画，结束推进 |
| `@setCharScale name scale` | `name, scale` | 单角色缩放 |
| `@setGlobalCharScale scale` | `scale` | 全局立绘缩放 |
| `@resetChar name` | `name` | 重置角色 |

## 2.7 画面特效

| 指令 | 字段 | 说明 |
| --- | --- | --- |
| `@mask color` | `color, option{time}` | 遮罩淡入（`color` 如 `#000000`） |
| `@maskOff` | `option{time}` | 遮罩淡出 |
| `@quake` | `option{intensity,strength,noise,duration}` | 震屏 |
| `@effect name` | `effect, options` | 启动画布特效 |
| `@stopEffect` | — | 停止画布特效 |
| `@moveBg` / `@bgMovable` / `@lensMoveBg` / `@cameraMove` / `@lens` | `option, enabled` | 背景 / 镜头移动、可动开关、镜头复位（`lens reset`） |

## 2.8 自定义页面与 UI

| 指令 | 字段 | 说明 |
| --- | --- | --- |
| `@openScreen name` | `name` | 打开 JS 侧 `registerPage` 注册的页面（暂停在页面上） |
| `@closeScreen` | — | 关闭页面层 |
| `@setCustomUI "<html>"` | `html, option{block}` | 注入常驻 HUD 浮层（`block=true` 阻断对话） |
| `@button name ...` | `ins` | 创建 UI 按钮（点击可 `jump`） |
| `@glink name ...` | `ins` | 图文按钮（Tyrano `glink`），累积显示 |
| `@input` | `ins` | 文本输入弹窗 |
| `@qte` | `ins` | QTE 限时点击挑战 |
| `@image url` | `url, option` | 图片层显示 |
| `@freeimage` | `layer?, page?` | 释放图片层 |
| `@freeelement name` | `name` | 移除匹配 `data-name` 的静态文字元素 |

> 页面 UI 的构建器必须在 JS 侧（`window.ve.registerPage`）注册，DSL 仅负责开关。

## 2.9 系统指令

| 指令 | 字段 | 说明 |
| --- | --- | --- |
| `@title option` | `option` | 显示标题屏 |
| `@wait duration` | `duration` | 延迟（毫秒） |
| `@showload` / `@showsave` | — | 读档 / 存档界面 |
| `@showmenu` | — | 设置面板（`openSettings`） |
| `@showhistory` | — | 历史 / 回想面板 |
| `@backtitle` | — | 返回标题 |
| `@unlockCG id` | `id` | 解锁 CG |
| `@openCG` | — | 打开 CG 鉴赏 |
| `@plugin name` | `name` | 加载 Tyrano 插件 `init.ks` 并注册宏 |
| `@loadcss url` / `@loadjs url` | `url` | 动态加载样式 / 脚本 |
| `@hidemenubutton` / `@showmenubutton` | — | 菜单按钮显隐 |
| `@hidemessage` / `@showmessage` | — | 对话框显隐 |
| `@stopkeyconfig` / `@startkeyconfig` | — | 键盘配置开关 |
| `@clearfix` | — | 清除固定按钮 |

## 2.10 选项参数速查

可作为 `key=value` 传入展示类参数：

`method` `time`（别名 `fade`）`loop` `volume` `fadein` `fadeout` `buf` `position` `left` `top` `width` `height` `reflect` `cross` `status` `costume` `wait` `image` `effect` `intensity` `strength` `noise` `scanline` `x` `y` `scale` `rot` `reset` `muted` `duration`

布尔简写（可省略 `=true`）：`loop` `wait` `reset` `muted` `reflect` `cross`

---

## 后续步骤

- 了解完整配置项：[配置文件](./config.md)
- 自定义界面外观：[主题系统](./theme.md)
- 用 Lua 编写主题逻辑：[Lua 运行时](./lua.md)
- 直接运行既有 Tyrano 剧本：[Tyrano 兼容](./tyrano.md)
- 引擎全部模块 API：[API 总览](../api/overview.md)
