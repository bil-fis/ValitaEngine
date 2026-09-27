// Valita Script (.vsc) 命令词典：供 LSP 补全/悬停与编辑器 Monaco 补全共用。
export interface VscCommand {
  name: string;
  detail: string;
  snippet: string; // 插入片段（含光标占位 $0）
}

export const VSC_COMMANDS: VscCommand[] = [
  { name: '@meta', detail: '工程元信息：title / author / theme', snippet: '@meta title="$1" author="$2"' },
  { name: '@bg', detail: '设置背景图', snippet: '@bg "$1" time=1000' },
  { name: '@playBgm', detail: '播放背景音乐', snippet: '@playBgm "$1" loop=true' },
  { name: '@bgmStop', detail: '停止背景音乐', snippet: '@bgmStop' },
  { name: '@playSe', detail: '播放音效', snippet: '@playSe "$1"' },
  { name: '@say', detail: '角色对话', snippet: '@say "$1" "$2"' },
  { name: '@narrator', detail: '旁白', snippet: '@narrator "$1"' },
  { name: '@show', detail: '显示立绘', snippet: '@show "$1" "$2"' },
  { name: '@hide', detail: '隐藏立绘', snippet: '@hide' },
  { name: '@choice', detail: '分支选项（下列缩进行）', snippet: '@choice\n  "$1" -> $2' },
  { name: '@setValue', detail: '设置变量', snippet: '@setValue $1 = $2' },
  { name: '@if', detail: '条件分支', snippet: '@if $1\n@endif' },
  { name: '@endif', detail: '结束条件', snippet: '@endif' },
  { name: '@goto', detail: '跳转到标签（可返回）', snippet: '@goto $1' },
  { name: '@jump', detail: '跳转到标签（不返回）', snippet: '@jump $1' },
  { name: '@return', detail: '返回调用点', snippet: '@return' },
  { name: '@scene', detail: '切换场景文件', snippet: '@scene "$1"' },
  { name: '@wait', detail: '等待毫秒', snippet: '@wait $1' },
  { name: '@click', detail: '等待玩家点击', snippet: '@click' },
  { name: '@effect', detail: '触发 canvas 特效（addon）', snippet: '@effect "$1"' },
  { name: '@clear', detail: '清屏', snippet: '@clear' },
  { name: ':label', detail: '标签（跳转锚点，行首以 : 开头）', snippet: ':$1' },
];

export const VSC_DOC: Record<string, string> = Object.fromEntries(
  VSC_COMMANDS.map((c) => [c.name.replace(':', ''), c.detail]),
);
