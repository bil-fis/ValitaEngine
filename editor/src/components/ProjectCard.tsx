import { useEffect, useState } from 'react';
import { useEditorStore } from '../store';
import { Project } from '../types';
import { api } from '../api';

function hashHue(s: string): number {
  let h = 0;
  for (const c of s) h = (h * 31 + c.charCodeAt(0)) % 360;
  return h;
}

const MODE_TEXT: Record<string, string> = {
  auto: '自动',
  upload: '自定义封面',
  cover: '主题封面',
  none: '占位',
};

/** 按 .vep 的 thumbnail 策略依次尝试：thumbnail.png → theme/<theme>/cover.png → 渐变占位 */
function useThumbUrl(project: Project): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    (async () => {
      if (project.thumbnailMode === 'none') {
        setUrl(null);
        return;
      }
      const candidates: string[] = [];
      if (project.thumbnailMode === 'upload' || project.thumbnailMode === 'auto') candidates.push('thumbnail.png');
      if (project.thumbnailMode === 'cover' || project.thumbnailMode === 'auto') candidates.push(`theme/${project.vep.app.theme || 'default'}/cover.png`);
      for (const c of candidates) {
        try {
          const u = await api.fileUrl(project.id, c);
          const res = await fetch(u, { method: 'GET' });
          if (res.ok && (res.headers.get('content-type') || '').startsWith('image')) {
            if (alive) setUrl(u);
            return;
          }
        } catch {
          /* 后端未启动或文件不存在 */
        }
      }
      if (alive) setUrl(null);
    })();
    return () => {
      alive = false;
    };
  }, [project.id, project.thumbnailMode, project.vep.app.theme]);
  return url;
}

export default function ProjectCard({ project }: { project: Project }) {
  const openProject = useEditorStore((s) => s.openProject);
  const url = useThumbUrl(project);
  const hue = hashHue(project.name);

  return (
    <div className="card" onClick={() => openProject(project.id)} title={`打开 ${project.title}`}>
      <div className="thumb" style={{ background: `linear-gradient(135deg, hsl(${hue} 60% 45%), hsl(${(hue + 45) % 360} 60% 28%))` }}>
        {url && <img src={url} alt={project.title} className="thumb-img" />}
        <div className="thumb-title">{project.title}</div>
        <span className="thumb-mode">{MODE_TEXT[project.thumbnailMode] ?? project.thumbnailMode}</span>
      </div>
      <div className="card-meta">
        <div className="card-name">{project.name}</div>
        <div className="card-sub">
          {project.author || '未知作者'} · v{project.version || '0.1.0'}
        </div>
      </div>
    </div>
  );
}
