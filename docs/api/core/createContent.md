---
title: createContent
description: 创建自适应舞台与各容器层，并绑定全局交互事件。
---

# createContent

::: tip 语法
```ts
function createContent(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`createContent` 创建 `#valita-stage` 舞台，以及世界层、背景层、立绘层、特效层、对话层、控制栏等容器；同时绑定全局点击推进、Ctrl 快进、窗口 resize 自动 `fitStage`，最后调用 `fitStage()`。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 所有坐标基于设计分辨率，运行期由 `fitStage` 统一换算，业务代码无需关心实际像素。
- 全局点击会触发 `doNext()`，因此点击舞台即「推进到下一条对白」。
- 窗口缩放事件会防抖后调用 `fitStage`，保持 letterbox 居中。

## 示例

```js
createContent()
```
