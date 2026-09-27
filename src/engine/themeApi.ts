/**
 * themeApi.ts — 主题契约（引擎暴露给主题作者的稳定接口）
 *
 * 这是「主题决定器」对外暴露的接口集合，包含：
 *  - 命令（主题 → 引擎）：推进、控制栏、对话显隐、历史、设置、CG、存读档、流程等
 *  - 数据获取（主题读取引擎状态）：历史、CG 列表、变量、开关、配置
 *  - 事件总线（引擎 → 主题）：onDialog / onChoice / onHistoryChanged ...
 *
 * 设计为公共契约：引擎内部重构不得破坏本接口；主题清单带 apiVersion 做兼容。
 * 实现通过 window 上已挂载的全局函数委托，避免与 core 形成循环依赖。
 */

type Handler = (...args: any[]) => void;

export class ThemeEventBus {
    private map = new Map<string, Set<Handler>>();
    /** 原始 handler → 包装后的 safe handler，供 off 精确移除 */
    private wrapped = new Map<Handler, Handler>();

    on(event: string, h: Handler) {
        // 透明包装：wasmoon 把 lua 回调的 nil 返回值转换回 JS 时会在 pushValue(null)
        // 抛错，属 VM 层怪癖；此时 lua 函数本身已执行完毕（打印/特效等副作用已发生），
        // 故捕获后返回安全值（0），对主题作者完全透明、且不污染控制台。
        const safe: Handler = (...args: any[]) => {
            let ret: any;
            try {
                ret = h(...args);
            } catch (e) {
                return 0;
            }
            return ret ?? 0; // 避免返回 null/undefined 再次触发 wasmoon 编组异常
        };
        if (!this.map.has(event)) this.map.set(event, new Set());
        this.map.get(event)!.add(safe);
        this.wrapped.set(h, safe);
    }

    off(event: string, h: Handler) {
        const safe = this.wrapped.get(h) ?? h;
        this.wrapped.delete(h);
        this.map.get(event)?.delete(safe);
    }

    emit(event: string, ...args: any[]) {
        const set = this.map.get(event);
        if (!set) return;
        set.forEach((h) => {
            try {
                h(...args);
            } catch (e) {
                console.error('[theme event]', event, e);
            }
        });
    }
}

function w<T = any>(name: string): T | undefined {
    return (window as any)[name];
}

/**
 * 主题可用接口。方法体委托到引擎全局函数；若某功能引擎暂未提供则为 no-op。
 * 主题逻辑（js/lua）收到的 `api` 即此对象。
 */
export const themeApi: any = {
    // ---- 事件总线 ----
    events: new ThemeEventBus(),

    // ---- 对话 / 推进 ----
    showDialog: () => w('showDialogBox')?.(),
    hideDialog: () => w('hideDialogBox')?.(),
    advance: () => w('doNext')?.(),
    /** 控制栏按钮统一入口，id ∈ prev|next|skip|revoice|mute|history|settings|save|load|quit */
    control: (id: string) => w('handleControlButton')?.(id),

    // ---- 自动 / 跳过 / 静音 ----
    setSkip: (on: boolean) => { if (w('gameState')?.skipMode !== on) w('toggleSkipMode')?.(); },
    toggleSkip: () => w('toggleSkipMode')?.(),
    setMute: (on: boolean) => { if (!!w('gameState')?.isMuted !== on) w('toggleMute')?.(); },
    toggleMute: () => w('toggleMute')?.(),
    setAuto: (on: boolean) => w('toggleAutoMode')?.(on),

    // ---- 语音 ----
    replayVoice: () => w('replayVoice')?.(),

    // ---- 历史 ----
    openHistory: () => w('showHistory')?.(),
    closeHistory: () => { const p = document.getElementById('history-panel'); if (p) p.style.display = 'none'; },

    // ---- 设置 ----
    openSettings: () => w('openSettings')?.(),
    closeSettings: () => { const p = document.getElementById('settings-panel'); if (p) p.style.display = 'none'; },

    // ---- CG 鉴赏 ----
    openCG: () => w('openCGGallery')?.(),
    closeCG: () => { document.querySelectorAll('.cg-gallery, .cg-slideshow').forEach((e) => e.remove()); },
    playCG: (images: string[]) => w('startCGSlideshow')?.(images),

    // ---- 存读档 ----
    save: (slot?: any) => w('saveGame')?.(slot),
    load: (slot?: any) => w('loadGame')?.(slot),
    quickSave: () => w('quickSaveGame')?.(),
    quickLoad: () => w('quickLoadGame')?.(),

    // ---- 流程 ----
    startGame: () => w('startGame')?.(),
    backToTitle: () => w('showTitle')?.({ menu: w('defaultTitleMenu')?.() }),
    quit: () => w('quitGame')?.(),

    // ---- 数据获取 ----
    getHistory: () => w('gameState')?.history || [],
    getCGList: () => w('cgList') || [],
    getVariables: () => w('variables') || {},
    getSwitches: () => w('switchesState') || {},
    getConfig: () => w('config') || {},
};
