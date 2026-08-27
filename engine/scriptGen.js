/**
 * Valita Gal-game Engine - Script Generator
 * Version 0.0.1 alpha
 *
 * A fluent API for building visual novel scripts using function chaining.
 * This module provides a set of global functions that generate script instructions
 * which can be executed by the main engine.
 *
 * Usage Example:
 *   reset();
 *   bg('background.jpg');
 *   regCharacter('Alice', [{ name: 'normal', url: 'alice_normal.png' }]);
 *   showChar('Alice', { status: 'normal', position: 'center' });
 *   say('Alice', 'Hello, world!');
 *   const script = build();
 *   window.script = script;
 *   executeNext();
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 *
 * @author 林晚晚ss
 * @license Apache-2.0
 */

// =============================================================================
// INTERNAL STATE
// =============================================================================

/**
 * Internal buffer for storing script instructions
 * Each instruction is an object with a 'type' property and type-specific parameters
 * @type {Array<Object>}
 */
let __scriptBuffer = [];

// =============================================================================
// CORE FUNCTIONS
// =============================================================================

/**
 * Clears the script buffer
 * Call this before starting a new script build
 */
function reset() {
    __scriptBuffer = [];
}

/**
 * Adds an instruction to the script buffer
 * @param {Object} cmd - Instruction object to add
 * @private
 */
function __add(cmd) {
    if (cmd) __scriptBuffer.push(cmd);
}

/**
 * Builds and returns the final script array
 * This also clears the internal buffer for the next build
 * @returns {Array<Object>} Complete script array ready for execution
 */
function build() {
    const result = __scriptBuffer.slice(); // Create a copy
    reset();                               // Clear buffer for next use
    return result;
}

// =============================================================================
// SCRIPT CONTEXT MANAGEMENT (immediate actions, not buffered)
// =============================================================================

/**
 * 注册脚本上下文（直接调用引擎 defineScript）。
 * @param {string} name - 上下文名称
 * @param {Array} [instructions] - 指令数组（不传则用当前 buffer 构建）
 */
function defineScript(name, instructions) {
    const instrs = instructions || build();
    if (typeof window.defineScript === 'function') {
        window.defineScript(name, instrs);
    }
}

/**
 * 切换到指定脚本上下文（直接调用引擎 goScript）。
 * @param {string} name - 目标上下文名
 * @param {string} [label] - 可选标签名
 */
function goScript(name, label) {
    if (typeof window.goScript === 'function') {
        window.goScript(name, label);
    }
}

/**
 * 加载 HTML 页面为独立上下文（直接调用引擎 loadPage）。
 * @param {string} name - 上下文名称
 * @param {string} url - HTML 文件 URL
 * @param {Object} [options] - { data, onLoad }
 */
function loadPage(name, url, options) {
    if (typeof window.loadPage === 'function') {
        window.loadPage(name, url, options);
    }
}

/**
 * 关闭当前页面，回到上一页（直接调用引擎 closePage）。
 */
function closePage() {
    if (typeof window.closePage === 'function') {
        window.closePage();
    }
}

// =============================================================================
// CHARACTER REGISTRATION
// =============================================================================

/**
 * Registers a character with their available states/expressions.
 * Characters must be registered before they can be displayed.
 *
 * Two modes are supported via the `options` object:
 *
 * 1) Legacy flat mode — one (composited) image per state:
 * @param {string} name - Unique identifier for the character
 * @param {Object} options - Character configuration
 * @param {Array<Object>} options.status - Array of state definitions
 * @param {string} options.status[].name - State name (e.g., 'normal', 'happy', 'sad')
 * @param {string} options.status[].url - URL to the image file for this state
 *
 * 2) Layered mode — separate body + expression layers, with multiple costumes:
 * @param {boolean} [options.layered=false] - Mark the character as layered (body + face layers)
 * @param {string} [options.defaultCostume] - Name of the costume to use by default
 * @param {Object} options.costumes - Map of costume name -> costume definition
 * @param {string} options.costumes[].body - URL of the body/base layer (always shown)
 * @param {Object} options.costumes[].expressions - Map of expression name -> face layer image URL
 *
 * @example
 * // Legacy flat mode
 * regCharacter('Alice', {
 *   status: [
 *     { name: 'normal', url: 'alice_normal.png' },
 *     { name: 'happy', url: 'alice_happy.png' }
 *   ]
 * });
 *
 * @example
 * // Layered mode with two costumes
 * regCharacter('Alice', {
 *   layered: true,
 *   defaultCostume: 'school',
 *   costumes: {
 *     school: {
 *       body: 'alice_school_body.png',      // body layer (no face)
 *       expressions: {
 *         normal: 'alice_school_face_calm.png',  // expression -> face image
 *         smile:  'alice_school_face_smile.png'
 *       }
 *     },
 *     cos: {
 *       body: 'alice_cos_body.png',
 *       expressions: {
 *         normal: 'alice_cos_face_calm.png',
 *         smile:  'alice_cos_face_smile.png'
 *       }
 *     }
 *   }
 * });
 */
function regCharacter(name, a, b, c) {
    // Register the character IMMEDIATELY into the available pool, so it can be
    // referenced (e.g. showChar / setCostume) without waiting for the script
    // instruction to be executed during playback.
    //
    // Supports two call forms so the global helper is compatible with both the
    // legacy scriptGen API and the engine's public (name, displayName, key, config)
    // API exposed via window.ve.regCharacter:
    //   regCharacter(name, options)                  -> legacy / flat / layered config
    //   regCharacter(name, displayName, key, config) -> 4-arg form (config = 4th arg)
    const options = (typeof c !== 'undefined') ? c : a;
    if (typeof setCharacter === 'function') {
        setCharacter(name, options);
    } else {
        console.warn('regCharacter: setCharacter not available yet, deferring to script instruction');
        __add({type: 'setCharacter', name: name, options: options});
    }
}

/**
 * Switches the active costume of a layered character.
 * Only valid for characters registered with `layered: true` and multiple costumes.
 * If the character is currently on screen, it is re-rendered with the new costume
 * (keeping its current position and expression).
 *
 * @param {string} name - Character identifier
 * @param {string} costume - Costume name to switch to
 *
 * @example
 * setCostume('Alice', 'cos');
 */
function setCostume(name, costume) {
    __add({
        type: 'setCostume',
        name: name,
        costume: costume
    });
}

// =============================================================================
// DIALOGUE SYSTEM
// =============================================================================

/**
 * Adds a dialogue line to the script
 * This displays character name and text with typewriter effect
 *
 * @param {string} name - Character name to display
 * @param {string} text - Dialogue text to display
 * @param {string} [voice] - Optional URL to voice audio file
 *
 * @example
 * say('Alice', 'Hello, nice to meet you!', 'voice/line001.mp3');
 */
function say(name, text, voice) {
    __add({
        type: 'say',
        name: name,
        text: text,
        voice: voice || ''
    });
}

// =============================================================================
// CHARACTER EXPRESSION CONTROL
// =============================================================================

/**
 * Changes a character's expression while keeping them visible
 *
 * @param {string} name - Character identifier (must be registered)
 * @param {string} face - Expression/state name to display
 * @param {string} [position] - Optional position: 'left', 'center', or 'right'
 *
 * @example
 * setCharFace('Alice', 'happy', 'center');
 */
function setCharFace(name, face, position) {
    __add({
        type: 'charFace',
        name: name,
        face: face,
        position: position || 'center'
    });
}

/**
 * Presents an in-game branch/choice to the player.
 * The engine stops auto-advance (and skip) at this point and shows the options.
 * Each option jumps to the given label when selected.
 *
 * @param {Array<{text: string, jump: string}>} options - Choice options
 * @param {string} options[].text - Text shown on the button
 * @param {string} options[].jump - Label name to jump to when this option is picked
 *
 * @example
 * choice([
 *   { text: '点蛋糕', jump: 'branch_cake' },
 *   { text: '点拿铁', jump: 'branch_latte' }
 * ]);
 * label('branch_cake');
 * say('', '你选了蛋糕。', '');
 */
function choice(options) {
    __add({
        type: 'choice',
        options: options
    });
}

// =============================================================================
// CHARACTER ANIMATIONS
// =============================================================================

/**
 * Makes a character nod (up and down motion)
 *
 * @param {string} name - Character identifier
 * @param {number} [times=1] - Number of times to nod
 *
 * @example
 * nod('Alice', 2);
 */
function nod(name, times) {
    __add({
        type: 'anim',
        name: name,
        anim: 'nod',
        times: times || 1
    });
}

/**
 * Makes a character shake (side to side motion)
 *
 * @param {string} name - Character identifier
 * @param {number} [times=1] - Number of times to shake
 *
 * @example
 * shake('Alice', 3);
 */
function shake(name, times) {
    __add({
        type: 'anim',
        name: name,
        anim: 'shake',
        times: times || 1
    });
}

/**
 * Makes a character walk to the left
 *
 * @param {string} name - Character identifier
 * @param {number} [steps=1] - Number of steps to take
 *
 * @example
 * walkLeft('Alice', 2);
 */
function walkLeft(name, steps) {
    __add({
        type: 'anim',
        name: name,
        anim: 'walkLeft',
        times: steps || 1
    });
}

/**
 * Makes a character walk to the right
 *
 * @param {string} name - Character identifier
 * @param {number} [steps=1] - Number of steps to take
 *
 * @example
 * walkRight('Alice', 2);
 */
function walkRight(name, steps) {
    __add({
        type: 'anim',
        name: name,
        anim: 'walkRight',
        times: steps || 1
    });
}

/**
 * Makes a character leave by walking off-screen to the left
 *
 * @param {string} name - Character identifier
 *
 * @example
 * leaveLeft('Alice');
 */
function leaveLeft(name) {
    __add({
        type: 'anim',
        name: name,
        anim: 'leaveLeft'
    });
}

/**
 * Makes a character leave by walking off-screen to the right
 *
 * @param {string} name - Character identifier
 *
 * @example
 * leaveRight('Alice');
 */
function leaveRight(name) {
    __add({
        type: 'anim',
        name: name,
        anim: 'leaveRight'
    });
}

/**
 * Plays a custom animation on a character
 *
 * @param {string} name - Character identifier
 * @param {string} animation - Animation name (must be defined in CSS)
 * @param {Object} [options={}] - Animation options
 * @param {string} [options.duration] - Animation duration (e.g., '0.5s')
 *
 * @example
 * animate('Alice', 'customBounce', { duration: '1s' });
 */
function animate(name, animation, options) {
    __add({
        type: 'anim',
        name: name,
        anim: animation,
        options: options || {}
    });
}

// =============================================================================
// BACKGROUND SYSTEM
// =============================================================================

/**
 * Loads a background image into the secondary layer
 * Used for creating smooth transitions between backgrounds
 *
 * @param {string} url - URL of the background image
 *
 * @example
 * bgNext('scenes/corridor.jpg');
 * bgSwitch(); // Then switch to show the new background
 */
function bgNext(url) {
    __add({
        type: 'bgNext',
        url: url
    });
}

/**
 * Switches between the two background layers
 * Creates a smooth transition effect by toggling visibility
 *
 * @example
 * bgNext('scenes/corridor.jpg');
 * bgSwitch();
 */
function bgSwitch() {
    __add({
        type: 'bgSwitch'
    });
}

// =============================================================================
// CHARACTER DISPLAY CONTROL
// =============================================================================

/**
 * Shows a character at a specified position with a specific expression
 *
 * @param {string} name - Character identifier (must be registered)
 * @param {Object} option - Display configuration
 * @param {string} option.status - Expression/state name to display
 * @param {string} [option.position] - Position: 'left', 'center', or 'right' (default: 'center')
 *
 * @example
 * showChar('Alice', { status: 'normal', position: 'center' });
 */
/**
 * 显示角色（支持绝对定位与翻转、表情淡入淡出）。
 * @param {string} name - 角色名
 * @param {Object} option - { status, position, left, top, width, height, reflect, cross, time, costume }
 *   - left/top: 像素或百分比坐标，如 '100px' / '10%'
 *   - reflect: true 水平翻转
 *   - cross: true 表情切换时淡入淡出，time 指定过渡时长(ms)
 * @example showChar('Alice', { status:'smile', left:'100px', top:'50px', reflect:true, cross:true, time:300 });
 */
function showChar(name, option) {
    __add({
        type: 'showCharacter',
        name: name,
        option: option || {}
    });
}

/**
 * Hides a character from the screen
 *
 * @param {string} name - Character identifier
 *
 * @example
 * hideChar('Alice');
 */
function hideChar(name) {
    __add({
        type: 'hideCharacter',
        name: name
    });
}

// =============================================================================
// AUDIO SYSTEM - BACKGROUND MUSIC
// =============================================================================

/**
 * Stops the currently playing background music
 *
 * @example
 * haltBgm();
 */
function haltBgm() {
    __add({type: 'stopBgm'});
}

// =============================================================================
// AUDIO SYSTEM - VOICE
// =============================================================================

/**
 * Plays voice audio for a character
 * Voice audio plays once and does not loop
 *
 * @param {string} url - URL of the voice file
 *
 * @example
 * voice('voice/line001.mp3');
 */
function voice(url) {
    __add({
        type: 'voice',
        url: url
    });
}

/**
 * Stops the currently playing voice audio
 *
 * @example
 * haltVoice();
 */
function haltVoice() {
    __add({type: 'stopVoice'});
}

// =============================================================================
// AUDIO SYSTEM - SOUND EFFECTS
// =============================================================================

/**
 * Plays a sound effect
 * Sound effects play once and do not loop
 * Multiple sound effects can play simultaneously
 *
 * @param {string} url - URL of the sound effect file
 *
 * @example
 * snd('effects/door_open.mp3');
 */
function snd(url) {
    __add({
        type: 'snd',
        url: url
    });
}

/**
 * Stops all currently playing sound effects
 *
 * @example
 * haltSnd();
 */
function haltSnd() {
    __add({type: 'stopSnd'});
}

// =============================================================================
// VISUAL EFFECTS
// =============================================================================

/**
 * Starts a visual effect on the canvas
 * Available effects: 'glitch', 'distortion', 'oldTV'
 *
 * @param {string} name - Effect name
 * @param {Object} [options={}] - Effect-specific options
 * @param {number} [options.intensity] - Intensity for glitch/distortion (0.0 - 1.0)
 * @param {number} [options.strength] - Strength for distortion (0.0 - 1.0)
 * @param {number} [options.noise] - Noise intensity for oldTV (0.0 - 1.0)
 * @param {number} [options.scanline] - Scanline intensity for oldTV (0.0 - 1.0)
 *
 * @example
 * effect('glitch', { intensity: 0.8 });
 * effect('oldTV', { noise: 0.5, scanline: 0.7 });
 */
function effect(name, options) {
    __add({
        type: 'effect',
        effect: name,
        options: options || {}
    });
}

/**
 * Stops the currently playing visual effect
 *
 * @example
 * stopEffect();
 */
function stopEffect() {
    __add({type: 'stopEffect'});
}

// =============================================================================
// TITLE SCREEN
// =============================================================================

/**
 * Displays the title screen with menu options
 *
 * @param {Object} option - Title screen configuration
 * @param {string|Object} option.background - Background image URL or configuration
 * @param {Array<Object>} option.menu - Array of menu buttons
 * @param {string} option.menu[].name - Button text
 * @param {Function} option.menu[].function - Click handler function
 * @param {Object} [option.menu[].position] - Absolute position { x, y }
 * @param {Object} [option.menuPos] - Menu container position { x, y }
 *
 * @example
 * title({
 *   background: 'images/title_bg.jpg',
 *   menu: [
 *     { name: 'New Game', function: () => startGame() },
 *     { name: 'Load Game', function: () => loadGame() }
 *   ]
 * });
 */
function title(option) {
    __add({
        type: 'title',
        option: option
    });
}

// =============================================================================
// TIMING CONTROL
// =============================================================================

/**
 * Pauses script execution for a specified duration
 *
 * @param {number} ms - Duration to wait in milliseconds
 *
 * @example
 * wait(1000); // Wait 1 second
 */
function wait(ms) {
    __add({
        type: 'wait',
        duration: ms
    });
}

// =============================================================================
// SCRIPT FLOW CONTROL
// =============================================================================

// =============================================================================
// EXTENDED FEATURE API (additive)
// These mirror the engine's window.ve surface. Buffering instructions are added
// to the script so they execute in order during playback; read helpers query the
// live state immediately.
// =============================================================================

/**
 * Sets a user variable (executes during playback).
 * @example setValue('affinity', 10);
 */
function setValue(key, value) {
    __add({type: 'setValue', key: key, value: value});
}

/**
 * Reads a user variable from the live engine state.
 * @example const a = getValue('affinity');
 */
function getValue(key) {
    return (typeof window !== 'undefined' && window.ve) ? window.ve.getValue(key) : undefined;
}

/**
 * Pushes a value into an array variable (live).
 * @example pushValue('visited', 'school');
 */
function pushValue(key, value) {
    if (typeof window !== 'undefined' && window.ve) window.ve.pushValue(key, value);
    else console.warn('pushValue: engine not ready');
}

/**
 * Sets an on/off switch (executes during playback).
 * @example setSwitch('unlocked', true);
 */
function setSwitch(key, value) {
    __add({type: 'setSwitch', key: key, value: value});
}

/**
 * Reads an on/off switch from the live engine state.
 * @example if (getSwitch('unlocked')) { ... }
 */
function getSwitch(key) {
    return (typeof window !== 'undefined' && window.ve) ? window.ve.getSwitch(key) : false;
}

/**
 * Scales a character (1 = original size).
 * @example setCharScale('Alice', 1.2);
 */
function setCharScale(name, scale) {
    __add({type: 'setCharScale', name: name, scale: scale});
}

/**
 * Sets the global default scale for all characters.
 * @example setGlobalCharScale(0.9);
 */
function setGlobalCharScale(scale) {
    __add({type: 'setGlobalCharScale', scale: scale});
}

/**
 * Resets a character's position/scale to its initial state.
 * @example resetChar('Alice');
 */
function resetChar(name) {
    __add({type: 'resetChar', name: name});
}

/**
 * Pans the background by pixels (camera-independent background movement).
 * @example moveBg({ x: -40, y: 0 });
 */
function moveBg(option) {
    __add({type: 'moveBg', option: option || {}});
}

/**
 * Enables/disables background dragging.
 * @example bgMovable(true);
 */
function bgMovable(enabled) {
    __add({type: 'bgMovable', enabled: enabled});
}

/**
 * Alias of moveBg — pans the active background (lens-style).
 * @example lensMoveBg({ x: 30 });
 */
function lensMoveBg(option) {
    __add({type: 'lensMoveBg', option: option || {}});
}

/**
 * Moves/zooms/rotates the camera (applied to the whole scene world).
 * @example cameraMove({ x: 0, y: -20, scale: 1.1, rot: 2 });
 */
function cameraMove(option) {
    __add({type: 'cameraMove', option: option || {}});
}

/**
 * Camera/lens control. Pass { reset: true } to clear, otherwise same as cameraMove.
 * @example lens({ scale: 1.2 }); lens({ reset: true });
 */
function lens(option) {
    __add({type: 'lens', option: option || {}});
}

/**
 * Plays a video overlay.
 * @example video({ url: 'op.mp4', loop: true, muted: false });
 */
function video(option) {
    __add({type: 'video', option: option || {}});
}

/**
 * Stops the video overlay.
 * @example stopVideo();
 */
function stopVideo() {
    __add({type: 'stopVideo'});
}

/**
 * Sets a custom HTML UI overlay (string of HTML).
 * @example setCustomUI('<div class="hud">HP: 100</div>');
 */
function setCustomUI(html) {
    __add({type: 'setCustomUI', html: html});
}

/**
 * Registers a custom screen/page builder (runs when opened).
 * @example registerPage('map', () => { const d=document.createElement('div'); d.textContent='Map'; return d; });
 */
function registerPage(name, builder) {
    if (typeof window !== 'undefined' && window.ve) window.ve.registerPage(name, builder);
    else console.warn('registerPage: engine not ready');
}

/**
 * Opens a registered custom screen.
 * @example openScreen('map');
 */
function openScreen(name) {
    __add({type: 'openScreen', name: name});
}

/**
 * Closes the custom screen.
 * @example closeScreen();
 */
function closeScreen() {
    __add({type: 'closeScreen'});
}

/**
 * Opens the settings panel immediately.
 * @example openSettings();
 */
function openSettingsPanel() {
    if (typeof window !== 'undefined' && window.ve) window.ve.openSettings();
    else console.warn('openSettingsPanel: engine not ready');
}

// =============================================================================
// EXTENDED API  —— 对应 Valita 完整功能规格书 v1.0
// =============================================================================

// ---- 角色：缓动移动 / 震动 ------------------------------------------------
/**
 * 缓动移动角色（对应 chara_move）。
 * @param {string} name - 角色名
 * @param {Object} option - { left, top, width, height, time, effect, wait, position, x, y }
 * @example moveChar('Alice', { left: '10%', time: 800, effect: 'easeInOutCubic', wait: true });
 */
function moveChar(name, option) {
    __add({type: 'moveChar', name: name, option: option || {}});
}

/**
 * 高级角色震动（对应 tb_chara_shake）。
 * @param {string} name - 角色名
 * @param {Object} option - { direction:'x'|'y', count, swing, time }
 */
function shakeChar(name, option) {
    __add({type: 'shakeChar', name: name, option: option || {}});
}

// ---- 背景：过渡 / 遮罩 / 背景视频 / 震动 -----------------------------------
/**
 * 加载背景，支持多样化过渡（对应 bg method）。
 * @param {string} url - 背景图地址
 * @param {Object} [option] - { method:'fadeIn'|'fadeInLeft'|'fadeInUp'|'crossfade', time }
 */
function bg(url, option) {
    __add({type: 'bg', url: url, option: option || {}});
}

/**
 * 显示单色遮罩（对应 mask）。
 * @param {string} color - 颜色，默认 '#000000'
 * @param {Object} [option] - { time, effect }
 */
function mask(color, option) {
    __add({type: 'mask', color: color || '#000000', option: option || {}});
}

/**
 * 隐藏遮罩（对应 mask_off）。
 * @param {Object} [option] - { time }
 */
function maskOff(option) {
    __add({type: 'maskOff', option: option || {}});
}

/**
 * 全屏震动（对应 quake）。
 * @param {Object} [option] - { time, count, hmax, vmax }
 */
function quake(option) {
    __add({type: 'quake', option: option || {}});
}

/**
 * 背景视频（对应 bgmovie）。
 * @param {string} url - 视频地址
 * @param {Object} [option] - { loop }
 */
function bgmovie(url, option) {
    __add({type: 'bgmovie', url: url, option: option || {}});
}

/**
 * 关闭背景视频（对应 bgmovie_storage="none"）。
 */
function bgmovieOff() {
    __add({type: 'bgmovieOff'});
}

// ---- 音频 ----------------------------------------------------------------
/**
 * 播放 BGM（对应 playbgm），支持淡入。
 * @param {string} url - 音频地址
 * @param {Object} [option] - { loop, volume, fadein, time }
 */
function bgm(url, option) {
    __add({type: 'bgm', url: url, option: option || {}});
}

/**
 * 停止 BGM（对应 stopbgm），支持淡出。
 * @param {Object} [option] - { fadeout, time }
 */
function stopbgm(option) {
    __add({type: 'stopBgm', option: option || {}});
}

/**
 * 播放音效（对应 playse），支持 buf 声道缓冲。
 * @param {string} url - 音频地址
 * @param {Object} [option] - { buf, loop, volume, fadein, time }
 */
function playse(url, option) {
    __add({type: 'snd', url: url, option: option || {}});
}

/**
 * 停止音效（对应 stopse）。
 * @param {string|number} [buf] - 声道编号；不传则停止全部
 * @param {Object} [options] - { fadeout, time }
 */
function stopse(buf, options) {
    __add({type: 'stopSeCmd', buf: buf, option: options || {}});
}

/**
 * 播放语音（对应 playvoice）。
 * @param {string} url - 语音地址
 */
function playvoice(url) {
    __add({type: 'voice', url: url});
}

/**
 * 停止语音（对应 stopvoice）。
 */
function stopvoice() {
    __add({type: 'stopVoice'});
}

// ---- 交互：自定义按钮 / QTE / 输入框 ---------------------------------------
/**
 * 自定义图片按钮（对应 button）。
 * @param {Object} options - { graphic, enterimg, x, y, width, height, target }
 */
function button(options) {
    __add({type: 'button', options: options || {}});
}

/**
 * 图片 + 文字按钮（对应 Tyrano glink，也作为 Valita 原生链接按钮）。
 * @param {Object} options - { text, graphic, enterimg, color, font_color, x, y, width, height, size, bold, target, storage, role }
 */
function glink(options) {
    __add({type: 'glink', options: options || {}});
}

/**
 * 暂停主流程并打开子场景（自定义页面，对应 Tyrano sleepgame）。
 * @param {string} file - 子场景文件名（相对 scenarioPrefix）
 * @param {string} [target] - 子场景内标签名（空则从开头执行）
 */
function sleepGame(file, target) {
    __add({type: 'sleepgame', file: file || '', label: target || ''});
}

/**
 * 关闭子场景并恢复主流程（对应 Tyrano awakegame）。
 */
function awakeGame() {
    __add({type: 'awakegame'});
}

/**
 * QTE 快速反应（对应 qte_tap）。
 * @param {Object} options - { time, text, random_position, x, y, tap_target, timeout_target }
 */
function qte(options) {
    __add({type: 'qte', options: options || {}});
}

/**
 * 输入框（对应 edit）。
 * @param {Object} options - { text, ok_text, target }
 */
function input(options) {
    __add({type: 'input', options: options || {}});
}

// ---- 系统：label / jump / call / if / eval --------------------------------
/**
 * 定义标签锚点（对应 label）。
 * @param {string} name - 标签名
 */
function label(name) {
    __add({type: 'label', name: name});
}

/**
 * 跳转到标签（对应 jump）。
 * @param {string} name - 目标标签名
 */
function jump(name) {
    __add({type: 'jump', label: name});
}

/**
 * 调用外部脚本（对应 call，保留调用栈以便 return）。
 * 这里实现为跳转，调用栈信息记录在 flags 中供 return 使用。
 * @param {string} file - 外部脚本标识
 * @param {string} labelName - 目标标签
 */
function call(file, labelName) {
    __add({type: 'call', file: file, label: labelName});
}

/**
 * 条件分支（对应 if）。
 * @param {string} cond - 条件表达式，如 "f.affinity >= 5"
 * @param {Object} thenBranch - { jump:'label' } 满足时跳转
 * @param {Object} [elseBranch] - { jump:'label' } 不满足时跳转
 */
function ifcond(cond, thenBranch, elseBranch) {
    __add({type: 'if', cond: cond, then: thenBranch || {}, else: elseBranch || {}});
}

/**
 * 直接执行 JS 代码（对应 eval，慎用）。
 * @param {string} code - JS 代码字符串
 */
function evalscript(code) {
    __add({type: 'eval', code: code});
}

// ---- CG 系统 --------------------------------------------------------------
/**
 * 注册 CG 定义（在脚本构建时调用，非指令）。
 * @param {string} id - CG 的唯一 ID
 * @param {string} storage - 图片地址
 */
function cgDefine(id, storage) {
    // 支持多图轮播：storage 为数组时表示多张差分图
    const list = Array.isArray(storage) ? storage : [storage];
    if (typeof window !== 'undefined' && window.ve && window.ve.cgList) {
        window.ve.cgList.push({id: id, storage: list});
    } else {
        if (typeof cgListBuffer === 'undefined') var cgListBuffer = [];
        cgListBuffer.push({id: id, storage: list});
    }
}

/**
 * 解锁 CG（对应 tb_cg）。
 * @param {string} id - CG ID
 */
function unlockCG(id) {
    __add({type: 'unlockCG', id: id});
}

/**
 * 打开 CG 画廊（对应 openCG）。
 */
function openCG() {
    __add({type: 'openCG'});
}

// ---- call 指令的引擎侧处理：跳转外部脚本标签 ------------------------------
// （call 在 dispatch 中按 jump 行为处理，这里补充 call 的 case 已在引擎 dispatch 注册）

// ---- 静态文字 (mtext / ptext) ---------------------------------------------
/**
 * 静态文字显示（对应 mtext），可渐入并可选 wait 阻塞。
 * @param {string} text - 文本内容
 * @param {Object} [option] - { x, y, size, color, bold, edge, shadow, time, wait, in_effect }
 */
function mtext(text, option) {
    __add({type: 'mtext', text: text, option: option || {}});
}

/**
 * 持久静态文字（对应 ptext），不阻塞、不自动清除。
 * @param {string} text - 文本内容
 * @param {Object} [option] - 同 mtext
 */
function ptext(text, option) {
    __add({type: 'ptext', text: text, option: option || {}});
}

/**
 * 清空所有静态文字（对应 clearfix / 场景切换）。
 */
function clearText() {
    __add({type: 'clearText'});
}

/**
 * 从 call 返回调用点（对应 return），需配合 call 使用。
 */
function returnCall() {
    __add({type: 'return'});
}

// ---- v3.0: 菜单按钮 / 键盘控制 / 固定按钮清理 / 批量隐藏角色 ----
/**
 * 隐藏控制栏菜单按钮（对应 hidemenubutton）。
 */
function hidemenubutton() {
    __add({type: 'hidemenubutton'});
}

/**
 * 显示控制栏菜单按钮（对应 showmenubutton）。
 */
function showmenubutton() {
    __add({type: 'showmenubutton'});
}

/**
 * 禁用键盘输入（对应 stop_keyconfig）。
 */
function stopkeyconfig() {
    __add({type: 'stopkeyconfig'});
}

/**
 * 启用键盘输入（对应 start_keyconfig）。
 */
function startkeyconfig() {
    __add({type: 'startkeyconfig'});
}

/**
 * 清除所有固定按钮（对应 clearfix，fix=true 的 button）。
 */
function clearfix() {
    __add({type: 'clearfix'});
}

/**
 * 隐藏所有角色（对应 chara_hide_all）。
 * @param {number} [time] - 淡出时长(ms)
 * @param {boolean} [wait] - 是否阻塞直到完成
 */
function hideAllCharacters(time, wait) {
    __add({type: 'hideAllCharacters', time: time, wait: wait});
}
