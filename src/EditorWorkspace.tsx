import { useEffect, useRef, useState } from 'react';
import Editor, { loader, type OnMount } from '@monaco-editor/react';
import * as monaco from 'monaco-editor';
import editorWorker from 'monaco-editor/editor/editor.worker?worker';
import { Check, Copy, Scissors, Sparkles } from 'lucide-react';
import type { EditorSettings, Snippet } from './core';

// Configure local Monaco workers so no external CDN is required
if (typeof self !== 'undefined') {
  (self as unknown as { MonacoEnvironment?: unknown }).MonacoEnvironment = {
    getWorker() {
      return new editorWorker();
    },
  };
}

loader.config({ monaco });

let themesDefined = false;
function ensureThemesDefined(m: typeof monaco) {
  if (themesDefined) return;
  themesDefined = true;

  m.editor.defineTheme('cpp-studio-dark', {
    base: 'vs-dark',
    inherit: true,
    rules: [
      { token: '', foreground: 'F5F5F5', background: '111111' },
      { token: 'comment', foreground: '6A737D', fontStyle: 'italic' },
      { token: 'keyword', foreground: 'D4D4D8', fontStyle: 'bold' },
      { token: 'keyword.control', foreground: 'E4E4E7', fontStyle: 'bold' },
      { token: 'type', foreground: 'A1A1AA' },
      { token: 'string', foreground: 'A3E635' },
      { token: 'number', foreground: 'FBBF24' },
      { token: 'delimiter', foreground: '777777' },
    ],
    colors: {
      'editor.background': '#111111',
      'editor.foreground': '#F5F5F5',
      'editorLineNumber.foreground': '#555555',
      'editorLineNumber.activeForeground': '#F5F5F5',
      'editor.lineHighlightBackground': '#1A1A1A',
      'editor.lineHighlightBorder': '#242424',
      'editorCursor.foreground': '#F5F5F5',
      'editor.selectionBackground': '#2F2F2F',
      'editor.inactiveSelectionBackground': '#242424',
      'editorIndentGuide.background1': '#222222',
      'editorIndentGuide.activeBackground1': '#444444',
      'editorWidget.background': '#1C1C1C',
      'editorWidget.border': '#333333',
      'editorSuggestWidget.background': '#1C1C1C',
      'editorSuggestWidget.border': '#333333',
      'editorSuggestWidget.selectedBackground': '#2E2E2E',
      'input.background': '#111111',
      'input.border': '#333333',
    },
  });

  m.editor.defineTheme('cpp-studio-light', {
    base: 'vs',
    inherit: true,
    rules: [
      { token: '', foreground: '111111', background: 'FAFAFA' },
      { token: 'comment', foreground: '777777', fontStyle: 'italic' },
      { token: 'keyword', foreground: '111111', fontStyle: 'bold' },
      { token: 'type', foreground: '444444' },
      { token: 'string', foreground: '15803D' },
      { token: 'number', foreground: 'B45309' },
    ],
    colors: {
      'editor.background': '#FAFAFA',
      'editor.foreground': '#111111',
      'editorLineNumber.foreground': '#999999',
      'editorLineNumber.activeForeground': '#111111',
      'editor.lineHighlightBackground': '#F0F0F0',
      'editor.lineHighlightBorder': '#E5E5E5',
      'editorCursor.foreground': '#111111',
      'editor.selectionBackground': '#DCDCDC',
      'editorIndentGuide.background1': '#E5E5E5',
      'editorIndentGuide.activeBackground1': '#BBBBBB',
      'editorWidget.background': '#FFFFFF',
      'editorWidget.border': '#D4D4D4',
      'editorSuggestWidget.background': '#FFFFFF',
      'editorSuggestWidget.border': '#D4D4D4',
      'editorSuggestWidget.selectedBackground': '#EAEAEA',
    },
  });
}

const CPP_STL_COMPLETIONS = [
  { label: 'vector', insertText: 'vector<${1:int}> ${2:v}$0', detail: 'std::vector' },
  { label: 'string', insertText: 'string ${1:s}$0', detail: 'std::string' },
  { label: 'pair', insertText: 'pair<${1:int}, ${2:int}> ${3:p}$0', detail: 'std::pair' },
  { label: 'map', insertText: 'map<${1:int}, ${2:int}> ${3:mp}$0', detail: 'std::map' },
  { label: 'unordered_map', insertText: 'unordered_map<${1:int}, ${2:int}> ${3:ump}$0', detail: 'std::unordered_map' },
  { label: 'set', insertText: 'set<${1:int}> ${2:st}$0', detail: 'std::set' },
  { label: 'priority_queue', insertText: 'priority_queue<${1:int}> ${2:pq}$0', detail: 'std::priority_queue' },
  { label: 'queue', insertText: 'queue<${1:int}> ${2:q}$0', detail: 'std::queue' },
  { label: 'deque', insertText: 'deque<${1:int}> ${2:dq}$0', detail: 'std::deque' },
  { label: 'sort', insertText: 'sort(${1:v}.begin(), ${1:v}.end());$0', detail: 'std::sort' },
  { label: 'lower_bound', insertText: 'lower_bound(${1:v}.begin(), ${1:v}.end(), ${2:x})$0', detail: 'std::lower_bound' },
  { label: 'upper_bound', insertText: 'upper_bound(${1:v}.begin(), ${1:v}.end(), ${2:x})$0', detail: 'std::upper_bound' },
  { label: 'cout', insertText: "cout << ${1:ans} << '\\n';$0", detail: 'std::cout' },
  { label: 'cin', insertText: 'cin >> ${1:n};$0', detail: 'std::cin' },
  { label: 'll', insertText: 'long long ', detail: '64-bit integer' },
  { label: 'push_back', insertText: 'push_back(${1:x})$0', detail: 'vector::push_back' },
  { label: 'emplace_back', insertText: 'emplace_back(${1:x})$0', detail: 'vector::emplace_back' },
];

export interface EditorWorkspaceProps {
  code: string;
  onChangeCode: (next: string) => void;
  settings: EditorSettings;
  snippets: Snippet[];
  isFormatting: boolean;
  hasUnsavedChanges: boolean;
  onFormatCode: () => void;
  onCompileAndRun: () => void;
  onManualSave: () => void;
  onCopyText: (text: string, label: string) => Promise<boolean>;
  editorInsertRef: React.MutableRefObject<((snippetBody: string) => void) | null>;
}

export function EditorWorkspace({
  code,
  onChangeCode,
  settings,
  snippets,
  isFormatting,
  hasUnsavedChanges,
  onFormatCode,
  onCompileAndRun,
  onManualSave,
  onCopyText,
  editorInsertRef,
}: EditorWorkspaceProps) {
  const editorRef = useRef<monaco.editor.IStandaloneCodeEditor | null>(null);
  const snippetsRef = useRef<Snippet[]>(snippets);
  snippetsRef.current = snippets;

  const actionsRef = useRef({
    onFormatCode,
    onCompileAndRun,
    onManualSave,
    onCopyAll: () => onCopyText(editorRef.current?.getValue() ?? code, 'コード全体'),
  });
  actionsRef.current = {
    onFormatCode,
    onCompileAndRun,
    onManualSave,
    onCopyAll: () => onCopyText(editorRef.current?.getValue() ?? code, 'コード全体'),
  };

  const [copiedAll, setCopiedAll] = useState(false);
  const [copiedSel, setCopiedSel] = useState(false);

  useEffect(() => {
    const disposable = monaco.languages.registerCompletionItemProvider('cpp', {
      provideCompletionItems(model, position) {
        const word = model.getWordUntilPosition(position);
        const range: monaco.IRange = {
          startLineNumber: position.lineNumber,
          endLineNumber: position.lineNumber,
          startColumn: word.startColumn,
          endColumn: word.endColumn,
        };

        const userItems: monaco.languages.CompletionItem[] = snippetsRef.current.map((s) => ({
          label: s.prefix,
          kind: monaco.languages.CompletionItemKind.Snippet,
          documentation: `${s.name}${s.description ? ` — ${s.description}` : ''}\n\n${s.body}`,
          detail: `[Snippet · ${s.category}] ${s.name}`,
          insertText: s.body,
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          sortText: `0_${s.prefix}`,
          range,
        }));

        const stlItems: monaco.languages.CompletionItem[] = CPP_STL_COMPLETIONS.map((item) => ({
          label: item.label,
          kind: monaco.languages.CompletionItemKind.Function,
          detail: item.detail,
          insertText: item.insertText,
          insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet,
          sortText: `1_${item.label}`,
          range,
        }));

        return { suggestions: [...userItems, ...stlItems] };
      },
    });

    return () => disposable.dispose();
  }, []);

  const handleMount: OnMount = (editor, m) => {
    editorRef.current = editor;
    ensureThemesDefined(m);
    m.editor.setTheme(settings.theme === 'dark' ? 'cpp-studio-dark' : 'cpp-studio-light');

    editorInsertRef.current = (snippetBody: string) => {
      editor.focus();
      const contribution = editor.getContribution('snippetController2') as
        | { insert?: (template: string) => void }
        | null;
      if (contribution && typeof contribution.insert === 'function') {
        contribution.insert(snippetBody);
        return;
      }
      const selection = editor.getSelection();
      if (selection) {
        editor.executeEdits('snippet-insert', [
          { range: selection, text: snippetBody, forceMoveMarkers: true },
        ]);
      }
    };

    editor.addCommand(m.KeyMod.CtrlCmd | m.KeyCode.Enter, () => {
      actionsRef.current.onCompileAndRun();
    });
    editor.addCommand(m.KeyMod.CtrlCmd | m.KeyCode.KeyS, () => {
      actionsRef.current.onManualSave();
    });
    editor.addCommand(m.KeyMod.CtrlCmd | m.KeyMod.Shift | m.KeyCode.KeyF, () => {
      actionsRef.current.onFormatCode();
    });
    editor.addCommand(m.KeyMod.CtrlCmd | m.KeyMod.Shift | m.KeyCode.KeyC, () => {
      void actionsRef.current.onCopyAll();
    });
  };

  useEffect(() => {
    ensureThemesDefined(monaco);
    monaco.editor.setTheme(settings.theme === 'dark' ? 'cpp-studio-dark' : 'cpp-studio-light');
  }, [settings.theme]);

  const handleCopyWhole = async () => {
    const val = editorRef.current?.getValue() ?? code;
    const ok = await onCopyText(val, 'コード全体');
    if (ok) {
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 1600);
    }
  };

  const handleCopySelection = async () => {
    const editor = editorRef.current;
    if (!editor) return;
    const selection = editor.getSelection();
    const model = editor.getModel();
    const selectedText =
      selection && model && !selection.isEmpty() ? model.getValueInRange(selection) : '';
    const ok = await onCopyText(selectedText, '選択範囲');
    if (ok) {
      setCopiedSel(true);
      setTimeout(() => setCopiedSel(false), 1600);
    }
  };

  const monacoFontFamily =
    settings.fontFamily === 'monospace'
      ? 'ui-monospace, SFMono-Regular, Menlo, monospace'
      : `'${settings.fontFamily}', 'JetBrains Mono', ui-monospace, monospace`;

  return (
    <section
      aria-label="C++ Code Editor"
      className="flex flex-col h-full w-full min-w-0 bg-white dark:bg-[#111111] border-r border-neutral-200 dark:border-[#262626]"
    >
      {/* Editor Tab Bar */}
      <div className="h-9 shrink-0 flex items-center justify-between px-2 border-b border-neutral-200 dark:border-[#262626] bg-[#F4F4F4] dark:bg-[#181818]">
        <div className="flex items-center h-full">
          <div className="h-full flex items-center gap-2 px-3 bg-white dark:bg-[#111111] border-r border-neutral-200 dark:border-[#262626] text-xs font-mono font-medium text-[#111111] dark:text-[#F5F5F5]">
            <span>main.cpp</span>
            {hasUnsavedChanges && (
              <span
                className="text-[10px] text-[#777777] dark:text-[#888888]"
                title="未保存の変更あり"
              >
                *
              </span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onFormatCode}
            disabled={isFormatting}
            title="clang-formatで整形 (Ctrl+Shift+F)"
            aria-label="コードを整形"
            className="h-7 px-2 flex items-center gap-1.5 text-[11px] font-medium text-[#444444] dark:text-[#CCCCCC] hover:text-[#111111] dark:hover:text-[#F5F5F5] hover:bg-neutral-200 dark:hover:bg-[#262626] disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{isFormatting ? '整形中...' : '整形'}</span>
          </button>

          <button
            type="button"
            onClick={handleCopySelection}
            title="選択範囲をコピー"
            aria-label="選択範囲をコピー"
            className="h-7 px-2 flex items-center gap-1.5 text-[11px] font-medium text-[#444444] dark:text-[#CCCCCC] hover:text-[#111111] dark:hover:text-[#F5F5F5] hover:bg-neutral-200 dark:hover:bg-[#262626] transition-colors cursor-pointer whitespace-nowrap"
          >
            {copiedSel ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Scissors className="w-3.5 h-3.5" />
            )}
            <span className="hidden md:inline">選択コピー</span>
          </button>

          <button
            type="button"
            onClick={handleCopyWhole}
            title="コード全体をコピー (Ctrl+Shift+C)"
            aria-label="コード全体をコピー"
            className="h-7 px-2 flex items-center gap-1.5 text-[11px] font-medium text-[#444444] dark:text-[#CCCCCC] hover:text-[#111111] dark:hover:text-[#F5F5F5] hover:bg-neutral-200 dark:hover:bg-[#262626] transition-colors cursor-pointer whitespace-nowrap"
          >
            {copiedAll ? (
              <Check className="w-3.5 h-3.5 text-emerald-500" />
            ) : (
              <Copy className="w-3.5 h-3.5" />
            )}
            <span className="hidden sm:inline">全体コピー</span>
          </button>
        </div>
      </div>

      {/* Monaco Editor Surface */}
      <div className="flex-1 min-h-0 relative" data-testid="monaco-editor-container">
        <Editor
          height="100%"
          defaultLanguage="cpp"
          language="cpp"
          value={code}
          onChange={(val) => onChangeCode(val ?? '')}
          onMount={handleMount}
          theme={settings.theme === 'dark' ? 'cpp-studio-dark' : 'cpp-studio-light'}
          loading={
            <div className="h-full w-full flex items-center justify-center text-xs font-mono text-[#777777] bg-white dark:bg-[#111111]">
              Monaco Editor を読み込み中...
            </div>
          }
          options={{
            fontSize: settings.fontSize,
            fontFamily: monacoFontFamily,
            fontLigatures: settings.fontFamily === 'JetBrains Mono' || settings.fontFamily === 'Fira Code',
            tabSize: settings.indentWidth,
            insertSpaces: true,
            detectIndentation: false,
            minimap: { enabled: settings.minimap },
            wordWrap: settings.wordWrap ? 'on' : 'off',
            lineNumbers: settings.lineNumbers,
            renderWhitespace: settings.renderWhitespace,
            autoIndent: 'full',
            autoClosingBrackets: 'always',
            autoClosingQuotes: 'always',
            autoSurround: 'languageDefined',
            bracketPairColorization: { enabled: true },
            folding: true,
            multiCursorModifier: 'alt',
            scrollBeyondLastLine: false,
            automaticLayout: true,
            padding: { top: 10, bottom: 10 },
            smoothScrolling: true,
            cursorSmoothCaretAnimation: 'off',
            suggestOnTriggerCharacters: true,
            quickSuggestions: { other: true, comments: false, strings: false },
            snippetSuggestions: 'top',
          }}
        />
      </div>
    </section>
  );
}
