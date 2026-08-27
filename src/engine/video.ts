function playVideo(option, onComplete) {
    option = option || {};
    var url = option.url || '';
    var resolvedUrl = resolveResourceUrl(url, ResourceConfig.videoPrefix);

    // OGV 格式直接使用 OGVPlayer 解码（npm ogv 包）
    if (/\.ogv$/i.test(url)) {
        try {
            var ogv = (window as any).ogvjs || (typeof require !== 'undefined' ? require('ogv') : null);
            if (ogv && ogv.OGVPlayer) {
                if (!ogv.OGVLoader.base) ogv.OGVLoader.base = 'node_modules/ogv/dist/';
                playOGV(resolvedUrl, option, ogv, function () {
                    if (typeof onComplete === 'function') onComplete();
                });
                return;
            }
        } catch (e) {
            console.warn('OGV.js not available, skipping:', e);
        }
        if (typeof onComplete === 'function') onComplete();
        return;
    }

    if (!videoOverlayEl) {
        videoOverlayEl = document.createElement('video');
        videoOverlayEl.id = 'video-overlay';
        videoOverlayEl.className = 'video-overlay';
        videoOverlayEl.style.cssText = 'position:fixed;inset:0;z-index:9000;display:none;cursor:pointer;background:#000;width:100vw;height:100vh;object-fit:cover;';
        document.body.appendChild(videoOverlayEl);
    }
    const v = videoOverlayEl;
    let vol = option.volume !== undefined ? option.volume : 1
    if (vol > 1) vol = vol / 100
    v.volume = vol;

    let finished = false;
    let videoTimeout = null;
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

function engineStopVideo() {
    if (videoOverlayEl) {
        videoOverlayEl.pause();
        videoOverlayEl.style.display = 'none';
        videoOverlayEl.style.pointerEvents = 'none';
        videoOverlayEl.onended = null;
        videoOverlayEl.onerror = null;
        videoOverlayEl.onclick = null;
    }
    // 清理 OGV canvas
    var ogvCanvas = document.getElementById('ogv-canvas');
    if (ogvCanvas) { ogvCanvas.style.display = 'none'; ogvCanvas.onclick = null; }
}

function playOGV(url, option, ogvModule, finish) {
    try {
        var player = new ogvModule.OGVPlayer();
        var canvas = document.getElementById('ogv-canvas');
        if (!canvas) {
            canvas = document.createElement('canvas');
            canvas.id = 'ogv-canvas';
            canvas.style.cssText = 'position:fixed;inset:0;z-index:9000;background:#000;cursor:pointer;width:100vw;height:100vh;object-fit:cover;';
            document.body.appendChild(canvas);
        }
        canvas.style.display = 'block';
        player.src = url;
        // 音量
        var vol = option.volume !== undefined ? option.volume : 1;
        if (vol > 1) vol = vol / 100;
        player.volume = vol;
        // 事件
        player.addEventListener('ended', function () {
            canvas.style.display = 'none';
            finish();
        });
        player.addEventListener('error', function () {
            canvas.style.display = 'none';
            finish();
        });
        // 点击跳过
        canvas.onclick = function () {
            if (option.skip !== false) {
                player.pause();
                canvas.style.display = 'none';
                finish();
            }
        };
        // 渲染帧到 canvas（OGVPlayer 内部处理音画同步）
        var renderFrame = function () {
            if (canvas.style.display === 'none') return;
            if (canvas.width !== window.innerWidth || canvas.height !== window.innerHeight) {
                canvas.width = window.innerWidth;
                canvas.height = window.innerHeight;
            }
            var ctx = canvas.getContext('2d');
            if (player.currentFrame) {
                ctx.drawImage(player.currentFrame, 0, 0, canvas.width, canvas.height);
            }
            requestAnimationFrame(renderFrame);
        };
        renderFrame();
    } catch (e) {
        console.warn('OGVPlayer failed:', e);
        finish();
    }
}