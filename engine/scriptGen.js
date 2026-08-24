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
function regCharacter(name, options) {
    // Register the character IMMEDIATELY into the available pool, so it can be
    // referenced (e.g. showChar / setCostume) without waiting for the script
    // instruction to be executed during playback.
    if (typeof setCharacter === 'function') {
        setCharacter(name, options);
    } else {
        console.warn('regCharacter: setCharacter not available yet, deferring to script instruction');
        __add({ type: 'setCharacter', name: name, options: options });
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
 * Sets the background image for the scene
 * This loads the image into the primary background layer
 * 
 * @param {string} url - URL of the background image
 * 
 * @example
 * bg('scenes/classroom.jpg');
 */
function bg(url) {
    __add({
        type: 'bg',
        url: url
    });
}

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
function showChar(name, option) {
    __add({
        type: 'showCharacter',
        name: name,
        option: option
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
 * Plays background music
 * Background music loops continuously
 * 
 * @param {string} url - URL of the BGM file
 * 
 * @example
 * bgm('music/theme.mp3');
 */
function bgm(url) {
    __add({
        type: 'bgm',
        url: url
    });
}

/**
 * Stops the currently playing background music
 * 
 * @example
 * haltBgm();
 */
function haltBgm() {
    __add({ type: 'stopBgm' });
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
    __add({ type: 'stopVoice' });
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
    __add({ type: 'stopSnd' });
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
    __add({ type: 'stopEffect' });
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

/**
 * Creates a label for jump targets
 * Labels are invisible markers that can be jumped to
 * 
 * @param {string} name - Unique label name
 * 
 * @example
 * label('choice_1');
 * // ... script continues ...
 * jump('choice_1'); // Jump back to label
 */
function label(name) {
    __add({
        type: 'label',
        name: name
    });
}

/**
 * Jumps to a specified label in the script
 * This allows for branching and looping
 * 
 * @param {string} label - Name of the label to jump to
 * 
 * @example
 * label('loop_start');
 * say('Alice', 'This will repeat!');
 * wait(2000);
 * jump('loop_start');
 */
function jump(label) {
    __add({
        type: 'jump',
        label: label
    });
}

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
    __add({ type: 'setValue', key: key, value: value });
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
    __add({ type: 'setSwitch', key: key, value: value });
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
    __add({ type: 'setCharScale', name: name, scale: scale });
}

/**
 * Sets the global default scale for all characters.
 * @example setGlobalCharScale(0.9);
 */
function setGlobalCharScale(scale) {
    __add({ type: 'setGlobalCharScale', scale: scale });
}

/**
 * Moves a character. `position` may be 'left'|'center'|'right'; `x`/`y` override
 * with explicit values (e.g. '30%', '0px').
 * @example moveChar('Alice', { position: 'left' });
 * @example moveChar('Alice', { x: '25%', y: '10%' });
 */
function moveChar(name, option) {
    __add({ type: 'moveChar', name: name, option: option || {} });
}

/**
 * Resets a character's position/scale to its initial state.
 * @example resetChar('Alice');
 */
function resetChar(name) {
    __add({ type: 'resetChar', name: name });
}

/**
 * Pans the background by pixels (camera-independent background movement).
 * @example moveBg({ x: -40, y: 0 });
 */
function moveBg(option) {
    __add({ type: 'moveBg', option: option || {} });
}

/**
 * Enables/disables background dragging.
 * @example bgMovable(true);
 */
function bgMovable(enabled) {
    __add({ type: 'bgMovable', enabled: enabled });
}

/**
 * Alias of moveBg — pans the active background (lens-style).
 * @example lensMoveBg({ x: 30 });
 */
function lensMoveBg(option) {
    __add({ type: 'lensMoveBg', option: option || {} });
}

/**
 * Moves/zooms/rotates the camera (applied to the whole scene world).
 * @example cameraMove({ x: 0, y: -20, scale: 1.1, rot: 2 });
 */
function cameraMove(option) {
    __add({ type: 'cameraMove', option: option || {} });
}

/**
 * Camera/lens control. Pass { reset: true } to clear, otherwise same as cameraMove.
 * @example lens({ scale: 1.2 }); lens({ reset: true });
 */
function lens(option) {
    __add({ type: 'lens', option: option || {} });
}

/**
 * Plays a video overlay.
 * @example video({ url: 'op.mp4', loop: true, muted: false });
 */
function video(option) {
    __add({ type: 'video', option: option || {} });
}

/**
 * Stops the video overlay.
 * @example stopVideo();
 */
function stopVideo() {
    __add({ type: 'stopVideo' });
}

/**
 * Sets a custom HTML UI overlay (string of HTML).
 * @example setCustomUI('<div class="hud">HP: 100</div>');
 */
function setCustomUI(html) {
    __add({ type: 'setCustomUI', html: html });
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
    __add({ type: 'openScreen', name: name });
}

/**
 * Closes the custom screen.
 * @example closeScreen();
 */
function closeScreen() {
    __add({ type: 'closeScreen' });
}

/**
 * Opens the settings panel immediately.
 * @example openSettings();
 */
function openSettingsPanel() {
    if (typeof window !== 'undefined' && window.ve) window.ve.openSettings();
    else console.warn('openSettingsPanel: engine not ready');
}