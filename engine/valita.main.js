/**
 * Valita Gal-game Engine
 * Version 0.0.1 alpha
 * 
 * A lightweight, browser-based visual novel engine for creating interactive story games.
 * Supports character display, animations, audio playback, background transitions, and visual effects.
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
// GLOBAL VARIABLES
// =============================================================================

// Timers
let skipTimer = null;  // Timer for skip mode auto-advancement

// DOM Elements
let nameTag;        // Character name display element
let messageBox;     // Dialogue message display element
let nextIndicator;  // "Next" indicator element (▼)

// Character Data Storage
// Structure: { characterName: { stateName: imageUrl, ... }, ... }
let characterData = {};

// Audio Instances
let currentBgm = null;    // Background music audio object
let currentVoice = null;  // Voice audio object
let sndAudios = [];       // Array of sound effect audio objects

// Game State Management
let gameState = {
    // Array of dialogue history entries
    // Structure: { name: string, text: string, voice: string, instruction: number }
    history: [],
    
    // Index of currently displayed history entry (-1 = not in history browsing mode)
    historyIndex: -1,
    
    // Global mute state
    isMuted: false,
    
    // Skip mode state (auto-advances through dialogue)
    skipMode: false,
    
    // Title screen visibility (advancing is disabled while title is shown)
    isTitle: false,
    
    // Choice / branch awaiting state (advancing is disabled until an option is chosen)
    awaitingChoice: false,
    
    // Volume settings (0.0 - 1.0)
    bgmVolume: 0.8,
    voiceVolume: 1.0,
    sndVolume: 0.6
};

// Current dialogue line tracking
let currentLine = 0;
let currentVoiceUrl = "";  // Voice URL for current dialogue line

// Script Execution
let script = [];           // Array of script instructions
let currentInstruction = 0; // Index of current instruction being executed
let waitingForClick = false; // Flag indicating if engine is waiting for user input

// Typewriter Effect State
let isTyping = false;      // Flag indicating if text is being typed
let typingTimer = null;    // Timer for typewriter effect
let fullMessage = "";      // Complete message to be typed

// Title Screen
let titleScreen = null;    // Reference to title screen element

// =============================================================================
// INITIALIZATION
// =============================================================================

/**
 * Window load event handler - initializes the engine
 */
window.onload = () => {
    console.log("Valita Engine Loaded");
    
    // Initialize UI components
    useDefaultUI();
    createContent();
    
    // Initialize extended features (window-based rendering, no ratio scaling)
    initExtendedFeatures();
    
    // Load localization
    loadLanguage();
    
    // Load script generator first, then the user script. The user script calls
    // scriptGen helpers (e.g. reset()) at the very top, so scriptGen.js must be
    // fully executed before userscripts/main.js runs. Chaining via onload
    // guarantees this ordering regardless of download speed.
    loadScript("engine/scriptGen.js", function () {
        loadScript("userscripts/main.js");
    });
    
    // Initialize visual effects engine
    EffectEngine.init(document.getElementById('effect-canvas'));
    
    // Initial UI state setup
    hideDialogBox();
    toggleControlBar();
};

/**
 * Loads the default CSS stylesheet for the engine
 */
function useDefaultUI() {
    loadCSS("engine/css/valita.main.css");
}

/**
 * Dynamically loads a JavaScript file
 * @param {string} url - URL of the script to load
 * @param {function} [onload] - Optional callback fired once the script has loaded
 */
function loadScript(url, onload) {
    const script = document.createElement("script");
    script.type = "text/javascript";
    script.src = url;
    if (typeof onload === "function") {
        script.onload = onload;
    }
    document.body.appendChild(script);
}

/**
 * Dynamically loads a CSS stylesheet
 * @param {string} url - URL of the stylesheet to load
 */
function loadCSS(url) {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = url;
    link.type = "text/css";
    document.head.appendChild(link);
}

// =============================================================================
// DIALOGUE SYSTEM
// =============================================================================

/**
 * Displays a dialogue line with typewriter effect
 * @param {string} name - Character name to display
 * @param {string} text - Dialogue text to display
 * @param {string} voiceUrl - Optional URL for voice audio
 */
/**
 * Sets the name tag text and toggles its visibility.
 * The name tag is hidden when there is no speaker (empty name).
 * @param {string} name - Speaker name, or '' for narration
 */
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

/**
 * Completes a dialogue line (called after typing finishes or user skips)
 * Saves the dialogue to history and prepares for next line
 */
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

/**
 * Resolves a layered asset entry.
 * Accepts: undefined (no layer), a string (fixed URL), or an object map of
 * expression-name -> URL (with an optional "default" fallback).
 * @param {string|Object} layer
 * @param {string} expr - current expression name
 * @returns {string|null}
 */
function resolveLayer(layer, expr) {
    if (!layer) return null;
    if (typeof layer === 'string') return layer;
    if (typeof layer === 'object') {
        if (expr && layer[expr]) return layer[expr];
        if (layer.default) return layer.default;
    }
    return null;
}

/**
 * Captures a lightweight snapshot of the current visual scene
 * (backgrounds + visible characters) so it can be restored when browsing
 * dialogue history with the Prev/Next buttons.
 */
function captureScene() {
    const scene = { backgrounds: [], characters: [] };
    ['background', 'background2'].forEach(function(id) {
        const el = document.getElementById(id);
        if (el) scene.backgrounds.push({ id: id, src: el.src });
    });
    document.querySelectorAll('.character').forEach(function(w) {
        const name = w.dataset.characterName;
        if (!name) return;
        const info = characterData[name];
        const costume = (info && info.layered) ? info.activeCostume : undefined;
        scene.characters.push({
            name: name,
            expression: w.dataset.currentExpression || '',
            position: w.dataset.currentPosition || 'center',
            costume: costume,
            visible: w.style.opacity !== '0'
        });
    });
    return scene;
}

/**
 * Restores a previously captured scene (backgrounds + characters).
 * @param {Object} scene
 */
function applyScene(scene) {
    if (!scene) return;
    scene.backgrounds.forEach(function(b) {
        const el = document.getElementById(b.id);
        if (el) el.src = b.src;
    });
    scene.characters.forEach(function(c) {
        showCharacter(c.name, {
            status: c.expression,
            position: c.position,
            costume: c.costume
        });
        const charId = 'char-' + c.name.replace(/\s+/g, '_');
        const w = document.getElementById(charId);
        if (w) w.style.opacity = c.visible ? '1' : '0';
    });
}

/**
 * Renders an in-game branch/choice overlay and waits for the player to pick.
 * Selecting an option jumps to its target label.
 * @param {Array<{text:string, jump:string}>} options
 */
function renderChoices(options) {
    const existing = document.querySelector('.choice-container');
    if (existing) existing.remove();
    
    const container = document.createElement('div');
    container.className = 'choice-container';
    
    (options || []).forEach(function(opt) {
        const btn = document.createElement('button');
        btn.className = 'choice-option';
        btn.textContent = opt.text;
        btn.addEventListener('click', function(e) {
            e.stopPropagation();
            container.remove();
            gameState.awaitingChoice = false;
            const targetIndex = script.findIndex(function(item) {
                return item.type === 'label' && item.name === opt.jump;
            });
            if (targetIndex !== -1) {
                currentInstruction = targetIndex + 1;
            } else {
                console.error('Choice target label not found:', opt.jump);
                currentInstruction++;
            }
            executeNext();
        });
        container.appendChild(btn);
    });
    
    document.body.appendChild(container);
}

// =============================================================================
// CONTENT CREATION
// =============================================================================

/**
 * Creates the main game UI structure
 * This function builds the DOM tree for:
 * - Background layers
 * - Character container
 * - Effect canvas
 * - Dialogue box
 * - Control bar
 */
function createContent() {
    // Main content container
    const content = document.createElement("div");
    content.classList.add("content-div");
    document.body.appendChild(content);
    
    // World wrapper holds backgrounds + characters + effect canvas. It fills the
    // content area so the scene always renders at the window size and adapts
    // automatically on resize. Camera/lens effects are applied to this wrapper.
    const world = document.createElement("div");
    world.className = "world";
    content.appendChild(world);
    
    // Background layers (double buffering for smooth transitions)
    const background1 = document.createElement("img");
    background1.id = "background";
    background1.classList.add("background", "active");
    world.appendChild(background1);
    
    const background2 = document.createElement("img");
    background2.id = "background2";
    background2.classList.add("background");
    world.appendChild(background2);
    
    // Character container
    const charactersDiv = document.createElement("div");
    charactersDiv.classList.add("characters");
    world.appendChild(charactersDiv);
    
    // Visual effects canvas
    const effectCanvas = document.createElement("canvas");
    effectCanvas.id = "effect-canvas";
    effectCanvas.classList.add("effect-layer");
    world.appendChild(effectCanvas);
    
    // Dialogue box
    const dialog = document.createElement("div");
    dialog.classList.add("dialog-box");
    
    const nameElement = document.createElement("div");
    nameElement.classList.add("name-tag");
    
    const messageElement = document.createElement("div");
    messageElement.classList.add("message");
    
    const nextElement = document.createElement("div");
    nextElement.classList.add("next-indicator");
    nextElement.innerHTML = "▼";
    
    dialog.appendChild(nameElement);
    dialog.appendChild(messageElement);
    dialog.appendChild(nextElement);
    
    // Control bar with buttons
    const controlBar = document.createElement("div");
    controlBar.classList.add("control-bar");
    
    const buttons = [
        { id: 'prev', text: 'Previous' },
        { id: 'next', text: 'Next' },
        { id: 'skip', text: 'Skip' },
        { id: 'revoice', text: 'Replay' },
        { id: 'mute', text: 'Mute' },
        { id: 'history', text: 'History' },
        { id: 'settings', text: 'Settings' },
        { id: 'save', text: 'Save' },
        { id: 'load', text: 'Load' },
        { id: 'quit', text: 'Quit' }
    ];
    
    buttons.forEach(btn => {
        const button = document.createElement("button");
        button.id = 'btn-' + btn.id;
        button.classList.add('control-btn');
        button.setAttribute('data-id', btn.id);
        
        // Button icon
        const img = document.createElement('img');
        img.src = 'engine/img/controls/' + btn.id + '.png';
        img.alt = btn.text;
        button.appendChild(img);
        
        // Button text label
        const textSpan = document.createElement('span');
        textSpan.classList.add('btn-text');
        textSpan.textContent = btn.text;
        button.appendChild(textSpan);
        
        // Button click handler
        button.addEventListener('click', function(e) {
            e.stopPropagation();
            handleControlButton(btn.id);
        });
        
        controlBar.appendChild(button);
    });
    
    // Dialog wrapper for layout
    const dialogWrapper = document.createElement("div");
    dialogWrapper.classList.add("dialog-wrapper");
    dialogWrapper.appendChild(dialog);
    content.appendChild(dialogWrapper);
    content.appendChild(controlBar);
    
    // Store references to DOM elements
    nameTag = document.querySelector('.name-tag');
    messageBox = document.querySelector('.message');
    nextIndicator = document.querySelector('.next-indicator');
    
    // Click anywhere on screen advances dialogue, except interactive UI:
    // control bar, title screen, history panel, and choice options.
    document.addEventListener('click', function(e) {
        // A click while skipping cancels skip mode (does not advance)
        if (gameState.skipMode) {
            gameState.skipMode = false;
            if (skipTimer) {
                clearTimeout(skipTimer);
                skipTimer = null;
            }
            return;
        }
        if (gameState.isTitle) return;
        if (gameState.awaitingChoice) return;
        if (e.target.closest('.control-bar')) return;
        if (e.target.closest('.title-screen')) return;
        if (e.target.closest('#history-panel')) return;
        if (e.target.closest('.choice-container')) return;
        doNext();
    });
    
    // Handle window resize. The scene is rendered directly at the window size
    // (no ratio scaling), so we just keep the effect canvas matched to the window
    // and re-apply any camera / background transforms for consistency.
    window.addEventListener('resize', () => {
        effectCanvas.width = content.clientWidth;
        effectCanvas.height = content.clientHeight;
        if (typeof applyCamera === 'function') applyCamera();
        if (typeof applyBgTransform === 'function') applyBgTransform();
    });
    
    // Initial canvas size
    effectCanvas.width = content.clientWidth;
    effectCanvas.height = content.clientHeight;
}

// =============================================================================
// SCRIPT EXECUTION
// =============================================================================

/**
 * Executes the next instruction in the script
 * This function is called automatically after each instruction completes
 */
function executeNext() {
    // Don't auto-advance if waiting for user click (after say instruction)
    if (waitingForClick) return;
    
    if (currentInstruction < script.length) {
        // Execute next instruction
        const ins = script[currentInstruction];
        executeInstruction(ins);
    } else {
        // Script has finished
        console.log('Script execution complete');
        nextIndicator.textContent = 'END';
        nextIndicator.style.opacity = '1';
    }
}

/**
 * Executes a single script instruction
 * @param {Object} ins - Instruction object with type and parameters
 */
function executeInstruction(ins) {
    console.log('Executing instruction:', ins);
    
    switch (ins.type) {
        case 'say':
            // Display dialogue line
            showSayLine(ins.name, ins.text, ins.voice);
            waitingForClick = true;
            currentInstruction++;
            break;
            
        case 'bg':
            // Load background image (layer 1)
            loadBackground(ins.url);
            currentInstruction++;
            executeNext();
            break;
            
        case 'bgNext':
            // Load background image to next layer (for transitions)
            loadNextBackground(ins.url);
            currentInstruction++;
            executeNext();
            break;
            
        case 'bgSwitch':
            // Switch between background layers
            switchBackgroundImage();
            currentInstruction++;
            executeNext();
            break;
            
        case 'setCharacter':
            // Register character with available states
            setCharacter(ins.name, ins.options);
            currentInstruction++;
            executeNext();
            break;
            
        case 'setCostume':
            // Switch active costume of a layered character
            setCharacterCostume(ins.name, ins.costume);
            currentInstruction++;
            executeNext();
            break;
            
        case 'choice':
            // Branch / choice point. Presents options and waits for player input.
            // Skip mode stops here (we only auto-skip up to the next decision).
            gameState.awaitingChoice = true;
            gameState.skipMode = false;
            waitingForClick = false;
            renderChoices(ins.options);
            currentInstruction++;
            break;
            
        case 'charFace':
            // Change character expression
            showCharacter(ins.name, { status: ins.face, position: ins.position });
            currentInstruction++;
            executeNext();
            break;
            
        case 'showCharacter':
            // Show character at specified position
            showCharacter(ins.name, ins.option);
            currentInstruction++;
            executeNext();
            break;
            
        case 'hideCharacter':
            // Hide character
            hideCharacter(ins.name);
            currentInstruction++;
            executeNext();
            break;
            
        case 'anim':
            // Play character animation
            animateCharacter(ins.name, ins.anim, {
                duration: ins.options?.duration,
                onComplete: function() {
                    currentInstruction++;
                    executeNext();
                }
            });
            break;
            
        case 'bgm':
            // Play background music
            playBgm(ins.url);
            currentInstruction++;
            executeNext();
            break;
            
        case 'stopBgm':
            // Stop background music
            stopBgm();
            currentInstruction++;
            executeNext();
            break;
            
        case 'voice':
            // Play voice audio
            playVoice(ins.url);
            currentInstruction++;
            executeNext();
            break;
            
        case 'stopVoice':
            // Stop voice audio
            stopVoice();
            currentInstruction++;
            executeNext();
            break;
            
        case 'snd':
            // Play sound effect
            playSnd(ins.url);
            currentInstruction++;
            executeNext();
            break;
            
        case 'stopSnd':
            // Stop all sound effects
            stopSnd();
            currentInstruction++;
            executeNext();
            break;
            
        case 'effect':
            // Start visual effect
            EffectEngine.start(ins.effect, ins.options);
            currentInstruction++;
            executeNext();
            break;
            
        case 'stopEffect':
            // Stop visual effect
            EffectEngine.stop();
            currentInstruction++;
            executeNext();
            break;
            
        case 'wait':
            // Wait for specified duration
            setTimeout(function() {
                currentInstruction++;
                executeNext();
            }, ins.duration);
            break;
            
        case 'title':
            // Show title screen
            showTitle(ins.option);
            currentInstruction++;
            executeNext();
            break;
            
        case 'label':
            // Label marker for jump targets (no action needed)
            currentInstruction++;
            executeNext();
            break;
            
        case 'jump':
            // Jump to specified label
            const targetIndex = script.findIndex(item => item.type === 'label' && item.name === ins.label);
            if (targetIndex !== -1) {
                currentInstruction = targetIndex + 1;
            } else {
                console.error('Label not found:', ins.label);
                currentInstruction++;
            }
            executeNext();
            break;
            
        case 'setValue':
            setValue(ins.key, ins.value);
            currentInstruction++;
            executeNext();
            break;

        case 'setSwitch':
            setSwitch(ins.key, ins.value);
            currentInstruction++;
            executeNext();
            break;

        case 'moveChar':
            moveChar(ins.name, ins.option || {});
            currentInstruction++;
            executeNext();
            break;

        case 'setCharScale':
            setCharScale(ins.name, ins.scale);
            currentInstruction++;
            executeNext();
            break;

        case 'setGlobalCharScale':
            setGlobalCharScale(ins.scale);
            currentInstruction++;
            executeNext();
            break;

        case 'resetChar':
            resetChar(ins.name);
            currentInstruction++;
            executeNext();
            break;

        case 'moveBg':
            moveBg(ins.option || {});
            currentInstruction++;
            executeNext();
            break;

        case 'bgMovable':
            bgMovable(ins.enabled);
            currentInstruction++;
            executeNext();
            break;

        case 'lensMoveBg':
            moveBg(ins.option || {});
            currentInstruction++;
            executeNext();
            break;

        case 'cameraMove':
            cameraMove(ins.option || {});
            currentInstruction++;
            executeNext();
            break;

        case 'lens':
            if (ins.option && ins.option.reset) {
                lensReset();
            } else {
                cameraMove(ins.option || {});
            }
            currentInstruction++;
            executeNext();
            break;

        case 'video':
            playVideo(ins.option || {});
            currentInstruction++;
            executeNext();
            break;

        case 'stopVideo':
            stopVideo();
            currentInstruction++;
            executeNext();
            break;

        case 'setCustomUI':
            setCustomUI(ins.html);
            currentInstruction++;
            executeNext();
            break;

        case 'openScreen':
            openScreen(ins.name);
            currentInstruction++;
            executeNext();
            break;

        case 'closeScreen':
            closeScreen();
            currentInstruction++;
            executeNext();
            break;

        case 'registerPage':
            registerPage(ins.name, ins.builder);
            currentInstruction++;
            executeNext();
            break;

        default:
            console.warn('Unknown instruction type:', ins.type);
            currentInstruction++;
            executeNext();
    }
}

// =============================================================================
// USER INPUT HANDLING
// =============================================================================

/**
 * Handles user click to advance dialogue
 * This function manages both normal progression and history navigation
 */
function doNext() {
    // Ignore advance while a choice/branch is awaiting (choices handle their own clicks)
    if (gameState.awaitingChoice) return;
    
    if (isTyping) {
        // If typing in progress, show full text immediately
        if (typingTimer) clearTimeout(typingTimer);
        messageBox.textContent = fullMessage;
        isTyping = false;
        finishSayLine();
    } else if (waitingForClick) {
        // If waiting for click, check if in history browsing mode
        
        if (gameState.historyIndex !== -1 && gameState.historyIndex < gameState.history.length - 1) {
            // In history browsing mode - advance to next history entry
            gameState.historyIndex++;
            const nextHistory = gameState.history[gameState.historyIndex];
            
            updateNameTag(nextHistory.name);
            messageBox.textContent = nextHistory.text;
            fullMessage = nextHistory.text;
            currentVoiceUrl = nextHistory.voice || '';
            
            stopVoice();
            if (currentVoiceUrl && !gameState.isMuted) {
                playVoice(currentVoiceUrl);
            }
            
            // Restore the visual scene (backgrounds + characters) captured at this line
            applyScene(nextHistory.scene);
            
            isTyping = false;
            if (typingTimer) {
                clearTimeout(typingTimer);
                typingTimer = null;
            }
            
            waitingForClick = true;
            nextIndicator.textContent = '▼';
            nextIndicator.style.opacity = '1';
            return;
        }
        
        // Exit history browsing mode and continue script
        if (gameState.historyIndex !== -1) {
            gameState.historyIndex = -1;
            // Set instruction index to continue from where we left off
            if (gameState.history.length > 0) {
                currentInstruction = gameState.history[gameState.history.length - 1].instruction + 1;
            }
        }
        
        waitingForClick = false;
        executeNext();
    } else {
        // Not in waiting state - may be resuming after history navigation
        if (gameState.history.length > 0 && currentInstruction < script.length) {
            const nextIns = script[currentInstruction];
            if (nextIns) {
                executeInstruction(nextIns);
            }
        } else if (currentInstruction >= script.length) {
            console.log('Script has ended');
        } else {
            console.warn('doNext called but not in valid state');
        }
    }
}

/**
 * Handles control bar button clicks
 * @param {string} action - Action identifier for the button
 */
function handleControlButton(action) {
    // Any manual control interaction cancels skip mode
    if (gameState.skipMode && action !== 'skip') {
        gameState.skipMode = false;
        if (skipTimer) {
            clearTimeout(skipTimer);
            skipTimer = null;
        }
    }
    switch (action) {
        case 'prev': showPrevLine(); break;
        case 'next': doNext(); break;
        case 'skip': toggleSkipMode(); break;
        case 'revoice': replayVoice(); break;
        case 'mute': toggleMute(); break;
        case 'history': showHistory(); break;
        case 'settings': openSettings(); break;
        case 'save': saveGame(); break;
        case 'load': loadGame(); break;
        case 'quit': quitGame(); break;
        default: console.warn('Unknown action:', action);
    }
}

/**
 * Displays previous dialogue line (history navigation)
 */
function showPrevLine() {
    // Exit skip mode on manual interaction
    if (gameState.skipMode) {
        gameState.skipMode = false;
        if (skipTimer) {
            clearTimeout(skipTimer);
            skipTimer = null;
        }
    }
    
    // Cannot go back if no history
    if (gameState.history.length < 1) return;
    
    // Enter history browsing mode if not already.
    // Anchor to the CURRENT line (not the absolute last) so that, when the
    // player is on the first dialogue, pressing Prev does NOT wrap to the last.
    if (gameState.historyIndex === -1) {
        gameState.historyIndex = gameState.currentLineIndex;
    }
    
    // Go back to previous history entry
    if (gameState.historyIndex > 0) {
        gameState.historyIndex--;
        const prev = gameState.history[gameState.historyIndex];
        
        updateNameTag(prev.name);
        messageBox.textContent = prev.text;
        fullMessage = prev.text;
        currentVoiceUrl = prev.voice || '';
        
        stopVoice();
        if (currentVoiceUrl && !gameState.isMuted) {
            playVoice(currentVoiceUrl);
        }
        
        // Restore the visual scene (backgrounds + characters) captured at this line
        applyScene(prev.scene);
        
        isTyping = false;
        if (typingTimer) {
            clearTimeout(typingTimer);
            typingTimer = null;
        }
        
        waitingForClick = true;
        nextIndicator.textContent = '▼';
        nextIndicator.style.opacity = '1';
    } else {
        // At first history entry - clear dialog
        updateNameTag('');
        if (messageBox) messageBox.textContent = '';
        fullMessage = '';
        currentVoiceUrl = '';
        stopVoice();
        isTyping = false;
        if (typingTimer) {
            clearTimeout(typingTimer);
            typingTimer = null;
        }
        waitingForClick = false;
        gameState.historyIndex = -1;
        nextIndicator.style.opacity = '0';
    }
}

/**
 * Toggles skip mode (auto-advances through dialogue)
 */
function toggleSkipMode() {
    gameState.skipMode = !gameState.skipMode;
    console.log('Skip mode:', gameState.skipMode);
    
    if (gameState.skipMode) {
        // Complete current line if typing
        if (isTyping) {
            if (typingTimer) clearTimeout(typingTimer);
            messageBox.textContent = fullMessage;
            isTyping = false;
            finishSayLine();
        }
        // Start auto-skipping
        skipNext();
    } else {
        // Cancel skip mode
        if (skipTimer) {
            clearTimeout(skipTimer);
            skipTimer = null;
        }
    }
}

/**
 * Recursively advances dialogue in skip mode.
 * Continues forward until it reaches a branch/choice point (which stops skip
 * and presents the options) or the script ends.
 */
function skipNext() {
    if (!gameState.skipMode) return;
    
    if (currentInstruction < script.length) {
        doNext();
    }
    
    // Stops when skip was cancelled (e.g. a choice was reached) or script ended
    if (gameState.skipMode && currentInstruction < script.length) {
        skipTimer = setTimeout(skipNext, 100);
    } else {
        gameState.skipMode = false;
        if (skipTimer) {
            clearTimeout(skipTimer);
            skipTimer = null;
        }
    }
}

/**
 * Replays the current voice audio
 */
function replayVoice() {
    if (currentVoiceUrl && !gameState.isMuted) {
        playVoice(currentVoiceUrl);
    }
}

/**
 * Toggles global mute state
 */
function toggleMute() {
    gameState.isMuted = !gameState.isMuted;
    [currentBgm, currentVoice, ...sndAudios].forEach(audio => {
        if (audio) audio.muted = gameState.isMuted;
    });
}

/**
 * Displays the dialogue history panel
 */
function showHistory() {
    let panel = document.getElementById('history-panel');
    
    if (!panel) {
        // Create history panel if it doesn't exist
        panel = document.createElement('div');
        panel.id = 'history-panel';
        panel.style.cssText = `
            position: absolute;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            width: 80%;
            max-width: 800px;
            height: 70%;
            max-height: 600px;
            background: rgba(15, 15, 25, 0.95);
            backdrop-filter: blur(10px);
            color: white;
            z-index: 1000;
            border-radius: 20px;
            box-shadow: 0 10px 40px rgba(0,0,0,0.5);
            display: flex;
            flex-direction: column;
            overflow: hidden;
            border: 1px solid rgba(255,255,255,0.1);
        `;
        
        // Header with title and close button
        const header = document.createElement('div');
        header.style.cssText = `
            padding: 20px 30px;
            background: rgba(255,255,255,0.05);
            border-bottom: 1px solid rgba(255,255,255,0.1);
            display: flex;
            justify-content: space-between;
            align-items: center;
            flex-shrink: 0;
        `;
        
        const title = document.createElement('h2');
        title.textContent = 'Dialogue History';
        title.style.cssText = `
            margin: 0;
            font-size: 1.5rem;
            font-weight: 600;
            color: #ffaa00;
        `;
        
        const closeBtn = document.createElement('button');
        closeBtn.id = 'history-close';
        closeBtn.innerHTML = `
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="18" y1="6" x2="6" y2="18"></line>
                <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
        `;
        closeBtn.style.cssText = `
            background: rgba(255,255,255,0.1);
            border: none;
            color: rgba(255,255,255,0.8);
            width: 36px;
            height: 36px;
            border-radius: 50%;
            cursor: pointer;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.2s ease;
        `;
        closeBtn.onmouseenter = () => {
            closeBtn.style.background = 'rgba(255,255,255,0.2)';
            closeBtn.style.color = 'white';
        };
        closeBtn.onmouseleave = () => {
            closeBtn.style.background = 'rgba(255,255,255,0.1)';
            closeBtn.style.color = 'rgba(255,255,255,0.8)';
        };
        closeBtn.onclick = () => {
            panel.style.display = 'none';
        };
        
        header.appendChild(title);
        header.appendChild(closeBtn);
        panel.appendChild(header);
        
        // Content area
        const content = document.createElement('div');
        content.id = 'history-content';
        content.style.cssText = `
            padding: 20px 30px;
            overflow-y: auto;
            flex: 1;
            display: flex;
            flex-direction: column;
            gap: 16px;
            scrollbar-width: thin;
            scrollbar-color: rgba(255,255,255,0.3) transparent;
        `;
        panel.appendChild(content);
        
        document.body.appendChild(panel);
    }
    
    // Clear and repopulate history
    const content = document.getElementById('history-content');
    content.innerHTML = '';
    
    if (gameState.history.length === 0) {
        // Show empty state message
        const emptyMsg = document.createElement('div');
        emptyMsg.style.cssText = `
            text-align: center;
            padding: 40px;
            color: rgba(255,255,255,0.5);
            font-size: 1.1rem;
        `;
        emptyMsg.textContent = 'No dialogue history';
        content.appendChild(emptyMsg);
    } else {
        // Display history entries
        gameState.history.forEach((item, index) => {
            const div = document.createElement('div');
            div.style.cssText = `
                background: rgba(255,255,255,0.05);
                padding: 16px 20px;
                border-radius: 12px;
                border-left: 3px solid ${index === gameState.history.length - 1 ? '#ffaa00' : 'rgba(255,255,255,0.2)'};
                transition: all 0.2s ease;
            `;
            div.onmouseenter = () => {
                div.style.background = 'rgba(255,255,255,0.08)';
            };
            div.onmouseleave = () => {
                div.style.background = 'rgba(255,255,255,0.05)';
            };
            
            const nameTag = document.createElement('div');
            nameTag.style.cssText = `
                font-size: 0.9rem;
                color: #ffaa00;
                font-weight: 600;
                margin-bottom: 8px;
                text-transform: uppercase;
                letter-spacing: 0.5px;
            `;
            nameTag.textContent = item.name;
            
            const textDiv = document.createElement('div');
            textDiv.style.cssText = `
                font-size: 1rem;
                line-height: 1.6;
                color: rgba(255,255,255,0.9);
                white-space: pre-wrap;
                word-wrap: break-word;
            `;
            textDiv.textContent = item.text;
            
            div.appendChild(nameTag);
            div.appendChild(textDiv);
            content.appendChild(div);
        });
    }
    
    // Scroll to bottom
    content.scrollTop = content.scrollHeight;
    
    panel.style.display = 'flex';
}

/**
 * Opens settings panel (placeholder)
 */
function openSettings() {
    // TODO: Implement settings panel
    console.log('Settings not yet implemented');
}

/**
 * Saves current game state to localStorage
 */
function saveGame() {
    const saveData = {
        currentLine: currentLine,
        history: gameState.history
    };
    localStorage.setItem('valita_save', JSON.stringify(saveData));
    console.log('Game saved');
}

/**
 * Loads game state from localStorage
 */
function loadGame() {
    const save = localStorage.getItem('valita_save');
    if (save) {
        const data = JSON.parse(save);
        currentLine = data.currentLine;
        gameState.history = data.history;
        
        if (gameState.history.length > 0) {
            const last = gameState.history[gameState.history.length - 1];
            nameTag.textContent = last.name;
            messageBox.textContent = last.text;
            currentVoiceUrl = last.voice || '';
        } else {
            executeNext();
        }
        console.log('Game loaded');
    }
}

/**
 * Quits the game (placeholder)
 */
function quitGame() {
    // TODO: Implement quit functionality
    console.log('Quit not yet implemented');
}

// =============================================================================
// BACKGROUND SYSTEM
// =============================================================================

/**
 * Loads a background image to the primary layer
 * @param {string} url - URL of the background image
 */
function loadBackground(url) {
    const bImg = document.getElementById("background");
    if (bImg) {
        bImg.src = url;
    } else {
        console.error("Background element not found. Run createContent() first");
    }
}

/**
 * Loads a background image to the secondary layer (for transitions)
 * @param {string} url - URL of the background image
 */
function loadNextBackground(url) {
    const bImg = document.getElementById("background2");
    if (bImg) {
        bImg.src = url;
    } else {
        console.error("Background element not found. Run createContent() first");
    }
}

/**
 * Switches between the two background layers
 * Creates a smooth transition effect by toggling the 'active' class
 */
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

// =============================================================================
// DIALOG BOX CONTROL
// =============================================================================

/**
 * Shows the dialog box
 */
function showDialogBox() {
    const dialogBox = document.querySelector('.dialog-box');
    if (dialogBox) {
        dialogBox.classList.remove("hidden");
    } else {
        console.error("Dialog box not found, run createContent() first");
    }
}

/**
 * Hides the dialog box
 */
function hideDialogBox() {
    const dialogBox = document.querySelector('.dialog-box');
    if (dialogBox) {
        dialogBox.classList.add("hidden");
    }
}

/**
 * Toggles control bar visibility
 */
function toggleControlBar() {
    const ctrlbar = document.getElementsByClassName('control-bar')[0];
    if (ctrlbar.classList.contains('hidden')) {
        ctrlbar.classList.remove('hidden');
    } else {
        ctrlbar.classList.add('hidden');
    }
}

// =============================================================================
// CHARACTER SYSTEM
// =============================================================================

/**
 * Registers a character with their available states/expressions
 * @param {string} name - Character name identifier
 * @param {Object} option - Configuration object with status array
 * @param {Array} option.status - Array of state objects { name, url }
 */
/**
 * Registers a character with their available states/expressions.
 * Two modes are supported:
 *
 * 1) Legacy flat mode:
 *    regCharacter('Alice', { status: [{ name, url }, ...] })
 *    Each state maps a name to a single (fully composited) image.
 *
 * 2) Layered mode (for assets split into body + expression layers):
 *    regCharacter('Alice', {
 *      layered: true,
 *      defaultCostume: 'school',
 *      costumes: {
 *        school: {
 *          body: 'alice_body.png',           // body / base layer (always shown)
 *          expressions: {                     // expression name -> face layer image
 *            normal: 'alice_face_calm.png',
 *            smile:  'alice_face_smile.png'
 *          }
 *        },
 *        cos: { body: 'alice_cos_body.png', expressions: { ... } }
 *      }
 *    });
 *
 * @param {string} name - Unique identifier for the character
 * @param {Object} option - Character configuration
 */
function setCharacter(name, option) {
    if (!option) {
        console.error('setCharacter: option is required');
        return;
    }

    // ---- Layered mode: body + expression layers, with costumes ----
    if (option.layered) {
        if (!option.costumes || typeof option.costumes !== 'object') {
            console.error('setCharacter: layered character requires a "costumes" object');
            return;
        }
        const costumeNames = Object.keys(option.costumes);
        if (costumeNames.length === 0) {
            console.error('setCharacter: "costumes" object is empty');
            return;
        }
        for (const cName of costumeNames) {
            const c = option.costumes[cName];
            if (!c || !c.body) {
                console.error(`setCharacter: costume "${cName}" must have a "body" image`);
                return;
            }
            if (!c.expressions || typeof c.expressions !== 'object') {
                console.error(`setCharacter: costume "${cName}" must have an "expressions" map`);
                return;
            }
        }
        const defaultCostume = (option.defaultCostume && option.costumes[option.defaultCostume])
            ? option.defaultCostume
            : costumeNames[0];
        characterData[name] = {
            layered: true,
            costumes: option.costumes,
            defaultCostume: defaultCostume,
            activeCostume: defaultCostume
        };
        console.log(`Character "${name}" registered as LAYERED with costumes:`, costumeNames, '| default:', defaultCostume);
        return;
    }

    // ---- Legacy flat mode ----
    if (!Array.isArray(option.status)) {
        console.error('setCharacter: option.status must be an array (or enable layered mode)');
        return;
    }
    const states = {};
    option.status.forEach(function(item) {
        if (item.name && item.url) {
            states[item.name] = item.url;
        } else {
            console.warn('setCharacter: status item must contain name and url', item);
        }
    });
    characterData[name] = {
        layered: false,
        states: states
    };
    console.log(`Character "${name}" registered with states:`, Object.keys(states));
}

/**
 * Displays/shows a character on screen.
 * For layered characters, this composites the active costume's body layer
 * with the requested expression (face) layer.
 *
 * @param {string} name - Character identifier
 * @param {Object} option - Display options
 * @param {string} [option.status] - State (legacy) or expression name (layered)
 * @param {string} [option.position='center'] - 'left' | 'center' | 'right'
 * @param {string} [option.costume] - (layered only) costume to switch to before showing
 */
function showCharacter(name, option) {
    // Validate character is registered
    if (!characterData[name]) {
        console.error(`showCharacter: Character "${name}" not registered, call setCharacter first`);
        return;
    }
    const charInfo = characterData[name];

    // Costume switch (layered characters only)
    if (option.costume && charInfo.layered) {
        if (charInfo.costumes[option.costume]) {
            charInfo.activeCostume = option.costume;
        } else {
            console.error(`showCharacter: Costume "${option.costume}" not found for "${name}"`);
        }
    }

    const statusName = option.status;
    const position = option.position || 'center';

    // Resolve image URLs depending on character type
    let imgUrl = null;   // legacy single image
    let bodyUrl = null;  // layered body layer
    let faceUrl = null;  // layered expression (face) layer
    let costume = null;  // active costume definition (layered only)
    if (charInfo.layered) {
        costume = charInfo.costumes[charInfo.activeCostume];
        bodyUrl = costume.body;
        if (!bodyUrl) {
            console.error(`showCharacter: Costume "${charInfo.activeCostume}" for "${name}" has no body image`);
            return;
        }
        if (statusName) {
            // Expression directly points to the face image
            faceUrl = costume.expressions[statusName];
            if (!faceUrl) {
                console.error(`showCharacter: Expression "${statusName}" not found in costume "${charInfo.activeCostume}" for "${name}"`);
                return;
            }
        }
    } else {
        const states = charInfo.states || charInfo;
        imgUrl = states[statusName];
        if (!imgUrl) {
            console.error(`showCharacter: Character "${name}" has no state "${statusName}"`);
            return;
        }
    }

    const charactersDiv = document.querySelector('.characters');
    if (!charactersDiv) {
        console.error('showCharacter: Character container .characters not found');
        return;
    }

    const charId = 'char-' + name.replace(/\s+/g, '_');
    let charWrapper = document.getElementById(charId);

    if (!charWrapper) {
        // Create wrapper element for positioning
        charWrapper = document.createElement('div');
        charWrapper.id = charId;
        charWrapper.classList.add('character');
        charactersDiv.appendChild(charWrapper);

        if (charInfo.layered) {
            // Layered: a sprite container holds body + skin + face layers
            const sprite = document.createElement('div');
            sprite.classList.add('character-sprite');
            const bodyImg = document.createElement('img');
            bodyImg.classList.add('character-body');
            const skinImg = document.createElement('img');
            skinImg.classList.add('character-skin');
            const faceImg = document.createElement('img');
            faceImg.classList.add('character-face');
            sprite.appendChild(bodyImg);
            sprite.appendChild(skinImg);
            sprite.appendChild(faceImg);
            charWrapper.appendChild(sprite);
        } else {
            // Create image element for animation
            const charImg = document.createElement('img');
            charImg.classList.add('character-img');
            charWrapper.appendChild(charImg);
        }
    }

    if (charInfo.layered) {
        charWrapper.querySelector('.character-body').src = bodyUrl;
        // Skin layer (optional body shading). May be a fixed URL or an
        // expression-keyed map with a "default" fallback.
        const skinImg = charWrapper.querySelector('.character-skin');
        const activeCostumeDef = charInfo.costumes[charInfo.activeCostume];
        const skinUrl = resolveLayer(activeCostumeDef ? activeCostumeDef.skin : null, statusName);
        if (skinUrl) {
            skinImg.style.display = '';
            skinImg.src = skinUrl;
        } else {
            skinImg.style.display = 'none';
            skinImg.removeAttribute('src');
        }
        const faceImg = charWrapper.querySelector('.character-face');
        if (faceUrl) {
            faceImg.style.display = '';
            faceImg.src = faceUrl;
        } else {
            faceImg.style.display = 'none';
            faceImg.removeAttribute('src');
        }
    } else {
        const charImg = charWrapper.querySelector('.character-img');
        charImg.src = imgUrl;
        charImg.alt = name + ' - ' + statusName;
    }

    // Remember current state so costume switching can re-render correctly
    charWrapper.dataset.characterName = name;
    charWrapper.dataset.currentExpression = statusName || '';
    charWrapper.dataset.currentPosition = position;

    // Set positioning
    if (position === 'left') {
        charWrapper.style.left = '10%';
        charWrapper.style.right = 'auto';
        charWrapper.style.transform = 'none';
        charWrapper.dataset.initialPosition = 'left';
        charWrapper.dataset.initialLeft = '10%';
    } else if (position === 'center') {
        charWrapper.style.left = '50%';
        charWrapper.style.transform = 'translateX(-50%)';
        charWrapper.style.right = 'auto';
        charWrapper.dataset.initialPosition = 'center';
        charWrapper.dataset.initialLeft = '50%';
    } else if (position === 'right') {
        charWrapper.style.right = '10%';
        charWrapper.style.left = 'auto';
        charWrapper.style.transform = 'none';
        charWrapper.dataset.initialPosition = 'right';
        charWrapper.dataset.initialRight = '10%';
    }

    charWrapper.style.opacity = '1';
}

/**
 * Switches the active costume of a layered character and re-renders it
 * if it is currently shown (preserving position and current expression).
 *
 * @param {string} name - Character identifier
 * @param {string} costume - Costume name to switch to
 */
function setCharacterCostume(name, costume) {
    const info = characterData[name];
    if (!info) {
        console.error(`setCharacterCostume: Character "${name}" not registered`);
        return;
    }
    if (!info.layered) {
        console.error(`setCharacterCostume: Character "${name}" is not a layered character`);
        return;
    }
    if (!info.costumes[costume]) {
        console.error(`setCharacterCostume: Costume "${costume}" not found for "${name}"`);
        return;
    }
    info.activeCostume = costume;

    const charId = 'char-' + name.replace(/\s+/g, '_');
    const charWrapper = document.getElementById(charId);
    if (charWrapper) {
        const expr = charWrapper.dataset.currentExpression || '';
        const pos = charWrapper.dataset.currentPosition || 'center';
        showCharacter(name, { status: expr, position: pos });
    } else {
        console.log(`setCharacterCostume: "${name}" not currently shown; active costume set to "${costume}"`);
    }
}

/**
 * Hides a character
 * @param {string} name - Character name identifier
 */
function hideCharacter(name) {
    const charId = 'char-' + name.replace(/\s+/g, '_');
    const charWrapper = document.getElementById(charId);
    if (charWrapper) {
        charWrapper.style.opacity = '0';
    }
}

/**
 * Resets character to its initial position
 * @param {HTMLElement} charWrapper - Character wrapper element
 */
function resetCharacterPosition(charWrapper) {
    const initialPos = charWrapper.dataset.initialPosition;
    
    if (initialPos === 'left') {
        charWrapper.style.left = charWrapper.dataset.initialLeft || '10%';
        charWrapper.style.right = 'auto';
        charWrapper.style.transform = 'none';
    } else if (initialPos === 'right') {
        charWrapper.style.right = charWrapper.dataset.initialRight || '10%';
        charWrapper.style.left = 'auto';
        charWrapper.style.transform = 'none';
    } else {
        charWrapper.style.left = charWrapper.dataset.initialLeft || '50%';
        charWrapper.style.transform = 'translateX(-50%)';
        charWrapper.style.right = 'auto';
    }
}

/**
 * Plays a character animation
 * @param {string} name - Character name identifier
 * @param {string} animation - Animation name
 * @param {Object} options - Animation options
 * @param {string} options.duration - Animation duration
 * @param {Function} options.onComplete - Callback when animation completes
 */
function animateCharacter(name, animation, options = {}) {
    const charId = 'char-' + name.replace(/\s+/g, '_');
    const charWrapper = document.getElementById(charId);
    
    if (!charWrapper) {
        console.error(`animateCharacter: Character "${name}" not found`);
        return;
    }
    
    // For layered characters the animation target is the sprite container,
    // for legacy characters it is the single image.
    const charImg = charWrapper.querySelector('.character-sprite') || charWrapper.querySelector('.character-img');
    if (!charImg) {
        console.error('animateCharacter: Character image not found');
        return;
    }
    
    // Remove existing animation classes
    charImg.classList.remove(
        'character-nod', 'character-shake',
        'character-leave-left', 'character-leave-right',
        'character-walk-left', 'character-walk-right'
    );
    
    // Force reflow to reset animation
    void charImg.offsetWidth;
    
    let animClass = '';
    let isLeaveAnimation = false;
    
    // Map animation names to CSS classes
    switch (animation) {
        case 'nod':
            animClass = 'character-nod';
            break;
        case 'shake':
            animClass = 'character-shake';
            break;
        case 'leaveLeft':
            animClass = 'character-leave-left';
            isLeaveAnimation = true;
            break;
        case 'leaveRight':
            animClass = 'character-leave-right';
            isLeaveAnimation = true;
            break;
        case 'walkLeft':
            animClass = 'character-walk-left';
            break;
        case 'walkRight':
            animClass = 'character-walk-right';
            break;
        default:
            if (animation) {
                animClass = animation;
                if (animation.includes('leave')) isLeaveAnimation = true;
            } else {
                console.error('animateCharacter: Animation name not specified');
                return;
            }
    }
    
    // Apply animation
    charImg.classList.add('character-animate', animClass);
    
    if (options.duration) {
        charImg.style.animationDuration = options.duration;
    }
    
    /**
     * Animation end handler
     */
    function onAnimationEnd() {
        charImg.classList.remove('character-animate', animClass);
        charImg.style.animationDuration = '';
        
        if (isLeaveAnimation) {
            charWrapper.style.opacity = '0';
            resetCharacterPosition(charWrapper);
        }
        
        if (options.onComplete && typeof options.onComplete === 'function') {
            options.onComplete();
        }
    }
    
    charImg.addEventListener('animationend', onAnimationEnd, { once: true });
}

// =============================================================================
// AUDIO SYSTEM
// =============================================================================

/**
 * Plays background music
 * @param {string} url - URL of the BGM file
 */
function playBgm(url) {
    stopBgm();
    if (!url || gameState.isMuted) return;
    
    const audio = new Audio(url);
    audio.loop = true;
    audio.volume = gameState.bgmVolume;
    audio.play().catch(e => console.warn('BGM playback failed', e));
    currentBgm = audio;
}

/**
 * Stops background music
 */
function stopBgm() {
    if (currentBgm) {
        currentBgm.pause();
        currentBgm.currentTime = 0;
        currentBgm = null;
    }
}

/**
 * Plays voice audio
 * @param {string} url - URL of the voice file
 */
function playVoice(url) {
    stopVoice();
    if (!url || gameState.isMuted) return;
    
    const audio = new Audio(url);
    audio.loop = false;
    audio.volume = gameState.voiceVolume;
    audio.play().catch(e => console.warn('Voice playback failed', e));
    currentVoice = audio;
    
    // Clean up when audio ends
    audio.addEventListener('ended', function() {
        if (currentVoice === audio) currentVoice = null;
    });
}

/**
 * Stops voice audio
 */
function stopVoice() {
    if (currentVoice) {
        currentVoice.pause();
        currentVoice.currentTime = 0;
        currentVoice = null;
    }
}

/**
 * Plays a sound effect
 * @param {string} url - URL of the sound effect file
 */
function playSnd(url) {
    if (!url || gameState.isMuted) return;
    
    const audio = new Audio(url);
    audio.volume = gameState.sndVolume;
    sndAudios.push(audio);
    
    audio.play().catch(e => {
        console.warn('Sound effect playback failed', e);
        const idx = sndAudios.indexOf(audio);
        if (idx !== -1) sndAudios.splice(idx, 1);
    });
    
    // Remove from array when audio ends
    audio.addEventListener('ended', function() {
        const idx = sndAudios.indexOf(audio);
        if (idx !== -1) sndAudios.splice(idx, 1);
    });
}

/**
 * Stops all sound effects
 */
function stopSnd() {
    sndAudios.forEach(audio => { 
        audio.pause(); 
        audio.currentTime = 0; 
    });
    sndAudios = [];
}

// =============================================================================
// LOCALIZATION SYSTEM
// =============================================================================

/**
 * Loads the appropriate language file based on browser settings
 */
function loadLanguage() {
    const userLang = navigator.language || 'zh-CN';
    loadLanguageViaScript(userLang);
}

/**
 * Attempts to load a language file with fallback support
 * @param {string} langCode - Language code (e.g., 'en-US', 'zh-CN')
 */
function loadLanguageViaScript(langCode) {
    tryLoadScript(langCode)
        .catch(() => tryLoadScript(langCode.split('-')[0]))
        .catch(() => tryLoadScript('zh-CN'))
        .catch(() => {
            console.warn('All language files failed to load, using default text');
        });
}

/**
 * Attempts to load a specific language script
 * @param {string} langCode - Language code to load
 * @returns {Promise} Resolves if loaded successfully, rejects otherwise
 */
function tryLoadScript(langCode) {
    return new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = `engine/languages/${langCode}.js`;
        
        // Callback for language loaded event
        window.__onLanguageLoaded = function(loadedLang, data) {
            if (loadedLang === langCode) {
                updateButtonTexts(data.ctrlButtons);
                resolve();
            } else {
                console.warn(`Loaded language ${loadedLang} does not match requested ${langCode}`);
            }
            delete window.__onLanguageLoaded;
        };
        
        script.onload = () => {
            setTimeout(() => {
                if (window.__onLanguageLoaded) {
                    console.warn(`Script ${script.src} did not trigger callback`);
                    delete window.__onLanguageLoaded;
                    reject(new Error('Script did not invoke callback'));
                }
            }, 100);
        };
        
        script.onerror = () => {
            delete window.__onLanguageLoaded;
            reject(new Error(`Script loading failed: ${script.src}`));
        };
        
        document.head.appendChild(script);
    });
}

/**
 * Updates control button text with localized strings
 * @param {Array} buttonsData - Array of button data objects { id, text }
 */
function updateButtonTexts(buttonsData) {
    const textMap = {};
    buttonsData.forEach(item => textMap[item.id] = item.text);
    
    document.querySelectorAll('.control-btn').forEach(button => {
        const id = button.getAttribute('data-id');
        const textSpan = button.querySelector('.btn-text');
        if (id && textMap[id] && textSpan) {
            textSpan.textContent = textMap[id];
        }
    });
}

// =============================================================================
// VISUAL EFFECTS ENGINE
// =============================================================================

/**
 * Visual effects engine for rendering canvas-based effects
 * Supports glitch, distortion, and old TV effects
 */
const EffectEngine = {
    canvas: null,
    ctx: null,
    animationId: null,
    currentEffect: null,
    options: {},
    
    /**
     * Initializes the effect engine
     * @param {HTMLCanvasElement} canvas - Canvas element to render effects on
     */
    init: function(canvas) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
    },
    
    /**
     * Starts playing a visual effect
     * @param {string} effectName - Name of the effect to play
     * @param {Object} options - Effect-specific options
     */
    start: function(effectName, options) {
        this.stop();
        this.currentEffect = this.getEffect(effectName);
        this.options = options || {};
        if (this.currentEffect) {
            this.animate();
        }
    },
    
    /**
     * Stops the current effect and clears the canvas
     */
    stop: function() {
        if (this.animationId) {
            cancelAnimationFrame(this.animationId);
            this.animationId = null;
        }
        if (this.ctx) {
            this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        }
        this.currentEffect = null;
    },
    
    /**
     * Animation loop for rendering effects
     */
    animate: function() {
        if (!this.currentEffect) return;
        const loop = (time) => {
            this.currentEffect(this.ctx, this.canvas.width, this.canvas.height, time, this.options);
            this.animationId = requestAnimationFrame(loop);
        };
        loop(performance.now());
    },
    
    /**
     * Retrieves an effect function by name
     * @param {string} name - Effect name
     * @returns {Function} Effect rendering function
     */
    getEffect: function(name) {
        const effects = {
            'glitch': glitchEffect,
            'distortion': distortionEffect,
            'oldTV': oldTVEffect
        };
        return effects[name];
    }
};

/**
 * Glitch effect - simulates digital corruption
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 * @param {number} w - Canvas width
 * @param {number} h - Canvas height
 * @param {number} time - Current time for animation
 * @param {Object} options - Effect options { intensity }
 */
function glitchEffect(ctx, w, h, time, options) {
    const intensity = options.intensity || 0.5;
    ctx.clearRect(0, 0, w, h);
    
    // Draw random horizontal strips
    const stripCount = Math.floor(10 + 20 * intensity);
    for (let i = 0; i < stripCount; i++) {
        const y = Math.random() * h;
        const height = Math.random() * 30 + 5;
        const r = Math.floor(Math.random() * 255);
        const g = Math.floor(Math.random() * 255);
        const b = Math.floor(Math.random() * 255);
        ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.2)`;
        ctx.fillRect(0, y, w, height);
    }
    
    // Draw color-separated blocks
    const blockCount = Math.floor(5 + 10 * intensity);
    for (let i = 0; i < blockCount; i++) {
        const x = Math.random() * w;
        const y = Math.random() * h;
        const width = Math.random() * 100 + 20;
        const height = Math.random() * 60 + 10;
        const offsetX = (Math.random() - 0.5) * 20 * intensity;
        const offsetY = (Math.random() - 0.5) * 20 * intensity;
        
        ctx.fillStyle = 'rgba(255, 0, 0, 0.15)';
        ctx.fillRect(x + offsetX, y + offsetY, width, height);
        ctx.fillStyle = 'rgba(0, 0, 255, 0.15)';
        ctx.fillRect(x - offsetX, y - offsetY, width, height);
        ctx.fillStyle = 'rgba(0, 255, 0, 0.15)';
        ctx.fillRect(x, y, width, height);
    }
    
    // Add random white pixels at high intensity
    if (intensity > 0.3) {
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;
        for (let i = 0; i < data.length; i += 4) {
            if (Math.random() < 0.01 * intensity) {
                data[i] = 255;
                data[i+1] = 255;
                data[i+2] = 255;
            }
        }
        ctx.putImageData(imageData, 0, 0);
    }
}

/**
 * Distortion effect - creates wave-like distortions
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 * @param {number} w - Canvas width
 * @param {number} h - Canvas height
 * @param {number} time - Current time for animation
 * @param {Object} options - Effect options { strength }
 */
function distortionEffect(ctx, w, h, time, options) {
    const strength = options.strength || 0.5;
    ctx.clearRect(0, 0, w, h);
    
    // Draw horizontal wave lines
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.1 * strength})`;
    ctx.lineWidth = 2;
    const step = 40;
    const freq = 0.02;
    const amp = 20 * strength;
    
    for (let y = 0; y < h; y += step) {
        ctx.beginPath();
        for (let x = 0; x < w; x += 5) {
            const offsetY = Math.sin(x * freq + time * 0.005) * amp;
            if (x === 0) ctx.moveTo(x, y + offsetY);
            else ctx.lineTo(x, y + offsetY);
        }
        ctx.stroke();
    }
    
    // Draw vertical wave lines
    for (let x = 0; x < w; x += step) {
        ctx.beginPath();
        for (let y = 0; y < h; y += 5) {
            const offsetX = Math.sin(y * freq + time * 0.005) * amp;
            if (y === 0) ctx.moveTo(x + offsetX, y);
            else ctx.lineTo(x + offsetX, y);
        }
        ctx.stroke();
    }
    
    // Draw floating circles
    ctx.fillStyle = `rgba(100, 200, 255, 0.05)`;
    for (let i = 0; i < 10; i++) {
        const x = (Math.sin(time * 0.001 + i) * 0.5 + 0.5) * w;
        const y = (Math.cos(time * 0.001 + i) * 0.5 + 0.5) * h;
        ctx.beginPath();
        ctx.arc(x, y, 50 * strength, 0, Math.PI * 2);
        ctx.fill();
    }
}

/**
 * Old TV effect - simulates retro television with scanlines and noise
 * @param {CanvasRenderingContext2D} ctx - Canvas context
 * @param {number} w - Canvas width
 * @param {number} h - Canvas height
 * @param {number} time - Current time for animation
 * @param {Object} options - Effect options { noise, scanline }
 */
function oldTVEffect(ctx, w, h, time, options) {
    const noiseIntensity = options.noise || 0.3;
    const scanlineIntensity = options.scanline || 0.5;
    ctx.clearRect(0, 0, w, h);
    
    // Draw scanlines
    if (scanlineIntensity > 0) {
        ctx.fillStyle = `rgba(0, 0, 0, ${0.1 * scanlineIntensity})`;
        for (let y = 0; y < h; y += 4) {
            ctx.fillRect(0, y, w, 2);
        }
    }
    
    // Add noise
    if (noiseIntensity > 0) {
        const imageData = ctx.getImageData(0, 0, w, h);
        const data = imageData.data;
        for (let i = 0; i < data.length; i += 4) {
            if (Math.random() < 0.05 * noiseIntensity) {
                const gray = Math.random() * 255;
                data[i] = gray;
                data[i+1] = gray;
                data[i+2] = gray;
            }
        }
        ctx.putImageData(imageData, 0, 0);
    }
    
    // Add flicker
    const flicker = Math.random() * 0.2;
    ctx.fillStyle = `rgba(0, 0, 0, ${flicker})`;
    ctx.fillRect(0, 0, w, h);
    
    // Random screen offset
    if (Math.random() < 0.1) {
        const offsetX = (Math.random() - 0.5) * 10;
        const offsetY = (Math.random() - 0.5) * 5;
        ctx.fillStyle = `rgba(0, 0, 0, 0.1)`;
        ctx.fillRect(offsetX, offsetY, w, h);
    }
}

// =============================================================================
// TITLE SCREEN SYSTEM
// =============================================================================

/**
 * Displays the title screen with menu options
 * @param {Object} option - Title screen configuration
 * @param {string|Object} option.background - Background image URL or configuration object
 * @param {Array} option.menu - Array of menu button objects { name, function, position? }
 * @param {Object} option.menuPos - Optional menu container position { x, y }
 */
function showTitle(option) {
    // Remove existing title screen
    if (titleScreen) {
        titleScreen.remove();
        titleScreen = null;
    }
    
    gameState.isTitle = true;

    // Hide game interface
    const dialogWrapper = document.querySelector('.dialog-wrapper');
    const controlBar = document.querySelector('.control-bar');
    if (dialogWrapper) dialogWrapper.style.display = 'none';
    if (controlBar) controlBar.style.display = 'none';
    
    // Create title screen container
    titleScreen = document.createElement('div');
    titleScreen.className = 'title-screen';
    
    // Set background
    if (option.background) {
        if (typeof option.background === 'string') {
            titleScreen.style.backgroundImage = `url('${option.background}')`;
            titleScreen.style.backgroundSize = 'cover';
            titleScreen.style.backgroundPosition = 'center';
        } else if (typeof option.background === 'object') {
            const bg = option.background;
            if (bg.url) titleScreen.style.backgroundImage = `url('${bg.url}')`;
            if (bg.size) titleScreen.style.backgroundSize = bg.size;
            if (bg.position) titleScreen.style.backgroundPosition = bg.position;
            if (bg.repeat) titleScreen.style.backgroundRepeat = bg.repeat;
        }
    }
    
    // Create menu container
    const menuDiv = document.createElement('div');
    menuDiv.className = 'title-menu';
    
    // Check if any button has absolute positioning
    const hasPosition = option.menu && option.menu.some(item => item.position);
    if (hasPosition) {
        menuDiv.classList.add('absolute-mode');
    }
    
    // Set menu container position
    if (option.menuPos) {
        menuDiv.style.position = 'absolute';
        if (option.menuPos.x !== undefined) menuDiv.style.left = option.menuPos.x;
        if (option.menuPos.y !== undefined) menuDiv.style.top = option.menuPos.y;
        if (!hasPosition) {
            menuDiv.style.transform = 'translate(-50%, -50%)';
        }
    } else {
        // Default centered position
        menuDiv.style.position = 'absolute';
        menuDiv.style.left = '50%';
        menuDiv.style.top = '50%';
        menuDiv.style.transform = 'translate(-50%, -50%)';
    }
    
    // Add menu buttons
    if (option.menu && Array.isArray(option.menu)) {
        option.menu.forEach(item => {
            const btn = document.createElement('button');
            btn.className = 'title-menu-item';
            btn.textContent = item.name;
            
            if (item.function && typeof item.function === 'function') {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    item.function();
                });
            }
            
            // Set absolute position if provided
            if (hasPosition && item.position) {
                if (item.position.x !== undefined) btn.style.left = item.position.x;
                if (item.position.y !== undefined) btn.style.top = item.position.y;
            }
            
            menuDiv.appendChild(btn);
        });
    }
    
    titleScreen.appendChild(menuDiv);
    document.body.appendChild(titleScreen);
}

/**
 * Starts the game - resets all state and begins script execution
 */
function startGame() {
    // Remove title screen
    if (titleScreen) {
        titleScreen.remove();
        titleScreen = null;
    }
    gameState.isTitle = false;

    // Show game interface
    const dialogWrapper = document.querySelector('.dialog-wrapper');
    const controlBar = document.querySelector('.control-bar');
    if (dialogWrapper) {
        dialogWrapper.style.display = '';
        showDialogBox();
    }
    if (controlBar) {
        controlBar.style.display = '';
        controlBar.classList.remove('hidden');
    }
    
    // Stop all audio
    stopBgm();
    stopSnd();
    stopVoice();
    
    // Stop typewriter effect
    if (typingTimer) {
        clearTimeout(typingTimer);
        typingTimer = null;
    }
    isTyping = false;
    fullMessage = "";
    currentVoiceUrl = "";
    
    // Stop visual effects
    EffectEngine.stop();
    
    // Clear dialog content
    if (nameTag) nameTag.textContent = "";
    if (messageBox) messageBox.textContent = "";
    if (nextIndicator) {
        nextIndicator.style.opacity = '0';
        nextIndicator.textContent = '▼';
    }
    
    // Hide all characters
    document.querySelectorAll('.character').forEach(char => {
        char.style.opacity = '0';
    });
    
    // Reset game state
    currentInstruction = 0;
    waitingForClick = false;
    gameState.history = [];
    gameState.historyIndex = -1;
    gameState.skipMode = false;
    if (skipTimer) {
        clearTimeout(skipTimer);
        skipTimer = null;
    }
    
    // Start script execution
    executeNext();
}

// =============================================================================
// EXTENDED FEATURES (additive)
// Renders directly at the window size (no ratio scaling). The scene fills the
// visible window and adapts automatically on resize via the percentage-based
// layout plus the resize handler in createContent().
// =============================================================================

// ---- Runtime configuration (no design-space scaling) -----------------------
const config = {
    orientation: 'landscape',
    typeSpeed: 50,            // typewriter delay in ms (configurable in settings)
    skipUnread: false,
    globalCharScale: 1.0      // default per-character scale multiplier
};

// ---- Extended runtime state -------------------------------------------------
const variables = {};                 // user-defined variables
const switchesState = {};             // user-defined on/off switches
let worldEl = null;                   // .world wrapper (for camera/lens)
let lensTransform = { tx: 0, ty: 0, scale: 1, rot: 0 };
const charScaleMap = {};              // per-character scale overrides
let screenLayerEl = null;             // overlay container for custom screens
const customUIElements = [];
let videoOverlayEl = null;
const preloadPromises = [];
const bgMovableState = { movable: false, x: 0, y: 0 };

// ---- Initialization ---------------------------------------------------------
function initExtendedFeatures() {
    buildScreenLayer();
    worldEl = document.querySelector('.world');
    applyCamera();
    applyBgTransform();
}

function buildScreenLayer() {
    if (screenLayerEl) return screenLayerEl;
    screenLayerEl = document.createElement('div');
    screenLayerEl.id = 'screen-layer';
    screenLayerEl.className = 'screen-layer';
    screenLayerEl.style.display = 'none';
    document.body.appendChild(screenLayerEl);
    return screenLayerEl;
}

// ---- Variables & switches ---------------------------------------------------
function setValue(k, v) { variables[k] = v; }
function getValue(k) { return variables[k]; }
function pushValue(k, v) { if (!Array.isArray(variables[k])) variables[k] = []; variables[k].push(v); }
function setSwitch(k, v) { switchesState[k] = !!v; }
function getSwitch(k) { return !!switchesState[k]; }

// ---- Character scale / move / reset ----------------------------------------
function applyCharScale(charName) {
    if (!charName) return;
    const w = document.getElementById('char-' + charName.replace(/\s+/g, '_'));
    if (!w) return;
    const scale = (charScaleMap[charName] !== undefined) ? charScaleMap[charName] : config.globalCharScale;
    const inner = w.querySelector('.character-sprite') || w.querySelector('.character-img');
    if (inner) inner.style.transform = 'scale(' + scale + ')';
}
function setCharScale(name, scale) {
    charScaleMap[name] = scale;
    applyCharScale(name);
}
function setGlobalCharScale(scale) {
    if (scale === undefined) return;
    config.globalCharScale = scale;
    document.querySelectorAll('.character').forEach(function (w) {
        applyCharScale(w.dataset.characterName);
    });
}
function resetCharacterTransform(w) {
    if (!w) return;
    const pos = w.dataset.initialPosition || 'center';
    if (pos === 'left') {
        w.style.left = w.dataset.initialLeft || '10%';
        w.style.right = 'auto';
        w.style.transform = 'none';
    } else if (pos === 'right') {
        w.style.right = w.dataset.initialRight || '10%';
        w.style.left = 'auto';
        w.style.transform = 'none';
    } else {
        w.style.left = '50%';
        w.style.right = 'auto';
        w.style.transform = 'translateX(-50%)';
    }
    w.style.bottom = '0';
    w.style.opacity = '1';
}
function resetChar(name) {
    charScaleMap[name] = config.globalCharScale;
    const w = document.getElementById('char-' + name.replace(/\s+/g, '_'));
    resetCharacterTransform(w);
    applyCharScale(name);
}
function moveChar(name, option) {
    option = option || {};
    const w = document.getElementById('char-' + name.replace(/\s+/g, '_'));
    if (!w) return;
    if (option.position) {
        if (option.position === 'left') {
            w.style.left = '10%'; w.style.right = 'auto'; w.style.transform = 'none';
            w.dataset.initialPosition = 'left'; w.dataset.initialLeft = '10%';
        } else if (option.position === 'right') {
            w.style.right = '10%'; w.style.left = 'auto'; w.style.transform = 'none';
            w.dataset.initialPosition = 'right'; w.dataset.initialRight = '10%';
        } else {
            w.style.left = '50%'; w.style.right = 'auto'; w.style.transform = 'translateX(-50%)';
            w.dataset.initialPosition = 'center';
        }
    }
    if (option.x !== undefined) w.style.left = option.x;
    if (option.y !== undefined) w.style.bottom = option.y;
    w.style.opacity = '1';
}

// ---- Camera / lens (applied to .world) -------------------------------------
function applyCamera() {
    if (!worldEl) worldEl = document.querySelector('.world');
    if (!worldEl) return;
    const t = lensTransform;
    worldEl.style.transformOrigin = 'center center';
    worldEl.style.transform = 'translate(' + t.tx + 'px,' + t.ty + 'px) scale(' + t.scale + ') rotate(' + t.rot + 'deg)';
}
function cameraMove(option) {
    option = option || {};
    if (option.x !== undefined) lensTransform.tx = option.x;
    if (option.y !== undefined) lensTransform.ty = option.y;
    if (option.scale !== undefined) lensTransform.scale = option.scale;
    if (option.rot !== undefined) lensTransform.rot = option.rot;
    applyCamera();
}
function lensReset() {
    lensTransform = { tx: 0, ty: 0, scale: 1, rot: 0 };
    applyCamera();
}

// ---- Movable background -----------------------------------------------------
function applyBgTransform() {
    ['background', 'background2'].forEach(function (id) {
        const el = document.getElementById(id);
        if (el) el.style.transform = 'translate(' + bgMovableState.x + 'px,' + bgMovableState.y + 'px)';
    });
}
function moveBg(option) {
    option = option || {};
    if (option.x !== undefined) bgMovableState.x = option.x;
    if (option.y !== undefined) bgMovableState.y = option.y;
    applyBgTransform();
}
function bgMovable(enabled) { bgMovableState.movable = !!enabled; applyBgTransform(); }
function lensMoveBg(option) { moveBg(option); }

// ---- Video -----------------------------------------------------------------
function playVideo(option) {
    option = option || {};
    if (!videoOverlayEl) {
        videoOverlayEl = document.createElement('video');
        videoOverlayEl.id = 'video-overlay';
        videoOverlayEl.className = 'video-overlay';
        videoOverlayEl.style.display = 'none';
        document.body.appendChild(videoOverlayEl);
    }
    const v = videoOverlayEl;
    v.src = option.url || '';
    v.loop = !!option.loop;
    v.controls = !!option.controls;
    v.muted = option.muted ? true : (gameState.isMuted ? true : false);
    v.style.display = 'block';
    v.play().catch(function (e) { console.warn('Video play failed:', e); });
}
function stopVideo() {
    if (videoOverlayEl) { videoOverlayEl.pause(); videoOverlayEl.style.display = 'none'; }
}

// ---- Preload ---------------------------------------------------------------
function preloadAsset(url) {
    if (!url) return Promise.resolve();
    return new Promise(function (resolve) {
        const img = new Image();
        img.onload = function () { resolve(url); };
        img.onerror = function () { resolve(url); };
        img.src = url;
    });
}
function startPreload(urls) {
    if (!Array.isArray(urls)) return;
    urls.forEach(function (u) { preloadPromises.push(preloadAsset(u)); });
}

// ---- Custom UI / screens / pages -------------------------------------------
function setCustomUI(html) {
    buildScreenLayer();
    if (typeof html === 'string') {
        screenLayerEl.innerHTML = html;
    } else if (html && html.nodeType) {
        screenLayerEl.innerHTML = '';
        screenLayerEl.appendChild(html);
    }
    screenLayerEl.style.display = 'block';
}
function registerPage(name, builder) {
    if (!window.__vePages) window.__vePages = {};
    window.__vePages[name] = builder;
}
function openScreen(name) {
    buildScreenLayer();
    screenLayerEl.innerHTML = '';
    const builder = window.__vePages && window.__vePages[name];
    if (typeof builder === 'function') {
        const el = builder();
        if (el) screenLayerEl.appendChild(el);
    } else {
        const ph = document.createElement('div');
        ph.className = 'custom-screen';
        ph.textContent = String(name);
        screenLayerEl.appendChild(ph);
    }
    screenLayerEl.style.display = 'block';
}
function closeScreen() { if (screenLayerEl) screenLayerEl.style.display = 'none'; }
function isScreenOpen() { return !!(screenLayerEl && screenLayerEl.style.display !== 'none'); }

// ---- History rewind + voice replay -----------------------------------------
function playVoiceUrl(url) {
    if (url && !gameState.isMuted) playVoice(url);
}
function rewindToHistory(index) {
    if (index < 0 || index >= gameState.history.length) return;
    const item = gameState.history[index];
    updateNameTag(item.name);
    messageBox.textContent = item.text;
    fullMessage = item.text;
    currentVoiceUrl = item.voice || '';
    stopVoice();
    if (currentVoiceUrl && !gameState.isMuted) playVoice(currentVoiceUrl);
    if (item.scene) applyScene(item.scene);
    gameState.historyIndex = index;
    isTyping = false;
    if (typingTimer) { clearTimeout(typingTimer); typingTimer = null; }
    waitingForClick = true;
    nextIndicator.textContent = '▼';
    nextIndicator.style.opacity = '1';
    const panel = document.getElementById('history-panel');
    if (panel) panel.style.display = 'none';
}

// ---- Settings panel (enhanced) ---------------------------------------------
function openSettings() {
    let panel = document.getElementById('settings-panel');
    if (!panel) {
        panel = document.createElement('div');
        panel.id = 'settings-panel';
        panel.className = 'settings-panel';
        panel.innerHTML =
            '<div class="settings-box">' +
                '<h2 class="settings-title">设置</h2>' +
                '<label class="settings-row">BGM 音量 <input type="range" min="0" max="100" id="set-bgm" value="' + Math.round((gameState.bgmVolume !== undefined ? gameState.bgmVolume : 0.8) * 100) + '"></label>' +
                '<label class="settings-row">音效 音量 <input type="range" min="0" max="100" id="set-se" value="' + Math.round((gameState.sndVolume !== undefined ? gameState.sndVolume : 0.6) * 100) + '"></label>' +
                '<label class="settings-row">语音 音量 <input type="range" min="0" max="100" id="set-voice" value="' + Math.round((gameState.voiceVolume !== undefined ? gameState.voiceVolume : 1.0) * 100) + '"></label>' +
                '<label class="settings-row">文字 速度 <input type="range" min="0" max="100" id="set-speed" value="' + config.typeSpeed + '"></label>' +
                '<label class="settings-row"><span>静音</span> <input type="checkbox" id="set-mute"' + (gameState.isMuted ? ' checked' : '') + '></label>' +
                '<label class="settings-row"><span>跳过未读</span> <input type="checkbox" id="set-skip"' + (config.skipUnread ? ' checked' : '') + '></label>' +
                '<button class="settings-close" id="set-close">关闭</button>' +
            '</div>';
        document.body.appendChild(panel);

        const bgm = panel.querySelector('#set-bgm');
        const se = panel.querySelector('#set-se');
        const voice = panel.querySelector('#set-voice');
        const speed = panel.querySelector('#set-speed');
        const mute = panel.querySelector('#set-mute');
        const skip = panel.querySelector('#set-skip');

        bgm.addEventListener('input', function () { gameState.bgmVolume = bgm.value / 100; });
        se.addEventListener('input', function () { gameState.sndVolume = se.value / 100; });
        voice.addEventListener('input', function () { gameState.voiceVolume = voice.value / 100; });
        speed.addEventListener('input', function () { config.typeSpeed = parseInt(speed.value, 10); });
        mute.addEventListener('change', function () {
            gameState.isMuted = mute.checked;
            if (gameState.isMuted) { stopVoice(); stopBgm(); }
        });
        skip.addEventListener('change', function () { config.skipUnread = skip.checked; });

        panel.querySelector('#set-close').addEventListener('click', function () { panel.style.display = 'none'; });
        panel.addEventListener('click', function (e) { if (e.target === panel) panel.style.display = 'none'; });
    }
    panel.style.display = 'flex';
}

// ---- History panel (enhanced with rewind + voice) --------------------------
function showHistory() {
    let panel = document.getElementById('history-panel');
    if (!panel) {
        panel = document.createElement('div');
        panel.id = 'history-panel';
        panel.className = 'history-panel';
        document.body.appendChild(panel);
    }
    panel.innerHTML = '';

    const title = document.createElement('div');
    title.className = 'history-title';
    title.textContent = 'History';
    panel.appendChild(title);

    gameState.history.forEach(function (item, index) {
        const entry = document.createElement('div');
        entry.className = 'history-entry';
        entry.style.cursor = 'pointer';

        const time = document.createElement('span');
        time.className = 'history-time';
        time.textContent = new Date().toLocaleTimeString();

        const name = document.createElement('span');
        name.className = 'history-name';
        name.textContent = item.name || '';

        const text = document.createElement('span');
        text.className = 'history-text';
        text.textContent = item.text || '';

        entry.appendChild(time);
        entry.appendChild(name);
        entry.appendChild(text);

        if (item.voice) {
            const vbtn = document.createElement('button');
            vbtn.className = 'history-voice-btn';
            vbtn.textContent = '🔊';
            vbtn.addEventListener('click', function (e) {
                e.stopPropagation();
                playVoiceUrl(item.voice);
            });
            entry.appendChild(vbtn);
        }

        entry.addEventListener('click', function () { rewindToHistory(index); });
        panel.appendChild(entry);
    });

    const closeBtn = document.createElement('button');
    closeBtn.className = 'history-close';
    closeBtn.textContent = 'Close';
    closeBtn.addEventListener('click', function () { panel.style.display = 'none'; });
    panel.appendChild(closeBtn);

    panel.style.display = 'block';
}

// ---- Save / load (persist variables & switches) ----------------------------
function saveGame() {
    const saveData = {
        currentLine: currentLine,
        history: gameState.history,
        variables: variables,
        switches: switchesState
    };
    localStorage.setItem('valita_save', JSON.stringify(saveData));
    console.log('Game saved');
}
function loadGame() {
    const saveData = localStorage.getItem('valita_save');
    if (!saveData) {
        console.log('No save data found');
        return;
    }
    try {
        const data = JSON.parse(saveData);
        currentLine = data.currentLine;
        gameState.history = data.history || [];
        if (data.variables) Object.assign(variables, data.variables);
        if (data.switches) Object.assign(switchesState, data.switches);
        if (gameState.history.length > 0) {
            const lastEntry = gameState.history[gameState.history.length - 1];
            if (nameTag) nameTag.textContent = lastEntry.name;
            if (messageBox) messageBox.textContent = lastEntry.text;
        }
        console.log('Game loaded');
    } catch (e) {
        console.error('Failed to load game:', e);
    }
}

// ---- Public API -------------------------------------------------------------
window.ve = {
    config: config,
    setValue: setValue, getValue: getValue, pushValue: pushValue,
    setSwitch: setSwitch, getSwitch: getSwitch,
    setCharScale: setCharScale, setGlobalCharScale: setGlobalCharScale,
    moveChar: moveChar, resetChar: resetChar,
    cameraMove: cameraMove, lensReset: lensReset,
    moveBg: moveBg, bgMovable: bgMovable, lensMoveBg: lensMoveBg,
    playVideo: playVideo, stopVideo: stopVideo,
    preloadAsset: preloadAsset, startPreload: startPreload,
    setCustomUI: setCustomUI, registerPage: registerPage,
    openScreen: openScreen, closeScreen: closeScreen, isScreenOpen: isScreenOpen,
    openSettings: openSettings, showHistory: showHistory,
    rewindToHistory: rewindToHistory, replayVoice: replayVoice,
    saveGame: saveGame, loadGame: loadGame,
    applyCamera: applyCamera, applyBgTransform: applyBgTransform
};