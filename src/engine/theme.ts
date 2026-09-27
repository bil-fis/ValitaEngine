/**
 * theme.ts — 主题决定器（Theme Resolver）
 *
 * 职责：
 *  - 读取主题清单 theme.json（dev: fetch /themes/<name>/；prod: 内联注册表）
 *  - 启动预加载每个组件的 html + 逻辑到内存缓存（html 同步注入，逻辑一次性执行）
 *  - 暴露 mountThemeComponent(comp, slot)：引擎在创建某 UI 时调用，把主题 html
 *    注入到引擎 DOM 槽位，并用声明式交互绑定层（data-action）把交互挂到 api 上，
 *    最后（一次性）执行主题逻辑（.lua/.js）用于纯展示特效。
 *
 * 边界（见用户定义）：
 *  - 引擎持有全部业务逻辑，并通过 themeApi 暴露「交互行为 + 数据读取 + 事件」。
 *  - 主题 lua/js 只设计 UI 自身（结构 / 样式 / 特效），不实现交互逻辑；
 *    标准按钮的交互通过 html 的 data-action 声明，由本决定器自动绑定到 api。
 *
 * 两种加载路径（用户要求）：
 *  - 预览：dev 下 fetch 真实 html / lua 文件，即时加载（热改可用）
 *  - 编译：构建脚本把 html 内联、lua 嵌入产物，运行时从内联注册表加载，不再 fetch
 */
import { themeApi } from './themeApi';
import { runLua } from './luaRuntime';
import { canvasFx } from './canvasEffects';
import { S, cfg } from './state';

let themeName = 'default';
let themeBase = '/themes/default/';
let currentTheme: any = null;

/** 预加载缓存：component -> { html, lua, jsInit } */
const componentCache: Record<string, { html?: string; lua?: string; jsInit?: (api: any, root: any, ctx: any) => void }> = {};
/** 已执行过逻辑（事件订阅等只跑一次，避免重复订阅泄漏） */
const logicMounted = new Set<string>();

/** prod 内联注册表：当前激活主题 component -> { html, logic, logicExt } */
let inlinedRegistry: Record<string, { html?: string; logic?: string; logicExt?: string }> = {};
/** prod 内联主题表：themeName -> { manifest, registry, css }（构建期由 themes.inline.ts 注册） */
let inlinedThemes: Record<string, {
    manifest: any;
    registry: Record<string, { html?: string; logic?: string; logicExt?: string }>;
    css?: string;
}> = {};

export function registerInlinedTheme(name: string, manifest: any, registry: Record<string, any>, css?: string) {
    inlinedThemes[name] = { manifest, registry: registry || {}, css };
}

function slotFor(comp: string): HTMLElement | null {
    switch (comp) {
        case 'dialog': return document.querySelector('.dialog-wrapper');
        case 'controlbar': return document.querySelector('.control-bar');
        case 'title': return document.querySelector('.title-screen');
        case 'history': return document.getElementById('history-panel');
        case 'settings': return document.getElementById('settings-panel');
        case 'cg': return document.querySelector('.cg-gallery');
        case 'choice': return document.querySelector('.choice-container');
        default: return null;
    }
}

async function fetchText(url: string): Promise<string | null> {
    try {
        const r = await fetch(url);
        if (!r.ok) return null;
        return await r.text();
    } catch {
        return null;
    }
}

/* =============================================================================
 * 声明式交互绑定层（核心）
 * 扫描 slot 下所有带 data-action 的元素，把交互挂到 themeApi 对应方法。
 *   data-action="advance"            -> api.advance()
 *   data-action="control" data-control="skip" -> api.control('skip')
 *   data-action="openHistory"        -> api.openHistory()
 *   data-event="mouseenter"          -> 指定事件（默认 click）
 *   data-arg="..."                   -> 可选参数（字符串，多个用逗号分隔）
 * 主题 lua/js 不需要自己写点击绑定，只负责 UI 结构与特效。
 * ===========================================================================*/
function bindActions(root: HTMLElement) {
    root.querySelectorAll('[data-action]').forEach((el) => {
        const act = (el as HTMLElement).dataset.action;
        if (!act) return;
        const evt = (el as HTMLElement).dataset.event || 'click';
        const argStr = (el as HTMLElement).dataset.arg;
        const args = argStr ? argStr.split(',').map((s) => s.trim()) : [];

        let handler: (() => void) | null = null;
        if (act === 'control') {
            const sub = (el as HTMLElement).dataset.control;
            handler = sub ? () => themeApi.control(sub) : null;
        } else {
            const fn = themeApi[act];
            if (typeof fn === 'function') handler = () => fn(...args);
        }
        if (!handler) return;

        el.addEventListener(evt, (e: Event) => {
            if (typeof (e as any).stopPropagation === 'function') (e as any).stopPropagation();
            handler!();
        });
    });
}

/* 执行主题逻辑（一次性）。lua 经 wasmoon 运行（fire-and-forget），js 调缓存 init。 */
function runLogic(comp: string, slot: HTMLElement) {
    const c = componentCache[comp];
    if (!c) return;
    if (c.lua !== undefined) {
        runLua(c.lua, { api: themeApi, root: slot, comp, canvas: canvasFx }).catch((e) => {
            console.error('[theme lua]', comp, e);
        });
    } else if (typeof c.jsInit === 'function') {
        try { c.jsInit(themeApi, slot, { comp }); } catch (e) { console.error('[theme js]', comp, e); }
    }
}

function reassignDialogRefs(slot: HTMLElement) {
    const nameTag = slot.querySelector('.name-tag');
    const message = slot.querySelector('.message');
    const next = slot.querySelector('.next-indicator');
    if (nameTag) S.nameTag = nameTag as HTMLElement;
    if (message) S.messageBox = message as HTMLElement;
    if (next) S.nextIndicator = next as HTMLElement;
}

/**
 * 引擎在创建某 UI 时调用：若主题提供该组件则注入 html 并绑定，返回 true；
 * 否则返回 false，引擎应使用自身内置实现（向后兼容）。
 * 注意：html 每次调用都重新注入（面板重开时元素已被替换），逻辑仅执行一次。
 */
export function mountThemeComponent(comp: string, slotEl?: HTMLElement): boolean {
    const def: any = inlinedRegistry[comp] || currentTheme?.components?.[comp];
    const slot = slotEl || slotFor(comp);
    if (!def || !slot) return false;

    let html: string | null = null;
    if (inlinedRegistry[comp]) {
        html = inlinedRegistry[comp].html ?? null;
    } else if (def.html) {
        // html 已在 loadTheme 预取到缓存；dev 未预取则此处同步回退（极少）
        html = componentCache[comp]?.html ?? null;
    }
    if (html == null) return false; // 主题未提供该组件结构 -> 引擎内置

    slot.innerHTML = html;
    slot.dataset.themeMounted = comp;
    bindActions(slot);

    if (!logicMounted.has(comp)) {
        logicMounted.add(comp);
        runLogic(comp, slot);
    }
    if (comp === 'dialog') reassignDialogRefs(slot);
    return true;
}

/** 启动加载主题（dev: 从 /themes/<name>/ 读取；prod: 走内联注册表） */
/** 注入主题 CSS（仅注入一次）。cssText 提供时内联为 <style>，否则用 <link href> */
function ensureThemeCss(url: string, cssText?: string) {
    const id = 'theme-css-' + themeName;
    if (document.getElementById(id)) return;
    if (cssText != null) {
        const style = document.createElement('style');
        style.id = id;
        style.textContent = cssText;
        document.head.appendChild(style);
    } else {
        const link = document.createElement('link');
        link.id = id;
        link.rel = 'stylesheet';
        link.href = url;
        document.head.appendChild(link);
    }
}

export async function loadTheme(name: string) {
    themeName = name;
    themeBase = '/themes/' + name + '/';

    // ---- 内联路径：构建期已把主题 html/逻辑/css 编进 JS，此处直接取用，不再 fetch ----
    const inlined = inlinedThemes[name];
    if (inlined) {
        currentTheme = inlined.manifest;
        inlinedRegistry = inlined.registry;
        ensureThemeCss(themeBase + 'theme.css', inlined.css);

        // 把内联逻辑预取到 componentCache：lua 直接存源码，js 经 blob 动态 import
        for (const comp of Object.keys(inlined.manifest.components || {})) {
            const reg = inlined.registry[comp];
            if (!reg) continue;
            const entry: any = { html: reg.html };
            if (reg.logicExt === 'lua') {
                entry.lua = reg.logic;
            } else if (reg.logicExt === 'js') {
                try {
                    const blob = new Blob([reg.logic as string], { type: 'text/javascript' });
                    const mod = await import(/* @vite-ignore */ URL.createObjectURL(blob));
                    entry.jsInit = mod.init;
                } catch (e) {
                    console.error('[theme js] inline', comp, e);
                }
            }
            componentCache[comp] = entry;
        }
        for (const comp of Object.keys(inlined.manifest.components || {})) {
            const slot = slotFor(comp);
            if (slot) mountThemeComponent(comp, slot);
        }
        return;
    }

    // ---- 预览路径：dev 下 fetch 真实 html / lua / css 文件，支持热改 ----
    ensureThemeCss(themeBase + 'theme.css');

    const manifest = await (async () => {
        try {
            const r = await fetch(themeBase + 'theme.json');
            if (!r.ok) return null;
            return await r.json();
        } catch {
            return null;
        }
    })();
    if (!manifest) {
        console.warn('[theme] no theme manifest for', name, '— 使用引擎内置 UI');
        return;
    }
    currentTheme = manifest;

    // 主题可指定设计分辨率（design.width / design.height），覆盖 engine.config 默认值。
    // 应用后重排自适应舞台，使全部 UI 按新分辨率等比缩放。
    if (manifest.design && (manifest.design.width || manifest.design.height)) {
        if (manifest.design.width) cfg.designWidth = manifest.design.width;
        if (manifest.design.height) cfg.designHeight = manifest.designHeight;
        if (typeof (window as any).fitStage === 'function') (window as any).fitStage();
    }

    // 预加载每个组件的 html + 逻辑到内存缓存（同步注入所需）
    for (const comp of Object.keys(manifest.components || {})) {
        const cdef = manifest.components[comp];
        const entry: { html?: string; lua?: string; jsInit?: any } = {};
        if (cdef.html) {
            const h = await fetchText(themeBase + cdef.html);
            if (h != null) entry.html = h;
        }
        if (cdef.logic) {
            const code = await fetchText(themeBase + cdef.logic);
            if (code != null) {
                if (cdef.logic.endsWith('.lua')) {
                    entry.lua = code;
                } else if (cdef.logic.endsWith('.js')) {
                    try {
                        const blob = new Blob([code], { type: 'text/javascript' });
                        const mod = await import(/* @vite-ignore */ URL.createObjectURL(blob));
                        entry.jsInit = mod.init;
                    } catch (e) {
                        console.error('[theme js] preload', comp, e);
                    }
                }
            }
        }
        componentCache[comp] = entry;
    }

    // 启动时已存在的槽位（dialog / controlbar）立即挂载
    for (const comp of Object.keys(manifest.components || {})) {
        const slot = slotFor(comp);
        if (slot) mountThemeComponent(comp, slot);
    }
}

export function getThemeName() {
    return themeName;
}
