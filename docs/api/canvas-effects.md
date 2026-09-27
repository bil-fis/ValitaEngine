---
title: Canvas 特效 API
description: canvasEffects.ts 让引擎接受 JS / Lua 编写的 canvas 特效，并提供统一绘制原语。本页为完整参考。
---

# Canvas 特效（canvasEffects）

`canvasEffects.ts` 让 Valita 引擎接受**用 JS 或 Lua 编写的 canvas 特效**，并在 `#effect-canvas`
（叠加在场景之上、对话框之下的全屏画布）上驱动统一渲染循环。它同时是脚本指令 `@effect`
的真实后端，因此内置特效与自定义特效共用同一套机制。

适用场景：飘雪、花瓣、扫描线/故障艺术、粒子、鼠标拖尾、星空、霓虹光效、天气、转场遮罩等。

## 两种编写方式

| 方式 | 入口 | 典型用途 |
| --- | --- | --- |
| JS 用户脚本 | 全局 `canvas`（见 `userscripts/main.js`） | 自定义特效、随游戏加载的常驻特效 |
| Lua 主题/脚本 | 主题沙箱里的 `canvas`（`themeApi` 之外单独暴露） | 主题自带的 UI 装饰特效 |
| 外部文件 | `canvas.loadScript(url, lang)` | 把特效单独成文件，按需加载 |

> 所有 API 在 JS 与 Lua 中**形态一致**：`canvas.register / start / stop / stopAll` 与绘制原语
> `clear / rect / circle / line / path / text / image`。Lua 通过 wasmoon 把 `canvas` 作为全局暴露，
> 表字段与 JS 对象字段一一对应。

## 快速开始

### JS

```js
// userscripts/main.js
canvas.register('jsNeon', {
  init(api, opts) { opts.trail = []; },
  update(api, dt, t, opts) {
    const m = api.mouse;
    opts.trail.push({ x: m.x, y: m.y, life: 1 });
    if (opts.trail.length > 60) opts.trail.shift();
    opts.trail.forEach((p) => (p.life -= dt * 0.8));
  },
  draw(api, opts) {
    api.clear();
    opts.trail.forEach((p) => {
      if (p.life <= 0) return;
      api.circle(p.x, p.y, 18 * p.life + 2, { fill: `rgba(80,200,255,${0.5 * p.life})`, stroke: '#9be7ff', lineWidth: 2 });
    });
  },
});
canvas.start('jsNeon');
```

完整可运行示例见 [`userscripts/examples/canvas-effect.js`](https://github.com/bil-fis/ValitaEngine/blob/main/userscripts/examples/canvas-effect.js)。

### Lua

```lua
local particles = {}
canvas.register('luaSparkle', {
  init = function(api, opts)
    particles = {}
    for i = 1, 40 do
      table.insert(particles, { x = math.random(api.width), y = math.random(api.height), r = math.random(2,5), s = (math.random(20,60))/100 })
    end
  end,
  update = function(api, dt, t, opts)
    for _,p in ipairs(particles) do p.y = p.y - p.s; if p.y < -10 then p.y = api.height + 10; p.x = math.random(api.width) end end
  end,
  draw = function(api, opts)
    api.clear()
    for _,p in ipairs(particles) do api.circle(p.x, p.y, p.r, { fill = 'rgba(255,230,150,0.9)' }) end
  end,
})
canvas.start('luaSparkle')
```

完整可运行示例见 [`userscripts/examples/canvas-effect.lua`](https://github.com/bil-fis/ValitaEngine/blob/main/userscripts/examples/canvas-effect.lua)。

> 状态管理：把每实例的临时变量放在 `opts` 上（init/update/draw 共用同一个 `opts` 对象），
> 这样同一特效可同时跑多个且互不干扰；Lua 也可用文件级局部变量（如上例）。

## 特效定义（EffectDef）

`canvas.register(name, def)` 的 `def` 支持以下钩子：

| 钩子 | 签名 | 说明 |
| --- | --- | --- |
| `init` | `(api, opts) => void` | `start` 时调用一次；`opts` 即 `start` 传入的参数，可在此初始化状态 |
| `update` | `(api, dt, t, opts) => void` | 每帧调用；`dt` 距上帧秒数，`t` 自启动累计秒数 |
| `draw` | `(api, opts) => void` | 每帧调用；使用 `api` 的绘制原语作画（**不要**自己拿 ctx 清屏，除非用 `api.clear`） |
| `destroy` | `(api) => void` | `stop` 时调用一次，用于释放资源 |
| `z` | `number` | 层序，数值越大越靠上（默认 0） |

`api` 即为 `canvas` 对象本身，因此 `draw`/`update` 里可直接调用 `api.rect(...)` 等原语与
`api.width` / `api.mouse` 等状态读取。

## 生命周期 API

| 方法 | 说明 |
| --- | --- |
| `canvas.register(name, def)` | 注册特效（同名覆盖）。 |
| `canvas.start(name, opts?)` | 启动已注册或内置特效；返回 `true/false`。`opts` 透传给 `init/update/draw`。 |
| `canvas.stop(name)` | 停止指定特效（触发 `destroy`）。 |
| `canvas.stopAll()` | 停止全部特效（也是 `EffectEngine.stop()` 的实现）。 |
| `canvas.isRunning(name)` | 查询是否运行。 |
| `canvas.list()` | 返回「已注册 + 内置」特效名数组。 |
| `canvas.loadScript(url, lang?)` | 加载外部特效文件（`.lua` 经 wasmoon，`.js` 作为普通脚本求值，文件内应自注册）。 |

## 绘制原语

全部基于 `#effect-canvas` 的 2D 上下文，坐标为 canvas 像素（= 设计分辨率，如 1280×720）。

| 方法 | 说明 |
| --- | --- |
| `clear(color?)` | 清屏。无参=完全透明；传颜色则填充该色（做转场遮罩/全屏滤镜用）。 |
| `rect(x, y, w, h, opts?)` | 矩形。`opts.round` 圆角；`opts.fill`/`opts.stroke` 着色。 |
| `circle(x, y, r, opts?)` | 圆。 |
| `arc(x, y, r, a0, a1, opts?)` | 圆弧。 |
| `line(x1, y1, x2, y2, opts?)` | 直线。 |
| `path(points, opts?)` | 折线/多边形；`opts.close` 闭合，`opts.fill`/`opts.stroke`。 |
| `text(str, x, y, opts?)` | 文字。`opts.size`/`opts.font`/`opts.weight`/`opts.align`/`opts.baseline`/`opts.fill`。 |
| `image(src, x, y, w?, h?, opts?)` | 图片（按 `src` 自动缓存；`opts.rotate` 旋转，`opts.alpha` 透明度）。 |
| `beginPath/moveTo/lineTo/fill/stroke/save/restore/translate/rotate` | 透传底层 `ctx`，供高级用法。 |
| `setFill/setStroke/setLineWidth/setGlobalAlpha` | 设置当前样式。 |
| `ctx` | 直接拿到底层 `CanvasRenderingContext2D`（高级绘制）。 |

`opts` 通用字段：`fill`（填充色）、`stroke`（描边色）、`lineWidth`、`lineCap`、`alpha`（全局透明度）、`round`（圆角半径）。

## 状态读取

| 属性 | 说明 |
| --- | --- |
| `width` / `height` | 画布像素尺寸（= 设计分辨率）。 |
| `designWidth` / `designHeight` | 引擎配置的设计分辨率。 |
| `time` | 自启动累计秒数（每帧更新）。 |
| `dt` | 距上帧秒数（每帧更新，封顶 0.1s 防卡顿跳变）。 |
| `mouse` | `{ x, y, down }`，坐标为 canvas 像素，跟随指针实时更新。 |

## 内置特效

`EffectEngine.start(name, options)` / 脚本 `@effect name,options` 可直接使用：

| 名称 | 说明 | 常用 options |
| --- | --- | --- |
| `petal` | 樱花花瓣飘落 | `color` |
| `snow` | 雪 | `color` |
| `glitch` | 故障艺术 | `intensity` |
| `distortion` | 波纹扭曲 | `strength` |
| `oldtv` | 老电视扫描线 + 噪点 | `noise`、`scanline` |

示例（脚本指令或 JS 均可）：

```js
canvas.start('snow', { color: 'rgba(255,255,255,0.9)' });
// 停止
canvas.stop('snow');
```

## 与脚本指令集成

剧本（`.vsc` / `.ks`）里的特效指令现在由本模块驱动：

```
@effect snow
... 剧情 ...
@effect_stop
```

- `@effect <name>[,options]` → `EffectEngine.start(name, options)`
- `@effect_stop` → `EffectEngine.stop()`（停止全部）

内置特效名即上表；自定义特效需先用 `canvas.register` 注册（在 `userscripts/main.js` 或主题 lua 中），
随后即可在剧本里用 `@effect <自定义名>` 调用。

## 渲染循环与性能

- 所有运行中的特效共享**同一个 `requestAnimationFrame` 循环**，按 `z` 升序绘制。
- 无任何特效运行时循环自动停止；`start` 时按需启动。
- 画布尺寸在窗口缩放时由核心自动与舞台对齐（`mouse` 坐标已换算到设计分辨率）。
