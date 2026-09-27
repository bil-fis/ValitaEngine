import { useMemo } from 'react';
import { useEditorStore } from '../store';
import { FsNode } from '../types';
import { IconRun } from '../icons';

function collectScenes(nodes: FsNode[], prefix = '', out: { rel: string; name: string }[] = []): { rel: string; name: string }[] {
  for (const n of nodes) {
    const rel = prefix ? `${prefix}/${n.name}` : n.name;
    if (n.type === 'dir') collectScenes(n.children ?? [], rel, out);
    else if (n.name.endsWith('.vsc')) out.push({ rel, name: n.name });
  }
  return out;
}

export default function RunView() {
  const pid = useEditorStore((s) => s.currentProjectId);
  const tree = useEditorStore((s) => s.fsTree);
  const setPreviewScene = useEditorStore((s) => s.setPreviewScene);
  const runCurrentScene = useEditorStore((s) => s.runCurrentScene);
  const activeTab = useEditorStore((s) => s.tabs.find((t) => t.id === s.activeTabId));
  const isScene = !!activeTab && activeTab.path.startsWith('scenes/') && activeTab.path.endsWith('.vsc');

  const scenes = useMemo(() => collectScenes(tree), [tree]);

  return (
    <div className="run-view">
      <div className="run-section-title">运行和调试</div>
      <button className="run-main" disabled={!isScene} onClick={() => runCurrentScene()}>
        <IconRun size={14} /> 运行当前场景{isScene ? `（${activeTab!.path}）` : ''}
      </button>
      <div className="run-section-title">场景（{scenes.length}）</div>
      <div className="run-list">
        {scenes.length === 0 && <div className="run-empty">无 .vsc 场景文件</div>}
        {scenes.map((s) => (
          <div key={s.rel} className="run-item" onClick={() => setPreviewScene(s.rel)}>
            <IconRun size={13} />
            <span className="run-name">{s.name}</span>
            <span className="run-rel">{s.rel}</span>
          </div>
        ))}
      </div>
      {pid && <div className="run-hint">点击场景在右侧预览面板运行；调试输出见底部「输出」面板。</div>}
    </div>
  );
}
