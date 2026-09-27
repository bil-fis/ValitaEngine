import { useEffect, useState } from 'react';
import { api, DirList } from '../api';

interface Drive {
  name: string;
  path: string;
}

export default function FolderPickerModal({ initial, onPick, onClose }: { initial?: string; onPick: (p: string) => void; onClose: () => void }) {
  const [drives, setDrives] = useState<Drive[]>([]);
  const [current, setCurrent] = useState('');
  const [list, setList] = useState<DirList>( { path: '', parent: null, drives: [], dirs: [] });
  const [selected, setSelected] = useState('');
  const [loading, setLoading] = useState(false);

  const load = async (p: string) => {
    setLoading(true);
    try {
      const d = await api.dirs(p);
      setCurrent(d.path);
      setList(d);
      setSelected(d.path);
    } catch {
      /* 忽略 */
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void (async () => {
      const root = await api.dirs('');
      setDrives(root.drives);
      if (initial) await load(initial);
      else if (root.drives[0]) await load(root.drives[0].path);
      else {
        setCurrent('');
        setList(root);
        setSelected('');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const mainItems = current === '' ? drives : list.dirs;

  const choose = () => onPick(current);

  const newFolder = async () => {
    const name = window.prompt('新建文件夹名称');
    if (!name || !current) return;
    try {
      await api.mkdir(current, name);
      await load(current);
    } catch (e) {
      window.alert(`创建失败：${(e as Error).message}`);
    }
  };

  return (
    <div className="modal-mask" onClick={onClose}>
      <div className="modal folder-picker" onClick={(e) => e.stopPropagation()}>
        <div className="fp-head">
          <span className="fp-title">选择项目文件夹</span>
          <button className="icon-btn" title="返回上一级" disabled={!list.parent} onClick={() => list.parent && void load(list.parent)}>
            ⤴
          </button>
          <span className="fp-path" title={current}>{current || '此电脑'}</span>
          <button className="fp-new" onClick={() => void newFolder()}>新建文件夹</button>
        </div>
        <div className="fp-body">
          <div className="fp-side">
            <div className="fp-side-head">设备</div>
            {drives.map((d) => (
              <div
                key={d.path}
                className={'fp-drive' + (current === d.path ? ' active' : '')}
                onClick={() => void load(d.path)}
                title={d.path}
              >
                <span className="fp-ico">💽</span>
                <span className="fp-name">{d.name}</span>
              </div>
            ))}
          </div>
          <div className="fp-main">
            {loading && <div className="fp-hint">读取中…</div>}
            {!loading && mainItems.length === 0 && <div className="fp-hint">此位置没有子文件夹</div>}
            {!loading &&
              mainItems.map((d) => (
                <div
                  key={d.path}
                  className={'fp-item' + (selected === d.path ? ' active' : '')}
                  onClick={() => setSelected(d.path)}
                  onDoubleClick={() => void load(d.path)}
                  title={d.path}
                >
                  <span className="fp-ico">📁</span>
                  <span className="fp-name">{d.name}</span>
                </div>
              ))}
          </div>
        </div>
        <div className="modal-actions">
          <button onClick={onClose}>取消</button>
          <button className="primary" onClick={choose} disabled={!current}>
            选择此文件夹
          </button>
        </div>
      </div>
    </div>
  );
}
