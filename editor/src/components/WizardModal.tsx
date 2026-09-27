import { useState } from 'react';
import { Modal, Tabs, Input, Select, Upload, Button } from 'antd';
import { useEditorStore } from '../store';

type Kind = 'scene' | 'theme' | 'plugin' | 'addon' | 'resource';

const TABS: { id: Kind; label: string; hint: string }[] = [
  { id: 'scene', label: '新建场景', hint: '在 scenes/ 下生成 .vsc 剧本' },
  { id: 'theme', label: '新建主题', hint: 'theme/<name>/（json+css+html+lua）' },
  { id: 'plugin', label: '新建插件', hint: 'plugins/<name>/（index.js + manifest.json）' },
  { id: 'addon', label: '新建 addon', hint: 'addons/<name>/（manifest.json + effect.lua）' },
  { id: 'resource', label: '导入资源', hint: '写入 resources/ 或主题封面' },
];

const RES_TARGETS = [
  { id: 'bg', label: '背景图 resources/bg' },
  { id: 'audio', label: '音频 resources/audio' },
  { id: 'video', label: '视频 resources/video' },
  { id: 'ui', label: 'UI 资源 resources/ui' },
  { id: 'cover', label: '主题封面 theme/<theme>/cover.png' },
];

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => {
      const result = String(fr.result || '');
      resolve(result.slice(result.indexOf(',') + 1));
    };
    fr.onerror = () => reject(new Error('读取文件失败'));
    fr.readAsDataURL(file);
  });
}

export default function WizardModal({ onClose }: { onClose: () => void }) {
  const pid = useEditorStore((s) => s.currentProjectId)!;
  const scaffold = useEditorStore((s) => s.scaffold);
  const uploadFile = useEditorStore((s) => s.uploadFile);
  const openFile = useEditorStore((s) => s.openFile);
  const project = useEditorStore((s) => s.projects.find((p) => p.id === s.currentProjectId));

  const [kind, setKind] = useState<Kind>('scene');
  const [name, setName] = useState('');
  const [chapter, setChapter] = useState('');
  const [target, setTarget] = useState('bg');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const submit = async () => {
    if (!name.trim()) {
      setMsg('请填写名称');
      return;
    }
    setBusy(true);
    try {
      const created = await scaffold({ project: pid, kind: kind as Exclude<Kind, 'resource'>, name: name.trim(), chapter: chapter.trim() || undefined });
      setMsg(`已创建：${created.join('、')}`);
      const first = created[0];
      if (first) await openFile(first, first.split('/').pop()!);
    } catch (e) {
      setMsg('创建失败：' + (e as Error).message);
    }
    setBusy(false);
  };

  const onFiles = async (files: ArrayLike<File> | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    try {
      for (const f of Array.from(files)) {
        const b64 = await fileToBase64(f);
        if (target === 'cover') {
          await uploadFile(`theme/${project?.vep.app.theme || 'default'}/cover.png`, b64);
        } else {
          await uploadFile(`resources/${target}/${f.name}`, b64);
        }
      }
      setMsg(`已导入 ${files.length} 个文件`);
    } catch (e) {
      setMsg('导入失败：' + (e as Error).message);
    }
    setBusy(false);
  };

  return (
    <Modal
      open
      title="创作向导"
      onCancel={onClose}
      width={680}
      destroyOnClose
      footer={[
        <Button key="close" onClick={onClose}>
          关闭
        </Button>,
        kind !== 'resource' && (
          <Button key="create" type="primary" loading={busy} disabled={busy} onClick={() => void submit()}>
            {busy ? '处理中…' : '创建'}
          </Button>
        ),
      ].filter(Boolean)}
    >
      <Tabs activeKey={kind} onChange={(k) => { setKind(k as Kind); setMsg(''); }} items={TABS.map((t) => ({ key: t.id, label: t.label }))} />
      <div className="wizard-hint" style={{ marginBottom: 12 }}>{TABS.find((t) => t.id === kind)!.hint}</div>

      {kind !== 'resource' ? (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px' }}>
            <div>
              <div className="settings-label" style={{ marginBottom: 6 }}>名称</div>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder={kind === 'scene' ? '第一章开场' : 'myThing'} />
            </div>
            {kind === 'scene' && (
              <div>
                <div className="settings-label" style={{ marginBottom: 6 }}>章节子目录（可选）</div>
                <Input value={chapter} onChange={(e) => setChapter(e.target.value)} placeholder="chapter1" />
              </div>
            )}
          </div>
          <div className="wizard-preview" style={{ marginTop: 12 }}>
            {kind === 'scene' && <>将生成 <code>scenes/{chapter ? chapter + '/' : ''}{name || '未命名'}.vsc</code></>}
            {kind === 'theme' && <>将生成 <code>theme/{name || '未命名'}/theme.json</code>、<code>style.css</code>、<code>layout.html</code>、<code>effect.lua</code></>}
            {kind === 'plugin' && <>将生成 <code>plugins/{name || '未命名'}/index.js</code> 与 <code>manifest.json</code></>}
            {kind === 'addon' && <>将生成 <code>addons/{name || '未命名'}/manifest.json</code> 与 <code>effect.lua</code></>}
          </div>
        </>
      ) : (
        <>
          <div style={{ marginBottom: 12 }}>
            <div className="settings-label" style={{ marginBottom: 6 }}>导入位置</div>
            <Select value={target} onChange={setTarget} style={{ width: '100%' }} options={RES_TARGETS.map((r) => ({ value: r.id, label: r.label }))} />
          </div>
          <Upload
            accept="image/*,audio/*,video/*"
            multiple
            showUploadList={false}
            beforeUpload={(_f, list) => {
              void onFiles(list);
              return false;
            }}
          >
            <Button>选择文件</Button>
          </Upload>
          <div className="wizard-preview" style={{ marginTop: 12 }}>
            脚本中背景写作 <code>bg/xxx.png</code> → <code>resources/bg/xxx.png</code>；脚本无法直接引用的 UI/封面资源也放 resources 下。
          </div>
        </>
      )}

      {msg && <div className="wizard-msg" style={{ marginTop: 12 }}>{msg}</div>}
    </Modal>
  );
}
