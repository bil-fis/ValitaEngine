---
title: playVoiceUrl
description: 静音判断后播放语音，供主题/脚本统一入口。
---

# playVoiceUrl

::: tip 语法
```ts
function playVoiceUrl(url: string): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`playVoiceUrl` 在 `gameState.isMuted` 为 `true` 时跳过播放，否则调用 `playVoice`。供主题/脚本统一调用。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `url` | `string` | 语音 URL。 |

## 返回值

无返回值 (`void`)。

## 注解

- 统一入口保证静音状态下不尝试播放语音。
- 主题按钮播放语音应优先使用本函数。

## 示例

```js
playVoiceUrl('a.ogg')
```

## 另请参阅

- [playVoice](./playVoice)
- [toggleMute](../core/toggleMute)
