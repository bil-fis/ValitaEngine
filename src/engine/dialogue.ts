function updateNameTag(name) {
    if (name) {
        nameTag.textContent = name;
        nameTag.style.display = '';
    } else {
        nameTag.textContent = '';
        nameTag.style.display = 'none';
    }
}

function showSayLine(name, text, voiceUrl) {
    // Clear any existing typing timer
    if (typingTimer) clearTimeout(typingTimer);

    // Set up dialogue display
    updateNameTag(name);
    // 角色说话弹动
    if (name && window.__charaTalkAnim !== 'none') charaTalkAnim(name);
    fullMessage = text;
    messageBox.textContent = '';
    nextIndicator.style.opacity = '0';
    nextIndicator.textContent = '▼';
    currentVoiceUrl = voiceUrl || '';

    // Play voice audio if available
    if (currentVoiceUrl && !gameState.isMuted) {
        playVoice(currentVoiceUrl);
    }

    // Start typewriter effect
    isTyping = true;
    let index = 0;

    /**
     * Recursive function to type characters one at a time
     */
    function typeNextChar() {
        if (index < fullMessage.length) {
            // Add next character
            messageBox.textContent += fullMessage[index];
            index++;
            // Schedule next character (delay configurable via settings panel)
            typingTimer = setTimeout(typeNextChar, (typeof config !== 'undefined' && config.typeSpeed) ? config.typeSpeed : 50);
        } else {
            // Typing complete
            isTyping = false;
            typingTimer = null;
            finishSayLine();
        }
    }

    typeNextChar();
}

function finishSayLine() {
    // Save current dialogue to history with instruction index
    gameState.history.push({
        name: nameTag.textContent,
        text: messageBox.textContent,
        voice: currentVoiceUrl,
        instruction: currentInstruction - 1,  // Save corresponding instruction index
        scene: captureScene()                 // Snapshot current visual scene (bg + characters)
    });

    // Update history index if not in browsing mode
    if (gameState.historyIndex === -1) {
        gameState.historyIndex = gameState.history.length - 1;
    }
    // Track the index of the line currently shown in live mode
    gameState.currentLineIndex = gameState.history.length - 1;

    // Update next indicator
    nextIndicator.textContent = (currentInstruction < script.length) ? '▼' : 'END';
    nextIndicator.style.opacity = '1';

    // Set waiting state
    waitingForClick = true;
}

function resolveLayer(layer, expr) {
    if (!layer) return null;
    if (typeof layer === 'string') return layer;
    if (typeof layer === 'object') {
        if (expr && layer[expr]) return layer[expr];
        if (layer.default) return layer.default;
    }
    return null;
}

function showStaticText(text, option) {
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
        'text-shadow:' + (option.shadow ? option.shadow : '0 1px 3px rgba(0,0,0,0.8)') + ';' +
        'white-space:pre-line;text-align:center;';
    if (option.edge) {
        el.style.webkitTextStroke = '1px ' + option.edge;
        el.style.textStroke = '1px ' + option.edge;
    }
    layer.appendChild(el);

    // 渐入
    const time = option.time || 500;
    const inEffect = option.in_effect || 'fadeIn';
    el.style.opacity = '0';
    const animName = (inEffect === 'fadeInUp') ? 'fadeInUp'
        : (inEffect === 'slideUp') ? 'slideInUp'
            : 'fadeIn';
    el.classList.add('text-fx', 'bg-transition', animName === 'fadeIn' ? 'fade-in' : (animName === 'fadeInUp' ? 'fade-in-up' : 'slide-up'));
    el.style.animationDuration = time + 'ms';
    // 用 requestAnimationFrame 触发动画
    void el.offsetWidth;

    if (option.wait) {
        return new Promise((resolve) => {
            el.addEventListener('animationend', () => resolve(el), {once: true});
        });
    }
    return el;
}

function clearStaticText() {
    const layer = document.getElementById('text-layer');
    if (layer) layer.innerHTML = '';
}

function showDialogBox() {
    const dialogBox = document.querySelector('.dialog-box');
    if (dialogBox) {
        dialogBox.classList.remove("hidden");
    } else {
        console.error("Dialog box not found, run createContent() first");
    }
}

function hideDialogBox() {
    const dialogBox = document.querySelector('.dialog-box');
    if (dialogBox) {
        dialogBox.classList.add("hidden");
    }
}

function toggleDialogBox() {
    const dialogBox = document.querySelector('.dialog-box');
    if (dialogBox) {
        dialogBox.classList.toggle("hidden");
    }
}