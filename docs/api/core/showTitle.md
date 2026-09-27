---
title: showTitle
description: 显示标题屏，支持背景与绝对定位菜单。
---

# showTitle

::: tip 语法
```ts
function showTitle(option?: {
  background?: string | { url: string; size?: string; position?: string; repeat?: string },
  menu?: Array<{ text: string; link?: string; onClick?: () => void }>
}): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`showTitle` 渲染标题屏。`option.background` 可为字符串背景图，或对象 `{ url, size, position, repeat }`；`option.menu` 为绝对定位的菜单按钮数组。UI 偏移使用 `UI_OFFSET_X / UI_OFFSET_Y` 对齐主题。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `option.background` | `string \| object` | 标题背景，字符串或 `{ url, size, position, repeat }`。 |
| `option.menu` | `array` | 绝对定位菜单按钮数组，每项含 `text` 与 `link`/`onClick`。 |
| `option` | `object` | 标题屏整体配置。 |

## 返回值

无返回值 (`void`)。

## 注解

- 菜单项可点击跳转到指定链接或执行回调（如 `startGame`）。
- 返回标题时通常调用 `showTitle` 重新渲染。

## 示例

```js
showTitle({
  background: 'title.jpg',
  menu: [
    { text: '开始游戏', onClick: () => startGame() },
    { text: '读取存档', onClick: () => loadGame() },
  ],
})
```

## 另请参阅

- [startGame](./startGame)
