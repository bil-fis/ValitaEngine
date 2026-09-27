---
title: 音频系统 API
description: audio.ts 管理 BGM、语音与音效的播放、音量控制与淡入淡出。本页为函数索引。
---

# 音频系统（audio）

`audio.ts` 管理 BGM、语音与音效的播放、音量控制与淡入淡出。下面按类别列出其全部函数，逐一点击查看详细说明。

## 背景音乐 BGM

| 函数 | 说明 |
| --- | --- |
| [playBgm](./audio/playBgm) | 播放 BGM（单例，支持循环/音量/淡入）。 |
| [stopBgm](./audio/stopBgm) | 停止 BGM（可淡出）。 |

## 语音 Voice

| 函数 | 说明 |
| --- | --- |
| [playVoice](./audio/playVoice) | 播放语音（单例，复用 `voicePrefix`）。 |
| [stopVoice](./audio/stopVoice) | 停止语音。 |
| [replayVoice](./audio/replayVoice) | 重播当前语音（历史面板用）。 |
| [playVoiceUrl](./audio/playVoiceUrl) | 静音判断后播放语音（统一入口）。 |

## 音效 SE

| 函数 | 说明 |
| --- | --- |
| [playSnd](./audio/playSnd) | 播放音效（多声道/循环/音量/淡入）。 |
| [stopSe](./audio/stopSe) | 停止指定声道或全部音效。 |
| [stopSnd](./audio/stopSnd) | 停止全部音效。 |
| [removeSndAudio](./audio/removeSndAudio) | 从音效列表清理元素。 |

## 全局控制

| 函数 | 说明 |
| --- | --- |
| [toggleMute](../core/toggleMute) | 切换全局静音（对 BGM/语音/音效生效）。 |

> 音量分别由 `gameState.bgmVolume`（默认 0.8）、`voiceVolume`（1.0）、`sndVolume`（0.6）控制，可在设置面板调整。浏览器自动播放策略要求首次用户交互后才能播放音频，`utils.unlockAudio()` 在首次交互时解锁并播放排队中的音频。
