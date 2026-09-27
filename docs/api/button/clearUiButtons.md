---
title: clearUiButtons
description: 清空 ui/fix 层中的按钮。
---

# clearUiButtons

::: tip 语法
```ts
function clearUiButtons(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`clearUiButtons` 清空 `ui-layer` / `fix-layer` 中的全部按钮元素。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 切换场景或重绘界面时调用，避免旧按钮残留。

## 示例

```js
clearUiButtons()
```

## 另请参阅

- [showMenuButton](./showMenuButton)
- [hideMenuButton](./hideMenuButton)
