-- canvas-effect.lua — Lua 自定义 canvas 特效示例（星屑飘落）
-- ---------------------------------------------------------------------------
-- 主题逻辑或独立 lua 文件里，通过 sandbox 暴露的 canvas 全局编写：
--   canvas.register('luaSparkle', { init=..., update=..., draw=... })
--   canvas.start('luaSparkle')
--
-- 与 JS 完全相同的约定：状态放在文件级局部变量或 opts 上（本例用局部变量）。

local particles = {}

canvas.register('luaSparkle', {
  init = function(api, opts)
    particles = {}
    for i = 1, 40 do
      table.insert(particles, {
        x = math.random(api.width),
        y = math.random(api.height),
        r = math.random(2, 5),
        s = (math.random(20, 60)) / 100,
      })
    end
  end,

  update = function(api, dt, t, opts)
    for _, p in ipairs(particles) do
      p.y = p.y - p.s
      if p.y < -10 then
        p.y = api.height + 10
        p.x = math.random(api.width)
      end
    end
  end,

  draw = function(api, opts)
    api.clear()
    for _, p in ipairs(particles) do
      api.circle(p.x, p.y, p.r, { fill = 'rgba(255,230,150,0.9)' })
    end
  end,
})

canvas.start('luaSparkle')
