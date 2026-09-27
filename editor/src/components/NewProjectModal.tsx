import { useState, useEffect } from 'react';
import {
  api,
  type EngineVersion,
} from '../api';
import {
  Modal,
  Steps,
  Card,
  Form,
  Input,
  Select,
  Button,
  Descriptions,
  ConfigProvider,
  theme as antdTheme,
} from 'antd';
import { useEditorStore } from '../store';
import FolderPickerModal from './FolderPickerModal';

const THEMES = [
  { value: 'default', label: '默认' },
  { value: 'dark', label: '暗色' },
  { value: 'light', label: '亮色' },
  { value: 'sakura', label: '樱粉' },
];

type Template = 'blank' | 'sample';

export default function NewProjectModal({ onClose }: { onClose: () => void }) {
  const createProjectAt = useEditorStore((s) => s.createProjectAt);
  const [step, setStep] = useState(0);
  const [template, setTemplate] = useState<Template>('sample');
  const [f, setF] = useState({ name: '', title: '', author: '', version: '0.1.0', theme: 'default' });
  const [location, setLocation] = useState('');
  const [picking, setPicking] = useState(false);
  const [err, setErr] = useState('');
  const [engineVersion, setEngineVersion] = useState('builtin');
  const [versions, setVersions] = useState<EngineVersion[]>([]);
  const [builtin, setBuiltin] = useState<EngineVersion | null>(null);
  const [evLoading, setEvLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    setEvLoading(true);
    api
      .engineVersions()
      .then((d) => {
        if (alive) {
          setBuiltin(d.builtin);
          setVersions(d.versions);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setEvLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  const isDark = typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme') !== 'light';
  const primary = isDark ? '#0078d4' : '#0066bf';
  const primarySoft = isDark ? 'rgba(0,120,212,0.35)' : 'rgba(0,102,191,0.35)';
  const divider = isDark ? '#2b2b2b' : '#e5e5e5';

  const canNext = step === 0 ? true : !!f.name && !!f.title && !!location;
  const next = () => setStep((s) => Math.min(2, s + 1));
  const back = () => setStep((s) => Math.max(0, s - 1));

  const create = async () => {
    setErr('');
    try {
      await createProjectAt({ ...f, dir: location, blank: template === 'blank', engineVersion });
      onClose();
    } catch (e) {
      setErr((e as Error).message || '创建失败');
    }
  };

  const steps = [
    {
      title: '模板',
      content: (
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 320 }}>
          <h3 style={{ margin: '0 0 16px' }}>选择项目模板</h3>
          <div style={{ display: 'flex', gap: 16, flex: 1, alignItems: 'stretch' }}>
            {[
              { id: 'sample', ico: '📝', title: '示例对话工程', desc: '含一段可运行的示例剧本与背景音乐，打开即可预览。' },
              { id: 'blank', ico: '✦', title: '空白工程', desc: '仅生成最小骨架，从零开始创作。' },
            ].map((c) => {
              const sel = template === c.id;
              return (
                <Card
                  key={c.id}
                  hoverable
                  onClick={() => setTemplate(c.id as Template)}
                  style={{
                    flex: 1,
                    cursor: 'pointer',
                    borderColor: sel ? primary : undefined,
                    boxShadow: sel ? `0 0 0 2px ${primarySoft}` : undefined,
                  }}
                >
                  <div style={{ fontSize: 32, lineHeight: 1, width: 44, height: 44, display: 'flex', alignItems: 'center', marginBottom: 12 }}>
                    {c.ico}
                  </div>
                  <div style={{ fontSize: 17, fontWeight: 600, marginBottom: 10 }}>{c.title}</div>
                  <div style={{ fontSize: 13, color: 'var(--fg-dim)', lineHeight: 1.6 }}>{c.desc}</div>
                </Card>
              );
            })}
          </div>
        </div>
      ),
    },
    {
      title: '名称与位置',
      content: (
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 320 }}>
          <h3 style={{ margin: '0 0 16px' }}>项目名称与位置</h3>
          <Form layout="vertical">
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px 16px', alignItems: 'start' }}>
              <Form.Item label="工程名" required style={{ marginBottom: 0 }}>
                <Input value={f.name} placeholder="my-novel" onChange={(e) => setF({ ...f, name: e.target.value })} />
              </Form.Item>
              <Form.Item label="标题" required style={{ marginBottom: 0 }}>
                <Input value={f.title} placeholder="我的视觉小说" onChange={(e) => setF({ ...f, title: e.target.value })} />
              </Form.Item>
              <Form.Item label="作者" style={{ marginBottom: 0 }}>
                <Input value={f.author} onChange={(e) => setF({ ...f, author: e.target.value })} />
              </Form.Item>
              <Form.Item label="版本" style={{ marginBottom: 0 }}>
                <Input value={f.version} onChange={(e) => setF({ ...f, version: e.target.value })} />
              </Form.Item>
              <Form.Item label="主题" style={{ marginBottom: 0, gridColumn: '1 / -1' }}>
                <Select
                  value={f.theme}
                  onChange={(v) => setF({ ...f, theme: v })}
                  options={THEMES.map((t) => ({ value: t.value, label: t.label }))}
                />
              </Form.Item>
              <Form.Item label="引擎版本" style={{ marginBottom: 0, gridColumn: '1 / -1' }}>
                <Select
                  value={engineVersion}
                  loading={evLoading}
                  showSearch
                  optionFilterProp="label"
                  onChange={(v) => setEngineVersion(v)}
                  options={[
                    { value: builtin?.ref ?? 'builtin', label: builtin?.label ?? '内置（当前）' },
                    ...versions.map((v) => ({
                      value: v.ref,
                      label: v.kind === 'tag' ? `🏷 ${v.label}` : `${v.label}  ${v.message ? v.message.slice(0, 40) : ''}`.trim(),
                    })),
                  ]}
                />
              </Form.Item>
              <Form.Item label="位置" style={{ marginBottom: 0, gridColumn: '1 / -1' }}>
                <Input.Search
                  readOnly
                  value={location}
                  placeholder="点击右侧按钮选择本机文件夹"
                  enterButton="浏览…"
                  onSearch={() => setPicking(true)}
                />
              </Form.Item>
            </div>
          </Form>
          <div style={{ fontSize: 12, color: 'var(--fg-dim)', marginTop: 4, lineHeight: 1.5 }}>
            工程将创建在所选文件夹内（不再使用内置 workspace），可位于任意磁盘。
          </div>
        </div>
      ),
    },
    {
      title: '确认',
      content: (
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 320 }}>
          <h3 style={{ margin: '0 0 16px' }}>确认创建</h3>
          <Descriptions column={1} bordered size="small">
            <Descriptions.Item label="模板">{template === 'sample' ? '示例对话工程' : '空白工程'}</Descriptions.Item>
            <Descriptions.Item label="工程名">{f.name}</Descriptions.Item>
            <Descriptions.Item label="标题">{f.title}</Descriptions.Item>
            <Descriptions.Item label="作者">{f.author || '—'}</Descriptions.Item>
            <Descriptions.Item label="版本">{f.version}</Descriptions.Item>
            <Descriptions.Item label="主题">{THEMES.find((t) => t.value === f.theme)?.label}</Descriptions.Item>
            <Descriptions.Item label="引擎版本">
              {engineVersion === 'builtin' ? builtin?.label ?? '内置（当前）' : engineVersion}
            </Descriptions.Item>
            <Descriptions.Item label="位置">{location}</Descriptions.Item>
          </Descriptions>
          {err && <div style={{ color: '#ff4d4f', fontSize: 12, marginTop: 10 }}>{err}</div>}
        </div>
      ),
    },
  ];

  return (
    <ConfigProvider
      theme={{
        algorithm: isDark ? antdTheme.darkAlgorithm : antdTheme.defaultAlgorithm,
        token: {
          colorPrimary: primary,
          colorBgContainer: isDark ? '#252526' : '#ffffff',
          colorBgElevated: isDark ? '#252526' : '#ffffff',
          colorBorder: isDark ? '#3c3c3c' : '#cecece',
        },
      }}
    >
      <Modal
        open
        title={null}
        footer={null}
        onCancel={onClose}
        width={720}
        destroyOnClose
        styles={{ body: { padding: 0 } }}
      >
        <Steps
          current={step}
          items={steps.map((s) => ({ title: s.title }))}
          style={{ padding: '16px 22px', borderBottom: `1px solid ${divider}` }}
        />
        <div style={{ display: 'flex', flexDirection: 'column', padding: '8px 22px 4px' }}>{steps[step].content}</div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'flex-end',
            gap: 10,
            padding: '14px 22px',
            borderTop: `1px solid ${divider}`,
          }}
        >
          {step > 0 && <Button onClick={back}>上一步</Button>}
          {step === 0 && <Button onClick={onClose}>取消</Button>}
          {step < 2 && (
            <Button type="primary" disabled={step === 1 && !canNext} onClick={next}>
              下一步
            </Button>
          )}
          {step === 2 && (
            <Button type="primary" disabled={!canNext} onClick={() => void create()}>
              创建
            </Button>
          )}
        </div>
      </Modal>
      {picking && (
        <FolderPickerModal
          initial={location}
          onPick={(p) => {
            setLocation(p);
            setPicking(false);
          }}
          onClose={() => setPicking(false)}
        />
      )}
    </ConfigProvider>
  );
}
