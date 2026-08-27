function playBgm(url, options) {
    options = options || {};
    stopBgm();
    if (!url || gameState.isMuted) return;

    url = resolveResourceUrl(url, ResourceConfig.bgmPrefix);
    const audio = new Audio(url);
    audio.loop = options.loop !== false;
    let targetVol = (options.volume !== undefined) ? options.volume : gameState.bgmVolume;
    if (targetVol > 1) targetVol = targetVol / 100;
    audio.volume = 0;
    safePlay(audio);
    currentBgm = audio;

    // 淡入
    if (options.fadein) {
        const duration = options.time || 1000;
        const stepTime = 50;
        const steps = duration / stepTime;
        const volStep = targetVol / steps;
        let currentVol = 0;
        if (audio._fadeInterval) clearInterval(audio._fadeInterval);
        audio._fadeInterval = setInterval(() => {
            currentVol += volStep;
            if (currentVol >= targetVol) {
                currentVol = targetVol;
                clearInterval(audio._fadeInterval);
                audio._fadeInterval = null;
            }
            audio.volume = currentVol;
        }, stepTime);
    } else {
        audio.volume = targetVol;
    }
}

function stopBgm(options) {
    options = options || {};
    if (currentBgm) {
        if (options.fadeout) {
            const audio = currentBgm;
            const duration = options.time || 1000;
            const stepTime = 50;
            const steps = duration / stepTime;
            const volStep = audio.volume / steps;
            let currentVol = audio.volume;
            if (audio._fadeInterval) clearInterval(audio._fadeInterval);
            audio._fadeInterval = setInterval(() => {
                currentVol -= volStep;
                if (currentVol <= 0) {
                    clearInterval(audio._fadeInterval);
                    audio._fadeInterval = null;
                    audio.pause();
                    audio.currentTime = 0;
                } else {
                    audio.volume = currentVol;
                }
            }, stepTime);
        } else {
            currentBgm.pause();
            currentBgm.currentTime = 0;
        }
        currentBgm = null;
    }
}

function playVoice(url) {
    stopVoice();
    if (!url || gameState.isMuted) return;

    url = resolveResourceUrl(url, ResourceConfig.voicePrefix);
    const audio = new Audio(url);
    audio.loop = false;
    audio.volume = gameState.voiceVolume;
    safePlay(audio);
    currentVoice = audio;

    // Clean up when audio ends
    audio.addEventListener('ended', function () {
        if (currentVoice === audio) currentVoice = null;
    });
}

function stopVoice() {
    if (currentVoice) {
        currentVoice.pause();
        currentVoice.currentTime = 0;
        currentVoice = null;
    }
}

function playSnd(url, options) {
    options = options || {};
    if (!url || gameState.isMuted) return;

    url = resolveResourceUrl(url, ResourceConfig.sndPrefix);
    const audio = new Audio(url);
    audio.loop = options.loop === true;
    let targetVol = (options.volume !== undefined) ? options.volume : gameState.sndVolume;
    if (targetVol > 1) targetVol = targetVol / 100;

    // SE 淡入
    if (options.fadein) {
        audio.volume = 0;
        const duration = options.time || 1000;
        const stepTime = 50;
        const steps = duration / stepTime;
        const volStep = targetVol / steps;
        let currentVol = 0;
        if (audio._fadeInterval) clearInterval(audio._fadeInterval);
        audio._fadeInterval = setInterval(() => {
            currentVol += volStep;
            if (currentVol >= targetVol) {
                currentVol = targetVol;
                clearInterval(audio._fadeInterval);
                audio._fadeInterval = null;
            }
            audio.volume = currentVol;
        }, stepTime);
    } else {
        audio.volume = targetVol;
    }

    // 声道缓冲：覆盖同一 buf 上正在播放的 SE
    if (options.buf !== undefined) {
        const prev = sndChannels[String(options.buf)];
        if (prev && prev !== audio) {
            prev.pause();
            prev.currentTime = 0;
        }
        sndChannels[String(options.buf)] = audio;
    } else {
        sndAudios.push(audio);
    }

    safePlay(audio);

    // Remove from array when audio ends
    audio.addEventListener('ended', function () {
        removeSndAudio(audio);
        if (options.buf !== undefined && sndChannels[String(options.buf)] === audio) {
            delete sndChannels[String(options.buf)];
        }
    });
}

function stopSe(buf, options) {
    options = options || {};
    if (buf !== undefined && sndChannels[String(buf)]) {
        const audio = sndChannels[String(buf)];
        if (options.fadeout) {
            // SE 淡出
            const duration = options.time || 1000;
            const stepTime = 50;
            const steps = duration / stepTime;
            const volStep = audio.volume / steps;
            let currentVol = audio.volume;
            if (audio._fadeInterval) clearInterval(audio._fadeInterval);
            audio._fadeInterval = setInterval(() => {
                currentVol -= volStep;
                if (currentVol <= 0) {
                    clearInterval(audio._fadeInterval);
                    audio._fadeInterval = null;
                    audio.pause();
                    audio.currentTime = 0;
                    delete sndChannels[String(buf)];
                } else {
                    audio.volume = currentVol;
                }
            }, stepTime);
        } else {
            audio.pause();
            audio.currentTime = 0;
            delete sndChannels[String(buf)];
        }
        return;
    }
    // 不指定 buf 则停止所有
    const stopAll = (a) => {
        if (options.fadeout) {
            const duration = options.time || 1000;
            const stepTime = 50;
            const steps = duration / stepTime;
            const volStep = a.volume / steps;
            let cv = a.volume;
            if (a._fadeInterval) clearInterval(a._fadeInterval);
            a._fadeInterval = setInterval(() => {
                cv -= volStep;
                if (cv <= 0) {
                    clearInterval(a._fadeInterval);
                    a._fadeInterval = null;
                    a.pause();
                    a.currentTime = 0;
                } else {
                    a.volume = cv;
                }
            }, stepTime);
        } else {
            a.pause();
            a.currentTime = 0;
        }
    };
    sndAudios.forEach(stopAll);
    sndAudios.length = 0;
    Object.keys(sndChannels).forEach(k => {
        stopAll(sndChannels[k]);
        delete sndChannels[k];
    });
}

function stopSnd() {
    sndAudios.forEach(audio => {
        audio.pause();
        audio.currentTime = 0;
    });
    sndAudios = [];
}

function replayVoice() {
    if (currentVoiceUrl && !gameState.isMuted) {
        playVoice(currentVoiceUrl);
    }
}

function toggleMute() {
    gameState.isMuted = !gameState.isMuted;
    [currentBgm, currentVoice, ...sndAudios].forEach(audio => {
        if (audio) audio.muted = gameState.isMuted;
    });
}