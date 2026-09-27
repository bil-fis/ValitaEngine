/**
 * video.ts — 视频播放（原生 HTML5 + OGV.js 软解码回退）
 */
import { S, gameState, ResourceConfig } from './state';
import { resolveResourceUrl, safePlay } from './utils';

// ogv 运行时资源目录：dev 由 vite.config.js 的 dev-serve 中间件映射，
// 生产构建由 copy-static 插件拷贝到 dist/ogv/。
// OGV_BASE 用于加载 ogv.js 脚本本身（需要结尾斜杠）。
const OGV_BASE = 'ogv/';
// OGVLoader.base 用于 ogv 内部按其子模块/worker/wasm 拼接 URL；
// ogv 会在 base 后强制追加一个 "/"，因此此处【不能】带结尾斜杠，否则会变成 // 导致 404。
const OGV_LOADER_BASE = 'ogv';

let ogvPlayer: any = null;
let ogvLoading: Promise<any> | null = null;

/**
 * 按需加载 ogv.js（UMD 包加载后会把命名空间挂载到 window.ogvjs）。
 * 仅在播放 .ogv 时加载，避免给主包增加无谓体积。
 * 返回 ogv 命名空间（含 OGVPlayer / OGVLoader），加载失败返回 null。
 */
function ensureOgv(): Promise<any> {
    const existing = (typeof window !== 'undefined' && (window as any).ogvjs) || null;
    if (existing && existing.OGVPlayer) {
        if (existing.OGVLoader && !existing.OGVLoader.base) {
            try { existing.OGVLoader.base = OGV_LOADER_BASE; } catch (e) { /* ignore */ }
        }
        return Promise.resolve(existing);
    }
    if (ogvLoading) return ogvLoading;

    ogvLoading = new Promise((resolve) => {
        const s = document.createElement('script');
        s.src = OGV_BASE + 'ogv.js';
        s.onload = () => {
            const ogv = (window as any).ogvjs;
            if (ogv && ogv.OGVLoader) {
                try { ogv.OGVLoader.base = OGV_LOADER_BASE; } catch (e) { /* ignore */ }
            }
            resolve(ogv || null);
        };
        s.onerror = () => {
            console.warn('无法加载 ogv.js（' + OGV_BASE + 'ogv.js）');
            resolve(null);
        };
        document.head.appendChild(s);
    });
    return ogvLoading;
}

export function playVideo(option: any, onComplete?: () => void): void {
    option = option || {};
    const url = option.url || '';
    const resolvedUrl = resolveResourceUrl(url, ResourceConfig.videoPrefix);

    // OGV 格式使用 ogv.js 软解码（现代浏览器大多已不支持原生 Ogg Theora）
    if (/\.ogv$/i.test(url)) {
        playOGV(resolvedUrl, option, function () {
            if (typeof onComplete === 'function') onComplete();
        });
        return;
    }

    if (!S.videoOverlayEl) {
        S.videoOverlayEl = document.createElement('video');
        S.videoOverlayEl.id = 'video-overlay';
        S.videoOverlayEl.className = 'video-overlay';
        S.videoOverlayEl.style.cssText = 'position:fixed;inset:0;z-index:9000;display:none;cursor:pointer;background:#000;width:100%;height:100%;object-fit:cover;';
        (S.stageEl || document.body).appendChild(S.videoOverlayEl);
    }
    const v = S.videoOverlayEl as HTMLVideoElement;
    let vol = option.volume !== undefined ? option.volume : 1;
    if (vol > 1) vol = vol / 100;
    v.volume = vol;

    let finished = false;
    let videoTimeout: any = null;
    const finish = function () {
        if (finished) return;
        finished = true;
        if (videoTimeout) clearTimeout(videoTimeout);
        engineStopVideo();
        if (typeof onComplete === 'function') onComplete();
    };
    v.onended = finish;
    v.onerror = function () {
        console.warn('Video failed to load, closing overlay');
        finish();
    };
    v.onclick = function () {
        if (option.skip !== false) finish();
    };

    v.src = resolvedUrl;
    v.loop = !!option.loop;
    v.controls = false;
    v.muted = option.muted ? true : (!!gameState.isMuted);
    v.style.display = 'block';
    v.style.pointerEvents = 'auto';
    safePlay(v, true);
    videoTimeout = setTimeout(function () {
        if (!finished && v.currentTime === 0 && v.readyState < 3) {
            console.warn('Video autoplay timeout, skipping');
            finish();
        }
    }, 3000);
}

export function engineStopVideo(): void {
    // 停止并释放 OGV 播放器（OGVPlayer 是一个真实 DOM 元素，需从文档中移除）
    if (ogvPlayer) {
        try { ogvPlayer.pause(); } catch (e) { /* ignore */ }
        try { if (ogvPlayer.parentNode) ogvPlayer.parentNode.removeChild(ogvPlayer); } catch (e) { /* ignore */ }
        ogvPlayer = null;
    }
    if (S.videoOverlayEl) {
        (S.videoOverlayEl as HTMLVideoElement).pause();
        S.videoOverlayEl.style.display = 'none';
        S.videoOverlayEl.style.pointerEvents = 'none';
        S.videoOverlayEl.onended = null;
        S.videoOverlayEl.onerror = null;
        S.videoOverlayEl.onclick = null;
    }
}

/**
 * 使用 ogv.js 软解码播放 OGV（Ogg Theora/Vorbis）视频。
 * OGVPlayer 本身是一个自定义 DOM 元素，内部自带 canvas 并负责渲染帧，
 * 因此直接把它挂到文档上并做全屏样式即可；结束/出错/点击（可跳过时）即回调 finish。
 */
function playOGV(url: string, option: any, finish: () => void): void {
    ensureOgv().then(function (ogv) {
        if (!ogv || !ogv.OGVPlayer) {
            console.warn('OGV.js 未就绪，跳过视频');
            finish();
            return;
        }
        try {
            const player = new ogv.OGVPlayer();
            // OGVPlayer 是真实 DOM 元素；内部 canvas 为 position:absolute;width/height:100%。
            // 这里把 player 本身铺满视口，内部 canvas 自然填满它。
            player.style.cssText = 'position:fixed;inset:0;z-index:9000;background:#000;cursor:pointer;width:100%;height:100%;';
            (S.stageEl || document.body).appendChild(player);

            // 让画面按 cover 方式铺满（避免视频宽高比与屏幕不一致时拉伸变形）
            const inner = player.querySelector && player.querySelector('canvas');
            if (inner) {
                inner.style.objectFit = 'cover';
                inner.style.width = '100%';
                inner.style.height = '100%';
            }

            let vol = option.volume !== undefined ? option.volume : 1;
            player.volume = vol > 1 ? vol / 100 : vol;
            player.muted = option.muted ? true : (!!gameState.isMuted);
            player.loop = !!option.loop;
            player.src = url;

            let done = false;
            const stop = function () {
                if (done) return;
                done = true;
                try { player.pause(); } catch (e) { /* ignore */ }
                try { if (player.parentNode) player.parentNode.removeChild(player); } catch (e) { /* ignore */ }
                ogvPlayer = null;
                if (typeof finish === 'function') finish();
            };

            player.addEventListener('ended', stop);
            player.addEventListener('error', function () {
                console.warn('OGV 播放出错，跳过');
                stop();
            });
            player.addEventListener('click', function () {
                if (option.skip !== false) stop();
            });

            ogvPlayer = player;
            try {
                const p = player.play();
                if (p && typeof p.catch === 'function') {
                    p.catch(function () {
                        console.warn('OGV 自动播放被拦截，点击画面可跳过');
                    });
                }
            } catch (e) {
                console.warn('OGV 自动播放被拦截，点击画面可跳过');
            }
        } catch (e) {
            console.warn('OGVPlayer 初始化失败:', e);
            finish();
        }
    });
}
