---
title: doNext
description: 推进到下一条对白（点击对话框的统一逻辑）。
---

# doNext

::: tip 语法
```ts
function doNext(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`doNext` 是点击对话框与「下一句」按钮的统一逻辑：打字机进行中则补全本句，等待点击时则继续；同时处理历史浏览模式与自动推进。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 全局点击舞台会调用本函数，因此「点一下继续剧情」。
- 在历史回看模式下，点击会退回到历史浏览而非推进。
- 遇到阻塞指令（选项、视频、输入弹窗）时不会推进。

## 示例

```js
// 自定义「继续」按钮
document.querySelector('#continue').onclick = () => doNext()
```

## 另请参阅

- [showSayLine](./showSayLine)
- [finishSayLine](./finishSayLine)
- [toggleSkipMode](./toggleSkipMode)
