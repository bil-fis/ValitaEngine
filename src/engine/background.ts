function loadBackground(url, method = 'fadeIn', time = 1000) {
    const bImg = document.getElementById("background");
    if (!bImg) { console.error("Background element not found."); return; }
    url = resolveResourceUrl(url, ResourceConfig.bgPrefix);
    // 取消上一个未完成的切换
    if (bgTimer) { clearTimeout(bgTimer); bgTimer = null; }
    bImg.onload = null;
    bImg.onerror = null;
    // 淡出到黑 → 切换图片 → 淡入
    bImg.style.transition = 'opacity ' + (time / 2) + 'ms ease';
    bImg.style.opacity = '0';
    bgTimer = setTimeout(function () {
        bgTimer = null;
        bImg.src = url;
        var fadeIn = function () {
            bImg.style.opacity = '1';
        };
        if (bImg.complete) {
            requestAnimationFrame(fadeIn);
        } else {
            bImg.onload = fadeIn;
            bImg.onerror = fadeIn;
        }
    }, time / 2);
}

function loadNextBackground(url) {
    const bImg = document.getElementById("background2");
    if (bImg) {
        url = resolveResourceUrl(url, ResourceConfig.bgPrefix);
        bImg.src = url;
    } else {
        console.error("Background element not found. Run createContent() first");
    }
}

function switchBackgroundImage() {
    const fImg = document.getElementById("background");
    const sImg = document.getElementById("background2");

    // Validate state
    if (fImg.classList.contains("active") && sImg.classList.contains("active")) {
        console.error("Background Image status error");
        return;
    }

    // Toggle active class
    if (fImg.classList.contains("active")) {
        fImg.classList.remove("active");
        sImg.classList.add("active");
    } else if (sImg.classList.contains("active")) {
        sImg.classList.remove("active");
        fImg.classList.add("active");
    } else {
        console.error("Background Image status error");
    }
}

function playBgMovie(url, options) {
    options = options || {};
    const world = document.querySelector('.world');
    if (!world) return;
    let video = document.getElementById('bg-video');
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
    video.style.zIndex = '3';  // 背景上面、角色下面
    video.style.pointerEvents = 'none';  // 点击穿透
    video.style.transition = 'opacity ' + (options.time || 0) + 'ms ease';
    video.style.opacity = '0';
    const chars = document.querySelector('.characters');
    world.insertBefore(video, chars);

    // 音量渐变（volume 目标音量，0 表示静音）
    const targetVol = (options.volume !== undefined) ? options.volume : 0;
    video.volume = 0;
    video.play().catch(() => {
    });
    void video.offsetWidth;
    video.style.opacity = '1';
    if (targetVol > 0) {
        const duration = options.time || 1000;
        const stepTime = 50;
        const steps = duration / stepTime;
        const volStep = targetVol / steps;
        let cur = 0;
        if (video._volInterval) clearInterval(video._volInterval);
        video._volInterval = setInterval(() => {
            cur += volStep;
            if (cur >= targetVol) {
                cur = targetVol;
                clearInterval(video._volInterval);
                video._volInterval = null;
            }
            video.volume = cur;
        }, stepTime);
    }
}

function stopBgMovie(options) {
    options = options || {};
    const v = document.getElementById('bg-video');
    if (!v) return;
    const duration = options.time || 0;
    if (duration > 0) {
        v.style.transition = 'opacity ' + duration + 'ms ease';
        v.style.opacity = '0';
        if (v._volInterval) {
            clearInterval(v._volInterval);
            v._volInterval = null;
        }
        // 音量渐降
        const startVol = v.volume || 0;
        const stepTime = 50;
        const steps = duration / stepTime;
        const volStep = startVol / steps;
        let cur = startVol;
        v._volInterval = setInterval(() => {
            cur -= volStep;
            if (cur <= 0) {
                clearInterval(v._volInterval);
                v._volInterval = null;
            } else v.volume = cur;
        }, stepTime);
        setTimeout(() => {
            if (v.parentNode) v.remove();
        }, duration);
    } else {
        if (v._volInterval) {
            clearInterval(v._volInterval);
            v._volInterval = null;
        }
        v.remove();
    }
}

function engineMoveBg(option) {
    option = option || {};
    if (option.x !== undefined) engineBgMovableState.x = option.x;
    if (option.y !== undefined) engineBgMovableState.y = option.y;
    applyBgTransform();
}

function engineBgMovable(enabled) {
    engineBgMovableState.movable = !!enabled;
    applyBgTransform();
}

function engineLensMoveBg(option) {
    engineMoveBg(option);
}