---
title: unlockAudio
description: 首次用户交互时解锁音频上下文并播放排队音频。
---

# unlockAudio

::: tip 语法
```ts
function unlockAudio(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`unlockAudio` 在首次用户交互时解锁音频上下文，并播放 `pendingAudios` 中排队的音频，绕过浏览器自动播放限制。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 与 `safePlay` 配合：未交互前 `safePlay` 排队，首次交互后 `unlockAudio` 播放。
- 引擎在启动时注册首次交互监听，无需业务代码手动调用。

## 示例

```js
// 一般无需手动调用，引擎已注册
unlockAudio()
```

## 另请参阅

- [safePlay](./safePlay)
