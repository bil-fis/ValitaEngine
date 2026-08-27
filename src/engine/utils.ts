// =============================================================================
// engine/utils.ts — 工具函数
// =============================================================================

/** Tyrano 颜色 0xRRGGBB → CSS #RRGGBB */
export function convertColor(val: string): string {
    if (typeof val !== 'string') return val;
    if (val.indexOf('0x') !== -1) return val.replace('0x', '#');
    return val;
}

/** 资源路径解析 */
export function resolveResourceUrl(url: string, prefix: string): string {
    if (url && !url.startsWith('http') && !url.startsWith('./')) {
        url = prefix + url;
    }
    return url;
}

/** Tyrano folder 语义 → 资源前缀 */
export function resolveFolderUrl(file: string, folder: string): string {
    if (!file) return '';
    if (/^https?:/.test(file)) return file;
    folder = folder || 'image';
    const rc = (window as any).ResourceConfig || {};
    const map: Record<string, string> = {
        image: rc.imagePrefix || './data/image/',
        fgimage: rc.fgPrefix || './data/fgimage/',
        bgimage: rc.bgPrefix || './data/bgimage/',
        sound: rc.sndPrefix || './data/sound/',
        video: rc.videoPrefix || './data/video/',
    };
    const prefix = map[folder] || ((window as any).dataPrefix || './data/') + folder + '/';
    return (file.startsWith('./') || file.startsWith('http')) ? file : prefix + file;
}

/** Tyrano 设计分辨率坐标 → 窗口坐标 */
export function scaleCoord(v: any, horizontal: boolean): number {
    if (v === undefined || v === null) return 0;
    const n = parseFloat(v);
    if (isNaN(n)) return 0;
    const base = horizontal ? window.innerWidth : window.innerHeight;
    const design = horizontal ? ((window as any).designWidth || 1280) : ((window as any).designHeight || 720);
    if (!design) return n;
    return (n / design) * base;
}

/** 清理标签名（去 * 前缀） */
export function cleanLabelName(label: string): string {
    if (!label) return '';
    return String(label).replace(/^\*/, '');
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

/** 安全播放音频/视频 */
export function safePlay(el: HTMLMediaElement, mutedFallback?: boolean): void {
    const p = el.play();
    if (p && typeof (p as any).catch === 'function') {
        (p as any).catch(() => {
            if (mutedFallback && !el.muted) {
                el.muted = true;
                el.play().catch(() => {});
                return;
            }
            if (!(window as any).audioUnlocked) {
                ((window as any).pendingAudios = (window as any).pendingAudios || []).push(el);
            }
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

/** 注入 @font-face */
export function loadFont(family: string, url: string): void {
    if (!family || !url) return;
    try {
        const style = document.createElement('style');
        style.textContent = "@font-face { font-family: '" + family + "'; src: url('" + url + "') format('truetype'); }";
        document.head.appendChild(style);
    } catch (e) {
        console.warn('loadFont failed:', family, e);
    }
}