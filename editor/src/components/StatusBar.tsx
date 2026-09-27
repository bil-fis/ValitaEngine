import { useEditorStore } from '../store';
import { useConfig } from '../config';

function langOf(path: string): string {
  if (path.endsWith('.vsc')) return 'Valita Script';
  if (path.endsWith('.js') || path.endsWith('.ts')) return 'JavaScript';
  if (path.endsWith('.json')) return 'JSON';
  if (path.endsWith('.html')) return 'HTML';
  if (path.endsWith('.css')) return 'CSS';
  if (path.endsWith('.lua')) return 'Lua';
  if (path.endsWith('.md')) return 'Markdown';
  return '纯文本';
}

export default function StatusBar() {
  const project = useEditorStore((s) => s.projects.find((p) => p.id === s.currentProjectId));
  const tab = useEditorStore((s) => s.tabs.find((t) => t.id === s.activeTabId));
  const cursor = useEditorStore((s) => s.cursor);
  const diagnostics = useEditorStore((s) => s.diagnostics);
  const theme = useConfig((s) => s.theme);
  const gitBranch = useEditorStore((s) => s.gitBranch);
  const gitAhead = useEditorStore((s) => s.gitAhead);
  const gitBehind = useEditorStore((s) => s.gitBehind);

  const errors = diagnostics.filter((d) => d.severity === 1).length;
  const warns = diagnostics.filter((d) => d.severity === 2).length;
  const chars = tab ? tab.content.length : 0;
  const words = tab && tab.content.trim() ? tab.content.trim().split(/\s+/).length : 0;
  const lines = tab ? tab.content.split('\n').length : 0;

  return (
    <footer className="statusbar">
      <div className="si">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" style={{ width: 13, height: 13 }}>
          <circle cx="6.5" cy="6" r="2.5" />
          <circle cx="6.5" cy="18" r="2.5" />
          <circle cx="17.5" cy="8" r="2.5" />
          <path d="M6.5 8.5v7M17.5 10.5c0 4-4.5 3.2-7 5.5" />
        </svg>
        {project ? project.name : '无工程'}
      </div>
      <div className={'si err-count' + (errors ? ' has' : '')} title={`${errors} 个错误`}>
        <span className="dot-err" />
        {errors}
      </div>
      <div className={'si warn-count' + (warns ? ' has' : '')} title={`${warns} 个警告`}>
        <span className="dot-warn" />
        {warns}
      </div>
      {gitBranch && (
        <div className="si git-branch" title={gitBranch}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" style={{ width: 13, height: 13 }}>
            <circle cx="6" cy="6" r="2.5" />
            <circle cx="6" cy="18" r="2.5" />
            <circle cx="18" cy="8" r="2.5" />
            <path d="M6 8.5v7M18 10.5c0 4-5 3-7 6.5" />
          </svg>
          <span>{gitBranch}</span>
          {(gitAhead > 0 || gitBehind > 0) && (
            <span className="git-sync" title={`领先 ${gitAhead} / 落后 ${gitBehind}`}>
              ↑{gitAhead} ↓{gitBehind}
            </span>
          )}
        </div>
      )}
      <div className="si file-path" title={tab ? tab.path : '当前未打开文件'}>
        {tab ? tab.path : '无文件'}
      </div>
      <div className="spacer" />
      <div className="si">{tab ? `Ln ${cursor.line}, Col ${cursor.col}` : 'Ln 1, Col 1'}</div>
      <div className="si" title="字符 / 词 / 行数">
        {chars} 字符 · {words} 词 · {lines} 行
      </div>
      <div className="si">空格: 2</div>
      <div className="si">UTF-8</div>
      <div className="si">LF</div>
      <div className="si">{tab ? langOf(tab.path) : 'Valita Script'}</div>
      <div className="si">{theme === 'light' ? '亮色' : '暗色'}</div>
      <div className="si">
        <span className="dot-ok" />
        Valita
      </div>
    </footer>
  );
}
