import { useEffect, useState } from 'react';
import { useEditorStore } from '../store';
import { api, ExtensionInfo } from '../api';

export default function ExtensionsView() {
  const pid = useEditorStore((s) => s.currentProjectId);
  const [list, setList] = useState<ExtensionInfo[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!pid) return;
    setLoading(true);
    api
      .extensions(pid)
      .then((r) => setList(r.extensions))
      .catch(() => setList([]))
      .finally(() => setLoading(false));
  }, [pid]);

  const plugins = list.filter((e) => e.kind === 'plugins');
  const addons = list.filter((e) => e.kind === 'addons');

  const Section = ({ title, items }: { title: string; items: ExtensionInfo[] }) => (
    <>
      <div className="ext-section-title">{title}（{items.length}）</div>
      {items.length === 0 && <div className="ext-empty">暂无{title}</div>}
      {items.map((e) => (
        <div key={e.kind + e.dir} className="ext-item">
          <div className="ext-head">
            <span className="ext-name">{e.name}</span>
            <span className={'ext-badge ' + (e.enabled ? 'on' : 'off')}>{e.enabled ? '已启用' : '未启用'}</span>
          </div>
          <div className="ext-desc">{e.description || '（无描述）'}</div>
          <div className="ext-meta">v{e.version || '?'} · {e.dir}</div>
        </div>
      ))}
    </>
  );

  return (
    <div className="ext-view">
      {loading && <div className="ext-empty">读取扩展中…</div>}
      <Section title="插件（plugins）" items={plugins} />
      <Section title="特效（addons）" items={addons} />
    </div>
  );
}
