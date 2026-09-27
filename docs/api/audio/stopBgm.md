---
title: stopBgm
description: 停止背景音乐，可淡出过渡。
---

# stopBgm

::: tip 语法
```ts
function stopBgm(options?: object): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`stopBgm` 停止当前 BGM；`options` 控制淡出时长。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `options.fadeout` | `number` | 淡出时长 (ms)。 |
| `options.time` | `number` | 时长（同 `fadeout`）。 |

## 返回值

无返回值 (`void`)。

## 注解

- 淡出结束释放 `S.currentBgm` 实例。
- 与 `playBgm` 成对使用。

## 示例

```js
stopBgm({ fadeout: 800 })
```

## 另请参阅

- [playBgm](./playBgm)
