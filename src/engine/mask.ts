/**
 * mask.ts — 遮罩 / 震动
 */
import { convertColor } from './utils';
import { S } from './state';

export function showMask(color: string = '#000000', time: number = 1000, effect: string = 'fadeIn'): void {
    color = convertColor(color);
    let mask = document.getElementById('mask-overlay');
    if (!mask) {
        mask = document.createElement('div');
        mask.id = 'mask-overlay';
        mask.style.cssText = 'position:fixed;inset:0;z-index:500;opacity:0;pointer-events:none;';
        (S.stageEl || document.body).appendChild(mask);
    }
    mask.style.backgroundColor = color;
    mask.style.transition = 'opacity ' + time + 'ms ease';
    mask.style.opacity = '1';
}

export function hideMask(time: number = 1000): void {
    const mask = document.getElementById('mask-overlay');
    if (mask) {
        mask.style.transition = 'opacity ' + time + 'ms ease';
        mask.style.opacity = '0';
    }
}

export function engineShowMask(color: string, option: any): void {
    option = option || {};
    showMask(color, option.time !== undefined ? option.time : 1000, option.effect);
}

export function engineHideMask(option: any): void {
    option = option || {};
    hideMask(option.time !== undefined ? option.time : 1000);
}

export function quakeScreen(option: any): void {
    option = option || {};
    const world = document.querySelector('.world') as HTMLElement;
    if (!world) return;
    const time = option.time || 500;
    const count = option.count || 3;
    const hmax = option.hmax || 10;
    const vmax = option.vmax || 0;

    let current = 0;
    const shake = () => {
        if (current >= count) {
            world.style.transform = '';
            return;
        }
        current++;
        const dx = (Math.random() - 0.5) * 2 * hmax;
        const dy = (Math.random() - 0.5) * 2 * vmax;
        world.style.transition = 'transform ' + (time / count / 2) + 'ms ease-in-out';
        world.style.transform = `translate(${dx}px, ${dy}px)`;
        setTimeout(() => {
            world.style.transform = '';
            setTimeout(shake, time / count / 2);
        }, time / count / 2);
    };
    shake();
}