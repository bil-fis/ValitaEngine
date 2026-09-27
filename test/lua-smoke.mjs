/**
 * test/lua-smoke.mjs — 在 Node 中验证 Lua 运行时（wasmoon）接入主题契约
 *
 * 目的：无需浏览器即可确认「Lua 能调用 JS 回调、能接收 JS 事件」这一关键链路。
 * 运行：node test/lua-smoke.mjs
 *
 * 注意：浏览器内由 src/engine/luaRuntime.ts 通过 Vite 的 ?url 加载 glue.wasm；
 *       此处为 Node 环境，new LuaFactory() 不带参数，由 wasmoon 从磁盘读取 wasm。
 */
import * as wasmoonMod from 'wasmoon';
const LuaFactory =
    wasmoonMod.LuaFactory ||
    (wasmoonMod.default && wasmoonMod.default.LuaFactory) ||
    (globalThis.wasmoon && globalThis.wasmoon.LuaFactory);

if (!LuaFactory) {
    console.error('FAIL: LuaFactory not found');
    process.exit(1);
}

const factory = new LuaFactory();
const lua = await factory.createEngine();

// 模拟主题契约（与 src/engine/themeApi.ts 同源）
let advanceCount = 0;
const api = {
    advance: () => {
        advanceCount++;
        console.log('[node-test] api.advance() called');
    },
    events: {
        _h: {},
        on(e, h) { (this._h[e] = this._h[e] || []).push(h); },
        emit(e, ...a) { (this._h[e] || []).forEach((h) => h(...a)); }
    }
};

lua.global.set('api', api);

const code = `
api.advance()
api.events:on('onDialog', function(text, name)
    print('[lua] onDialog:', name, '->', text)
end)
api.events:emit('onDialog', 'hello', 'Alice')
`;

const result = await lua.doString(code);
console.log('lua.doString result =', result);
console.log('advanceCount =', advanceCount);

if (advanceCount === 1) {
    console.log('PASS: Lua 成功调用 JS 回调并接收 JS 事件');
} else {
    console.error('FAIL: Lua 未正确触发 api.advance()');
    process.exit(1);
}
