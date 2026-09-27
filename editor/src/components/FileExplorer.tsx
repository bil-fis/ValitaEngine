import { useEffect, useRef, useState } from 'react';
import { useEditorStore } from '../store';
import { FsNode, GitStatus } from '../types';
import { FileIcon } from '../icons';

const GIT_LABEL: Record<GitStatus, string> = {
  M: '已修改',
  U: '未跟踪',
  A: '已暂存新增',
  D: '已删除',
  R: '已重命名',
  C: '已复制',
  I: '已忽略',
};

function GitBadge({ code }: { code: GitStatus }) {
  return (
    <span className={`git-badge g-${code}`} title={`Git：${GIT_LABEL[code]}`}>
      {code}
    </span>
  );
}

type EditState =
  | { kind: 'rename'; path: string; initial: string }
  | { kind: 'new'; parent: string; type: 'file' | 'dir' }
  | null;

interface MenuState {
  x: number;
  y: number;
  node: FsNode | null;
}

type CtxItem = { label: string; hint?: string; danger?: boolean; run: () => void } | { sep: true };

function findNode(nodes: FsNode[], path: string): FsNode | null {
  for (const n of nodes) {
    if (n.path === path) return n;
    if (n.children) {
      const f = findNode(n.children, path);
      if (f) return f;
    }
  }
  return null;
}

function InlineInput({ initial, onCommit, onCancel }: { initial: string; onCommit: (v: string) => void; onCancel: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  const done = () => {
    const v = ref.current?.value.trim() ?? '';
    if (v) onCommit(v);
    else onCancel();
  };
  return (
    <input
      ref={ref}
      className="tree-input"
      defaultValue={initial}
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === 'Enter') done();
        else if (e.key === 'Escape') onCancel();
      }}
      onBlur={done}
    />
  );
}

export default function FileExplorer() {
  const tree = useEditorStore((s) => s.fsTree);
  const fsCreate = useEditorStore((s) => s.fsCreate);
  const fsRename = useEditorStore((s) => s.fsRename);
  const fsDelete = useEditorStore((s) => s.fsDelete);
  const refreshTree = useEditorStore((s) => s.refreshTree);
  const openFile = useEditorStore((s) => s.openFile);

  const [menu, setMenu] = useState<MenuState | null>(null);
  const [edit, setEdit] = useState<EditState>(null);
  const [selected, setSelected] = useState<string | null>(null);

  const openMenu = (x: number, y: number, node: FsNode | null) => setMenu({ x, y, node });

  const copyPath = (p: string) => {
    void navigator.clipboard?.writeText('/' + p).catch(() => undefined);
    useEditorStore.getState().pushOutput(`${new Date().toLocaleTimeString('zh-CN', { hour12: false })} 已复制路径 ${p}`);
  };

  // 关闭菜单（点击任意处 / Esc / 右键其它处）
  useEffect(() => {
    if (!menu) return;
    const close = () => setMenu(null);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenu(null);
    };
    window.addEventListener('click', close);
    window.addEventListener('contextmenu', close);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('click', close);
      window.removeEventListener('contextmenu', close);
      window.removeEventListener('keydown', onKey);
    };
  }, [menu]);

  // 快捷键：F2 重命名 / Delete 删除
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (edit || !selected) return;
      const n = findNode(tree, selected);
      if (!n) return;
      if (e.key === 'F2') {
        e.preventDefault();
        setEdit({ kind: 'rename', path: n.path, initial: n.name });
      } else if (e.key === 'Delete') {
        e.preventDefault();
        if (window.confirm(`确定删除 ${n.type === 'dir' ? '文件夹' : '文件'} 「${n.name}」？`)) void fsDelete(n.path);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selected, edit, tree, fsDelete]);

  const commitNew = (name: string) => {
    const e = edit;
    setEdit(null);
    if (e?.kind === 'new') void fsCreate(e.parent, e.type, name);
  };
  const commitRename = (name: string) => {
    const e = edit;
    setEdit(null);
    if (e?.kind === 'rename') void fsRename(e.path, name);
  };

  const items: CtxItem[] = (() => {
    const list: CtxItem[] = [];
    const n = menu?.node ?? null;
    if (!n) {
      list.push({ label: '新建文件...', run: () => setEdit({ kind: 'new', parent: '', type: 'file' }) });
      list.push({ label: '新建文件夹...', run: () => setEdit({ kind: 'new', parent: '', type: 'dir' }) });
      list.push({ sep: true });
      list.push({ label: '刷新', hint: 'F5', run: () => void refreshTree() });
    } else if (n.type === 'dir') {
      list.push({ label: '新建文件...', run: () => setEdit({ kind: 'new', parent: n.path, type: 'file' }) });
      list.push({ label: '新建文件夹...', run: () => setEdit({ kind: 'new', parent: n.path, type: 'dir' }) });
      list.push({ sep: true });
      list.push({ label: '重命名...', hint: 'F2', run: () => setEdit({ kind: 'rename', path: n.path, initial: n.name }) });
      list.push({ label: '删除', hint: 'Del', danger: true, run: () => { if (window.confirm(`确定删除文件夹「${n.name}」？`)) void fsDelete(n.path); } });
      list.push({ sep: true });
      list.push({ label: '复制路径', run: () => copyPath(n.path) });
    } else {
      list.push({ label: '打开', run: () => void openFile(n.path, n.name) });
      list.push({ sep: true });
      list.push({ label: '重命名...', hint: 'F2', run: () => setEdit({ kind: 'rename', path: n.path, initial: n.name }) });
      list.push({ label: '删除', hint: 'Del', danger: true, run: () => { if (window.confirm(`确定删除「${n.name}」？`)) void fsDelete(n.path); } });
      list.push({ sep: true });
      list.push({ label: '复制路径', run: () => copyPath(n.path) });
    }
    return list;
  })();

  const pos = menu
    ? {
        left: Math.min(menu.x, window.innerWidth - 210),
        top: Math.min(menu.y, window.innerHeight - 280),
      }
    : undefined;

  const Node = ({ node, depth }: { node: FsNode; depth: number }) => {
    const activePath = useEditorStore((s) => s.tabs.find((t) => t.id === s.activeTabId)?.path);
    const [userOpen, setUserOpen] = useState<boolean | null>(null);
    const open = userOpen ?? (depth < 1 || (edit?.kind === 'new' && edit.parent === node.path));

    if (node.type === 'dir') {
      return (
        <div>
          <div
            className={'tree-row folder' + (selected === node.path ? ' selected' : '') + (node.git ? ' git-' + node.git : '')}
            style={{ paddingLeft: depth * 12 + 8 }}
            onClick={() => { setSelected(node.path); setUserOpen(!open); }}
            onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setSelected(node.path); openMenu(e.clientX, e.clientY, node); }}
          >
            <span className="chev">{open ? '▾' : '▸'}</span>
            <FileIcon name={node.name} isDir open={open} size={15} className="ficon" />
            {edit?.kind === 'rename' && edit.path === node.path ? (
              <InlineInput initial={edit.initial} onCommit={commitRename} onCancel={() => setEdit(null)} />
            ) : (
              <span className="name">{node.name}</span>
            )}
            {node.git && <GitBadge code={node.git} />}
          </div>
          {open && (
            <>
              {edit?.kind === 'new' && edit.parent === node.path && (
                <div className="tree-row file" style={{ paddingLeft: (depth + 1) * 12 + 24 }}>
                  <FileIcon name="" isDir={false} size={15} className="ficon" />
                  <InlineInput initial="" onCommit={commitNew} onCancel={() => setEdit(null)} />
                </div>
              )}
              {node.children?.map((c) => (
                <Node key={c.path} node={c} depth={depth + 1} />
              ))}
            </>
          )}
        </div>
      );
    }

    return (
      <div
        className={'tree-row file' + (activePath === node.path ? ' selected' : '') + (node.git ? ' git-' + node.git : '')}
        style={{ paddingLeft: depth * 12 + 24 }}
        onClick={() => { setSelected(node.path); void openFile(node.path, node.name); }}
        onContextMenu={(e) => { e.preventDefault(); e.stopPropagation(); setSelected(node.path); openMenu(e.clientX, e.clientY, node); }}
      >
        <FileIcon name={node.name} size={15} className="ficon" />
        {edit?.kind === 'rename' && edit.path === node.path ? (
          <InlineInput initial={edit.initial} onCommit={commitRename} onCancel={() => setEdit(null)} />
        ) : (
          <span className="name">{node.name}</span>
        )}
        {node.git && <GitBadge code={node.git} />}
      </div>
    );
  };

  return (
    <div
      className="tree"
      onContextMenu={(e) => {
        if (e.target === e.currentTarget) {
          e.preventDefault();
          openMenu(e.clientX, e.clientY, null);
        }
      }}
    >
      {edit?.kind === 'new' && edit.parent === '' && (
        <div className="tree-row file" style={{ paddingLeft: 24 }}>
          <FileIcon name="" isDir={false} size={15} className="ficon" />
          <InlineInput initial="" onCommit={commitNew} onCancel={() => setEdit(null)} />
        </div>
      )}
      {tree.map((n) => (
        <Node key={n.path} node={n} depth={0} />
      ))}

      {menu && (
        <div className="ctx-menu" style={pos} onContextMenu={(e) => e.preventDefault()}>
          {items.map((it, i) =>
            'sep' in it ? (
              <div key={i} className="ctx-sep" />
            ) : (
              <button key={i} className={'ctx-item' + (it.danger ? ' danger' : '')} onClick={it.run}>
                <span>{it.label}</span>
                {it.hint && <span className="ctx-hint">{it.hint}</span>}
              </button>
            ),
          )}
        </div>
      )}
    </div>
  );
}
