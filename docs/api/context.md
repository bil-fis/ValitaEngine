# 脚本上下文

## defineScript(name, instructions)

注册脚本上下文。

```js
defineScript('title', titleInstructions);
defineScript('game', gameInstructions);
```

## goScript(name, label?)

切换脚本上下文。

```js
goScript('title');           // 从上次位置继续
goScript('game', 'start');   // 跳到 *start 标签
```

## loadPage(name, url, options?)

加载 HTML 页面为独立上下文。

```js
loadPage('save', './save.html');
loadPage('load', './load.html', {
    data: { array_save: [...] },
    onLoad: function(container) { ... }
});
```

## closePage()

关闭当前页面，回到上一页。

```js
closePage();  // 返回上一个上下文
```

## 脚本上下文结构

```js
scriptContexts = {
    'game': {
        type: 'script',
        script: [...],
        index: 157,
        callStack: [],
        sleepStack: [],
        previous: null,
    },
    'save': {
        type: 'html',
        container: <div#page-save>,
        previous: 'game',
    },
};
```