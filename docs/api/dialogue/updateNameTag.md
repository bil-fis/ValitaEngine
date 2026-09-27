---
title: updateNameTag
description: 设置或隐藏说话人标签。
---

# updateNameTag

::: tip 语法
```ts
function updateNameTag(name: string): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`updateNameTag` 设置 `.name-tag` 说话人标签；`name` 为空时隐藏标签。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 说话人显示名（空字符串隐藏）。 |

## 返回值

无返回值 (`void`)。

## 注解

- 旁白（无说话人）传入空字符串即可隐藏标签。
- 由 `showSayLine` 在显示对白时调用。

## 示例

```js
updateNameTag('Alice')
updateNameTag('')   // 旁白
```

## 另请参阅

- [showSayLine](./showSayLine)
