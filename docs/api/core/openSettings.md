---
title: openSettings
description: 打开设置面板，调节音量、文字速度与静音。
---

# openSettings

::: tip 语法
```ts
function openSettings(): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`openSettings` 渲染设置面板：BGM / SE / 语音音量、文字速度、静音、跳过未读等，调节即时生效。

## 参数

此函数不接受参数。

## 返回值

无返回值 (`void`)。

## 注解

- 音量滑块直接写入音频单例的音量属性，实时生效。
- 文字速度影响打字机的逐字间隔。

## 示例

```js
openSettings()
```

## 另请参阅

- [toggleMute](./toggleMute)
- [loadLanguage](./loadLanguage)
