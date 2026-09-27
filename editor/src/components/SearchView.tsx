import { useEffect, useState } from 'react';
import { useEditorStore } from '../store';
import { api, SearchResult } from '../api';
import { IconSearch } from '../icons';

export default function SearchView() {
  const pid = useEditorStore((s) => s.currentProjectId);
  const openFile = useEditorStore((s) => s.openFile);
  const requestReveal = useEditorStore((s) => s.requestReveal);
  const [q, setQ] = useState('');
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!pid || !q.trim()) {
      setResults([]);
      return;
    }
    setLoading(true);
    const t = setTimeout(async () => {
      try {
        const r = await api.search(pid, q.trim());
        setResults(r.results);
      } catch {
        setResults([]);
      } finally {
        setLoading(false);
      }
    }, 250);
    return () => clearTimeout(t);
  }, [pid, q]);

  const goto = (r: SearchResult) => {
    const name = r.file.split('/').pop() || r.file;
    void openFile(r.file, name).then(() => {
      const id = useEditorStore.getState().activeTabId;
      if (id && r.line > 0) requestReveal(id, r.line);
    });
  };

  return (
    <div className="search-view">
      <div className="search-box">
        <IconSearch size={14} />
        <input
          autoFocus
          placeholder="搜索文件内容与文件名…"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>
      <div className="search-meta">
        {q.trim() ? (loading ? '搜索中…' : `${results.length} 个结果`) : '输入关键字开始搜索'}
      </div>
      <div className="search-results">
        {results.map((r, i) => (
          <div key={i} className="search-item" onClick={() => goto(r)}>
            <div className="si-file">
              {r.file}
              {r.line > 0 && <span className="si-line">:{r.line}</span>}
            </div>
            {r.line > 0 && <div className="si-text">{r.text}</div>}
          </div>
        ))}
      </div>
    </div>
  );
}
