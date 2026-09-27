---
title: 脚本上下文 API
description: context.ts 管理多段剧本上下文与独立 HTML 页面，支撑分支剧情与多页面游戏。本页为函数索引。
---

# 脚本上下文（context）

`context.ts` 管理多段剧本上下文与独立 HTML 页面，支撑分支剧情与多页面游戏。下面列出其全部函数，逐一点击查看详细说明。

## 脚本上下文

| 函数 | 说明 |
| --- | --- |
| [defineScript](./context/defineScript) | 注册命名脚本上下文（指令数组）。 |
| [goScript](./context/goScript) | 切换上下文（可跳标签、执行进出钩子）。 |

> 切换上下文不影响已注册的指令处理器（`pluginHandlers`）与各模块状态，仅切换「当前执行哪段剧本」。

## 页面上下文

| 函数 | 说明 |
| --- | --- |
| [loadPage](./context/loadPage) | 加载 HTML 页面为独立页面上下文。 |
| [closePage](./context/closePage) | 返回上一个页面上下文。 |

页面上下文用于实现自定义系统界面（如自制存档列表、设置页），与主剧本上下文独立共存。
