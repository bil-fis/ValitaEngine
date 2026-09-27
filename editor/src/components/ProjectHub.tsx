import { useEffect, useState } from 'react';
import { Modal, Upload, Button } from 'antd';
import { useEditorStore } from '../store';
import { VepMeta } from '../types';
import { IconPlus, IconImport } from '../icons';
import NewProjectModal from './NewProjectModal';
import ProjectCard from './ProjectCard';

function ImportModal({ onClose }: { onClose: () => void }) {
  const importVep = useEditorStore((s) => s.importVep);
  const [msg, setMsg] = useState('');

  const useVep = async (v: VepMeta, name: string) => {
    if (!v?.app?.name && !v?.app?.title) {
      setMsg('所选文件不是有效的 .vep（缺少 app.name/title）');
      return;
    }
    await importVep(v, name);
    onClose();
  };

  const onFile = async (f?: File) => {
    if (!f) return;
    try {
      await useVep(JSON.parse(await f.text()) as VepMeta, f.name);
    } catch {
      setMsg('无效的 .vep JSON');
    }
  };

  // 导入文件夹：必须含 *.vep 才会被识别为工程
  const onDir = async (files: ArrayLike<File> | null) => {
    const arr = Array.from(files ?? []);
    const vep = arr.find((f) => f.name.endsWith('.vep'));
    if (!vep) {
      setMsg('该文件夹中没有 *.vep 工程文件');
      return;
    }
    try {
      await useVep(JSON.parse(await vep.text()) as VepMeta, vep.name);
    } catch {
      setMsg('无效的 .vep JSON');
    }
  };

  return (
    <Modal
      open
      title="导入工程"
      onCancel={onClose}
      footer={[<Button key="cancel" onClick={onClose}>取消</Button>]}
    >
      <div className="settings-section">
        <Upload
          accept=".vep,application/json"
          showUploadList={false}
          beforeUpload={(f) => {
            void onFile(f);
            return false;
          }}
        >
          <Button>选择 *.vep 文件</Button>
        </Upload>
        <div className="settings-hint">或选择工程文件夹（会自动查找其中的 <code>*.vep</code>）</div>
        <Upload
          directory
          multiple
          showUploadList={false}
          beforeUpload={(_f, list) => {
            void onDir(list);
            return false;
          }}
        >
          <Button>选择工程文件夹</Button>
        </Upload>
      </div>
      {msg && <div className="wizard-msg">{msg}</div>}
    </Modal>
  );
}

export default function ProjectHub() {
  const projects = useEditorStore((s) => s.projects);
  const openProject = useEditorStore((s) => s.openProject);
  const loadProjects = useEditorStore((s) => s.loadProjects);
  const modal = useEditorStore((s) => s.modal);
  const setModal = useEditorStore((s) => s.setModal);

  useEffect(() => {
    void loadProjects();
  }, [loadProjects]);

  return (
    <div className="welcome">
      <div className="welcome-main">
        <div className="welcome-brand">
          <span className="logo big">V</span>
          <div>
            <h1>Valita Editor</h1>
            <p>浏览器端的视觉小说创作工具</p>
          </div>
        </div>

        <div className="welcome-actions">
          <Button type="primary" size="large" icon={<IconPlus size={16} />} onClick={() => setModal('newProject')}>
            新建工程
          </Button>
          <Button size="large" icon={<IconImport size={16} />} onClick={() => setModal('importProject')}>
            导入工程
          </Button>
        </div>

        <div className="welcome-recent">
          <div className="welcome-recent-head">项目 · {projects.length}</div>
          {projects.length === 0 && <div className="welcome-empty">还没有项目，点击上方新建或导入。</div>}
          <div className="card-grid">
            {projects.map((p) => (
              <ProjectCard key={p.id} project={p} />
            ))}
          </div>
        </div>
      </div>

      {modal === 'newProject' && <NewProjectModal onClose={() => setModal(null)} />}
      {modal === 'importProject' && <ImportModal onClose={() => setModal(null)} />}
    </div>
  );
}
