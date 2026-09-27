---
title: stopSe
description: 停止指定声道或全部音效，可淡出。
---

# stopSe

::: tip 语法
```ts
function stopSe(buf?: number, options?: object): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`stopSe` 停止指定声道或全部音效；`options` 控制淡出。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `buf` | `number` | 声道号；省略则停止全部。 |
| `options.fadeout` | `number` | 淡出时长。 |
| `options.time` | `number` | 时长（同 `fadeout`）。 |

## 返回值

无返回值 (`void`)。

## 注解

- 停止后调用 `removeSndAudio` 清理 `sndAudios` 引用。

## 示例

```js
stopSe(1)        // 停止声道 1
stopSe()         // 停止全部
```

## 另请参阅

- [playSnd](./playSnd)
- [stopSnd](./stopSnd)
