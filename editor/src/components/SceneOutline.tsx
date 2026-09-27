import { useEffect, useState } from 'react';
import { useEditorStore } from '../store';
import { api } from '../api';
import { SceneTree, VscNode } from '../types';
import { IconRun } from '../icons';

function NodeRow({ node, depth }: { node: VscNode; depth: number }) {
  const requestReveal = useEditorStore((s) => s.requestReveal);
  const tabId = useEditorStore((s) => s.activeTabId)!;
  const [open, setOpen] = useState(true);
  const hasChildren = !!node.children?.length;
  return (
    <>
      <div
        className={'outline-row ' + node.kind}
        style={{ paddingLeft: 10 + depth * 12 }}
        onClick={() => requestReveal(tabId, node.line)}
        title={node.raw}
      >
        {hasChildren ? (
          <span className="chev" onClick={(e) => { e.stopPropagation(); setOpen(!open); }}>
            {open ? '▾' : '▸'}
          </span>
        ) : (
          <span className="chev empty" />
        )}
        <span className="tag">{node.kind === 'choiceItem' ? '选项' : node.kind === 'comment' ? '注释' : ''}</span>
        <span className="oname">{node.name}</span>
        {node.kind === 'command' && node.args.length > 0 && <span className="oargs">{node.args.join(' ')}</span>}
        {node.kind === 'choiceItem' && <span className="oargs">→ {node.args[0]}</span>}
        <span className="oline">L{node.line}</span>
      </div>
      {open &&
        node.children?.map((c, i) => <NodeRow key={i} node={c} depth={depth + 1} />)}
    </>
  );
}

export default function SceneOutline() {
  const tab = useEditorStore((s) => s.tabs.find((t) => t.id === s.activeTabId));
  const pid = useEditorStore((s) => s.currentProjectId);
  const runCurrentScene = useEditorStore((s) => s.runCurrentScene);
  const setDiagnostics = useEditorStore((s) => s.setDiagnostics);
  const [tree, setTree] = useState<SceneTree | null>(null);
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});

  const isScene = !!tab && tab.path.endsWith('.vsc');

  useEffect(() => {
    if (!tab || !pid || !tab.path.endsWith('.vsc')) {
      setTree(null);
      return;
    }
    let alive = true;
    const timer = setTimeout(() => {
      api
        .sceneLive(pid, tab.path, tab.content)
        .then((t) => {
          if (!alive) return;
          setTree(t);
          setDiagnostics(t.diagnostics ?? []);
        })
        .catch(() => alive && setTree(null));
    }, 350);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [tab?.id, tab?.content, pid, setDiagnostics]);

  useEffect(() => () => setDiagnostics([]), [setDiagnostics]);

  if (!isScene || !tab) return null;
  const diags = tree?.diagnostics ?? [];
  const errors = diags.filter((d) => d.severity === 1).length;
  const warns = diags.filter((d) => d.severity === 2).length;

  return (
    <aside className="outline-col">
      <div className="outline-head">
        <span>场景大纲 · {tab.name}</span>
        <button className="run-scene" onClick={runCurrentScene} title="在预览中运行此场景">
          <IconRun size={13} /> 运行
        </button>
      </div>
      <div className="outline-sub">
        {tree ? `${tree.labelCount} 个标签 · ${tree.commandCount} 条指令` : '解析中…'}
        <span className={errors ? 'diag-badge err' : 'diag-badge'}>
          错误 {errors} · 警告 {warns}
        </span>
      </div>
      <div className="outline">
        {diags.map((d, i) => (
          <div key={'d' + i} className={'diag-row s' + d.severity} onClick={() => useEditorStore.getState().requestReveal(tab.id, d.line)}>
            L{d.line} · {d.message}
          </div>
        ))}
        {tree?.groups.map((g) => {
          const key = g.name + g.line;
          const open = collapsed[key] !== true;
          return (
            <div key={key}>
              <div
                className="outline-group"
                onClick={() => setCollapsed({ ...collapsed, [key]: open })}
              >
                <span className="chev">{open ? '▾' : '▸'}</span>
                <span className="gname">{g.name.startsWith('(') ? g.name : ':' + g.name}</span>
                <span className="oline">L{g.line}</span>
              </div>
              {open && g.children.map((n, i) => <NodeRow key={i} node={n} depth={1} />)}
            </div>
          );
        })}
        {tree && tree.groups.length === 0 && <div className="outline-empty">空场景</div>}
      </div>
    </aside>
  );
}
