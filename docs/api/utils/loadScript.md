---
title: loadScript
description: 注入 <script>（带时间戳防缓存）并支持 onload。
---

# loadScript

::: tip 语法
```ts
function loadScript(url: string, onload?: () => void): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`loadScript` 注入 `<script>`（带 `?Date.now()` 防缓存），`onload` 回调在加载后触发。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `url` | `string` | 脚本 URL。 |
| `onload` | `function` | 加载完成回调。 |

## 返回值

无返回值 (`void`)。

## 注解

- 插件加载内部使用；时间戳避免缓存问题。

## 示例

```js
loadScript('plugins/my-plugin.js', () => console.log('loaded'))
```

## 另请参阅

- [initPlugins](../core/initPlugins)
