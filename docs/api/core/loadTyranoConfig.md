---
title: loadTyranoConfig
description: 加载 Tyrano 风格配置 system/Config.tjs。
---

# loadTyranoConfig

::: tip 语法
```ts
function loadTyranoConfig(url?: string): Promise<void>
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`loadTyranoConfig` 解析 Tyrano 的 `Config.tjs`，设置设计分辨率、默认字号与用户立绘，并调用 `loadFont` 注入字体。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `url` | `string` | 配置文件地址，默认 `data/system/Config.tjs`。 |

## 返回值

返回 `Promise<void>`，配置解析完成后 resolve。

## 注解

- 这是 Tyrano 兼容层的一部分；纯 Valita 项目通常不需要调用。
- 解析出的设计分辨率会覆盖 `cfg.window` 的默认值。

## 示例

```js
await loadTyranoConfig()
```

## 另请参阅

- [loadTyranoKeyConfig](./loadTyranoKeyConfig)
- [loadFont](./loadFont)
