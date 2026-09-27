import { useState } from 'react';
import { Button } from 'antd';
import { useEditorStore } from '../store';

const MENUS: Record<string, string[]> = {
  文件: ['新建工程', '导入文件夹', '保存', '全部保存'],
  编辑: ['撤销', '重做', '查找'],
  视图: ['切换布局', '全屏'],
  项目: ['项目设置', '导出工程'],
  工具: ['新建场景', '新建主题', '新建插件', '新建 addon'],
  帮助: ['文档', '关于'],
};

export default function Header() {
  const backToHub = useEditorStore((s) => s.backToHub);
  const name = useEditorStore((s) => s.projects.find((p) => p.id === s.currentProjectId)?.name);
  const [open, setOpen] = useState<string | null>(null);

  return (
    <div className="ws-header">
      <Button type="text" onClick={backToHub}>← 项目中心</Button>
      <div className="ws-title">{name}</div>
      <nav className="menu" onMouseLeave={() => setOpen(null)}>
        {Object.entries(MENUS).map(([k, items]) => (
          <div
            key={k}
            className="menu-item"
            onMouseEnter={() => setOpen(k)}
          >
            <span>{k}</span>
            {open === k && (
              <div className="dropdown">
                {items.map((i) => (
                  <div key={i} className="dropdown-item">{i}</div>
                ))}
              </div>
            )}
          </div>
        ))}
      </nav>
    </div>
  );
}
