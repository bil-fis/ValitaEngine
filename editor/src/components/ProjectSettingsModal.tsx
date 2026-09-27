import { useRef, useState } from 'react';
import { Modal, Radio, Upload, Button, Space } from 'antd';
import { useEditorStore } from '../store';
import { api } from '../api';
import { ThumbnailMode } from '../types';

const MODES: { id: ThumbnailMode; label: string; desc: string }[] = [
  { id: 'auto', label: 'auto', desc: '优先 thumbnail.png，其次主题封面 cover.png，都没有则用渐变占位' },
  { id: 'upload', label: 'upload', desc: '使用项目中心上传的 thumbnail.png' },
  { id: 'cover', label: 'cover', desc: '使用 theme/<theme>/cover.png' },
  { id: 'none', label: 'none', desc: '不显示缩略图，仅占位色块' },
];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => {
      const r = String(fr.result || '');
      resolve(r.slice(r.indexOf(',') + 1));
    };
    fr.onerror = () => reject(new Error('读取失败'));
  });
}

export default function ProjectSettingsModal({ onClose }: { onClose: () => void }) {
  const pid = useEditorStore((s) => s.currentProjectId)!;
  const project = useEditorStore((s) => s.projects.find((p) => p.id === s.currentProjectId));
  const updateProjectMeta = useEditorStore((s) => s.updateProjectMeta);
  const uploadFile = useEditorStore((s) => s.uploadFile);
  const [mode, setMode] = useState<ThumbnailMode>(project?.thumbnailMode ?? 'auto');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);

  const onUpload = async (f: File | undefined) => {
    if (!f) return;
    setBusy(true);
    try {
      await uploadFile('thumbnail.png', await fileToBase64(f));
      setMsg(`已上传封面 thumbnail.png（${Math.round(f.size / 1024)} KB）`);
    } catch (e) {
      setMsg('上传失败：' + (e as Error).message);
    }
    setBusy(false);
    if (ref.current) ref.current.value = '';
  };

  const applyMode = async (m: ThumbnailMode) => {
    setMode(m);
    await updateProjectMeta({ thumbnailMode: m } as never);
    setMsg(`缩略图策略已设为 ${m}`);
  };

  const exportZip = async () => {
    try {
      const url = await api.exportUrl(pid);
      const res = await fetch(url);
      const blob = await res.blob();
      const u = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = u;
      a.download = `${project?.name || 'project'}.zip`;
      a.click();
      URL.revokeObjectURL(u);
      setMsg('已导出工程 zip');
    } catch (e) {
      setMsg('导出失败：' + (e as Error).message);
    }
  };

  return (
    <Modal
      open
      title={`工程设置 · ${project?.name}`}
      onCancel={onClose}
      destroyOnClose
      footer={[<Button key="close" onClick={onClose}>关闭</Button>]}
    >
      <div className="settings-section">
        <div className="settings-label">缩略图策略</div>
        <Radio.Group value={mode} onChange={(e) => void applyMode(e.target.value as ThumbnailMode)}>
          <Space direction="vertical">
            {MODES.map((m) => (
              <div key={m.id}>
                <Radio value={m.id}>{m.label}</Radio>
                <div style={{ marginLeft: 24, color: 'var(--fg-dim)', fontSize: 12, lineHeight: 1.4 }}>{m.desc}</div>
              </div>
            ))}
          </Space>
        </Radio.Group>
        <div style={{ marginTop: 12 }}>
          <Upload
            accept="image/*"
            showUploadList={false}
            beforeUpload={(f) => {
              void onUpload(f);
              return false;
            }}
          >
            <Button>上传封面 thumbnail.png</Button>
          </Upload>
        </div>
        <div className="settings-hint">上传图片会写入工程根目录 <code>thumbnail.png</code>，项目中心卡片立即显示。</div>
      </div>

      <div className="settings-section">
        <div className="settings-label">发布</div>
        <Button onClick={() => void exportZip()} loading={busy}>
          导出工程 zip
        </Button>
        <div className="settings-hint">打包工程全部文件（排除 dist/node_modules），可用于备份或迁移。</div>
      </div>

      {msg && <div className="wizard-msg">{msg}</div>}
    </Modal>
  );
}
