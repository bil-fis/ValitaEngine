// ValitaEngine 预览运行时（承载工程内 engine/）：读取 ../engine.config.json 与 ../scenes/<scene>，
// 以轻量解释器驱动标题屏 → 对话流程，供编辑器「场景设计」实时预览。
const params = new URLSearchParams(location.search);
const sceneParam = () => params.get('scene') || 'main.vsc';

const el = (id) => document.getElementById(id);
const bgEl = el('bg');
const fx = el('fx');
const ctx = fx.getContext('2d');
const titleEl = el('title');
const dialogueEl = el('dialogue');
const nameEl = el('name');
const textEl = el('text');
const choicesEl = el('choices');
const charactersEl = el('characters');
const hudEl = el('hud');
const errEl = el('err');

let cfg = {
  app: { name: 'Valita', title: 'Valita', theme: 'default' },
  resource: { imagePrefix: 'resources', audioPrefix: 'resources/audio', videoPrefix: 'resources/video' },
  author: '',
  version: '',
  engine: { textSpeed: 30, autoMode: false, saveSlot: 10 },
};

// —— 解析 ——
function parseVsc(text) {
  const nodes = [];
  text.split('\n').forEach((raw, i) => {
    const line = i + 1;
    const t = raw.trim();
    if (!t || t.startsWith('//') || t.startsWith('#')) return;
    const label = t.match(/^:([A-Za-z_]\w*)/);
    if (label) {
      nodes.push({ type: 'label', name: label[1], line });
      return;
    }
    const cmd = t.match(/^@([A-Za-z_]\w*)\s*([\s\S]*)$/);
    if (cmd) {
      const args = [];
      const re = /"([^"]*)"|([^\s]+)/g;
      let m;
      while ((m = re.exec(cmd[2]))) args.push(m[1] ?? m[2]);
      nodes.push({ type: 'cmd', name: cmd[1], args, raw: t, options: cmd[1] === 'choice' ? [] : undefined, line });
      return;
    }
    const item = t.match(/^"([^"]*)"\s*->\s*([A-Za-z_]\w*)/);
    const prev = nodes[nodes.length - 1];
    if (item && prev && prev.type === 'cmd' && prev.name === 'choice') prev.options.push({ text: item[1], target: item[2] });
  });
  return nodes;
}

function labelIndex(nodes, name) {
  return nodes.findIndex((n) => n.type === 'label' && n.name === name);
}

// —— 运行时状态 ——
let scene = sceneParam();
let nodes = [];
let idx = 0;
let typing = null;
let bgm = null;
const vars = {};

function resourceUrl(kind, file) {
  if (!file) return '';
  if (/^(https?:|data:|\.\/|\/)/.test(file)) return file;
  const prefix = (cfg.resource && cfg.resource[kind]) || 'resources';
  return `../${prefix}/${file}`;
}

function setBg(file) {
  const url = resourceUrl('imagePrefix', file);
  bgEl.style.backgroundImage = url ? `url("${url}")` : '';
}

function addCharacter(name, file) {
  const img = document.createElement('img');
  img.src = resourceUrl('imagePrefix', file || `${name}.png`);
  img.alt = name;
  img.dataset.name = name;
  img.style.left = '50%';
  img.style.transform = 'translateX(-50%)';
  img.onerror = () => img.remove();
  charactersEl.appendChild(img);
}

function playAudio(file, loop) {
  try {
    if (bgm) bgm.pause();
    const a = new Audio(resourceUrl('audioPrefix', file));
    a.loop = !!loop;
    a.volume = loop ? 0.45 : 0.9;
    a.play().catch(() => {});
    if (loop) bgm = a;
  } catch {
    /* 忽略音频错误 */
  }
}

function evalExpr(expr) {
  if (/[^A-Za-z0-9_.\s'"<>=!&|()+\-*/]/.test(expr)) return true;
  try {
    const fn = new Function('v', `with (v) { return (${expr}); }`);
    return !!fn(vars);
  } catch {
    return true;
  }
}

function showText(name, text) {
  return new Promise((resolve) => {
    dialogueEl.hidden = false;
    nameEl.textContent = name || '';
    textEl.textContent = '';
    choicesEl.innerHTML = '';
    const speed = Math.max(1, Number(cfg.engine && cfg.engine.textSpeed) || 30);
    let i = 0;
    clearInterval(typing);
    typing = setInterval(() => {
      textEl.textContent = text.slice(0, ++i);
      if (i >= text.length) {
        clearInterval(typing);
        typing = null;
        if (cfg.engine && cfg.engine.autoMode) setTimeout(resolve, 1600);
      }
    }, Math.max(8, 1000 / speed));
    dialogueEl.onclick = () => {
      if (typing) {
        clearInterval(typing);
        typing = null;
        textEl.textContent = text;
        return;
      }
      dialogueEl.onclick = null;
      resolve();
    };
  });
}

function showChoices(options) {
  return new Promise((resolve) => {
    choicesEl.innerHTML = '';
    for (const o of options) {
      const b = document.createElement('button');
      b.className = 'choice';
      b.textContent = o.text;
      b.onclick = () => {
        choicesEl.innerHTML = '';
        const target = labelIndex(nodes, o.target);
        idx = target >= 0 ? target : idx;
        resolve();
      };
      choicesEl.appendChild(b);
    }
  });
}

// 返回 true 表示需要等待（异步）
async function exec(n) {
  hudEl.textContent = `scene=${scene} · line=${n.line} · @${n.name}`;
  switch (n.name) {
    case 'meta':
      return false;
    case 'say':
      await showText(n.args[0] || '', n.args[1] || '');
      return false;
    case 'narrator':
      await showText('', n.args[0] || '');
      return false;
    case 'bg':
      setBg(n.args[0]);
      return false;
    case 'show':
      addCharacter(n.args[0] || '', n.args[1]);
      return false;
    case 'hide':
      if (n.args[0]) charactersEl.querySelectorAll(`img[data-name="${n.args[0]}"]`).forEach((x) => x.remove());
      else charactersEl.innerHTML = '';
      return false;
    case 'clear':
      charactersEl.innerHTML = '';
      return false;
    case 'playBgm':
      playAudio(n.args[0], n.args[1] !== 'false');
      return false;
    case 'bgmStop':
      if (bgm) bgm.pause();
      return false;
    case 'playSe':
      playAudio(n.args[0], false);
      return false;
    case 'wait':
      await new Promise((r) => setTimeout(r, Math.max(0, Number(n.args[0]) || 300)));
      return false;
    case 'click':
      await showText('', '（点击继续）');
      return false;
    case 'goto':
    case 'jump': {
      const target = labelIndex(nodes, n.args[0]);
      if (target >= 0) idx = target;
      return false;
    }
    case 'choice':
      await showChoices(n.options || []);
      return false;
    case 'scene': {
      const next = n.args[0];
      if (next) {
        await loadScene(next);
        idx = labelIndex(nodes, 'start');
        if (idx < 0) idx = 0;
        return false;
      }
      return false;
    }
    case 'setValue': {
      const m = (n.raw || '').match(/@setValue\s+([A-Za-z_]\w*)\s*=\s*(.+)$/);
      if (m) vars[m[1]] = Number.isNaN(Number(m[2].trim())) ? m[2].trim().replace(/^"|"$/g, '') : Number(m[2].trim());
      return false;
    }
    case 'if': {
      const cond = (n.raw || '').replace(/^@if\s*/, '');
      if (!evalExpr(cond)) {
        let depth = 0;
        for (let i = idx + 1; i < nodes.length; i++) {
          const c = nodes[i];
          if (c.type === 'cmd' && c.name === 'if') depth++;
          if (c.type === 'cmd' && c.name === 'endif') {
            if (depth === 0) {
              idx = i;
              return false;
            }
            depth--;
          }
        }
      }
      return false;
    }
    case 'effect':
    case 'endif':
    case 'return':
    default:
      return false;
  }
}

async function run() {
  while (idx >= 0 && idx < nodes.length) {
    const n = nodes[idx];
    if (n.type === 'label') {
      idx++;
      continue;
    }
    const before = idx;
    await exec(n);
    if (idx === before) idx++;
  }
  hudEl.textContent = `scene=${scene} · 已结束`;
  dialogueEl.hidden = true;
}

async function loadScene(name) {
  const res = await fetch('../scenes/' + encodeURI(name), { cache: 'no-store' });
  if (!res.ok) throw new Error(`无法读取场景 scenes/${name}（HTTP ${res.status}）`);
  const text = await res.text();
  scene = name;
  nodes = parseVsc(text);
  el('sceneInfo').textContent = `scene=${name} · ${nodes.filter((n) => n.type === 'label').length} 个标签 · ${nodes.filter((n) => n.type === 'cmd').length} 条指令`;
}

// 由编辑器实时注入未保存内容（避免整页刷新）
function loadSceneFromContent(content, name) {
  scene = name || scene;
  nodes = parseVsc(content || '');
  el('sceneInfo').textContent = `scene=${scene}（实时）· ${nodes.filter((n) => n.type === 'label').length} 个标签 · ${nodes.filter((n) => n.type === 'cmd').length} 条指令`;
  titleEl.classList.add('hidden');
  dialogueEl.hidden = false;
  let startIdx = labelIndex(nodes, 'start');
  if (startIdx < 0 && labelIndex(nodes, 'main') >= 0) startIdx = labelIndex(nodes, 'main');
  const firstLabel = nodes.findIndex((n) => n.type === 'label');
  idx = startIdx >= 0 ? startIdx : firstLabel >= 0 ? firstLabel : 0;
  run().catch(showError);
}

function start() {
  titleEl.classList.add('hidden');
  dialogueEl.hidden = false;
  let startIdx = labelIndex(nodes, 'start');
  if (startIdx < 0 && labelIndex(nodes, 'main') >= 0) startIdx = labelIndex(nodes, 'main');
  const firstLabel = nodes.findIndex((n) => n.type === 'label');
  idx = startIdx >= 0 ? startIdx : firstLabel >= 0 ? firstLabel : 0;
  run().catch(showError);
}

function showError(e) {
  errEl.hidden = false;
  errEl.textContent = String((e && e.message) || e);
}

// —— 背景特效层 ——
const THEME = {
  default: ['#1b1033', '#3b1d6e', '#2563eb'],
  sakura: ['#2a1020', '#7a1f4a', '#ff8fab'],
  nebula: ['#06121f', '#0b2a4a', '#22d3ee'],
};
let t = 0;
function resize() {
  const dpr = window.devicePixelRatio || 1;
  fx.width = fx.clientWidth * dpr;
  fx.height = fx.clientHeight * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
function loop() {
  if (fx.width === 0) resize();
  const W = fx.clientWidth;
  const H = fx.clientHeight;
  ctx.clearRect(0, 0, W, H);
  const pal = THEME[cfg.app && cfg.app.theme] || THEME.default;
  ctx.globalAlpha = titleEl.classList.contains('hidden') ? 0.1 : 0.18;
  for (let i = 0; i < 6; i++) {
    const x = (Math.sin(t / 40 + i) * 0.5 + 0.5) * W;
    const y = (Math.cos(t / 55 + i * 1.7) * 0.5 + 0.5) * H;
    const r = 80 + (i % 3) * 60;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, pal[2]);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  t++;
  requestAnimationFrame(loop);
}
window.addEventListener('resize', resize);

// —— 实时预览：接收编辑器注入的未保存内容 / 控制台桥接 ——
window.addEventListener('message', (ev) => {
  const msg = ev.data;
  if (!msg || msg.type !== 'vsc:load') return;
  try {
    loadSceneFromContent(msg.content || '', msg.file || scene);
  } catch (e) {
    showError(e);
  }
});

['error', 'warn', 'log'].forEach((lv) => {
  const orig = console[lv];
  console[lv] = (...args) => {
    try {
      window.parent.postMessage({ type: 'vsc:log', level: lv, text: args.map((a) => (a && a.message) || String(a)).join(' ') }, '*');
    } catch {
      /* 忽略 */
    }
    orig.apply(console, args);
  };
});
window.addEventListener('error', (e) => {
  try {
    window.parent.postMessage({ type: 'vsc:log', level: 'error', text: String(e.message) }, '*');
  } catch {
    /* 忽略 */
  }
});
window.addEventListener('unhandledrejection', (e) => {
  try {
    window.parent.postMessage({ type: 'vsc:log', level: 'error', text: String(e.reason) }, '*');
  } catch {
    /* 忽略 */
  }
});

// —— 启动 ——
(async () => {
  resize();
  loop();
  try {
    const r = await fetch('../engine.config.json', { cache: 'no-store' });
    if (r.ok) cfg = await r.json();
  } catch {
    /* 用默认配置 */
  }
  el('gameTitle').textContent = (cfg.app && (cfg.app.title || cfg.app.name)) || 'Valita';
  // 游戏 Logo：.vep 的 app.logo 优先；否则用引擎内置 logo.jpg（缺失则隐藏）
  const logoEl = el('gameLogo');
  const gameLogo = cfg.app && cfg.app.logo;
  const engLogo = './logo.jpg';
  logoEl.alt = (cfg.app && (cfg.app.title || cfg.app.name)) || 'Logo';
  logoEl.onerror = () => {
    logoEl.style.display = 'none';
  };
  logoEl.style.display = '';
  if (gameLogo) {
    logoEl.src = /^(https?:|data:|\/)/.test(gameLogo) ? gameLogo : '../' + gameLogo.replace(/^\.\//, '');
  } else {
    logoEl.src = engLogo;
  }
  el('gameSub').textContent = [cfg.author && `作者 ${cfg.author}`, cfg.version && `v${cfg.version}`, cfg.engine && cfg.engine.textSpeed && `文字速度 ${cfg.engine.textSpeed}`]
    .filter(Boolean)
    .join('   ·   ');
  const pal = THEME[(cfg.app && cfg.app.theme) || 'default'] || THEME.default;
  bgEl.style.background = `linear-gradient(135deg, ${pal[0]}, ${pal[1]} 55%, ${pal[2]})`;

  try {
    await loadScene(sceneParam());
  } catch (e) {
    showError(e);
    el('sceneInfo').textContent = '场景加载失败，仍可查看标题屏配置';
  }
  const okentries = nodes.filter((n) => n.type === 'cmd').length > 0;
  el('startBtn').disabled = !okentries;
  el('startBtn').textContent = okentries ? '▶ 开始游戏' : '（无可运行指令）';
  el('startBtn').onclick = okentries ? start : null;
})();
