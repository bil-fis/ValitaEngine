---
title: regCharacter
description: 注册角色（薄封装到 setCharacter）。
---

# regCharacter

::: tip 语法
```ts
function regCharacter(
  name: string,
  displayName: string,
  key: string,
  config: object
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

`regCharacter` 是注册角色的兼容入口，转调 `setCharacter(name, config)`，用于旧式注册。

## 参数

| 名称 | 类型 | 说明 |
| --- | --- | --- |
| `name` | `string` | 角色名（内部标识）。 |
| `displayName` | `string` | 显示名（说话人标签）。 |
| `key` | `string` | 按键（预留）。 |
| `config` | `object` | 角色配置，同 `setCharacter` 的 `option`。 |

## 返回值

无返回值 (`void`)。

## 注解

- 新代码推荐直接使用 `setCharacter`，`regCharacter` 仅为兼容旧调用。
- `displayName` 在 `setCharacter` 的 `config.name` 中指定。

## 示例

```js
regCharacter('alice', 'Alice', 'a', { status: [{ name: 'default', url: 'alice.png' }] })
```

## 另请参阅

- [setCharacter](./setCharacter)
- [showCharacter](./showCharacter)
