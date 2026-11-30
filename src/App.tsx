import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Hammer,
  Moon,
  Play,
  Settings,
  Sparkles,
  Sun,
} from 'lucide-react';
import {
  type CppStandard,
  type EditorSettings,
  type ExecutionStatus,
  type LayoutState,
  type Snippet,
  type TestCase,
  type TestCaseResult,
  DEFAULT_CODE,
  DEFAULT_LAYOUT,
  DEFAULT_SETTINGS,
  DEFAULT_SNIPPETS,
  DEFAULT_STDIN,
  DEFAULT_TEST_CASES,
  STORAGE_KEYS,
  clampBottomHeight,
  clampLeftRatio,
  compareOutputs,
  computeLineDiff,
  generateId,
  parseSnippetsImport,
  parseTestCasesImport,
  parseWorkspaceBackup,
  sanitizeSettings,
} from './core';
import { EditorWorkspace } from './EditorWorkspace';
import { type BottomTab, BottomPanel, IoPanel } from './Panels';

function loadFromStorage<T>(key: string, fallback: T, parser?: (raw: unknown) => T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    if (typeof fallback === 'string') {
      return raw as unknown as T;
    }
    const parsed = JSON.parse(raw);
    return parser ? parser(parsed) : (parsed as T);
  } catch {
    return fallback;
  }
}

export default function App() {
  const [code, setCode] = useState<string>(() =>
    loadFromStorage<string>(STORAGE_KEYS.code, DEFAULT_CODE),
  );
  const [savedCodeSnapshot, setSavedCodeSnapshot] = useState<string>(() =>
    loadFromStorage<string>(STORAGE_KEYS.code, DEFAULT_CODE),
  );
  const [stdin, setStdin] = useState<string>(() =>
    loadFromStorage<string>(STORAGE_KEYS.stdin, DEFAULT_STDIN),
  );
  const [settings, setSettings] = useState<EditorSettings>(() =>
    loadFromStorage<EditorSettings>(STORAGE_KEYS.settings, DEFAULT_SETTINGS, sanitizeSettings),
  );
  const [testCases, setTestCases] = useState<TestCase[]>(() =>
    loadFromStorage<TestCase[]>(STORAGE_KEYS.testCases, DEFAULT_TEST_CASES, parseTestCasesImport),
  );
  const [snippets, setSnippets] = useState<Snippet[]>(() =>
    loadFromStorage<Snippet[]>(STORAGE_KEYS.snippets, DEFAULT_SNIPPETS, parseSnippetsImport),
  );
  const [layout, setLayout] = useState<LayoutState>(() => {
    const loaded = loadFromStorage<LayoutState>(STORAGE_KEYS.layout, DEFAULT_LAYOUT);
    return {
      leftRatio: clampLeftRatio(loaded.leftRatio),
      bottomHeight: clampBottomHeight(loaded.bottomHeight),
      bottomOpen: typeof loaded.bottomOpen === 'boolean' ? loaded.bottomOpen : true,
    };
  });

  // Execution state
  const [execStatus, setExecStatus] = useState<ExecutionStatus>('IDLE');
  const [stdout, setStdout] = useState('');
  const [stderr, setStderr] = useState('');
  const [compileStderr, setCompileStderr] = useState('');
  const [isCompilingOrRunning, setIsCompilingOrRunning] = useState(false);
  const [isFormatting, setIsFormatting] = useState(false);

  // Test results
  const [testResults, setTestResults] = useState<Record<string, TestCaseResult>>({});
  const [isRunningTests, setIsRunningTests] = useState(false);

  // UI state
  const [bottomTab, setBottomTab] = useState<BottomTab>('testcases');
  const [mobileIoTab, setMobileIoTab] = useState<'input' | 'output'>('input');
  const [headerCopied, setHeaderCopied] = useState(false);
  const [toast, setToast] = useState<{ message: string; tone: 'info' | 'error' } | null>(null);

  const mainSplitRef = useRef<HTMLDivElement>(null);
  const editorInsertRef = useRef<((snippetBody: string) => void) | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const notify = useCallback((message: string, tone: 'info' | 'error' = 'info') => {
    setToast({ message, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
    }, 2800);
  }, []);

  // Sync Tailwind dark mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  // Auto-save persistence
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.layout, JSON.stringify(layout));
    } catch {
      // Ignore
    }
  }, [layout]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.testCases, JSON.stringify(testCases));
    } catch {
      // Ignore
    }
  }, [testCases]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.snippets, JSON.stringify(snippets));
    } catch {
      // Ignore
    }
  }, [snippets]);

  useEffect(() => {
    if (!settings.autoSave) return;
    const id = window.setTimeout(() => {
      try {
        localStorage.setItem(STORAGE_KEYS.code, code);
        localStorage.setItem(STORAGE_KEYS.stdin, stdin);
        setSavedCodeSnapshot(code);
      } catch {
        // Ignore
      }
    }, 250);
    return () => window.clearTimeout(id);
  }, [code, stdin, settings.autoSave]);

  const handleManualSave = useCallback(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.code, code);
      localStorage.setItem(STORAGE_KEYS.stdin, stdin);
      localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
      localStorage.setItem(STORAGE_KEYS.testCases, JSON.stringify(testCases));
      localStorage.setItem(STORAGE_KEYS.snippets, JSON.stringify(snippets));
      localStorage.setItem(STORAGE_KEYS.layout, JSON.stringify(layout));
      setSavedCodeSnapshot(code);
      notify('ブラウザに保存しました');
    } catch {
      notify('保存に失敗しました', 'error');
    }
  }, [code, stdin, settings, testCases, snippets, layout, notify]);

  const handleCopyText = useCallback(
    async (text: string, label: string): Promise<boolean> => {
      if (!text) {
        notify(`${label}は空です`, 'error');
        return false;
      }
      try {
        if (navigator.clipboard && window.isSecureContext) {
          await navigator.clipboard.writeText(text);
        } else {
          const area = document.createElement('textarea');
          area.value = text;
          area.style.position = 'fixed';
          area.style.opacity = '0';
          document.body.appendChild(area);
          area.focus();
          area.select();
          const ok = document.execCommand('copy');
          document.body.removeChild(area);
          if (!ok) throw new Error('Copy failed');
        }
        notify(`${label}をコピーしました`);
        return true;
      } catch {
        notify('クリップボードへのコピーに失敗しました', 'error');
        return false;
      }
    },
    [notify],
  );

  const handleCompileOnly = useCallback(async () => {
    if (isCompilingOrRunning) return;
    setIsCompilingOrRunning(true);
    setExecStatus('RUNNING');
    setMobileIoTab('output');
    try {
      const res = await fetch('/api/compile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, standard: settings.cppStandard }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'コンパイル要求に失敗しました');
      }
      if (data.success) {
        setExecStatus('OK');
        setStdout('コンパイル成功 (エラーなし)');
        setStderr('');
        setCompileStderr(data.stderr || '');
      } else {
        setExecStatus('CE');
        setStdout('');
        setStderr('');
        setCompileStderr(data.stderr || 'コンパイルエラーが発生しました');
      }
    } catch (err) {
      setExecStatus('CE');
      setCompileStderr(err instanceof Error ? err.message : '通信エラー');
      notify('コンパイルに失敗しました', 'error');
    } finally {
      setIsCompilingOrRunning(false);
    }
  }, [code, settings.cppStandard, isCompilingOrRunning, notify]);

  const handleCompileAndRun = useCallback(async () => {
    if (isCompilingOrRunning) return;
    setIsCompilingOrRunning(true);
    setExecStatus('RUNNING');
    setMobileIoTab('output');
    try {
      const res = await fetch('/api/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          standard: settings.cppStandard,
          stdin,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || '実行要求に失敗しました');
      }
      setExecStatus(data.status || 'OK');
      setStdout(data.stdout ?? '');
      setStderr(data.status === 'CE' ? '' : (data.stderr ?? ''));
      setCompileStderr(data.compileStderr ?? '');
    } catch (err) {
      setExecStatus('RE');
      setStderr(err instanceof Error ? err.message : '通信エラー');
      notify('実行に失敗しました', 'error');
    } finally {
      setIsCompilingOrRunning(false);
    }
  }, [code, stdin, settings.cppStandard, isCompilingOrRunning, notify]);

  const handleFormatCode = useCallback(async () => {
    if (isFormatting) return;
    setIsFormatting(true);
    try {
      const res = await fetch('/api/format', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          style: settings.clangFormatStyle,
          indentWidth: settings.indentWidth,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || 'コード整形に失敗しました');
      }
      if (typeof data.formattedCode === 'string') {
        setCode(data.formattedCode);
        notify(`clang-format (${settings.clangFormatStyle}) で整形しました`);
      }
    } catch (err) {
      notify(err instanceof Error ? err.message : '整形に失敗しました', 'error');
    } finally {
      setIsFormatting(false);
    }
  }, [code, settings.clangFormatStyle, settings.indentWidth, isFormatting, notify]);

  const executeTestCasesBatch = useCallback(
    async (casesToRun: TestCase[]) => {
      if (isRunningTests || casesToRun.length === 0) return;
      setIsRunningTests(true);
      setTestResults((prev) => {
        const next = { ...prev };
        for (const tc of casesToRun) {
          next[tc.id] = {
            id: tc.id,
            status: 'RUNNING',
            actualOutput: '',
            stderr: '',
            diffLines: [],
          };
        }
        return next;
      });

      try {
        const res = await fetch('/api/testcases/run', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code,
            standard: settings.cppStandard,
            cases: casesToRun.map((c) => ({ id: c.id, input: c.input })),
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error || 'テスト実行に失敗しました');
        }

        const tcMap = new Map(casesToRun.map((c) => [c.id, c]));
        setTestResults((prev) => {
          const next = { ...prev };
          for (const item of data.results ?? []) {
            const tc = tcMap.get(item.id);
            if (!tc) continue;
            if (item.status === 'CE' || item.status === 'RE' || item.status === 'TLE') {
              next[item.id] = {
                id: item.id,
                status: item.status,
                actualOutput: item.stdout ?? '',
                stderr: item.stderr ?? '',
                diffLines: [],
              };
            } else {
              const actual = item.stdout ?? '';
              const matched = compareOutputs(actual, tc.expectedOutput, settings.compareMode);
              next[item.id] = {
                id: item.id,
                status: matched ? 'AC' : 'WA',
                actualOutput: actual,
                stderr: item.stderr ?? '',
                diffLines: matched
                  ? []
                  : computeLineDiff(tc.expectedOutput, actual, settings.compareMode),
              };
            }
          }
          return next;
        });

        if (data.compiled === false) {
          setExecStatus('CE');
          setCompileStderr(data.compileStderr ?? '');
          notify('コンパイルエラーのためテストを実行できませんでした', 'error');
        }
      } catch (err) {
        notify(err instanceof Error ? err.message : 'テスト実行に失敗しました', 'error');
      } finally {
        setIsRunningTests(false);
      }
    },
    [code, settings.cppStandard, settings.compareMode, isRunningTests, notify],
  );

  // Global keyboard shortcuts (outside or complementing Monaco)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (e.key === 'Escape') {
        setToast(null);
        return;
      }
      if (mod && e.key === 'Enter') {
        e.preventDefault();
        void handleCompileAndRun();
        return;
      }
      if (mod && !e.shiftKey && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleManualSave();
        return;
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'f') {
        e.preventDefault();
        void handleFormatCode();
        return;
      }
      if (mod && e.shiftKey && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        void handleCopyText(code, 'コード全体');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [code, handleCompileAndRun, handleManualSave, handleFormatCode, handleCopyText]);

  // Split-pane horizontal resize (Editor / IO)
  const startSplitResize = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const container = mainSplitRef.current;
    if (!container) return;

    const updateFromClientX = (clientX: number) => {
      const rect = container.getBoundingClientRect();
      if (rect.width <= 0) return;
      const pct = ((clientX - rect.left) / rect.width) * 100;
      setLayout((prev) => ({ ...prev, leftRatio: clampLeftRatio(pct) }));
    };

    const onMouseMove = (ev: MouseEvent) => updateFromClientX(ev.clientX);
    const onTouchMove = (ev: TouchEvent) => {
      if (ev.touches[0]) updateFromClientX(ev.touches[0].clientX);
    };
    const cleanup = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', cleanup);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', cleanup);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', cleanup);
    window.addEventListener('touchmove', onTouchMove);
    window.addEventListener('touchend', cleanup);
  };

  // Bottom panel vertical resize
  const startBottomResize = (e: React.MouseEvent | React.TouchEvent) => {
    e.preventDefault();
    const startY = 'touches' in e ? e.touches[0].clientY : e.clientY;
    const startHeight = layout.bottomHeight;

    const updateFromClientY = (clientY: number) => {
      const delta = startY - clientY;
      setLayout((prev) => ({
        ...prev,
        bottomHeight: clampBottomHeight(startHeight + delta),
      }));
    };

    const onMouseMove = (ev: MouseEvent) => updateFromClientY(ev.clientY);
    const onTouchMove = (ev: TouchEvent) => {
      if (ev.touches[0]) updateFromClientY(ev.touches[0].clientY);
    };
    const cleanup = () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', cleanup);
      window.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('touchend', cleanup);
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', cleanup);
    window.addEventListener('touchmove', onTouchMove);
    window.addEventListener('touchend', cleanup);
  };

  const handleHeaderCopy = async () => {
    const ok = await handleCopyText(code, 'コード全体');
    if (ok) {
      setHeaderCopied(true);
      setTimeout(() => setHeaderCopied(false), 1600);
    }
  };

  const handleSaveStdinAsTestCase = () => {
    const nextCase: TestCase = {
      id: generateId('tc'),
      name: `Case ${testCases.length + 1}`,
      input: stdin,
      expectedOutput: execStatus === 'OK' ? stdout : '',
    };
    setTestCases((prev) => [...prev, nextCase]);
    setBottomTab('testcases');
    setLayout((prev) => ({ ...prev, bottomOpen: true }));
    notify(`テストケース「${nextCase.name}」を追加しました`);
  };

  const handleExportBackup = () => {
    const backup = {
      version: 1,
      code,
      stdin,
      settings,
      testCases,
      snippets,
      layout,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'cpp-studio-backup.json';
    a.click();
    URL.revokeObjectURL(url);
    notify('ワークスペースをエクスポートしました');
  };

  const handleImportBackup = async (file: File) => {
    try {
      const text = await file.text();
      const restored = parseWorkspaceBackup(JSON.parse(text));
      setCode(restored.code);
      setSavedCodeSnapshot(restored.code);
      setStdin(restored.stdin);
      setSettings(restored.settings);
      setTestCases(restored.testCases);
      setSnippets(restored.snippets);
      setLayout(restored.layout);
      setTestResults({});
      notify('バックアップから復元しました');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'バックアップ復元に失敗しました', 'error');
    }
  };

  const handleResetWorkspace = () => {
    setCode(DEFAULT_CODE);
    setSavedCodeSnapshot(DEFAULT_CODE);
    setStdin(DEFAULT_STDIN);
    setSettings(DEFAULT_SETTINGS);
    setTestCases(DEFAULT_TEST_CASES);
    setSnippets(DEFAULT_SNIPPETS);
    setLayout(DEFAULT_LAYOUT);
    setTestResults({});
    setStdout('');
    setStderr('');
    setCompileStderr('');
    setExecStatus('IDLE');
    localStorage.clear();
    notify('ワークスペースを初期化しました');
  };

  const hasUnsavedChanges = code !== savedCodeSnapshot;

  return (
    <div className="min-h-screen md:h-screen w-full md:overflow-hidden flex flex-col bg-white dark:bg-[#111111] text-[#111111] dark:text-[#F5F5F5] select-none">
      {/* Top Header */}
      <header className="h-12 shrink-0 flex items-center justify-between gap-1.5 sm:gap-2 px-2 sm:px-3 bg-[#F4F4F4] dark:bg-[#1C1C1C] border-b border-neutral-200 dark:border-[#262626]">
        {/* Left: Logo + App Name */}
        <div className="flex items-center gap-2 shrink-0">
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            aria-hidden="true"
            className="shrink-0 text-[#111111] dark:text-[#F5F5F5]"
          >
            <rect x="1" y="1" width="22" height="22" stroke="currentColor" strokeWidth="1.75" />
            <path d="M9 8L5.5 12L9 16" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
            <path d="M15 8L18.5 12L15 16" stroke="currentColor" strokeWidth="1.75" strokeLinecap="square" />
          </svg>
          <span className="text-sm font-bold tracking-tight whitespace-nowrap">
            C++ Studio
          </span>
        </div>

        {/* Center: Standard Selector + Format */}
        <div className="flex items-center gap-1.5 shrink-0">
          <select
            aria-label="C++規格選択"
            value={settings.cppStandard}
            onChange={(e) =>
              setSettings((prev) => ({
                ...prev,
                cppStandard: e.target.value as CppStandard,
              }))
            }
            className="h-8 px-2 text-xs font-mono font-medium bg-white dark:bg-[#111111] border border-neutral-300 dark:border-[#333333] text-[#111111] dark:text-[#F5F5F5] focus:outline-none cursor-pointer"
          >
            <option value="c++17">C++17</option>
            <option value="c++20">C++20</option>
            <option value="c++23">C++23</option>
          </select>

          <button
            type="button"
            onClick={handleFormatCode}
            disabled={isFormatting}
            title="コード整形 (Ctrl+Shift+F)"
            aria-label="コード整形"
            className="hidden sm:flex h-8 px-2.5 items-center gap-1.5 text-xs font-medium border border-neutral-300 dark:border-[#333333] bg-white dark:bg-[#111111] text-[#111111] dark:text-[#F5F5F5] hover:bg-neutral-100 dark:hover:bg-[#262626] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{isFormatting ? '整形中...' : 'コード整形'}</span>
          </button>
        </div>

        {/* Right: Copy, Compile, Compile & Run, Theme, Settings */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={handleHeaderCopy}
            title="コード全体をコピー (Ctrl+Shift+C)"
            aria-label="ヘッダーからコードをコピー"
            className="hidden lg:flex h-8 px-2.5 items-center gap-1.5 text-xs font-medium border border-neutral-300 dark:border-[#333333] bg-white dark:bg-[#111111] text-[#111111] dark:text-[#F5F5F5] hover:bg-neutral-100 dark:hover:bg-[#262626] cursor-pointer whitespace-nowrap"
          >
            {headerCopied ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span>コピー</span>
          </button>

          <button
            type="button"
            onClick={handleCompileOnly}
            disabled={isCompilingOrRunning}
            title="コンパイルのみ実行"
            aria-label="コンパイル"
            className="hidden md:flex h-8 px-2.5 items-center gap-1.5 text-xs font-medium border border-neutral-300 dark:border-[#333333] bg-white dark:bg-[#111111] text-[#111111] dark:text-[#F5F5F5] hover:bg-neutral-100 dark:hover:bg-[#262626] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Hammer className="w-3.5 h-3.5" />
            <span>コンパイル</span>
          </button>

          <button
            type="button"
            onClick={handleCompileAndRun}
            disabled={isCompilingOrRunning}
            title="コンパイル＆実行 (Ctrl+Enter)"
            aria-label="コンパイル＆実行"
            className="h-9 sm:h-8 px-2.5 sm:px-4 flex items-center gap-1.5 text-xs font-bold bg-[#111111] dark:bg-[#F5F5F5] text-[#F5F5F5] dark:text-[#111111] hover:opacity-90 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span className="sm:hidden">{isCompilingOrRunning ? '実行中' : '実行'}</span>
            <span className="hidden sm:inline">{isCompilingOrRunning ? '実行中...' : 'コンパイル＆実行'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setSettings((prev) => ({
                ...prev,
                theme: prev.theme === 'dark' ? 'light' : 'dark',
              }))
            }
            aria-label="テーマ切り替え"
            title="ダーク/ライトテーマ切り替え"
            className="h-8 w-8 flex items-center justify-center border border-neutral-300 dark:border-[#333333] bg-white dark:bg-[#111111] text-[#111111] dark:text-[#F5F5F5] hover:bg-neutral-100 dark:hover:bg-[#262626] cursor-pointer"
          >
            {settings.theme === 'dark' ? (
              <Sun className="w-4 h-4" />
            ) : (
              <Moon className="w-4 h-4" />
            )}
          </button>

          <button
            type="button"
            onClick={() => {
              setBottomTab('settings');
              setLayout((prev) => ({ ...prev, bottomOpen: true }));
            }}
            aria-label="設定を開く"
            title="設定"
            className="h-8 w-8 flex items-center justify-center border border-neutral-300 dark:border-[#333333] bg-white dark:bg-[#111111] text-[#111111] dark:text-[#F5F5F5] hover:bg-neutral-100 dark:hover:bg-[#262626] cursor-pointer"
          >
            <Settings className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Split Area: Left Editor (60%) / Right IO (40%) */}
      <main
        ref={mainSplitRef}
        className="flex-1 min-h-0 flex flex-col md:flex-row md:overflow-hidden select-text"
      >
        {/* Editor Pane */}
        <div
          style={{ ['--left-ratio' as string]: `${layout.leftRatio}%` }}
          className="h-[38vh] min-h-[240px] md:h-full md:w-[var(--left-ratio)] shrink-0 min-w-0 md:min-h-0 border-b md:border-b-0 border-neutral-200 dark:border-[#262626]"
        >
          <EditorWorkspace
            code={code}
            onChangeCode={setCode}
            settings={settings}
            snippets={snippets}
            isFormatting={isFormatting}
            hasUnsavedChanges={hasUnsavedChanges}
            onFormatCode={handleFormatCode}
            onCompileAndRun={handleCompileAndRun}
            onManualSave={handleManualSave}
            onCopyText={handleCopyText}
            editorInsertRef={editorInsertRef}
          />
        </div>

        {/* Desktop Vertical Resizer */}
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="エディタと入出力パネルの幅調整"
          onMouseDown={startSplitResize}
          onTouchStart={startSplitResize}
          className="hidden md:block w-1.5 shrink-0 cursor-col-resize bg-[#EFEFEF] dark:bg-[#1C1C1C] hover:bg-neutral-400/50 dark:hover:bg-neutral-500/50 transition-colors"
        />

        {/* IO Pane */}
        <div className="flex-1 min-w-0 min-h-0">
          <IoPanel
            stdin={stdin}
            onChangeStdin={setStdin}
            stdout={stdout}
            stderr={stderr}
            compileStderr={compileStderr}
            execStatus={execStatus}
            isBusy={isCompilingOrRunning}
            onSaveStdinAsTestCase={handleSaveStdinAsTestCase}
            onCopyText={handleCopyText}
            mobileIoTab={mobileIoTab}
            onChangeMobileIoTab={setMobileIoTab}
          />
        </div>
      </main>

      {/* Bottom Panel */}
      <BottomPanel
        activeTab={bottomTab}
        onChangeTab={setBottomTab}
        isOpen={layout.bottomOpen}
        onToggleOpen={() => setLayout((prev) => ({ ...prev, bottomOpen: !prev.bottomOpen }))}
        height={layout.bottomHeight}
        onStartResize={startBottomResize}
        testCases={testCases}
        testResults={testResults}
        isRunningTests={isRunningTests}
        onAddTestCase={() => {
          const next: TestCase = {
            id: generateId('tc'),
            name: `Case ${testCases.length + 1}`,
            input: '',
            expectedOutput: '',
          };
          setTestCases((prev) => [...prev, next]);
        }}
        onUpdateTestCase={(id, patch) => {
          setTestCases((prev) =>
            prev.map((tc) => (tc.id === id ? { ...tc, ...patch } : tc)),
          );
        }}
        onDeleteTestCase={(id) => {
          setTestCases((prev) => prev.filter((tc) => tc.id !== id));
          setTestResults((prev) => {
            const copy = { ...prev };
            delete copy[id];
            return copy;
          });
        }}
        onReplaceTestCases={(next) => {
          setTestCases(next);
          setTestResults({});
        }}
        onRunSingleTestCase={(tc) => void executeTestCasesBatch([tc])}
        onRunAllTestCases={() => void executeTestCasesBatch(testCases)}
        snippets={snippets}
        onSaveSnippet={(saved) => {
          setSnippets((prev) => {
            const exists = prev.some((s) => s.id === saved.id);
            if (exists) return prev.map((s) => (s.id === saved.id ? saved : s));
            return [...prev, saved];
          });
          notify(`スニペット「${saved.prefix}」を保存しました`);
        }}
        onDuplicateSnippet={(snip) => {
          const copy: Snippet = {
            ...snip,
            id: generateId('snip'),
            name: `${snip.name} (Copy)`,
            prefix: `${snip.prefix}_copy`,
          };
          setSnippets((prev) => [...prev, copy]);
          notify(`スニペット「${snip.prefix}」を複製しました`);
        }}
        onDeleteSnippet={(id) => {
          setSnippets((prev) => prev.filter((s) => s.id !== id));
          notify('スニペットを削除しました');
        }}
        onReplaceSnippets={(next) => setSnippets(next)}
        onInsertSnippet={(body) => {
          editorInsertRef.current?.(body);
          notify('スニペットをエディタに挿入しました');
        }}
        settings={settings}
        onUpdateSettings={(patch) => setSettings((prev) => ({ ...prev, ...patch }))}
        onExportWorkspaceBackup={handleExportBackup}
        onImportWorkspaceBackup={handleImportBackup}
        onResetWorkspace={handleResetWorkspace}
        onCopyText={handleCopyText}
        onNotify={notify}
      />

      {/* Sharp Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 right-4 z-50 px-3.5 py-2 text-xs font-medium border shadow-sm ${
            toast.tone === 'error'
              ? 'bg-red-600 text-white border-red-700'
              : 'bg-[#111111] dark:bg-[#F5F5F5] text-[#F5F5F5] dark:text-[#111111] border-neutral-700 dark:border-neutral-300'
          }`}
        >
          {toast.message}
        </div>
      )}
    </div>
  );
}
