---
title: handleControlButton
description: 控制栏按钮的统一入口，按 action 分派到对应逻辑。
---

# handleControlButton

::: tip 语法
```ts
function handleControlButton(
  action: 'prev' | 'next' | 'skip' | 'revoice' | 'mute' | 'history' | 'settings' | 'save' | 'load' | 'quit'
): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`handleControlButton` 是控制栏按钮的统一入口。根据 `action` 分派到对应逻辑：

- `prev` / `next`：翻页
- `skip`：切换跳过模式
- `revoice`：重播语音
- `mute`：静音
- `history` / `settings`：打开面板
- `save` / `load`：存读档
- `quit`：退出

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `action` | `string` | 按钮动作标识，取值见上方枚举。 |

## 返回值

无返回值 (`void`)。

## 注解

- 标题屏或自定义界面中的按钮可直接调用本函数传入对应 `action`，无需各自实现逻辑。
- `skip` 与 `mute` 内部切换全局状态，可在主题中反映按钮高亮。

## 示例

```js
// 自定义一个「跳过」按钮
document.querySelector('#my-skip').onclick = () => handleControlButton('skip')
```

## 另请参阅

- [toggleSkipMode](./toggleSkipMode)
- [toggleMute](./toggleMute)
- [openSettings](./openSettings)
