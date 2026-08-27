function showMask(color = '#000000', time = 1000, effect = 'fadeIn') {
    // Tyrano 颜色格式 0xRRGGBB -> CSS #RRGGBB
    color = convertColor(color);
    let mask = document.getElementById('mask-overlay');
    if (!mask) {
        mask = document.createElement('div');
        mask.id = 'mask-overlay';
        mask.style.cssText = 'position:fixed;inset:0;z-index:500;opacity:0;pointer-events:none;';
        document.body.appendChild(mask);
    }
    mask.style.backgroundColor = color;
    mask.style.transition = 'opacity ' + time + 'ms ease';
    mask.style.opacity = '1';
}

function hideMask(time = 1000) {
    const mask = document.getElementById('mask-overlay');
    if (mask) {
        mask.style.transition = 'opacity ' + time + 'ms ease';
        mask.style.opacity = '0';
    }
}

function engineShowMask(color, option) {
    option = option || {};
    showMask(color, option.time !== undefined ? option.time : 1000, option.effect);
}

function engineHideMask(option) {
    option = option || {};
    hideMask(option.time !== undefined ? option.time : 1000);
}

function quakeScreen(options) {
    options = options || {};
    const world = document.querySelector('.world');
    if (!world) return;
    const duration = options.time || 500;
    const hmax = options.hmax || 10;
    const vmax = options.vmax || 10;
    const count = options.count || 1;
    const animName = 'valita-quake-' + Date.now();
    const keyframes =
        '@keyframes ' + animName + ' {' +
        '0%{transform:translate(0,0);}' +
        '20%{transform:translate(' + hmax + 'px,' + vmax + 'px);}' +
        '40%{transform:translate(-' + hmax + 'px,-' + vmax + 'px);}' +
        '60%{transform:translate(' + (hmax / 1.5) + 'px,' + (vmax / 1.5) + 'px);}' +
        '80%{transform:translate(-' + (hmax / 2) + 'px,' + (vmax / 2) + 'px);}' +
        '100%{transform:translate(0,0);}' +
        '}';
    const styleEl = document.createElement('style');
    styleEl.textContent = keyframes;
    document.head.appendChild(styleEl);
    world.style.animation = 'none';
    void world.offsetWidth;
    world.style.animation = animName + ' ' + (duration / count) + 'ms ease-in-out ' + (count - 1) + ' forwards';
    const onEnd = () => {
        world.style.animation = '';
        if (styleEl.parentNode) styleEl.parentNode.removeChild(styleEl);
        world.removeEventListener('animationend', onEnd);
    };
    world.addEventListener('animationend', onEnd);
}