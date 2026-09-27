/**
 * canvasEffects.ts — Canvas 特效系统
 * =============================================================================
 * 让引擎接受用 JS 或 Lua 编写的 canvas 特效，并暴露一套统一的 canvas API。
 *
 * 两种使用方式：
 *  1) 内置特效：脚本指令 `@effect name,options`（见 script.ts）或
 *     EffectEngine.start('snow', {...})，内置 petal / snow / glitch /
 *     distortion / oldtv。
 *  2) 自定义特效：JS 用户脚本（userscripts/main.js）或主题 Lua 通过全局
 *     `canvas` 对象注册并启动：
 *        canvas.register('myFx', { init, update, draw, destroy });
 *        canvas.start('myFx', { ...opts });
 *
 * 引擎在 window.onload 时把 EffectEngine.init(#effect-canvas) 接到本模块的
 * attach()，并把 EffectEngine.start/stop 委托给这里的 canvasFx，因此
 * script 指令与自定义特效共用同一套渲染循环。
 *
 * API 形态（JS 与 Lua 通用）：
 *   - 生命周期：register / start / stop / stopAll / isRunning / list
 *   - 绘制原语：clear / rect / circle / line / path / text / image / arc / …
 *   - 状态读取：width / height / time / dt / mouse / designWidth / designHeight
 *   - loadScript(url, lang)：加载外部 .js / .lua 特效定义（自注册）
 * =============================================================================
 */
import { S, EffectEngine, cfg, ResourceConfig } from './state';
import { glitchEffect, distortionEffect, oldTVEffect, petalEffect, snowEffect } from './core';
import { resolveResourceUrl } from './utils';

// ---------------------------------------------------------------------------
// 类型（宽松，兼容 Lua 通过 wasmoon 传入的回调对象）
// ---------------------------------------------------------------------------
interface EffectDef {
    /** 初始化：注册后、首次 start 时调用一次，opts 透传 start 时的参数 */
    init?: (api: any, opts: any) => void;
    /** 每帧更新：dt 秒，t 秒（自启动累计），opts 透传 */
    update?: (api: any, dt: number, t: number, opts: any) => void;
    /** 每帧绘制：使用 api 上的绘制原语（api.rect / api.circle …） */
    draw?: (api: any, opts: any) => void;
    /** 停止时调用一次，用于释放资源 */
    destroy?: (api: any) => void;
    /** 层序：数值越大越靠上（默认 0） */
    z?: number;
}

interface RunningInstance {
    name: string;
    def: EffectDef;
    opts: any;
    z: number;
}

const registry: Record<string, EffectDef> = {};
const running = new Map<string, RunningInstance>();
let canvasEl: HTMLCanvasElement | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let rafId: number | null = null;
let lastTs = 0;
let startTs = 0;
const mouse = { x: 0, y: 0, down: false };
const imageCache = new Map<string, HTMLImageElement>();

// ---------------------------------------------------------------------------
// 绘制原语（绑定到当前 ctx，坐标为 canvas 像素 / 设计分辨率）
// ---------------------------------------------------------------------------
function num(v: any, d = 0): number {
    return typeof v === 'number' && isFinite(v) ? v : d;
}

function applyCommon(opts: any): void {
    if (!ctx) return;
    if (opts) {
        if (opts.alpha !== undefined) ctx.globalAlpha = num(opts.alpha, 1);
        if (opts.fill) ctx.fillStyle = opts.fill;
        if (opts.stroke) ctx.strokeStyle = opts.stroke;
        if (opts.lineWidth !== undefined) ctx.lineWidth = num(opts.lineWidth, 1);
        if (opts.lineCap) ctx.lineCap = opts.lineCap;
    }
}

const helpers = {
    /** 清屏：不传参数则完全透明；传颜色则填充该色 */
    clear(color?: string) {
        if (!ctx || !canvasEl) return;
        if (color) {
            ctx.globalAlpha = 1;
            ctx.fillStyle = color;
            ctx.fillRect(0, 0, canvasEl.width, canvasEl.height);
        } else {
            ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
        }
    },
    rect(x: number, y: number, w: number, h: number, opts?: any) {
        if (!ctx) return;
        ctx.save();
        applyCommon(opts);
        if (opts && opts.round) {
            const r = num(opts.round, 8);
            ctx.beginPath();
            ctx.moveTo(x + r, y);
            ctx.arcTo(x + w, y, x + w, y + h, r);
            ctx.arcTo(x + w, y + h, x, y + h, r);
            ctx.arcTo(x, y + h, x, y, r);
            ctx.arcTo(x, y, x + w, y, r);
            ctx.closePath();
        } else {
            ctx.beginPath();
            ctx.rect(x, y, w, h);
        }
        if (opts && opts.fill) ctx.fill();
        if (opts && opts.stroke) ctx.stroke();
        ctx.restore();
    },
    circle(x: number, y: number, r: number, opts?: any) {
        if (!ctx) return;
        ctx.save();
        applyCommon(opts);
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        if (opts && opts.fill) ctx.fill();
        if (opts && opts.stroke) ctx.stroke();
        ctx.restore();
    },
    arc(x: number, y: number, r: number, a0: number, a1: number, opts?: any) {
        if (!ctx) return;
        ctx.save();
        applyCommon(opts);
        ctx.beginPath();
        ctx.arc(x, y, r, a0, a1);
        if (opts && opts.fill) ctx.fill();
        if (opts && opts.stroke) ctx.stroke();
        ctx.restore();
    },
    line(x1: number, y1: number, x2: number, y2: number, opts?: any) {
        if (!ctx) return;
        ctx.save();
        applyCommon(opts);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.restore();
    },
    path(points: Array<[number, number]>, opts?: any) {
        if (!ctx || !points || !points.length) return;
        ctx.save();
        applyCommon(opts);
        ctx.beginPath();
        ctx.moveTo(points[0][0], points[0][1]);
        for (let i = 1; i < points.length; i++) ctx.lineTo(points[i][0], points[i][1]);
        if (opts && opts.close) ctx.closePath();
        if (opts && opts.fill) ctx.fill();
        if (opts && opts.stroke) ctx.stroke();
        ctx.restore();
    },
    text(str: string, x: number, y: number, opts?: any) {
        if (!ctx) return;
        ctx.save();
        applyCommon(opts);
        const size = num(opts && opts.size, 16);
        ctx.font = `${num(opts && opts.weight, 400)} ${size}px ${opts && opts.font ? opts.font : 'sans-serif'}`;
        ctx.textAlign = (opts && opts.align) || 'left';
        ctx.textBaseline = (opts && opts.baseline) || 'alphabetic';
        ctx.fillText(String(str), x, y);
        ctx.restore();
    },
    /** 绘制图片（自动按 src 缓存；未加载完成当帧跳过） */
    image(src: string, x: number, y: number, w?: number, h?: number, opts?: any) {
        if (!ctx || !canvasEl) return;
        const url = resolveResourceUrl(src, ResourceConfig.imagePrefix);
        let img = imageCache.get(url);
        if (!img) {
            img = new Image();
            img.src = url;
            imageCache.set(url, img);
            return;
        }
        if (!img.complete || !img.naturalWidth) return;
        ctx.save();
        applyCommon(opts);
        const dw = w !== undefined ? w : img.naturalWidth;
        const dh = h !== undefined ? h : img.naturalHeight;
        if (opts && opts.alpha !== undefined) ctx.globalAlpha = num(opts.alpha, 1);
        if (opts && opts.rotate) {
            ctx.translate(x + dw / 2, y + dh / 2);
            ctx.rotate(opts.rotate);
            ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
        } else {
            ctx.drawImage(img, x, y, dw, dh);
        }
        ctx.restore();
    },
    // 透传底层 ctx，便于高级用法
    get ctx() { return ctx; },
    setFill(c: string) { if (ctx) ctx.fillStyle = c; },
    setStroke(c: string) { if (ctx) ctx.strokeStyle = c; },
    setLineWidth(w: number) { if (ctx) ctx.lineWidth = w; },
    setGlobalAlpha(a: number) { if (ctx) ctx.globalAlpha = a; },
    beginPath() { if (ctx) ctx.beginPath(); },
    moveTo(x: number, y: number) { if (ctx) ctx.moveTo(x, y); },
    lineTo(x: number, y: number) { if (ctx) ctx.lineTo(x, y); },
    fill() { if (ctx) ctx.fill(); },
    stroke() { if (ctx) ctx.stroke(); },
    save() { if (ctx) ctx.save(); },
    restore() { if (ctx) ctx.restore(); },
    translate(x: number, y: number) { if (ctx) ctx.translate(x, y); },
    rotate(r: number) { if (ctx) ctx.rotate(r); },
};

// ---------------------------------------------------------------------------
// 公开 API 对象（JS 挂 window.canvas，Lua 经 sandbox 暴露 canvas）
// ---------------------------------------------------------------------------
export const canvasFx: any = {
    ...helpers,

    /** 注册一个特效定义（覆盖同名） */
    register(name: string, def: EffectDef) {
        registry[name] = def || {};
        return true;
    },
    /** 启动一个已注册（或内置）特效，opts 透传给 init/update/draw */
    start(name: string, opts?: any) {
        const def = registry[name] || builtins[name];
        if (!def) {
            console.warn('[canvas] 未找到特效：', name);
            return false;
        }
        if (running.has(name)) this.stop(name);
        const inst: RunningInstance = { name, def, opts: opts || {}, z: def.z || 0 };
        running.set(name, inst);
        try { def.init?.(canvasFx, inst.opts); } catch (e) { console.error('[canvas] init', name, e); }
        ensureLoop();
        return true;
    },
    /** 停止某个特效（触发 destroy） */
    stop(name: string) {
        const inst = running.get(name);
        if (!inst) return;
        try { inst.def.destroy?.(canvasFx); } catch (e) { console.error('[canvas] destroy', name, e); }
        running.delete(name);
        if (running.size === 0) stopLoop();
    },
    /** 停止全部特效 */
    stopAll() {
        for (const name of Array.from(running.keys())) this.stop(name);
    },
    isRunning(name: string) { return running.has(name); },
    /** 返回已注册 + 内置特效名列表 */
    list() { return Array.from(new Set([...Object.keys(registry), ...Object.keys(builtins)])); },

    /** 加载外部特效定义文件。文件内应通过 canvas.register(...) 自注册。
     *  - .lua：经 wasmoon 运行，sandbox 暴露 canvas/api；
     *  - .js ：作为普通脚本求值（非必须 ES module），canvas 作为首个参数传入。 */
    async loadScript(url: string, lang?: string) {
        const ext = lang || (url.endsWith('.lua') ? 'lua' : 'js');
        if (ext === 'lua') {
            const { runLua } = await import('./luaRuntime');
            const code = await (await fetch(url)).text();
            await runLua(code, { canvas: canvasFx, api: canvasFx });
            return true;
        }
        const code = await (await fetch(url)).text();
        // 兼容普通脚本：canvas 作为首参，并挂到 window 以便内部引用
        (window as any).canvas = canvasFx;
        new Function('canvas', code)(canvasFx);
        return true;
    },

    // ---- 状态读取（供 update/draw 使用） ----
    get width() { return canvasEl ? canvasEl.width : 0; },
    get height() { return canvasEl ? canvasEl.height : 0; },
    get designWidth() { return cfg.designWidth || 1280; },
    get designHeight() { return cfg.designHeight || 720; },
    get mouse() { return mouse; },
    // time / dt 由渲染循环每帧写入
    _t: 0,
    _dt: 0,
    get time() { return this._t; },
    get dt() { return this._dt; },
};

// ---------------------------------------------------------------------------
// 内置特效（包裹 core.ts 中已有的实现，使其经统一渲染循环驱动）
// ---------------------------------------------------------------------------
const builtins: Record<string, EffectDef> = {
    petal: { draw: (api: any, o: any) => petalEffect(api.ctx, api.width, api.height, performance.now(), o || {}) },
    snow: { draw: (api: any, o: any) => snowEffect(api.ctx, api.width, api.height, performance.now(), o || {}) },
    glitch: { draw: (api: any, o: any) => glitchEffect(api.ctx, api.width, api.height, performance.now(), o || {}) },
    distortion: { draw: (api: any, o: any) => distortionEffect(api.ctx, api.width, api.height, performance.now(), o || {}) },
    oldtv: { draw: (api: any, o: any) => oldTVEffect(api.ctx, api.width, api.height, performance.now(), o || {}) },
};

// ---------------------------------------------------------------------------
// 渲染循环 + 画布挂载
// ---------------------------------------------------------------------------
function attach(canvas: HTMLCanvasElement | null) {
    canvasEl = canvas;
    ctx = canvas ? canvas.getContext('2d') : null;
    if (!canvas) return;
    const toLocal = (e: PointerEvent) => {
        const rect = canvas.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const scaleX = canvas.width / rect.width;
        const scaleY = canvas.height / rect.height;
        mouse.x = (e.clientX - rect.left) * scaleX;
        mouse.y = (e.clientY - rect.top) * scaleY;
    };
    window.addEventListener('pointermove', toLocal);
    window.addEventListener('pointerdown', (e) => { mouse.down = true; toLocal(e); });
    window.addEventListener('pointerup', () => { mouse.down = false; });
}

function ensureLoop() {
    if (rafId != null) return;
    lastTs = performance.now();
    startTs = lastTs;
    rafId = requestAnimationFrame(frame);
}

function stopLoop() {
    if (rafId != null) cancelAnimationFrame(rafId);
    rafId = null;
}

function frame(now: number) {
    rafId = requestAnimationFrame(frame);
    const dt = Math.min(0.1, (now - lastTs) / 1000);
    lastTs = now;
    const t = (now - startTs) / 1000;
    canvasFx._t = t;
    canvasFx._dt = dt;
    if (!ctx || running.size === 0) return;
    const ordered = Array.from(running.values()).sort((a, b) => a.z - b.z);
    for (const inst of ordered) {
        try {
            inst.def.update?.(canvasFx, dt, t, inst.opts);
            inst.def.draw?.(canvasFx, inst.opts);
        } catch (e) {
            console.error('[canvas] frame', inst.name, e);
        }
    }
}

// ---------------------------------------------------------------------------
// 接入 EffectEngine（避免 state.ts 与本项目形成循环依赖：在此处委托）
// ---------------------------------------------------------------------------
EffectEngine.init = (canvas: any) => attach(canvas);
EffectEngine.start = (name: string, options: any) => canvasFx.start(name, options);
EffectEngine.stop = () => canvasFx.stopAll();

export default canvasFx;
