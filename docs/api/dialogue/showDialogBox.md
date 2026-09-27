---
title: showDialogBox
description: 显示对话框（移除 hidden）。
---

# showDialogBox

::: tip 语法
```ts
function showDialogBox(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`showDialogBox` 显示 `.dialog-box`（移除 `hidden` 类）。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 进入可对话场景时调用；与 `hideDialogBox` 配对。

## 示例

```js
showDialogBox()
```

## 另请参阅

- [hideDialogBox](./hideDialogBox)
- [toggleDialogBox](./toggleDialogBox)
