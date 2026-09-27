/**
 * luaRuntime.ts — Lua 运行时（wasmoon：真实 Lua 5.x VM，编译为 wasm）
 *
 * 决策：预览与发布均用同一 Lua 源 + 同一 VM 执行；「编译」只内联 html、嵌入 lua
 * chunk，不把 Lua 转译为 JS（转译器不可靠）。运行时若 wasm 资源加载失败，Lua 主题
 * 会降级（控制台告警），JS 主题不受影响。
 */
// wasmoon 的 Lua 运行时 wasm 位置：dev 由 vite.config.js 中间件提供，
// prod 由构建脚本拷到 dist/engine/glue.wasm（与产物同目录，绝对路径可解析）。
const glueWasmUrl = '/engine/glue.wasm';

let enginePromise: Promise<any> | null = null;

async function getEngine(): Promise<any> {
    if (!enginePromise) {
        enginePromise = (async () => {
            const mod: any = await import('wasmoon');
            const LuaFactory = mod.LuaFactory || (mod.default && mod.default.LuaFactory) || mod.default;
            if (!LuaFactory) throw new Error('wasmoon LuaFactory not found');
            // 显式指定 glue.wasm 位置，避免打包后相对路径 404
            const factory = new LuaFactory(glueWasmUrl);
            return await factory.createEngine();
        })();
    }
    return enginePromise;
}

/**
 * 在沙箱（sandbox 内的全局）中执行一段 Lua 代码。
 * sandbox 中的 JS 对象/函数会作为全局暴露给 Lua（api、root 等）。
 * 例：api.advance() / api.events:on('onDialog', function(t,n) ... end)
 */
export async function runLua(code: string, sandbox: Record<string, any>): Promise<any> {
    const lua = await getEngine();
    const g = lua.global || lua.globals;
    for (const k of Object.keys(sandbox)) g.set(k, sandbox[k]);
    return lua.doString(code);
}

/** 预编译为字节码（用于「编译模式」嵌入产物，避免运行时重新解析） */
export async function compileLua(code: string): Promise<Uint8Array> {
    const lua = await getEngine();
    return lua.compile?.(code);
}
