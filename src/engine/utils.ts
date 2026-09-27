/**
 * utils.ts — 纯工具函数
 */
import { ResourceConfig, cfg } from './state';

/** 资源地址解析 */
export function resolveResourceUrl(url: string, prefix: string): string {
    if (url && !url.startsWith('http') && !url.startsWith('./')) {
        url = prefix + url;
    }
    return url;
}

/** 设计分辨率坐标 → 布局坐标。还原为原始版本：UI 直接以设计坐标作为布局坐标（不随窗口缩放）。 */
export function scaleCoord(v: any, horizontal: boolean): number {
    if (v === undefined || v === null) return 0;
    const n = parseFloat(v);
    if (isNaN(n)) return 0;
    return n;
}

/**
 * UI 整体坐标偏移：仅平移 UI 的上下左右位置，不影响尺寸/字体。
 * 这是对「最开始版本」叠加的手动校正（高 DPI/窗口缩放导致），例如「开始游戏」
 * 设计 (960,20) → 实际 (1009.5,50) 即偏移 (+49.5,+30)。
 */
export const UI_OFFSET_X = 49.5;
export const UI_OFFSET_Y = 30;


/** Tyrano 颜色 0xRRGGBB → CSS #RRGGBB */
export function convertColor(val: any): any {
    if (typeof val !== 'string') return val;
    if (val.indexOf('0x') !== -1) return val.replace('0x', '#');
    return val;
}

/** Tyrano folder 语义 → 资源前缀 */
export function resolveFolderUrl(file: string, folder: string): string {
    if (!file) return '';
    if (/^https?:/.test(file)) return file;
    folder = folder || 'image';
    const map: Record<string, string> = {
        image: ResourceConfig.imagePrefix,
        fgimage: ResourceConfig.fgPrefix,
        bgimage: ResourceConfig.bgPrefix,
        sound: ResourceConfig.sndPrefix,
        video: ResourceConfig.videoPrefix,
    };
    const prefix = map[folder] || (cfg.dataPrefix + folder + '/');
    return (file.startsWith('./') || file.startsWith('http')) ? file : prefix + file;
}

/** 清理标签名（去 * 前缀） */
export function cleanLabelName(label: any): string {
    if (!label) return '';
    return String(label).replace(/^\*/, '');
}

/** 安全播放（自动播放策略回退） */
export function safePlay(el: HTMLMediaElement, mutedFallback?: boolean): void {
    const p = el.play();
    if (p && typeof (p as any).catch === 'function') {
        (p as any).catch(() => {
            if (mutedFallback && !el.muted) {
                el.muted = true;
                el.play().catch(() => { });
                return;
            }
            // 暂存待用户交互后重试
            import('./state').then(m => {
                if (!m.S.audioUnlocked) m.pendingAudios.push(el);
            });
        });
    }
}

/** 加载 CSS */
export function loadCSS(url: string): void {
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = url + '?' + Date.now();
    link.type = 'text/css';
    document.head.appendChild(link);
}

/** 加载 JS 脚本 */
export function loadScript(url: string, onload?: () => void): void {
    const script = document.createElement('script');
    script.type = 'text/javascript';
    script.src = url + '?' + Date.now();
    if (typeof onload === 'function') script.onload = onload;
    document.body.appendChild(script);
}

/** 以 ES Module 方式加载脚本（可 import .vsc 等模块） */
export function loadModule(url: string, onload?: () => void): void {
    const script = document.createElement('script');
    script.type = 'module';
    script.src = url + '?' + Date.now();
    if (typeof onload === 'function') script.onload = onload;
    document.body.appendChild(script);
}

/** 带淡入淡出的图片切换 */
export function fadeSwapElement(el: any, newSrc: string, time: number): void {
    if (!el) return;
    time = time || 300;
    el.onload = null;
    el.onerror = null;
    el.style.transition = 'opacity ' + (time / 2) + 'ms ease';
    el.style.opacity = '0';
    setTimeout(function () {
        el.src = newSrc;
        const fadeIn = function () { el.style.opacity = '1'; };
        if (el.complete) requestAnimationFrame(fadeIn);
        else { el.onload = fadeIn; el.onerror = fadeIn; }
    }, time / 2);
}

/** 解析 Tyrano Config.tjs */
export function parseTjsConfig(text: string): Record<string, string> {
    const c: Record<string, string> = {};
    if (!text) return c;
    String(text).split(/\r?\n/).forEach(function (line) {
        const t = line.trim();
        if (!t || t[0] !== ';') return;
        const body = t.slice(1);
        const eq = body.indexOf('=');
        if (eq < 0) return;
        const key = body.slice(0, eq).trim();
        let val = body.slice(eq + 1).trim();
        if ((val[0] === '"' && val[val.length - 1] === '"') ||
            (val[0] === "'" && val[val.length - 1] === "'")) {
            val = val.slice(1, -1);
        }
        c[key] = val;
    });
    return c;
}

/** 在 sf/f/tf 作用域求值表达式 */
export function evalExpr(expr: string): any {
    if (typeof expr !== 'string') return expr;
    try {
        const fn = new Function('sf', 'f', 'tf', 'return (' + expr + ');');
        return fn((window as any).sf, (window as any).f, (window as any).tf);
    } catch (e) {
        console.warn('evalExpr error:', expr, e);
        return undefined;
    }
}

/** 递归解析 { __dyn: expr } 动态引用 */
export function resolveDynamic(obj: any): any {
    if (!obj || typeof obj !== 'object') return obj;
    if (obj.__dyn !== undefined) return evalExpr(obj.__dyn);
    for (const k of Object.keys(obj)) {
        obj[k] = resolveDynamic(obj[k]);
    }
    return obj;
}

/** 条件求值 */
export function evalCondition(cond: string): boolean {
    if (!cond) return false;
    const resolveVar = (token: string): any => {
        token = token.trim();
        if (/^['"].*['"]$/.test(token)) return token.slice(1, -1);
        if (/^-?\d+(\.\d+)?$/.test(token)) return parseFloat(token);
        if (token === 'true') return true;
        if (token === 'false') return false;
        if (token.startsWith('sf.')) return (window as any).sf ? (window as any).sf[token.slice(3)] : undefined;
        if (token.startsWith('tf.')) return (window as any).tf ? (window as any).tf[token.slice(3)] : undefined;
        if (token.startsWith('f.')) return (window as any).f ? (window as any).f[token.slice(2)] : undefined;
        return (window as any).getValue ? (window as any).getValue(token) : undefined;
    };
    const orParts = cond.split('||');
    return orParts.some((orExpr: string) => {
        const andParts = orExpr.split('&&');
        return andParts.every((andExpr: string) => {
            const m = andExpr.match(/^\s*(.+?)\s*(==|!=|>=|<=|>|<)\s*(.+?)\s*$/);
            if (!m) return !!resolveVar(andExpr);
            const left = resolveVar(m[1]);
            const right = resolveVar(m[3]);
            switch (m[2]) {
                case '==': return left == right;
                case '!=': return left != right;
                case '>=': return left >= right;
                case '<=': return left <= right;
                case '>': return left > right;
                case '<': return left < right;
            }
            return false;
        });
    });
}

/** 音频解锁 */
export function unlockAudio(): void {
    import('./state').then(m => {
        if (m.S.audioUnlocked) return;
        m.S.audioUnlocked = true;
        m.pendingAudios.forEach((el: any) => {
            if (el && !el._ended) el.play().catch(() => { });
        });
        m.pendingAudios.length = 0;
    });
}

// 首次交互解锁音频
['pointerdown', 'touchstart', 'keydown', 'click'].forEach(function (evt) {
    window.addEventListener(evt, () => unlockAudio(), { once: true, passive: true });
});