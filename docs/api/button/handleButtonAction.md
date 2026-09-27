---
title: handleButtonAction
description: 按钮动作分发（存读档/标题/跳过/跳标签等）。
---

# handleButtonAction

::: tip 语法
```ts
function handleButtonAction(o: object): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`handleButtonAction` 按钮动作分发：`o.role`（`save`/`load`/`title`/`menu`/`backlog`/`fullscreen`/`skip`/`auto`/`window`/`sleepgame`）→ 对应引擎函数；否则 `o.storage` / `o.target` 跳 label。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `o.role` | `string` | 预定义动作角色。 |
| `o.storage` | `string` | 存档槽（配合 `save`/`load`）。 |
| `o.target` | `string` | 跳转 label。 |

## 返回值

无返回值 (`void`)。

## 注解

- 角色动作映射到引擎函数，无需各自实现。
- 无 `role` 时按 `target` 跳标签，或按 `storage` 存读档。

## 示例

```js
handleButtonAction({ role: 'save', storage: 0 })
handleButtonAction({ target: 'scene_2' })
```

## 另请参阅

- [createButton](./createButton)
- [goScript](../core/goScript)
