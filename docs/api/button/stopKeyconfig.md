---
title: stopKeyconfig
description: 关闭键盘输入（S.keyboardEnabled = false）。
---

# stopKeyconfig

::: tip 语法
```ts
function stopKeyconfig(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`stopKeyconfig` 设置 `S.keyboardEnabled = false`，关闭键盘指令输入。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 在不需要键盘控制的界面（如输入弹窗）中调用，避免误触。

## 示例

```js
stopKeyconfig()
```

## 另请参阅

- [startKeyconfig](./startKeyconfig)
