function unlockAudio() {
    if (audioUnlocked) return;
    audioUnlocked = true;
    pendingAudios.forEach(function (a) {
        if (a && !a._ended) {
            a.play().catch(function () {
            });
        }
    });
    pendingAudios.length = 0;
}

function safePlay(el, mutedFallback) {
    const p = el.play();
    if (p && typeof p.catch === 'function') {
        p.catch(function () {
            // 静音回退：视频静音后允许自动播放 / muted fallback for video
            if (mutedFallback && !el.muted) {
                el.muted = true;
                el.play().catch(function () {
                });
                return;
            }
            if (!audioUnlocked) {
                pendingAudios.push(el);
            }
        });
    }
}

function registerInstructionHandler(type, handler) {
    if (typeof handler === 'function') {
        pluginHandlers[type] = handler;
    }
}

function resolveResourceUrl(url, prefix) {
    if (url && !url.startsWith('http') && !url.startsWith('./')) {
        url = prefix + url;
    }
    return url;
}

function parseTjsConfig(text) {
    const cfg = {};
    if (!text) return cfg;
    const lines = String(text).split(/\r?\n/);
    lines.forEach(function (line) {
        const t = line.trim();
        if (!t || t[0] !== ';') return;
        const body = t.slice(1);
        const eq = body.indexOf('=');
        if (eq < 0) return;
        const key = body.slice(0, eq).trim();
        let val = body.slice(eq + 1).trim();
        // 去掉首尾引号 / strip quotes
        if ((val[0] === '"' && val[val.length - 1] === '"') ||
            (val[0] === "'" && val[val.length - 1] === "'")) {
            val = val.slice(1, -1);
        }
        cfg[key] = val;
    });
    return cfg;
}

function loadFont(family, url) {
    if (!family || !url) return;
    try {
        const style = document.createElement('style');
        style.textContent = "@font-face { font-family: '" + family + "'; src: url('" + url + "') format('truetype'); }";
        document.head.appendChild(style);
        // 预加载字体资源 / preload the font resource
        const link = document.createElement('link');
        link.rel = 'preload';
        link.as = 'font';
        link.href = url;
        link.type = 'font/ttf';
        link.crossOrigin = 'anonymous';
        document.head.appendChild(link);
    } catch (e) {
        console.warn('loadFont failed:', family, e);
    }
}

function scaleCoord(v, horizontal) {
    if (v === undefined || v === null) return 0;
    const n = parseFloat(v);
    if (isNaN(n)) return 0;
    // 使用 .world 容器尺寸（游戏实际区域），而非 window
    var world = document.querySelector('.world');
    const base = horizontal ? (world ? world.clientWidth : window.innerWidth) : (world ? world.clientHeight : window.innerHeight);
    const design = horizontal ? designWidth : designHeight;
    if (!design) return n;
    return n * (base / design);
}

function convertColor(val) {
    if (typeof val !== 'string') return val;
    if (val.indexOf('0x') !== -1) return val.replace('0x', '#');
    return val;
}

function evalExpr(expr) {
    if (typeof expr !== 'string') return expr;
    try {
        const fn = new Function('sf', 'f', 'tf', 'return (' + expr + ');');
        return fn(window.sf, window.f, window.tf);
    } catch (e) {
        console.warn('evalExpr error:', expr, e);
        return undefined;
    }
}

function resolveDynamic(obj) {
    if (!obj || typeof obj !== 'object') return obj;
    if (obj.__dyn !== undefined) return evalExpr(obj.__dyn);
    for (const k of Object.keys(obj)) {
        obj[k] = resolveDynamic(obj[k]);
    }
    return obj;
}

function evalCondition(cond) {
    if (!cond) return false;
    const resolveVar = (token) => {
        token = token.trim();
        if (/^['"].*['"]$/.test(token)) return token.slice(1, -1);      // 字符串字面量
        if (/^-?\d+(\.\d+)?$/.test(token)) return parseFloat(token);    // 数字
        if (token === 'true') return true;
        if (token === 'false') return false;
        if (token.startsWith('sf.')) return window.sf ? window.sf[token.slice(3)] : undefined;
        if (token.startsWith('tf.')) return window.tf ? window.tf[token.slice(3)] : undefined;
        if (token.startsWith('f.')) return window.f ? window.f[token.slice(2)] : undefined;
        return getValue(token);
    };

    // 先按 && 和 || 拆分（简单两级，不处理括号嵌套）
    const orParts = cond.split('||');
    return orParts.some(orExpr => {
        const andParts = orExpr.split('&&');
        return andParts.every(andExpr => {
            const m = andExpr.match(/^\s*(.+?)\s*(==|!=|>=|<=|>|<)\s*(.+?)\s*$/);
            if (!m) {
                // 无比较符，按真值判断
                return !!resolveVar(andExpr);
            }
            const left = resolveVar(m[1]);
            const right = resolveVar(m[3]);
            const op = m[2];
            switch (op) {
                case '==':
                    return left == right;
                case '!=':
                    return left != right;
                case '>=':
                    return left >= right;
                case '<=':
                    return left <= right;
                case '>':
                    return left > right;
                case '<':
                    return left < right;
            }
            return false;
        });
    });
}

function resolveFolderUrl(file, folder) {
    if (!file) return '';
    if (/^https?:/.test(file)) return file;
    folder = folder || 'image';
    const map = {
        image: ResourceConfig.imagePrefix,
        fgimage: ResourceConfig.fgPrefix,
        bgimage: ResourceConfig.bgPrefix,
        sound: ResourceConfig.sndPrefix,
        video: ResourceConfig.videoPrefix
    };
    const prefix = map[folder] || ((ResourceConfig.dataPrefix || './data/') + folder + '/');
    return resolveResourceUrl(file, prefix);
}

function cleanLabelName(label) {
    if (!label) return '';
    return String(label).replace(/^\*/, '');
}

function loadCSS(url) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = url + "?" + Date.now();
    link.type = "text/css";
    document.head.appendChild(link);
}

function loadScript(url, onload) {
    const script = document.createElement("script");
    script.type = "text/javascript";
    script.src = url + "?" + Date.now();
    if (typeof onload === "function") {
        script.onload = onload;
    }
    document.body.appendChild(script);
}

function fadeSwapElement(el, newSrc, time) {
    if (!el) return;
    time = time || 300;
    // 移除旧事件，确保多次调用正常
    el.onload = null;
    el.onerror = null;
    // 先淡出
    el.style.transition = 'opacity ' + (time / 2) + 'ms ease';
    el.style.opacity = '0';
    setTimeout(function () {
        el.src = newSrc;
        // 等新图加载后淡入
        var fadeIn = function () {
            el.style.opacity = '1';
        };
        if (el.complete) {
            requestAnimationFrame(fadeIn);
        } else {
            el.onload = fadeIn;
            el.onerror = fadeIn;
        }
    }, time / 2);
}