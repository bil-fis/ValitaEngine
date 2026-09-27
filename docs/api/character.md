---
title: 角色系统 API
description: character.ts 管理立绘注册、显示/隐藏、位置、表情、服装、动画与缩放。本页为函数索引。
---

# 角色系统（character）

`character.ts` 管理角色立绘的注册、显示/隐藏、位置、表情、分层服装、动画与缩放。下面按职责分组列出其全部函数，逐一点击查看详细说明。

## 注册与显示

| 函数 | 说明 |
| --- | --- |
| [setCharacter](./character/setCharacter) | 注册角色（分层 / 传统模式）。 |
| [showCharacter](./character/showCharacter) | 显示或换图立绘（定位/翻转/交叉淡入/等待）。 |
| [hideCharacter](./character/hideCharacter) | 淡出后移除立绘并重排。 |
| [hideAllCharacters](./character/hideAllCharacters) | 批量隐藏全部立绘。 |
| [repositionCharacters](./character/repositionCharacters) | 自动均分排列立绘。 |
| [engineResetCharacterPosition](./character/engineResetCharacterPosition) | 复位到初始位置。 |

## 表情与服装

| 函数 | 说明 |
| --- | --- |
| [setCharacterCostume](./character/setCharacterCostume) | 切换分层服装。 |
| [charFace](./character/charFace) | 切换表情（分层换脸 / 传统换图）。 |
| [charaTalkAnim](./character/charaTalkAnim) | 说话时上弹动画。 |
| [applyCharaConfig](./character/applyCharaConfig) | 写入 Tyrano 兼容立绘配置。 |

## 动画

| 函数 | 说明 |
| --- | --- |
| [animateCharacter](./character/animateCharacter) | 播放 CSS 动画类。 |
| [shakeCharacter](./character/shakeCharacter) | 运行时生成 keyframes 抖动。 |
| [engineShakeChar](./character/engineShakeChar) | 抖动立绘引擎入口封装。 |

## 移动与缩放

| 函数 | 说明 |
| --- | --- |
| [applyCharTransform](./character/applyCharTransform) | 应用缩放与翻转。 |
| [engineMoveChar](./character/engineMoveChar) | 移动立绘（预设/绝对/缓动）。 |
| [moveCharWithEasing](./character/moveCharWithEasing) | rAF 逐帧缓动移动。 |
| [engineSetCharScale](./character/engineSetCharScale) | 单角色缩放。 |
| [engineSetGlobalCharScale](./character/engineSetGlobalCharScale) | 全局立绘缩放。 |
| [engineResetChar](./character/engineResetChar) | 复位角色缩放/变换。 |

## 场景快照

| 函数 | 说明 |
| --- | --- |
| [captureScene](./character/captureScene) | 快照当前背景 + 立绘。 |
| [applyScene](./character/applyScene) | 恢复场景快照。 |
| [renderChoices](./character/renderChoices) | 渲染选项覆盖层。 |

## 缩放与变换

| 函数 | 说明 |
| --- | --- |
| [engineResetCharacterTransform](./character/engineResetCharacterTransform) | 复位角色缩放/变换（内部 wrapper）。 |
| [applyCharScale](./character/applyCharScale) | 应用单角色缩放（内部 wrapper）。 |
