/**
 * audio.ts — 音频系统
 */
import { S, gameState, ResourceConfig } from './state';
import { safePlay, resolveResourceUrl } from './utils';

export function playBgm(url: string, options?: any): void {
    options = options || {};
    if (S.currentBgm) {
        (S.currentBgm as HTMLAudioElement).pause();
        S.currentBgm = null;
    }
    if (!url || gameState.isMuted) return;
    url = resolveResourceUrl(url, ResourceConfig.bgmPrefix);
    const audio = new Audio(url);
    audio.loop = options.loop !== false;

    let vol = options.volume !== undefined ? options.volume : gameState.bgmVolume;
    if (vol > 1) vol = vol / 100;
    audio.volume = vol;

    if (options.fadein) {
        audio.volume = 0;
        const duration = options.time || 2000;
        const steps = duration / 50;
        const volStep = vol / steps;
        let cur = 0;
        const fadeInterval = setInterval(() => {
            cur += volStep;
            if (cur >= vol) { cur = vol; clearInterval(fadeInterval); }
            audio.volume = cur;
        }, 50);
        (audio as any)._fadeInterval = fadeInterval;
    }
    safePlay(audio);
    S.currentBgm = audio;
}

export function stopBgm(options?: any): void {
    options = options || {};
    if (S.currentBgm) {
        const audio = S.currentBgm as HTMLAudioElement;
        if ((audio as any)._fadeInterval) clearInterval((audio as any)._fadeInterval);
        if (options.fadeout) {
            const duration = options.time || 1000;
            const stepTime = 50;
            const steps = duration / stepTime;
            const volStep = audio.volume / steps;
            let currentVol = audio.volume;
            const fadeInterval = setInterval(() => {
                currentVol -= volStep;
                if (currentVol <= 0) {
                    clearInterval(fadeInterval);
                    audio.pause();
                    audio.currentTime = 0;
                } else {
                    audio.volume = currentVol;
                }
            }, stepTime);
        } else {
            audio.pause();
            audio.currentTime = 0;
        }
        S.currentBgm = null;
    }
}

export function playVoice(url: string): void {
    stopVoice();
    if (!url || gameState.isMuted) return;
    url = resolveResourceUrl(url, ResourceConfig.voicePrefix);
    const audio = new Audio(url);
    audio.loop = false;
    audio.volume = gameState.voiceVolume;
    safePlay(audio);
    S.currentVoice = audio;
    audio.addEventListener('ended', function () {
        if (S.currentVoice === audio) S.currentVoice = null;
    });
}

export function stopVoice(): void {
    if (S.currentVoice) {
        (S.currentVoice as HTMLAudioElement).pause();
        (S.currentVoice as HTMLAudioElement).currentTime = 0;
        S.currentVoice = null;
    }
}

export function playSnd(url: string, options?: any): void {
    options = options || {};
    if (!url || gameState.isMuted) return;
    url = resolveResourceUrl(url, ResourceConfig.sndPrefix);
    const audio = new Audio(url);
    audio.loop = options.loop === true;
    let targetVol = (options.volume !== undefined) ? options.volume : gameState.sndVolume;
    if (targetVol > 1) targetVol = targetVol / 100;

    if (options.fadein) {
        audio.volume = 0;
        const duration = options.time || 1000;
        const stepTime = 50;
        const steps = duration / stepTime;
        const volStep = targetVol / steps;
        let cur = 0;
        const fadeInterval = setInterval(() => {
            cur += volStep;
            if (cur >= targetVol) { cur = targetVol; clearInterval(fadeInterval); }
            audio.volume = cur;
        }, stepTime);
    } else {
        audio.volume = targetVol;
    }
    safePlay(audio);

    const buf = options.buf !== undefined ? options.buf : 0;
    import('./state').then(m => {
        const old = m.sndChannels[buf];
        if (old) { old.pause(); }
        m.sndChannels[buf] = audio;
        if (!options.loop) {
            m.sndAudios.push(audio);
            audio.addEventListener('ended', function () {
                const idx = m.sndAudios.indexOf(audio);
                if (idx >= 0) m.sndAudios.splice(idx, 1);
            });
        }
    });
}

export function stopSe(buf?: number, options?: any): void {
    import('./state').then(m => {
        if (buf !== undefined && m.sndChannels[buf]) {
            const audio = m.sndChannels[buf];
            if (options && options.fadeout) {
                const duration = options.time || 1000;
                const steps = duration / 50;
                const volStep = audio.volume / steps;
                let cur = audio.volume;
                const fi = setInterval(() => {
                    cur -= volStep;
                    if (cur <= 0) { clearInterval(fi); audio.pause(); delete m.sndChannels[buf]; }
                    else audio.volume = cur;
                }, 50);
            } else {
                audio.pause();
                delete m.sndChannels[buf];
            }
        } else if (buf === undefined) {
            Object.keys(m.sndChannels).forEach(k => {
                m.sndChannels[k].pause();
                delete m.sndChannels[k];
            });
            m.sndAudios.forEach(a => a.pause());
            m.sndAudios.length = 0;
        }
    });
}

export function replayVoice(): void {
    if (S.currentVoiceUrl && !gameState.isMuted) {
        playVoice(S.currentVoiceUrl);
    }
}

export function toggleMute(): void {
    gameState.isMuted = !gameState.isMuted;
    import('./state').then(m => {
        [m.S.currentBgm, m.S.currentVoice, ...m.sndAudios].forEach((audio: any) => {
            if (audio) audio.muted = gameState.isMuted;
        });
    });
}
export function stopSnd() {
    sndAudios.forEach(audio => {
        audio.pause();
        audio.currentTime = 0;
    });
    sndAudios = [];
}

export function removeSndAudio(audio) {
    const idx = sndAudios.indexOf(audio);
    if (idx !== -1) sndAudios.splice(idx, 1);
}
