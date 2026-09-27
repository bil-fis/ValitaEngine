---
title: loadNextBackground
description: 加载背景到 #background2（双缓冲预热）。
---

# loadNextBackground

::: tip 语法
```ts
function loadNextBackground(url: string): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`loadNextBackground` 加载背景图到 `#background2`，作为双缓冲的备用层预热。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `url` | `string` | 背景图 URL。 |

## 返回值

无返回值 (`void`)。

## 注解

- 与 `switchBackgroundImage` 配合实现无缝切换：先预热，再交换。
- 预热在后台完成，不闪烁。

## 示例

```js
loadNextBackground('bg2.jpg')
switchBackgroundImage()
```

## 另请参阅

- [switchBackgroundImage](./switchBackgroundImage)
- [loadBackground](./loadBackground)
