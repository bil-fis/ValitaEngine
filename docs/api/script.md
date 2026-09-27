---
title: 流程控制 API
description: script.ts 提供标签跳转、返回标题、全屏切换与跳过控制等剧本流程函数。本页为函数索引。
---

# 流程控制（script）

`script.ts` 驱动剧本执行流程。下列用户可直接调用的函数均挂载到 `window`（部分亦由控制栏按钮调用）。

## 跳转

| 函数 | 说明 |
| --- | --- |
| `jumpToLabel(label)` | 跳转到当前剧本的标签（`*label`）。 |
| `jumpToScenarioLabel(file, label)` | 跳转到外部剧本文件的标签。 |
| `loadExternalScenario(file)` | 加载外部 `.vsc` 剧本为指令数组。 |

## 界面与模式

| 函数 | 说明 |
| --- | --- |
| `backToTitle()` | 返回标题屏（背景 + 菜单）。 |
| `toggleFullscreen()` | 切换全屏显示。 |
| `showPrevLine()` | 回看上一句对白（历史回溯）。 |
| `skipNext()` | 跳过当前行，跳到下一行。 |
| `engineSleepGame(opt)` | 暂停剧本流程，等待外部 `engineAwakeGame()` 唤醒（如等待动画/视频完成）。 |
| `engineAwakeGame()` | 恢复被 `engineSleepGame` 暂停的流程。 |

> `doNext()` / `toggleSkipMode()` 见 [引擎核心](./core.md)。
