# 角色系统

## showCharacter(name, option)

显示角色立绘。

```js
showCharacter('alice', {
    status: 'smile',        // 表情名称
    position: 'center',     // left | center | right | l | c | r
    left: 220,              // Tyrano 设计坐标
    top: -55,
    width: 872,
    height: 1200,
    reflect: false,
    time: 1000,             // 淡入时间 ms
    cross: true,            // 交叉淡入淡出
    wait: true,             // 等待动画完成
    costume: 'casual',      // 服装名（分层角色）
});
```

## setCharacter(name, option)

注册角色。

```js
setCharacter('alice', {
    status: [
        { name: 'normal', url: 'alice_normal.png' },
        { name: 'smile', url: 'alice_smile.png' },
    ]
});
```

## hideCharacter(name)

隐藏角色。

## hideAllCharacters(time, wait)

隐藏所有角色。

## moveChar(name, option)

移动角色。

```js
moveChar('alice', {
    left: 320,
    top: -45,
    time: 300,
    effect: 'easeInOutCubic',
    wait: true,
});
```

## shakeChar(name, option)

角色抖动。

```js
shakeChar('alice', {
    count: 3,
    time: 400,
    direction: 'x',  // x | y
});
```

## 坐标系统

使用 Tyrano 设计分辨率坐标（默认 1280×720），通过 `scaleCoord` 缩放到当前窗口。

| pos 参数 | 默认坐标 | 说明 |
|----------|----------|------|
| `left` / `l` | 160 | scPositionX.left |
| `center` / `c` | 320 | scPositionX.center |
| `right` / `r` | 480 | scPositionX.right |