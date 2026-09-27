---
title: startKeyconfig
description: 开启键盘输入（S.keyboardEnabled = true）。
---

# startKeyconfig

::: tip 语法
```ts
function startKeyconfig(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`startKeyconfig` 设置 `S.keyboardEnabled = true`，开启键盘指令输入。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 与 `stopKeyconfig` 配对；开启后键盘按键可触发绑定动作。

## 示例

```js
startKeyconfig()
```

## 另请参阅

- [stopKeyconfig](./stopKeyconfig)
- [bindTyranoKeys](../core/bindTyranoKeys)
