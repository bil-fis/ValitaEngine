import { useEffect, useState } from 'react';
import { Modal, Input, InputNumber, Select, Switch, Button, Tabs, Form, Upload } from 'antd';
import { useEditorStore } from '../store';
import { api } from '../api';
import { VepMeta, ThumbnailMode } from '../types';

interface FormState {
  name: string;
  title: string;
  theme: string;
  letterbox: string;
  width: number;
  height: number;
  author: string;
  version: string;
  thumbnail: ThumbnailMode;
  plugins: string;
  addons: string;
  imagePrefix: string;
  audioPrefix: string;
  videoPrefix: string;
  textSpeed: number;
  autoMode: boolean;
  saveSlot: number;
  logo: string;
}

const DEFAULTS: FormState = {
  name: '',
  title: '',
  theme: 'default',
  letterbox: '#000000',
  width: 1280,
  height: 720,
  author: '',
  version: '0.1.0',
  thumbnail: 'auto',
  plugins: '',
  addons: '',
  imagePrefix: 'resources',
  audioPrefix: 'resources/audio',
  videoPrefix: 'resources/video',
  textSpeed: 30,
  autoMode: true,
  saveSlot: 10,
  logo: '',
};

function toForm(v: VepMeta): FormState {
  return {
    name: v.app?.name || '',
    title: v.app?.title || '',
    theme: v.app?.theme || 'default',
    letterbox: v.app?.letterbox || '#000000',
    width: v.app?.window?.width || 1280,
    height: v.app?.window?.height || 720,
    author: v.author || '',
    version: v.version || '0.1.0',
    thumbnail: v.thumbnail || 'auto',
    plugins: (v.plugins || []).join('\n'),
    addons: (v.addons || []).join('\n'),
    imagePrefix: v.resource?.imagePrefix || 'resources',
    audioPrefix: v.resource?.audioPrefix || 'resources/audio',
    videoPrefix: v.resource?.videoPrefix || 'resources/video',
    textSpeed: Number(v.engine?.textSpeed ?? 30),
    autoMode: Boolean(v.engine?.autoMode ?? true),
    saveSlot: Number(v.engine?.saveSlot ?? 10),
    logo: v.app?.logo || '',
  };
}

function toVep(f: FormState): VepMeta {
  return {
    app: {
      name: f.name,
      title: f.title,
      theme: f.theme,
      letterbox: f.letterbox,
      window: { width: f.width, height: f.height },
      logo: f.logo || undefined,
    },
    author: f.author,
    version: f.version,
    thumbnail: f.thumbnail,
    plugins: f.plugins.split('\n').map((s) => s.trim()).filter(Boolean),
    addons: f.addons.split('\n').map((s) => s.trim()).filter(Boolean),
    resource: { imagePrefix: f.imagePrefix, audioPrefix: f.audioPrefix, videoPrefix: f.videoPrefix },
    engine: { textSpeed: f.textSpeed, autoMode: f.autoMode, saveSlot: f.saveSlot },
  };
}

const lines = (s: string) => s.split('\n').map((x) => x.trim()).filter(Boolean);

export default function VepEditorModal({ onClose }: { onClose: () => void }) {
  const pid = useEditorStore((s) => s.currentProjectId)!;
  const openFile = useEditorStore((s) => s.openFile);
  const updateProjectMeta = useEditorStore((s) => s.updateProjectMeta);
  const refreshTree = useEditorStore((s) => s.refreshTree);
  const uploadFile = useEditorStore((s) => s.uploadFile);
  const project = useEditorStore((s) => s.projects.find((p) => p.id === s.currentProjectId));
  const [f, setF] = useState<FormState>(DEFAULTS);
  const [raw, setRaw] = useState(false);
  const [rawText, setRawText] = useState('');
  const [msg, setMsg] = useState('');

  useEffect(() => {
    void api
      .file(pid, '.vep')
      .then((txt) => {
        const v = JSON.parse(txt) as VepMeta;
        setF(toForm(v));
        setRawText(txt);
      })
      .catch(() => setMsg('无法读取 .vep（后端未启动或文件缺失）'));
  }, [pid]);

  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF({ ...f, [k]: v });

  const onLogoFile = async (file: File) => {
    try {
      const buf = await file.arrayBuffer();
      const bytes = new Uint8Array(buf);
      let binary = '';
      const chunk = 0x8000;
      for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk) as unknown as number[]);
      const b64 = btoa(binary);
      const rel = 'resources/' + file.name.replace(/[^\w.\-]/g, '_');
      await uploadFile(rel, b64);
      set('logo', rel);
      setMsg('已上传到 ' + rel + '，并设为游戏 Logo');
    } catch (e) {
      setMsg('上传失败：' + (e as Error).message);
    }
    return false;
  };

  const save = async () => {
    try {
      const content = raw ? rawText : JSON.stringify(toVep(f), null, 2);
      await api.save(pid, '.vep', content);
      const v = JSON.parse(content) as VepMeta;
      await updateProjectMeta({
        name: v.app?.name,
        title: v.app?.title,
        author: v.author,
        version: v.version,
        theme: v.app?.theme,
        engine: v.engine,
        thumbnailMode: v.thumbnail,
        logo: v.app?.logo,
      });
      await refreshTree();
      setMsg('已保存 .vep 并刷新引擎配置');
    } catch (e) {
      setMsg('保存失败：' + (e as Error).message);
    }
  };

  return (
    <Modal
      open
      title={`工程文件 .vep${project ? ` · ${project.name}` : ''}`}
      onCancel={onClose}
      width={720}
      destroyOnClose
      footer={
        <div style={{ display: 'flex', justifyContent: 'space-between', width: '100%' }}>
          <Button onClick={() => void openFile('.vep', project ? project.name + '.vep' : '.vep')}>在编辑器中打开</Button>
          <div style={{ display: 'flex', gap: 10 }}>
            <Button onClick={onClose}>关闭</Button>
            <Button type="primary" onClick={() => void save()}>
              保存
            </Button>
          </div>
        </div>
      }
    >
      <div style={{ display: 'flex', justifyContent: 'flex-end', marginBottom: 12 }}>
        <Button onClick={() => setRaw(!raw)}>{raw ? '表单编辑' : 'JSON 编辑'}</Button>
      </div>

      {raw ? (
        <Input.TextArea className="vep-raw" value={rawText} onChange={(e) => setRawText(e.target.value)} spellCheck={false} autoSize={{ minRows: 16 }} />
      ) : (
        <Form layout="vertical">
          <div className="vep-grid">
            <Form.Item label="工程名"><Input value={f.name} onChange={(e) => set('name', e.target.value)} /></Form.Item>
            <Form.Item label="标题"><Input value={f.title} onChange={(e) => set('title', e.target.value)} /></Form.Item>
            <Form.Item label="作者"><Input value={f.author} onChange={(e) => set('author', e.target.value)} /></Form.Item>
            <Form.Item label="版本"><Input value={f.version} onChange={(e) => set('version', e.target.value)} /></Form.Item>
            <Form.Item label="主题"><Input value={f.theme} onChange={(e) => set('theme', e.target.value)} /></Form.Item>
            <Form.Item label="letterbox"><Input value={f.letterbox} onChange={(e) => set('letterbox', e.target.value)} /></Form.Item>
            <Form.Item label="窗口宽"><InputNumber value={f.width} onChange={(v) => set('width', typeof v === 'number' ? v : 0)} style={{ width: '100%' }} /></Form.Item>
            <Form.Item label="窗口高"><InputNumber value={f.height} onChange={(v) => set('height', typeof v === 'number' ? v : 0)} style={{ width: '100%' }} /></Form.Item>
            <Form.Item label="缩略图策略">
              <Select
                value={f.thumbnail}
                onChange={(v) => set('thumbnail', v as ThumbnailMode)}
                options={[
                  { value: 'auto', label: 'auto（自动截图/封面）' },
                  { value: 'upload', label: 'upload（自定义封面）' },
                  { value: 'cover', label: 'cover（主题封面）' },
                  { value: 'none', label: 'none（占位）' },
                ]}
              />
            </Form.Item>
            <Form.Item label="游戏 Logo（相对工程根路径，如 resources/logo.png；留空则用引擎内置 logo）" className="span2">
              <Input
                value={f.logo}
                placeholder="resources/logo.png"
                onChange={(e) => set('logo', e.target.value)}
                addonAfter={
                  <Upload beforeUpload={onLogoFile} showUploadList={false} accept="image/*">
                    <span style={{ cursor: 'pointer' }}>上传</span>
                  </Upload>
                }
              />
            </Form.Item>
            <Form.Item label="文字速度"><InputNumber value={f.textSpeed} onChange={(v) => set('textSpeed', typeof v === 'number' ? v : 0)} style={{ width: '100%' }} /></Form.Item>
            <Form.Item label="存档位"><InputNumber value={f.saveSlot} onChange={(v) => set('saveSlot', typeof v === 'number' ? v : 0)} style={{ width: '100%' }} /></Form.Item>
            <Form.Item label="自动模式"><Switch checked={f.autoMode} onChange={(v) => set('autoMode', v)} /></Form.Item>
            <Form.Item className="span2" label="资源 imagePrefix"><Input value={f.imagePrefix} onChange={(e) => set('imagePrefix', e.target.value)} /></Form.Item>
            <Form.Item className="span2" label="资源 audioPrefix"><Input value={f.audioPrefix} onChange={(e) => set('audioPrefix', e.target.value)} /></Form.Item>
            <Form.Item className="span2" label="资源 videoPrefix"><Input value={f.videoPrefix} onChange={(e) => set('videoPrefix', e.target.value)} /></Form.Item>
          </div>
          <Form.Item label="启用插件（每行一个，对应 plugins/<name>）">
            <Input.TextArea value={f.plugins} onChange={(e) => set('plugins', e.target.value)} rows={3} />
          </Form.Item>
          <Form.Item label="启用 addon（每行一个，对应 addons/<name>）">
            <Input.TextArea value={f.addons} onChange={(e) => set('addons', e.target.value)} rows={3} />
          </Form.Item>
          <div className="wizard-preview">当前启用：{lines(f.plugins).length} 个插件 · {lines(f.addons).length} 个 addon</div>
        </Form>
      )}

      {msg && <div className="wizard-msg" style={{ marginTop: 12 }}>{msg}</div>}
    </Modal>
  );
}
