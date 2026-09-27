/**
 * background.ts — 背景系统
 */
import { S, ResourceConfig, engineBgMovableState } from './state';
import { resolveResourceUrl } from './utils';

export let bgTimer: any = null;

export function loadBackground(url: string, method: string = 'fadeIn', time: number = 1000): void {
    const bImg = document.getElementById('background') as HTMLImageElement;
    if (!bImg) { console.error('Background element not found.'); return; }
    url = resolveResourceUrl(url, ResourceConfig.bgPrefix);
    if (bgTimer) { clearTimeout(bgTimer); bgTimer = null; }
    bImg.onload = null;
    bImg.onerror = null;
    bImg.style.transition = 'opacity ' + (time / 2) + 'ms ease';
    bImg.style.opacity = '0';
    bgTimer = setTimeout(function () {
        bgTimer = null;
        bImg.src = url;
        const fadeIn = function () { bImg.style.opacity = '1'; };
        if (bImg.complete) requestAnimationFrame(fadeIn);
        else { bImg.onload = fadeIn; bImg.onerror = fadeIn; }
    }, time / 2);
}

export function loadNextBackground(url: string): void {
    const bImg = document.getElementById('background2') as HTMLImageElement;
    if (!bImg) return;
    url = resolveResourceUrl(url, ResourceConfig.bgPrefix);
    bImg.src = url;
}

export function switchBackgroundImage(): void {
    const b1 = document.getElementById('background');
    const b2 = document.getElementById('background2');
    if (!b1 || !b2) return;
    const tmpSrc = (b1 as HTMLImageElement).src;
    (b1 as HTMLImageElement).src = (b2 as HTMLImageElement).src;
    (b2 as HTMLImageElement).src = tmpSrc;
}

export function playBgMovie(url: string, options?: any): void {
    options = options || {};
    const world = document.querySelector('.world');
    if (!world) return;
    let video = document.getElementById('bg-video') as HTMLVideoElement;
    if (video) video.remove();
    video = document.createElement('video');
    video.id = 'bg-video';
    url = resolveResourceUrl(url, ResourceConfig.videoPrefix);
    video.src = url;
    video.loop = options.loop || false;
    video.muted = (options.volume === undefined) ? true : false;
    video.autoplay = true;
    video.style.position = 'absolute';
    video.style.left = '0';
    video.style.top = '0';
    video.style.width = '100%';
    video.style.height = '100%';
    video.style.objectFit = 'cover';
    video.style.zIndex = '3';
    video.style.pointerEvents = 'none';
    video.style.transition = 'opacity ' + (options.time || 0) + 'ms ease';
    video.style.opacity = '0';
    const chars = document.querySelector('.characters');
    world.insertBefore(video, chars);

    const targetVol = (options.volume !== undefined) ? options.volume : 0;
    video.volume = 0;
    video.play().catch(() => { });
    void video.offsetWidth;
    video.style.opacity = '1';
    if (targetVol > 0) {
        const duration = options.time || 1000;
        const stepTime = 50;
        const steps = duration / stepTime;
        const volStep = targetVol / steps;
        let cur = 0;
        const fadeInterval = setInterval(() => {
            cur += volStep;
            if (cur >= targetVol) { cur = targetVol; clearInterval(fadeInterval); }
            video.volume = cur;
        }, stepTime);
        (video as any)._volInterval = fadeInterval;
    }
}

export function stopBgMovie(options?: any): void {
    options = options || {};
    const v = document.getElementById('bg-video') as HTMLVideoElement;
    if (!v) return;
    const duration = options.time || 0;
    if (duration > 0) {
        v.style.transition = 'opacity ' + duration + 'ms ease';
        v.style.opacity = '0';
        if ((v as any)._volInterval) clearInterval((v as any)._volInterval);
        const startVol = v.volume || 0;
        const stepTime = 50;
        const steps = duration / stepTime;
        const volStep = startVol / steps;
        let cur = startVol;
        const fi = setInterval(() => {
            cur -= volStep;
            if (cur <= 0) { clearInterval(fi); v.pause(); v.remove(); }
            else v.volume = cur;
        }, stepTime);
    } else {
        v.pause();
        v.remove();
    }
}
export function engineMoveBg(option) {
    option = option || {};
    if (option.x !== undefined) engineBgMovableState.x = option.x;
    if (option.y !== undefined) engineBgMovableState.y = option.y;
    applyBgTransform();
}

export function engineBgMovable(enabled) {
    engineBgMovableState.movable = !!enabled;
    applyBgTransform();
}

export function engineLensMoveBg(option) {
    engineMoveBg(option);
}

export function applyBgTransform() {
    ['background', 'background2'].forEach(function (id) {
        const el = document.getElementById(id);
        if (el) el.style.transform = 'translate(' + engineBgMovableState.x + 'px,' + engineBgMovableState.y + 'px)';
    });
}
