---
title: applyCharaConfig
description: 写入 Tyrano 兼容立绘全局配置。
---

# applyCharaConfig

::: tip 语法
```ts
function applyCharaConfig(pm: object): void
```
:::

## 本文内容

- [摘要](#摘要)
- [参数](#参数)
- [返回值](#返回值)
- [注解](#注解)
- [示例](#示例)

## 摘要

`applyCharaConfig` 将 Tyrano 立绘配置写入全局变量，供 `showCharacter` / `animateCharacter` 读取默认值。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `pm.__charaTime` | `number` | 默认换图时长 (ms)。 |
| `pm.__charaEffect` | `string` | 默认换图特效名。 |
| `pm.__charaPosChangeTime` | `number` | 默认移动时长 (ms)。 |
| `pm.__charaAnim` | `string` | 默认动画名。 |
| `pm.__charaTalkAnim` | `string` | 说话动画开关（`'none'` 关闭）。 |
| `pm` | `object` | 配置对象。 |

## 返回值

无返回值 (`void`)。

## 注解

- 这是 Tyrano 兼容层的一部分；纯 Valita 项目通常不需要调用。

## 示例

```js
applyCharaConfig({ __charaTime: 300, __charaAnim: 'nod' })
```

## 另请参阅

- [showCharacter](./showCharacter)
