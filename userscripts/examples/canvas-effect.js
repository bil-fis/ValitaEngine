/**
 * canvas-effect.js — JS 自定义 canvas 特效示例（霓虹鼠标拖尾）
 * -----------------------------------------------------------------------------
 * 用引擎暴露的全局 canvas API 编写。把它挂到引擎中：
 *   - 开发模式（vite dev）：在 userscripts/main.js 里调用
 *       canvas.loadScript('userscripts/examples/canvas-effect.js', 'js');
 *   - 或直接在脚本/控制台：canvas.start('jsNeon');
 *
 * 约定：把每实例的临时状态放在 opts 上（init/update/draw 共用同一个 opts 对象），
 *       这样同一特效可同时启动多个且互不干扰，JS 与 Lua 写法一致。
 */
canvas.register('jsNeon', {
  // 初始化：opts 会原样透传到 update/draw
  init(api, opts) {
    opts.trail = [];
  },
  // 每帧更新：dt 秒，t 秒（自启动累计）
  update(api, dt, t, opts) {
    const m = api.mouse; // { x, y, down }，坐标为 canvas 像素（设计分辨率）
    opts.trail.push({ x: m.x, y: m.y, life: 1 });
    if (opts.trail.length > 60) opts.trail.shift();
    opts.trail.forEach((p) => (p.life -= dt * 0.8));
  },
  // 每帧绘制：使用 api 上的绘制原语
  draw(api, opts) {
    api.clear(); // 不传参 = 完全透明清屏（叠加在场景之上）
    opts.trail.forEach((p) => {
      if (p.life <= 0) return;
      api.circle(p.x, p.y, 18 * p.life + 2, {
        fill: `rgba(80,200,255,${0.5 * p.life})`,
        stroke: '#9be7ff',
        lineWidth: 2,
      });
    });
  },
});

// 若作为独立脚本加载，启动它
if (typeof canvas !== 'undefined') canvas.start('jsNeon');
