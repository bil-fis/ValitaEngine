/**
 * dialogue.ts — 对话系统
 */
import { S, gameState } from './state';
import { playVoice, stopVoice } from './audio';
import { captureScene } from './character';

export function updateNameTag(name: string): void {
    if (S.nameTag) {
        if (name) {
            S.nameTag.textContent = name;
            S.nameTag.style.display = '';
        } else {
            S.nameTag.textContent = '';
            S.nameTag.style.display = 'none';
        }
    }
}

export function showSayLine(name: string, text: string, voiceUrl: string): void {
    if (S.typingTimer) clearTimeout(S.typingTimer);
    updateNameTag(name);
    if (name && (window as any).__charaTalkAnim !== 'none') {
        import('./character').then(m => m.charaTalkAnim(name));
    }
    S.fullMessage = text;
    S.messageBox.textContent = '';
    S.nextIndicator.style.opacity = '0';
    S.nextIndicator.textContent = '\u25BC';
    S.currentVoiceUrl = voiceUrl || '';

    if (S.currentVoiceUrl && !gameState.isMuted) {
        playVoice(S.currentVoiceUrl);
    }

    S.isTyping = true;
    let index = 0;
    const typeSpeed = (typeof (window as any).config !== 'undefined' && (window as any).config.typeSpeed) ? (window as any).config.typeSpeed : 50;
    const typeNextChar = () => {
        if (index < S.fullMessage.length) {
            S.messageBox.textContent += S.fullMessage[index];
            index++;
            S.typingTimer = setTimeout(typeNextChar, typeSpeed);
        } else {
            S.isTyping = false;
            S.typingTimer = null;
            finishSayLine();
        }
    };
    typeNextChar();
}

export function finishSayLine(): void {
    gameState.history.push({
        name: S.nameTag.textContent,
        text: S.messageBox.textContent,
        voice: S.currentVoiceUrl,
        instruction: S.currentInstruction - 1,
        scene: captureScene(),
    });
    if (gameState.historyIndex === -1) {
        gameState.historyIndex = gameState.history.length - 1;
    }
    gameState.currentLineIndex = gameState.history.length - 1;
    S.nextIndicator.textContent = '\u25BC';
    S.nextIndicator.style.opacity = '1';
}

export function showStaticText(text: string, option: any): any {
    option = option || {};
    let layer = document.getElementById('text-layer');
    if (!layer) {
        layer = document.createElement('div');
        layer.id = 'text-layer';
        layer.style.cssText = 'position:absolute;inset:0;z-index:200;pointer-events:none;';
        const world = document.querySelector('.world') || document.body;
        world.appendChild(layer);
    }
    const el = document.createElement('div');
    el.className = 'static-text';
    if (option.name) el.setAttribute('data-name', option.name);
    el.textContent = text;
    el.style.cssText =
        'position:absolute;' +
        'left:' + (option.x !== undefined ? option.x : '50%') + ';' +
        'top:' + (option.y !== undefined ? option.y : '50%') + ';' +
        'transform:translate(-50%,-50%);' +
        'font-size:' + (option.size || 24) + 'px;' +
        'color:' + (option.color || '#fff') + ';' +
        'font-weight:' + (option.bold ? 'bold' : 'normal') + ';' +
        'text-shadow:0 1px 3px rgba(0,0,0,0.8);' +
        'white-space:pre-line;text-align:center;';
    if (option.edge) {
        el.style.webkitTextStroke = '1px ' + option.edge;
        (el.style as any).textStroke = '1px ' + option.edge;
    }
    layer.appendChild(el);

    const time = option.time || 500;
    const inEffect = option.in_effect || 'fadeIn';
    el.style.opacity = '0';
    const animName = (inEffect === 'fadeInUp') ? 'fadeInUp' : (inEffect === 'slideUp') ? 'slideInUp' : 'fadeIn';
    el.classList.add('text-fx', 'bg-transition', animName === 'fadeIn' ? 'fade-in' : (animName === 'fadeInUp' ? 'fade-in-up' : 'slide-up'));
    el.style.animationDuration = time + 'ms';
    void el.offsetWidth;

    if (option.wait) {
        return new Promise((resolve) => {
            el.addEventListener('animationend', () => resolve(el), { once: true });
        });
    }
    return el;
}

export function clearStaticText(): void {
    const layer = document.getElementById('text-layer');
    if (layer) layer.innerHTML = '';
}

export function showDialogBox(): void {
    const dialogBox = document.querySelector('.dialog-box');
    if (dialogBox) dialogBox.classList.remove('hidden');
}

export function hideDialogBox(): void {
    const dialogBox = document.querySelector('.dialog-box');
    if (dialogBox) dialogBox.classList.add('hidden');
}

export function toggleDialogBox(): void {
    const dialogBox = document.querySelector('.dialog-box');
    if (dialogBox) dialogBox.classList.toggle('hidden');
}

export function resolveLayer(base: any, statusName: string): string | null {
    if (!base) return null;
    if (typeof base === 'string') return base;
    if (base.default) return base.default;
    if (statusName && base[statusName]) return base[statusName];
    return null;
}