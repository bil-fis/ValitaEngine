---
title: bindTyranoKeys
description: 将 Tyrano 按键配置映射到引擎动作，实现兼容按键行为。
---

# bindTyranoKeys

::: tip 语法
```ts
function bindTyranoKeys(cfg: object): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`bindTyranoKeys` 将 Tyrano 的 keymap 映射到 `doNext` / `hideMessageWindow` / `toggleSkipMode` / `openSettings` 等引擎函数，使 Tyrano 项目的按键行为在 Valita 中保持一致。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `cfg` | `object` | 解析后的 Tyrano 按键配置对象（来自 `KeyConfig.js`）。 |

## 返回值

无返回值 (`void`)。

## 注解

- 通常配合 `loadTyranoKeyConfig` 使用：先加载配置，再调用本函数绑定。
- 未映射的按键保持引擎默认行为。

## 示例

```js
const keyConfig = await loadTyranoKeyConfig()
bindTyranoKeys(keyConfig)
```

## 另请参阅

- [loadTyranoKeyConfig](./loadTyranoKeyConfig)
