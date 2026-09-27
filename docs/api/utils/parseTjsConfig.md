---
title: parseTjsConfig
description: 解析 ;key=value 形式的 Tyrano TJS 配置文本。
---

# parseTjsConfig

::: tip 语法
```ts
function parseTjsConfig(text: string): object
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`parseTjsConfig` 解析 `;key=value` 形式的 Tyrano TJS 配置文本。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `text` | `string` | TJS 配置文本。 |

## 返回值

返回解析后的配置对象。

## 注解

- 兼容层用于读取 `Config.tjs` / `KeyConfig.js` 中的键值配置。
- 仅识别 `;key=value` 行，忽略其它内容。

## 示例

```js
parseTjsConfig(';width=1280\n;height=720') // => { width: '1280', height: '720' }
```
