---
title: playBgm
description: 播放背景音乐（单例），支持循环、音量与淡入。
---

# playBgm

::: tip 语法
```ts
function playBgm(url: string, options?: object): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`playBgm` 播放背景音乐（单例 `S.currentBgm`）。切换 BGM 时先停旧后播新，支持淡入与音量。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `url` | `string` | BGM URL。 |
| `options.loop` | `boolean` | 循环（默认 `true`）。 |
| `options.volume` | `number` | 音量（0–1 或 0–100）。 |
| `options.fadein` | `number` | 淡入时长 (ms)。 |
| `options.time` | `number` | 时长（同 `fadein`）。 |

## 返回值

无返回值 (`void`)。

## 注解

- 全局仅一个 BGM 实例，新播放会替换旧的。
- 音量受 `gameState.bgmVolume`（默认 0.8）与静音状态影响。

## 示例

```js
playBgm('bgm.ogg', { loop: true, volume: 0.8, fadein: 1000 })
```

## 另请参阅

- [stopBgm](./stopBgm)
- [toggleMute](../core/toggleMute)
