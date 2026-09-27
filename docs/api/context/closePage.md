---
title: closePage
description: 返回上一个页面上下文。
---

# closePage

::: tip 语法
```ts
function closePage(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`closePage` 返回上一个页面上下文（`ctx.previous`），关闭当前 `type: 'html'` 页面。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 与 `loadPage` 配对，形成页面栈式导航。
- 关闭后恢复主剧本上下文的显示。

## 示例

```js
closePage()
```

## 另请参阅

- [loadPage](./loadPage)
