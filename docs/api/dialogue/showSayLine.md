---
title: showSayLine
description: 显示对白（打字机效果），播语音并触发说话动画。
---

# showSayLine

::: tip 语法
```ts
function showSayLine(name: string, text: string, voiceUrl?: string): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`showSayLine` 运行打字机：清屏 → `updateNameTag` → 播语音 → 逐字 append（速度取 `config.typeSpeed`，默认 50ms）→ 结束调 `finishSayLine`。若说话动画开关开启，触发 `charaTalkAnim(name)`。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 说话人（角色名）。 |
| `text` | `string` | 对白文本。 |
| `voiceUrl` | `string` | 语音 URL（可选）。 |

## 返回值

无返回值 (`void`)。

## 注解

- 点击对话框（`data-action="advance"`）在打字中会先补全本句，再次点击才推进到下一指令（见 `core.doNext`）。
- 说话动画由 `window.__charaTalkAnim` 控制；`'none'` 关闭。

## 示例

```js
showSayLine('alice', '你好，欢迎来到这里。', 'alice_01.ogg')
```

## 另请参阅

- [finishSayLine](./finishSayLine)
- [updateNameTag](./updateNameTag)
- [doNext](../core/doNext)
