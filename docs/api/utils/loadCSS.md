---
title: loadCSS
description: 注入 <link> 样式（带时间戳防缓存）。
---

# loadCSS

::: tip 语法
```ts
function loadCSS(url: string): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`loadCSS` 注入 `<link>` 样式表（带 `?Date.now()` 防缓存）。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `url` | `string` | 样式文件 URL。 |

## 返回值

无返回值 (`void`)。

## 注解

- 时间戳避免浏览器缓存旧样式，适合主题/插件热更新。

## 示例

```js
loadCSS('themes/my-theme.css')
```
