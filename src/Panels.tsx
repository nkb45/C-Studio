import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Edit3,
  FilePlus2,
  Play,
  Plus,
  RotateCcw,
  Save,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  type ClangFormatStyle,
  type CompareMode,
  type CppStandard,
  type EditorSettings,
  type ExecutionStatus,
  type FontFamilyOption,
  type IndentWidth,
  type Snippet,
  type TestCase,
  type TestCaseResult,
  generateId,
  parseSnippetsImport,
  parseTestCasesImport,
  stripSnippetPlaceholders,
} from './core';

function CopyButton({
  text,
  label,
  ariaLabel,
  onCopyText,
  compact = false,
}: {
  text: string;
  label: string;
  ariaLabel: string;
  onCopyText: (text: string, label: string) => Promise<boolean>;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);

  const handleClick = async () => {
    const ok = await onCopyText(text, label);
    if (ok) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    }
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      aria-label={ariaLabel}
      title={ariaLabel}
      className="h-7 px-2 flex items-center gap-1 text-[11px] font-medium text-[#555555] dark:text-[#AAAAAA] hover:text-[#111111] dark:hover:text-[#F5F5F5] hover:bg-neutral-200 dark:hover:bg-[#2A2A2A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
    >
      {copied ? (
        <Check className="w-3.5 h-3.5 text-emerald-500" />
      ) : (
        <Copy className="w-3.5 h-3.5" />
      )}
      {!compact && <span>{copied ? 'コピー済' : 'コピー'}</span>}
    </button>
  );
}

export interface IoPanelProps {
  stdin: string;
  onChangeStdin: (next: string) => void;
  stdout: string;
  stderr: string;
  compileStderr: string;
  execStatus: ExecutionStatus;
  isBusy: boolean;
  onSaveStdinAsTestCase: () => void;
  onCopyText: (text: string, label: string) => Promise<boolean>;
  mobileIoTab: 'input' | 'output';
  onChangeMobileIoTab: (tab: 'input' | 'output') => void;
}

export function IoPanel({
  stdin,
  onChangeStdin,
  stdout,
  stderr,
  compileStderr,
  execStatus,
  isBusy,
  onSaveStdinAsTestCase,
  onCopyText,
  mobileIoTab,
  onChangeMobileIoTab,
}: IoPanelProps) {
  const statusDisplay = useMemo(() => {
    switch (execStatus) {
      case 'RUNNING':
        return { label: '実行中...', cls: 'text-[#111111] dark:text-[#F5F5F5]' };
      case 'OK':
        return { label: 'OK (終了コード 0)', cls: 'text-emerald-600 dark:text-emerald-400' };
      case 'CE':
        return { label: 'CE (コンパイルエラー)', cls: 'text-red-600 dark:text-red-400' };
      case 'RE':
        return { label: 'RE (実行時エラー)', cls: 'text-red-600 dark:text-red-400' };
      case 'TLE':
        return { label: 'TLE (実行時間制限超過)', cls: 'text-amber-600 dark:text-amber-400' };
      default:
        return { label: '待機中', cls: 'text-[#777777]' };
    }
  }, [execStatus]);

  const combinedOutputForCopy = useMemo(() => {
    if (execStatus === 'CE') return compileStderr;
    if (stderr && stdout) return `${stdout}\n--- stderr ---\n${stderr}`;
    return stdout || stderr || compileStderr;
  }, [execStatus, stdout, stderr, compileStderr]);

  return (
    <section
      aria-label="標準入出力"
      className="flex flex-col h-full w-full min-w-0 bg-[#F9F9F9] dark:bg-[#141414]"
    >
      {/* Mobile-only Input/Output Switcher */}
      <div className="flex md:hidden border-b border-neutral-200 dark:border-[#262626] bg-[#F2F2F2] dark:bg-[#1C1C1C]">
        <button
          type="button"
          onClick={() => onChangeMobileIoTab('input')}
          className={`flex-1 h-10 text-xs font-semibold tracking-wider uppercase border-r border-neutral-200 dark:border-[#262626] cursor-pointer ${
            mobileIoTab === 'input'
              ? 'bg-white dark:bg-[#111111] text-[#111111] dark:text-[#F5F5F5]'
              : 'text-[#777777]'
          }`}
        >
          INPUT
        </button>
        <button
          type="button"
          onClick={() => onChangeMobileIoTab('output')}
          className={`flex-1 h-10 text-xs font-semibold tracking-wider uppercase cursor-pointer ${
            mobileIoTab === 'output'
              ? 'bg-white dark:bg-[#111111] text-[#111111] dark:text-[#F5F5F5]'
              : 'text-[#777777]'
          }`}
        >
          OUTPUT {execStatus !== 'IDLE' ? `(${execStatus})` : ''}
        </button>
      </div>

      {/* INPUT Area */}
      <div
        className={`flex-col min-h-0 flex-1 border-b border-neutral-200 dark:border-[#262626] ${
          mobileIoTab === 'input' ? 'flex' : 'hidden md:flex'
        }`}
      >
        <div className="h-9 shrink-0 flex items-center justify-between px-3 bg-[#F4F4F4] dark:bg-[#1C1C1C] border-b border-neutral-200 dark:border-[#262626]">
          <span className="text-[11px] font-semibold tracking-wider uppercase text-[#444444] dark:text-[#CCCCCC]">
            INPUT
          </span>
          <div className="flex items-center gap-1">
            <CopyButton
              text={stdin}
              label="標準入力"
              ariaLabel="入力内容をコピー"
              onCopyText={onCopyText}
            />
            <button
              type="button"
              onClick={onSaveStdinAsTestCase}
              title="現在の入力を新しいテストケースとして保存"
              aria-label="入力をテストケースに保存"
              className="h-7 px-2 flex items-center gap-1 text-[11px] font-medium text-[#555555] dark:text-[#AAAAAA] hover:text-[#111111] dark:hover:text-[#F5F5F5] hover:bg-neutral-200 dark:hover:bg-[#2A2A2A] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">保存</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeStdin('')}
              title="入力内容を削除"
              aria-label="入力内容を削除"
              className="h-7 px-2 flex items-center gap-1 text-[11px] font-medium text-[#555555] dark:text-[#AAAAAA] hover:text-red-600 dark:hover:text-red-400 hover:bg-neutral-200 dark:hover:bg-[#2A2A2A] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">削除</span>
            </button>
          </div>
        </div>

        <textarea
          aria-label="標準入力 (stdin)"
          value={stdin}
          onChange={(e) => onChangeStdin(e.target.value)}
          placeholder="ここに標準入力を入力..."
          spellCheck={false}
          className="flex-1 w-full min-h-0 p-3 resize-none overflow-auto bg-white dark:bg-[#111111] text-[#111111] dark:text-[#F5F5F5] font-mono text-[13px] leading-relaxed focus:outline-none placeholder:text-[#777777]"
        />
      </div>

      {/* OUTPUT Area */}
      <div
        className={`flex-col min-h-0 flex-[1.2] ${
          mobileIoTab === 'output' ? 'flex' : 'hidden md:flex'
        }`}
      >
        <div className="h-9 shrink-0 flex items-center justify-between px-3 bg-[#F4F4F4] dark:bg-[#1C1C1C] border-b border-neutral-200 dark:border-[#262626]">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-[11px] font-semibold tracking-wider uppercase text-[#444444] dark:text-[#CCCCCC]">
              OUTPUT
            </span>
            <span className={`text-[11px] font-mono font-semibold truncate ${statusDisplay.cls}`}>
              {statusDisplay.label}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <CopyButton
              text={combinedOutputForCopy}
              label="実行結果"
              ariaLabel="出力結果をコピー"
              onCopyText={onCopyText}
            />
          </div>
        </div>

        <div
          aria-label="標準出力・エラー出力"
          className="flex-1 min-h-0 overflow-auto p-3 bg-white dark:bg-[#111111] font-mono text-[13px] leading-relaxed text-[#111111] dark:text-[#F5F5F5]"
        >
          {isBusy ? (
            <div className="text-xs text-[#777777]">コンパイル・実行を処理しています...</div>
          ) : (
            <div className="space-y-3">
              {compileStderr && (
                <div className="border border-red-300 dark:border-red-900/70 bg-red-50/70 dark:bg-red-950/20">
                  <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-red-200 dark:border-red-900/50 text-[11px] font-semibold text-red-700 dark:text-red-400">
                    <span>
                      {execStatus === 'CE' ? 'コンパイルエラー' : 'コンパイラ警告 / メッセージ'}
                    </span>
                    <CopyButton
                      text={compileStderr}
                      label="コンパイルエラー"
                      ariaLabel="コンパイルエラーをコピー"
                      onCopyText={onCopyText}
                    />
                  </div>
                  <pre className="p-2.5 text-xs whitespace-pre-wrap break-words text-red-800 dark:text-red-300 overflow-x-auto">
                    {compileStderr}
                  </pre>
                </div>
              )}

              {execStatus !== 'CE' && (
                <div>
                  {stdout ? (
                    <pre className="whitespace-pre-wrap break-words text-[#111111] dark:text-[#F5F5F5]">
                      {stdout}
                    </pre>
                  ) : (
                    <div className="text-xs text-[#777777]">
                      {execStatus === 'IDLE'
                        ? '実行結果がここに表示されます。'
                        : '(標準出力なし)'}
                    </div>
                  )}
                </div>
              )}

              {stderr && (
                <div className="border border-amber-300 dark:border-amber-900/70 bg-amber-50/60 dark:bg-amber-950/20">
                  <div className="px-2.5 py-1 border-b border-amber-200 dark:border-amber-900/50 text-[11px] font-semibold text-amber-800 dark:text-amber-300">
                    標準エラー出力 (stderr)
                  </div>
                  <pre className="p-2.5 text-xs whitespace-pre-wrap break-words text-amber-900 dark:text-amber-200">
                    {stderr}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

export type BottomTab = 'testcases' | 'snippets' | 'settings';

export interface BottomPanelProps {
  activeTab: BottomTab;
  onChangeTab: (tab: BottomTab) => void;
  isOpen: boolean;
  onToggleOpen: () => void;
  height: number;
  onStartResize: (e: React.MouseEvent | React.TouchEvent) => void;

  // Test cases
  testCases: TestCase[];
  testResults: Record<string, TestCaseResult>;
  isRunningTests: boolean;
  onAddTestCase: () => void;
  onUpdateTestCase: (id: string, patch: Partial<TestCase>) => void;
  onDeleteTestCase: (id: string) => void;
  onReplaceTestCases: (next: TestCase[]) => void;
  onRunSingleTestCase: (tc: TestCase) => void;
  onRunAllTestCases: () => void;

  // Snippets
  snippets: Snippet[];
  onSaveSnippet: (snippet: Snippet) => void;
  onDuplicateSnippet: (snippet: Snippet) => void;
  onDeleteSnippet: (id: string) => void;
  onReplaceSnippets: (next: Snippet[]) => void;
  onInsertSnippet: (body: string) => void;

  // Settings & backup
  settings: EditorSettings;
  onUpdateSettings: (patch: Partial<EditorSettings>) => void;
  onExportWorkspaceBackup: () => void;
  onImportWorkspaceBackup: (file: File) => void;
  onResetWorkspace: () => void;

  // Shared helpers
  onCopyText: (text: string, label: string) => Promise<boolean>;
  onNotify: (msg: string, tone?: 'info' | 'error') => void;
}

export function BottomPanel(props: BottomPanelProps) {
  const {
    activeTab,
    onChangeTab,
    isOpen,
    onToggleOpen,
    height,
    onStartResize,
    testCases,
    testResults,
    isRunningTests,
    onAddTestCase,
    onUpdateTestCase,
    onDeleteTestCase,
    onReplaceTestCases,
    onRunSingleTestCase,
    onRunAllTestCases,
    snippets,
    onSaveSnippet,
    onDuplicateSnippet,
    onDeleteSnippet,
    onReplaceSnippets,
    onInsertSnippet,
    settings,
    onUpdateSettings,
    onExportWorkspaceBackup,
    onImportWorkspaceBackup,
    onResetWorkspace,
    onCopyText,
    onNotify,
  } = props;

  const [selectedTcId, setSelectedTcId] = useState<string>(testCases[0]?.id ?? '');
  const activeTc = useMemo(
    () => testCases.find((t) => t.id === selectedTcId) ?? testCases[0] ?? null,
    [testCases, selectedTcId],
  );
  const activeResult = activeTc ? testResults[activeTc.id] : undefined;

  const tcImportInputRef = useRef<HTMLInputElement>(null);
  const snipImportInputRef = useRef<HTMLInputElement>(null);
  const backupImportInputRef = useRef<HTMLInputElement>(null);

  // Snippet UI state
  const [snipSearch, setSnipSearch] = useState('');
  const [snipCategory, setSnipCategory] = useState('ALL');
  const [editingSnippet, setEditingSnippet] = useState<Snippet | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const snippetCategories = useMemo(() => {
    const cats = new Set(snippets.map((s) => s.category));
    return ['ALL', ...Array.from(cats)];
  }, [snippets]);

  const filteredSnippets = useMemo(() => {
    const q = snipSearch.trim().toLowerCase();
    return snippets.filter((s) => {
      if (snipCategory !== 'ALL' && s.category !== snipCategory) return false;
      if (!q) return true;
      return (
        s.name.toLowerCase().includes(q) ||
        s.prefix.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.category.toLowerCase().includes(q)
      );
    });
  }, [snippets, snipSearch, snipCategory]);

  const testSummary = useMemo(() => {
    let ac = 0;
    let total = testCases.length;
    let executed = 0;
    for (const tc of testCases) {
      const r = testResults[tc.id];
      if (r && r.status !== 'IDLE' && r.status !== 'RUNNING') {
        executed++;
        if (r.status === 'AC') ac++;
      }
    }
    return { ac, executed, total };
  }, [testCases, testResults]);

  const downloadJson = (filename: string, data: unknown) => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportTestCasesFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseTestCasesImport(JSON.parse(text));
      onReplaceTestCases(parsed);
      if (parsed[0]) setSelectedTcId(parsed[0].id);
      onNotify(`${parsed.length}件のテストケースをインポートしました`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'テストケースJSONの読み込みに失敗しました', 'error');
    }
  };

  const handleImportSnippetsFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseSnippetsImport(JSON.parse(text));
      onReplaceSnippets(parsed);
      onNotify(`${parsed.length}件のスニペットをインポートしました`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'スニペットJSONの読み込みに失敗しました', 'error');
    }
  };

  const statusBadgeClass = (status?: TestCaseResult['status']) => {
    switch (status) {
      case 'AC':
        return 'bg-emerald-600 text-white';
      case 'WA':
        return 'bg-amber-600 text-white';
      case 'CE':
      case 'RE':
      case 'TLE':
        return 'bg-red-600 text-white';
      case 'RUNNING':
        return 'bg-neutral-500 text-white';
      default:
        return 'bg-neutral-200 dark:bg-[#2A2A2A] text-[#555555] dark:text-[#AAAAAA]';
    }
  };

  return (
    <section
      aria-label="下部パネル"
      style={isOpen ? { height: `${height}px` } : undefined}
      className="shrink-0 flex flex-col border-t border-neutral-200 dark:border-[#262626] bg-[#F5F5F5] dark:bg-[#1C1C1C]"
    >
      {/* Drag Resize Handle */}
      {isOpen && (
        <div
          role="separator"
          aria-orientation="horizontal"
          aria-label="下部パネルの高さ調整"
          onMouseDown={onStartResize}
          onTouchStart={onStartResize}
          className="h-1.5 w-full cursor-row-resize bg-transparent hover:bg-neutral-400/40 dark:hover:bg-neutral-500/40 transition-colors"
        />
      )}

      {/* Bottom Tab Header */}
      <div className="h-10 shrink-0 flex items-center justify-between px-2 border-b border-neutral-200 dark:border-[#262626] bg-[#EFEFEF] dark:bg-[#181818] overflow-x-auto">
        <div className="flex items-center h-full gap-0" role="tablist" aria-label="ツールパネルタブ">
          {(
            [
              { id: 'testcases', label: `TEST CASES (${testCases.length})` },
              { id: 'snippets', label: `SNIPPETS (${snippets.length})` },
              { id: 'settings', label: 'SETTINGS' },
            ] as const
          ).map((tab) => {
            const active = isOpen && activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  onChangeTab(tab.id);
                  if (!isOpen) onToggleOpen();
                }}
                className={`h-full px-3.5 text-[11px] font-semibold tracking-wider uppercase border-r border-neutral-200 dark:border-[#262626] transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-white dark:bg-[#111111] text-[#111111] dark:text-[#F5F5F5] border-t-2 border-t-[#111111] dark:border-t-[#F5F5F5]'
                    : 'text-[#666666] dark:text-[#888888] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 pl-2 shrink-0">
          {testSummary.executed > 0 && (
            <span className="hidden sm:inline text-[11px] font-mono tabular-nums text-[#555555] dark:text-[#AAAAAA]">
              AC {testSummary.ac}/{testSummary.total}
            </span>
          )}
          <button
            type="button"
            onClick={onToggleOpen}
            aria-label={isOpen ? '下部パネルを折りたたむ' : '下部パネルを開く'}
            className="h-7 px-2 flex items-center gap-1 text-[11px] text-[#555555] dark:text-[#AAAAAA] hover:text-[#111111] dark:hover:text-[#F5F5F5] hover:bg-neutral-200 dark:hover:bg-[#2A2A2A] cursor-pointer"
          >
            {isOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
            <span className="hidden sm:inline">{isOpen ? '閉じる' : '開く'}</span>
          </button>
        </div>
      </div>

      {/* Panel Body */}
      {isOpen && (
        <div className="flex-1 min-h-0 overflow-hidden bg-white dark:bg-[#111111]">
          {/* TEST CASES TAB */}
          {activeTab === 'testcases' && (
            <div className="h-full flex flex-col">
              <div className="min-h-10 py-1.5 sm:py-0 shrink-0 px-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 border-b border-neutral-200 dark:border-[#262626] bg-[#FAFAFA] dark:bg-[#161616]">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      onAddTestCase();
                    }}
                    className="h-8 sm:h-7 px-2.5 flex items-center gap-1 text-xs font-medium border border-neutral-300 dark:border-[#333333] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] hover:bg-neutral-100 dark:hover:bg-[#262626] cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>ケース追加</span>
                  </button>
                  <button
                    type="button"
                    disabled={isRunningTests || testCases.length === 0}
                    onClick={onRunAllTestCases}
                    className="h-8 sm:h-7 px-3 flex items-center gap-1.5 text-xs font-semibold bg-[#111111] dark:bg-[#F5F5F5] text-[#F5F5F5] dark:text-[#111111] hover:opacity-90 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>{isRunningTests ? '全ケース実行中...' : '全テスト実行'}</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    ref={tcImportInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportTestCasesFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => tcImportInputRef.current?.click()}
                    className="h-8 sm:h-7 px-2 flex items-center gap-1 text-[11px] font-medium border border-neutral-300 dark:border-[#333333] text-[#444444] dark:text-[#CCCCCC] hover:bg-neutral-100 dark:hover:bg-[#262626] cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-3 h-3" />
                    <span className="sm:hidden">インポート</span>
                    <span className="hidden sm:inline">JSONインポート</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadJson('cpp-studio-testcases.json', testCases)}
                    className="h-8 sm:h-7 px-2 flex items-center gap-1 text-[11px] font-medium border border-neutral-300 dark:border-[#333333] text-[#444444] dark:text-[#CCCCCC] hover:bg-neutral-100 dark:hover:bg-[#262626] cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3 h-3" />
                    <span className="sm:hidden">エクスポート</span>
                    <span className="hidden sm:inline">JSONエクスポート</span>
                  </button>
                </div>
              </div>

              {testCases.length === 0 ? (
                <div className="flex-1 flex flex-col items-center justify-center gap-3 p-6 text-center">
                  <p className="text-xs text-[#777777]">テストケースがありません。</p>
                  <button
                    type="button"
                    onClick={onAddTestCase}
                    className="h-8 px-3 text-xs font-medium bg-[#111111] dark:bg-[#F5F5F5] text-white dark:text-[#111111] cursor-pointer"
                  >
                    最初のテストケースを作成
                  </button>
                </div>
              ) : (
                <div className="flex-1 min-h-0 flex flex-col md:flex-row">
                  {/* Left: Test Case List */}
                  <div className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-neutral-200 dark:border-[#262626] overflow-y-auto max-h-36 md:max-h-none bg-[#FAFAFA] dark:bg-[#151515]">
                    {testCases.map((tc) => {
                      const r = testResults[tc.id];
                      const selected = activeTc?.id === tc.id;
                      return (
                        <div
                          key={tc.id}
                          className={`flex items-center justify-between gap-2 px-2.5 py-2 border-b border-neutral-200 dark:border-[#222222] ${
                            selected
                              ? 'bg-white dark:bg-[#1E1E1E]'
                              : 'hover:bg-neutral-100 dark:hover:bg-[#191919]'
                          }`}
                        >
                          <button
                            type="button"
                            onClick={() => setSelectedTcId(tc.id)}
                            className="flex-1 min-w-0 flex items-center gap-2 text-left cursor-pointer"
                          >
                            <span
                              className={`px-1.5 py-0.5 text-[10px] font-mono font-bold tabular-nums shrink-0 ${statusBadgeClass(
                                r?.status,
                              )}`}
                            >
                              {r?.status && r.status !== 'IDLE' ? r.status : '—'}
                            </span>
                            <span className="text-xs font-medium truncate text-[#111111] dark:text-[#F5F5F5]">
                              {tc.name}
                            </span>
                          </button>

                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              disabled={isRunningTests}
                              onClick={() => {
                                setSelectedTcId(tc.id);
                                onRunSingleTestCase(tc);
                              }}
                              aria-label={`${tc.name} を実行`}
                              title="このケースを実行"
                              className="p-1 text-[#555555] dark:text-[#AAAAAA] hover:text-[#111111] dark:hover:text-[#F5F5F5] disabled:opacity-40 cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteTestCase(tc.id);
                              }}
                              aria-label={`${tc.name} を削除`}
                              title="削除"
                              className="p-1 text-[#777777] hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Right: Selected Test Case Editor & Diff */}
                  {activeTc && (
                    <div className="flex-1 min-w-0 min-h-0 overflow-y-auto p-3 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2 flex-1 min-w-[180px]">
                          <label className="text-[11px] font-semibold text-[#777777] shrink-0">
                            名前
                          </label>
                          <input
                            type="text"
                            aria-label="テストケース名"
                            value={activeTc.name}
                            onChange={(e) =>
                              onUpdateTestCase(activeTc.id, { name: e.target.value })
                            }
                            className="h-7 px-2 flex-1 max-w-xs text-xs bg-[#FAFAFA] dark:bg-[#1A1A1A] border border-neutral-300 dark:border-[#333333] text-[#111111] dark:text-[#F5F5F5] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5]"
                          />
                        </div>

                        <div className="flex items-center gap-2">
                          {activeResult && activeResult.status !== 'IDLE' && (
                            <span
                              className={`px-2 py-0.5 text-[11px] font-mono font-bold ${statusBadgeClass(
                                activeResult.status,
                              )}`}
                            >
                              {activeResult.status}
                            </span>
                          )}
                          <button
                            type="button"
                            disabled={isRunningTests}
                            onClick={() => onRunSingleTestCase(activeTc)}
                            className="h-7 px-2.5 flex items-center gap-1 text-xs font-medium border border-neutral-300 dark:border-[#333333] bg-white dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] hover:bg-neutral-100 dark:hover:bg-[#262626] disabled:opacity-40 cursor-pointer"
                          >
                            <Play className="w-3 h-3" />
                            <span>個別実行</span>
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        <div className="flex flex-col border border-neutral-200 dark:border-[#262626]">
                          <div className="h-7 px-2 flex items-center justify-between bg-[#F4F4F4] dark:bg-[#1A1A1A] border-b border-neutral-200 dark:border-[#262626]">
                            <span className="text-[11px] font-semibold text-[#555555] dark:text-[#AAAAAA]">
                              入力データ (stdin)
                            </span>
                            <CopyButton
                              text={activeTc.input}
                              label="テストケース入力"
                              ariaLabel="テストケース入力をコピー"
                              onCopyText={onCopyText}
                            />
                          </div>
                          <textarea
                            aria-label="テストケース入力データ"
                            value={activeTc.input}
                            onChange={(e) =>
                              onUpdateTestCase(activeTc.id, { input: e.target.value })
                            }
                            spellCheck={false}
                            rows={4}
                            className="w-full p-2 font-mono text-xs bg-white dark:bg-[#111111] text-[#111111] dark:text-[#F5F5F5] resize-y focus:outline-none"
                          />
                        </div>

                        <div className="flex flex-col border border-neutral-200 dark:border-[#262626]">
                          <div className="h-7 px-2 flex items-center justify-between bg-[#F4F4F4] dark:bg-[#1A1A1A] border-b border-neutral-200 dark:border-[#262626]">
                            <span className="text-[11px] font-semibold text-[#555555] dark:text-[#AAAAAA]">
                              期待出力 (expected)
                            </span>
                            <CopyButton
                              text={activeTc.expectedOutput}
                              label="期待出力"
                              ariaLabel="テストケース期待出力をコピー"
                              onCopyText={onCopyText}
                            />
                          </div>
                          <textarea
                            aria-label="テストケース期待出力"
                            value={activeTc.expectedOutput}
                            onChange={(e) =>
                              onUpdateTestCase(activeTc.id, { expectedOutput: e.target.value })
                            }
                            spellCheck={false}
                            rows={4}
                            className="w-full p-2 font-mono text-xs bg-white dark:bg-[#111111] text-[#111111] dark:text-[#F5F5F5] resize-y focus:outline-none"
                          />
                        </div>
                      </div>

                      {/* Actual Output & Diff Comparison */}
                      {activeResult && activeResult.status !== 'IDLE' && (
                        <div className="border border-neutral-200 dark:border-[#262626]">
                          <div className="h-7 px-2 flex items-center justify-between bg-[#F4F4F4] dark:bg-[#1A1A1A] border-b border-neutral-200 dark:border-[#262626]">
                            <span className="text-[11px] font-semibold text-[#555555] dark:text-[#AAAAAA]">
                              実行結果・差分比較 ({activeResult.status})
                            </span>
                            <CopyButton
                              text={activeResult.actualOutput || activeResult.stderr}
                              label="テスト実行結果"
                              ariaLabel="テスト実行結果をコピー"
                              onCopyText={onCopyText}
                            />
                          </div>

                          {activeResult.status === 'CE' || activeResult.status === 'RE' || activeResult.status === 'TLE' ? (
                            <pre className="p-2.5 font-mono text-xs text-red-600 dark:text-red-400 whitespace-pre-wrap break-words">
                              {activeResult.stderr || activeResult.status}
                            </pre>
                          ) : activeResult.status === 'AC' ? (
                            <pre className="p-2.5 font-mono text-xs text-emerald-700 dark:text-emerald-400 whitespace-pre-wrap break-words">
                              {activeResult.actualOutput || '(空出力)'}
                            </pre>
                          ) : (
                            <div className="p-2 font-mono text-xs space-y-0.5 overflow-x-auto">
                              <div className="text-[11px] text-[#777777] pb-1">
                                - 期待出力 / + 実際の出力
                              </div>
                              {activeResult.diffLines.length === 0 ? (
                                <div className="text-[#777777]">(差分なし)</div>
                              ) : (
                                activeResult.diffLines.map((line, i) => (
                                  <div
                                    key={i}
                                    className={`px-2 py-0.5 whitespace-pre ${
                                      line.type === 'expected'
                                        ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                                        : line.type === 'actual'
                                          ? 'bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300'
                                          : 'text-[#555555] dark:text-[#AAAAAA]'
                                    }`}
                                  >
                                    {line.type === 'expected'
                                      ? `- ${line.text}`
                                      : line.type === 'actual'
                                        ? `+ ${line.text}`
                                        : `  ${line.text}`}
                                  </div>
                                ))
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* SNIPPETS TAB */}
          {activeTab === 'snippets' && (
            <div className="h-full flex flex-col">
              <div className="min-h-10 py-1.5 sm:py-0 shrink-0 px-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 border-b border-neutral-200 dark:border-[#262626] bg-[#FAFAFA] dark:bg-[#161616]">
                <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 min-w-0">
                  <div className="relative flex items-center">
                    <Search className="w-3.5 h-3.5 text-[#777777] absolute left-2 pointer-events-none" />
                    <input
                      type="text"
                      aria-label="スニペット検索"
                      value={snipSearch}
                      onChange={(e) => setSnipSearch(e.target.value)}
                      placeholder="キーワード・名前検索..."
                      className="h-8 sm:h-7 pl-7 pr-2 w-36 sm:w-52 text-xs bg-white dark:bg-[#111111] border border-neutral-300 dark:border-[#333333] text-[#111111] dark:text-[#F5F5F5] focus:outline-none"
                    />
                  </div>

                  <select
                    aria-label="スニペットカテゴリ"
                    value={snipCategory}
                    onChange={(e) => setSnipCategory(e.target.value)}
                    className="h-8 sm:h-7 px-2 text-xs bg-white dark:bg-[#111111] border border-neutral-300 dark:border-[#333333] text-[#111111] dark:text-[#F5F5F5] focus:outline-none"
                  >
                    {snippetCategories.map((c) => (
                      <option key={c} value={c}>
                        {c === 'ALL' ? 'すべて' : c}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() =>
                      setEditingSnippet({
                        id: generateId('snip'),
                        name: '',
                        prefix: '',
                        category: 'Custom',
                        description: '',
                        body: '',
                      })
                    }
                    className="h-8 sm:h-7 px-2.5 flex items-center gap-1 text-xs font-semibold bg-[#111111] dark:bg-[#F5F5F5] text-white dark:text-[#111111] cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>新規作成</span>
                  </button>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <input
                    ref={snipImportInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportSnippetsFile}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => snipImportInputRef.current?.click()}
                    className="h-8 sm:h-7 px-2 flex items-center gap-1 text-[11px] font-medium border border-neutral-300 dark:border-[#333333] text-[#444444] dark:text-[#CCCCCC] hover:bg-neutral-100 dark:hover:bg-[#262626] cursor-pointer whitespace-nowrap"
                  >
                    <Upload className="w-3 h-3" />
                    <span className="sm:hidden">インポート</span>
                    <span className="hidden sm:inline">JSONインポート</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => downloadJson('cpp-studio-snippets.json', snippets)}
                    className="h-8 sm:h-7 px-2 flex items-center gap-1 text-[11px] font-medium border border-neutral-300 dark:border-[#333333] text-[#444444] dark:text-[#CCCCCC] hover:bg-neutral-100 dark:hover:bg-[#262626] cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3 h-3" />
                    <span className="sm:hidden">エクスポート</span>
                    <span className="hidden sm:inline">JSONエクスポート</span>
                  </button>
                </div>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto p-3">
                {editingSnippet ? (
                  <SnippetForm
                    initial={editingSnippet}
                    onCancel={() => setEditingSnippet(null)}
                    onSubmit={(saved) => {
                      onSaveSnippet(saved);
                      setEditingSnippet(null);
                    }}
                  />
                ) : filteredSnippets.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center gap-2 text-xs text-[#777777]">
                    <span>一致するスニペットがありません。</span>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
                    {filteredSnippets.map((s) => (
                      <div
                        key={s.id}
                        className="border border-neutral-200 dark:border-[#262626] bg-[#FAFAFA] dark:bg-[#171717] flex flex-col"
                      >
                        <div className="px-3 py-2 flex items-center justify-between gap-2 border-b border-neutral-200 dark:border-[#242424]">
                          <div className="min-w-0 flex items-center gap-2 text-xs">
                            <span className="font-mono font-bold px-1.5 py-0.5 bg-[#111111] dark:bg-[#F5F5F5] text-white dark:text-[#111111]">
                              {s.prefix}
                            </span>
                            <span className="font-semibold truncate text-[#111111] dark:text-[#F5F5F5]">
                              {s.name}
                            </span>
                            <span className="text-[11px] text-[#777777] shrink-0">
                              · {s.category}
                            </span>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => onInsertSnippet(s.body)}
                              title="エディタに挿入"
                              className="h-6 px-2 text-[11px] font-medium bg-[#111111] dark:bg-[#F5F5F5] text-white dark:text-[#111111] hover:opacity-90 cursor-pointer"
                            >
                              挿入
                            </button>
                            <CopyButton
                              text={stripSnippetPlaceholders(s.body)}
                              label={`スニペット ${s.prefix}`}
                              ariaLabel={`スニペット ${s.prefix} をコピー`}
                              onCopyText={onCopyText}
                              compact
                            />
                            <button
                              type="button"
                              onClick={() => setEditingSnippet(s)}
                              aria-label={`${s.name} を編集`}
                              title="編集"
                              className="p-1 text-[#666666] dark:text-[#AAAAAA] hover:text-[#111111] dark:hover:text-[#F5F5F5] cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDuplicateSnippet(s)}
                              aria-label={`${s.name} を複製`}
                              title="複製"
                              className="p-1 text-[#666666] dark:text-[#AAAAAA] hover:text-[#111111] dark:hover:text-[#F5F5F5] cursor-pointer"
                            >
                              <FilePlus2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteSnippet(s.id)}
                              aria-label={`${s.name} を削除`}
                              title="削除"
                              className="p-1 text-[#777777] hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                        {s.description && (
                          <div className="px-3 pt-1.5 text-[11px] text-[#777777]">
                            {s.description}
                          </div>
                        )}
                        <pre className="px-3 py-2 text-[11px] font-mono text-[#333333] dark:text-[#CCCCCC] overflow-x-auto whitespace-pre">
                          {s.body}
                        </pre>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* SETTINGS TAB */}
          {activeTab === 'settings' && (
            <div className="h-full overflow-y-auto p-4 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {/* Theme */}
                <div className="flex flex-col gap-1.5 text-xs">
                  <span className="font-semibold text-[#444444] dark:text-[#CCCCCC]">テーマ</span>
                  <div role="group" aria-label="テーマ選択" className="grid grid-cols-2 border border-neutral-300 dark:border-[#333333]">
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ theme: 'dark' })}
                      className={`h-8 text-xs font-medium cursor-pointer ${
                        settings.theme === 'dark'
                          ? 'bg-[#111111] text-white'
                          : 'bg-white dark:bg-[#1C1C1C] text-[#666666] dark:text-[#AAAAAA]'
                      }`}
                    >
                      Dark
                    </button>
                    <button
                      type="button"
                      onClick={() => onUpdateSettings({ theme: 'light' })}
                      className={`h-8 text-xs font-medium border-l border-neutral-300 dark:border-[#333333] cursor-pointer ${
                        settings.theme === 'light'
                          ? 'bg-[#111111] text-white'
                          : 'bg-white dark:bg-[#1C1C1C] text-[#666666] dark:text-[#AAAAAA]'
                      }`}
                    >
                      Light
                    </button>
                  </div>
                </div>

                {/* C++ Standard */}
                <label className="flex flex-col gap-1.5 text-xs">
                  <span className="font-semibold text-[#444444] dark:text-[#CCCCCC]">C++ 規格</span>
                  <select
                    aria-label="設定のC++規格"
                    value={settings.cppStandard}
                    onChange={(e) =>
                      onUpdateSettings({ cppStandard: e.target.value as CppStandard })
                    }
                    className="h-8 px-2 bg-white dark:bg-[#1C1C1C] border border-neutral-300 dark:border-[#333333] text-[#111111] dark:text-[#F5F5F5]"
                  >
                    <option value="c++17">C++17</option>
                    <option value="c++20">C++20</option>
                    <option value="c++23">C++23</option>
                  </select>
                </label>

                {/* Font Size */}
                <label className="flex flex-col gap-1.5 text-xs">
                  <span className="font-semibold text-[#444444] dark:text-[#CCCCCC]">
                    フォントサイズ ({settings.fontSize}px)
                  </span>
                  <input
                    type="range"
                    min={11}
                    max={22}
                    value={settings.fontSize}
                    onChange={(e) => onUpdateSettings({ fontSize: Number(e.target.value) })}
                    className="h-8 accent-[#111111] dark:accent-[#F5F5F5]"
                  />
                </label>

                {/* Font Family */}
                <label className="flex flex-col gap-1.5 text-xs">
                  <span className="font-semibold text-[#444444] dark:text-[#CCCCCC]">フォント種類</span>
                  <select
                    aria-label="フォント種類"
                    value={settings.fontFamily}
                    onChange={(e) =>
                      onUpdateSettings({ fontFamily: e.target.value as FontFamilyOption })
                    }
                    className="h-8 px-2 bg-white dark:bg-[#1C1C1C] border border-neutral-300 dark:border-[#333333] text-[#111111] dark:text-[#F5F5F5]"
                  >
                    <option value="JetBrains Mono">JetBrains Mono</option>
                    <option value="IBM Plex Mono">IBM Plex Mono</option>
                    <option value="Fira Code">Fira Code</option>
                    <option value="monospace">System Monospace</option>
                  </select>
                </label>

                {/* Indent Width */}
                <div className="flex flex-col gap-1.5 text-xs">
                  <span className="font-semibold text-[#444444] dark:text-[#CCCCCC]">インデント幅</span>
                  <div role="group" aria-label="インデント幅選択" className="grid grid-cols-3 border border-neutral-300 dark:border-[#333333]">
                    {([2, 4, 8] as IndentWidth[]).map((w, idx) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => onUpdateSettings({ indentWidth: w })}
                        className={`h-8 text-xs font-mono cursor-pointer ${
                          idx > 0 ? 'border-l border-neutral-300 dark:border-[#333333]' : ''
                        } ${
                          settings.indentWidth === w
                            ? 'bg-[#111111] dark:bg-[#F5F5F5] text-white dark:text-[#111111] font-bold'
                            : 'bg-white dark:bg-[#1C1C1C] text-[#555555] dark:text-[#AAAAAA]'
                        }`}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>

                {/* clang-format Style */}
                <label className="flex flex-col gap-1.5 text-xs">
                  <span className="font-semibold text-[#444444] dark:text-[#CCCCCC]">
                    clang-format スタイル
                  </span>
                  <select
                    aria-label="clang-format スタイル"
                    value={settings.clangFormatStyle}
                    onChange={(e) =>
                      onUpdateSettings({
                        clangFormatStyle: e.target.value as ClangFormatStyle,
                      })
                    }
                    className="h-8 px-2 bg-white dark:bg-[#1C1C1C] border border-neutral-300 dark:border-[#333333] text-[#111111] dark:text-[#F5F5F5]"
                  >
                    <option value="LLVM">LLVM</option>
                    <option value="Google">Google</option>
                    <option value="Chromium">Chromium</option>
                    <option value="Mozilla">Mozilla</option>
                    <option value="WebKit">WebKit</option>
                    <option value="Microsoft">Microsoft</option>
                    <option value="GNU">GNU</option>
                  </select>
                </label>

                {/* Output Comparison */}
                <label className="flex flex-col gap-1.5 text-xs">
                  <span className="font-semibold text-[#444444] dark:text-[#CCCCCC]">
                    出力比較時の空白・改行
                  </span>
                  <select
                    aria-label="出力比較時の空白と改行の扱い"
                    value={settings.compareMode}
                    onChange={(e) =>
                      onUpdateSettings({ compareMode: e.target.value as CompareMode })
                    }
                    className="h-8 px-2 bg-white dark:bg-[#1C1C1C] border border-neutral-300 dark:border-[#333333] text-[#111111] dark:text-[#F5F5F5]"
                  >
                    <option value="trim-trailing">末尾の空白・改行を無視</option>
                    <option value="trim-lines">各行末の空白と末尾改行を無視</option>
                    <option value="exact">完全一致</option>
                  </select>
                </label>

                {/* Whitespace Rendering */}
                <label className="flex flex-col gap-1.5 text-xs">
                  <span className="font-semibold text-[#444444] dark:text-[#CCCCCC]">
                    空白文字の表示
                  </span>
                  <select
                    aria-label="空白文字の表示"
                    value={settings.renderWhitespace}
                    onChange={(e) =>
                      onUpdateSettings({
                        renderWhitespace: e.target.value as EditorSettings['renderWhitespace'],
                      })
                    }
                    className="h-8 px-2 bg-white dark:bg-[#1C1C1C] border border-neutral-300 dark:border-[#333333] text-[#111111] dark:text-[#F5F5F5]"
                  >
                    <option value="none">非表示</option>
                    <option value="boundary">行末・境界のみ</option>
                    <option value="all">すべて表示</option>
                  </select>
                </label>
              </div>

              {/* Toggles */}
              <div className="pt-3 border-t border-neutral-200 dark:border-[#262626] flex flex-wrap gap-6 text-xs">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.minimap}
                    onChange={(e) => onUpdateSettings({ minimap: e.target.checked })}
                    className="accent-[#111111] dark:accent-[#F5F5F5]"
                  />
                  <span>ミニマップ表示</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.autoSave}
                    onChange={(e) => onUpdateSettings({ autoSave: e.target.checked })}
                    className="accent-[#111111] dark:accent-[#F5F5F5]"
                  />
                  <span>自動保存 (localStorage)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.wordWrap}
                    onChange={(e) => onUpdateSettings({ wordWrap: e.target.checked })}
                    className="accent-[#111111] dark:accent-[#F5F5F5]"
                  />
                  <span>折り返し表示 (Word Wrap)</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.lineNumbers === 'on'}
                    onChange={(e) =>
                      onUpdateSettings({ lineNumbers: e.target.checked ? 'on' : 'off' })
                    }
                    className="accent-[#111111] dark:accent-[#F5F5F5]"
                  />
                  <span>行番号表示</span>
                </label>
              </div>

              {/* Backup & Restore */}
              <div className="pt-3 border-t border-neutral-200 dark:border-[#262626] flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onExportWorkspaceBackup}
                    className="h-8 px-3 flex items-center gap-1.5 text-xs font-medium border border-neutral-300 dark:border-[#333333] bg-[#FAFAFA] dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] hover:bg-neutral-100 dark:hover:bg-[#262626] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>全体バックアップ (JSON)</span>
                  </button>
                  <input
                    ref={backupImportInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) onImportWorkspaceBackup(file);
                    }}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => backupImportInputRef.current?.click()}
                    className="h-8 px-3 flex items-center gap-1.5 text-xs font-medium border border-neutral-300 dark:border-[#333333] bg-[#FAFAFA] dark:bg-[#1C1C1C] text-[#111111] dark:text-[#F5F5F5] hover:bg-neutral-100 dark:hover:bg-[#262626] cursor-pointer"
                  >
                    <Upload className="w-3.5 h-3.5" />
                    <span>バックアップ復元 (JSON)</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  {!confirmReset ? (
                    <button
                      type="button"
                      onClick={() => setConfirmReset(true)}
                      className="h-8 px-3 flex items-center gap-1.5 text-xs font-medium border border-red-300 dark:border-red-900/70 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>初期状態にリセット</span>
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-red-600 dark:text-red-400">
                        本当にリセットしますか？
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmReset(false);
                          onResetWorkspace();
                        }}
                        className="h-8 px-2.5 text-xs font-semibold bg-red-600 text-white cursor-pointer"
                      >
                        実行
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="h-8 px-2.5 text-xs border border-neutral-300 dark:border-[#333333] cursor-pointer"
                      >
                        キャンセル
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function SnippetForm({
  initial,
  onCancel,
  onSubmit,
}: {
  initial: Snippet;
  onCancel: () => void;
  onSubmit: (snippet: Snippet) => void;
}) {
  const [form, setForm] = useState<Snippet>(initial);
  const [error, setError] = useState('');

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCancel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.prefix.trim()) {
      setError('呼び出しキーワード (prefix) は必須です。');
      return;
    }
    if (!form.body.trim()) {
      setError('コード内容を入力してください。');
      return;
    }
    onSubmit({
      ...form,
      prefix: form.prefix.trim(),
      name: form.name.trim() || form.prefix.trim(),
      category: form.category.trim() || 'Custom',
      description: form.description.trim(),
    });
  };

  return (
    <form
      onSubmit={handleSave}
      className="border border-neutral-300 dark:border-[#333333] bg-[#FAFAFA] dark:bg-[#171717] p-3 space-y-3"
    >
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold">スニペット編集</span>
        <button
          type="button"
          onClick={onCancel}
          aria-label="スニペット編集を閉じる"
          className="p-1 text-[#777777] hover:text-[#111111] dark:hover:text-[#F5F5F5] cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {error && <div className="text-xs text-red-600 dark:text-red-400">{error}</div>}

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <label className="flex flex-col gap-1 text-[11px]">
          <span className="text-[#666666] dark:text-[#AAAAAA]">呼び出しキーワード *</span>
          <input
            type="text"
            aria-label="スニペットキーワード"
            value={form.prefix}
            onChange={(e) => setForm({ ...form, prefix: e.target.value })}
            placeholder="例: rep"
            className="h-8 px-2 font-mono text-xs bg-white dark:bg-[#111111] border border-neutral-300 dark:border-[#333333]"
          />
        </label>
        <label className="flex flex-col gap-1 text-[11px]">
          <span className="text-[#666666] dark:text-[#AAAAAA]">名前</span>
          <input
            type="text"
            aria-label="スニペット名"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="例: Loop (0..n-1)"
            className="h-8 px-2 text-xs bg-white dark:bg-[#111111] border border-neutral-300 dark:border-[#333333]"
          />
        </label>
        <label className="flex flex-col gap-1 text-[11px]">
          <span className="text-[#666666] dark:text-[#AAAAAA]">カテゴリ</span>
          <input
            type="text"
            aria-label="スニペットカテゴリ"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
            placeholder="Loop / Graph / Utility"
            className="h-8 px-2 text-xs bg-white dark:bg-[#111111] border border-neutral-300 dark:border-[#333333]"
          />
        </label>
        <label className="flex flex-col gap-1 text-[11px]">
          <span className="text-[#666666] dark:text-[#AAAAAA]">説明</span>
          <input
            type="text"
            aria-label="スニペット説明"
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="短い説明..."
            className="h-8 px-2 text-xs bg-white dark:bg-[#111111] border border-neutral-300 dark:border-[#333333]"
          />
        </label>
      </div>

      <label className="flex flex-col gap-1 text-[11px]">
        <span className="text-[#666666] dark:text-[#AAAAAA]">
          コード内容 (プレースホルダー例: {'${1:i}'}, {'${2:n}'}, $0)
        </span>
        <textarea
          aria-label="スニペットコード内容"
          value={form.body}
          onChange={(e) => setForm({ ...form, body: e.target.value })}
          rows={5}
          spellCheck={false}
          className="w-full p-2 font-mono text-xs bg-white dark:bg-[#111111] border border-neutral-300 dark:border-[#333333] focus:outline-none"
        />
      </label>

      <div className="flex items-center justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="h-8 px-3 text-xs border border-neutral-300 dark:border-[#333333] cursor-pointer"
        >
          キャンセル
        </button>
        <button
          type="submit"
          className="h-8 px-4 text-xs font-semibold bg-[#111111] dark:bg-[#F5F5F5] text-white dark:text-[#111111] cursor-pointer"
        >
          スニペットを保存
        </button>
      </div>
    </form>
  );
}
