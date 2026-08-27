# 插件系统

## 注册指令处理器

```js
registerInstructionHandler('myTag', function(ins) {
    // ins 是指令对象
    console.log('Executing myTag:', ins);
    currentInstruction++;
    executeNext();
});
```

## 插件加载

插件通过 `engine.config.json` 的 `plugins` 数组声明：

```json
{
  "plugins": [
    "plugins/ksConverter.js",
    "plugins/tyranoCompat.js",
    "plugins/myPlugin.js"
  ]
}
```

引擎启动时按顺序加载每个插件。

## 插件示例

```js
// plugins/myPlugin.js
(function() {
    registerInstructionHandler('hello', function(ins) {
        console.log('Hello from plugin!');
        currentInstruction++;
        executeNext();
    });
    console.log('myPlugin loaded');
})();
```

## 内置插件

| 插件 | 说明 |
|------|------|
| `ksConverter.js` | TyranoScript .ks 解析器 |
| `tyranoCompat.js` | Tyrano 运行时兼容层 |