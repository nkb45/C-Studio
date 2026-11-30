export type CppStandard = 'c++17' | 'c++20' | 'c++23';
export type ThemeMode = 'dark' | 'light';
export type ClangFormatStyle =
  | 'LLVM'
  | 'Google'
  | 'Chromium'
  | 'Mozilla'
  | 'WebKit'
  | 'Microsoft'
  | 'GNU';
export type CompareMode = 'trim-trailing' | 'trim-lines' | 'exact';
export type IndentWidth = 2 | 4 | 8;
export type FontFamilyOption =
  | 'JetBrains Mono'
  | 'IBM Plex Mono'
  | 'Fira Code'
  | 'monospace';

export interface EditorSettings {
  theme: ThemeMode;
  cppStandard: CppStandard;
  fontSize: number;
  fontFamily: FontFamilyOption;
  indentWidth: IndentWidth;
  minimap: boolean;
  autoSave: boolean;
  wordWrap: boolean;
  lineNumbers: 'on' | 'off';
  renderWhitespace: 'none' | 'boundary' | 'all';
  clangFormatStyle: ClangFormatStyle;
  compareMode: CompareMode;
}

export interface TestCase {
  id: string;
  name: string;
  input: string;
  expectedOutput: string;
}

export type ExecutionStatus = 'IDLE' | 'RUNNING' | 'OK' | 'CE' | 'RE' | 'TLE';
export type TestCaseStatus = 'IDLE' | 'RUNNING' | 'AC' | 'WA' | 'CE' | 'RE' | 'TLE';

export interface DiffLine {
  type: 'same' | 'expected' | 'actual';
  text: string;
  expectedLine?: number;
  actualLine?: number;
}

export interface TestCaseResult {
  id: string;
  status: TestCaseStatus;
  actualOutput: string;
  stderr: string;
  diffLines: DiffLine[];
}

export interface Snippet {
  id: string;
  name: string;
  prefix: string;
  category: string;
  description: string;
  body: string;
}

export interface LayoutState {
  leftRatio: number;
  bottomHeight: number;
  bottomOpen: boolean;
}

export interface WorkspaceBackup {
  version: 1;
  code: string;
  stdin: string;
  settings: EditorSettings;
  testCases: TestCase[];
  snippets: Snippet[];
  layout: LayoutState;
}

export const STORAGE_KEYS = {
  code: 'cpp_studio_code_v1',
  stdin: 'cpp_studio_stdin_v1',
  settings: 'cpp_studio_settings_v1',
  testCases: 'cpp_studio_testcases_v1',
  snippets: 'cpp_studio_snippets_v1',
  layout: 'cpp_studio_layout_v1',
} as const;

export const DEFAULT_CODE = `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    long long a, b;
    if (cin >> a >> b) {
        cout << (a + b) << '\\n';
    }
    return 0;
}
`;

export const DEFAULT_STDIN = `3 5
`;

export const DEFAULT_SETTINGS: EditorSettings = {
  theme: 'dark',
  cppStandard: 'c++20',
  fontSize: 14,
  fontFamily: 'JetBrains Mono',
  indentWidth: 4,
  minimap: false,
  autoSave: true,
  wordWrap: false,
  lineNumbers: 'on',
  renderWhitespace: 'boundary',
  clangFormatStyle: 'LLVM',
  compareMode: 'trim-trailing',
};

export const DEFAULT_LAYOUT: LayoutState = {
  leftRatio: 60,
  bottomHeight: 270,
  bottomOpen: true,
};

export const DEFAULT_TEST_CASES: TestCase[] = [
  {
    id: 'tc-sample-1',
    name: 'Sample 1',
    input: '3 5\n',
    expectedOutput: '8\n',
  },
  {
    id: 'tc-sample-2',
    name: 'Sample 2',
    input: '100 -25\n',
    expectedOutput: '75\n',
  },
];

export const DEFAULT_SNIPPETS: Snippet[] = [
  {
    id: 'snip-rep',
    name: 'Loop (0..n-1)',
    prefix: 'rep',
    category: 'Loop',
    description: '0-indexed for loop',
    body: 'for (int ${1:i} = 0; ${1:i} < (${2:n}); ++${1:i}) {\n\t$0\n}',
  },
  {
    id: 'snip-rrep',
    name: 'Reverse Loop (n-1..0)',
    prefix: 'rrep',
    category: 'Loop',
    description: 'Reverse 0-indexed for loop',
    body: 'for (int ${1:i} = (${2:n}) - 1; ${1:i} >= 0; --${1:i}) {\n\t$0\n}',
  },
  {
    id: 'snip-all',
    name: 'Container Range',
    prefix: 'all',
    category: 'Utility',
    description: 'begin() and end() pair',
    body: '(${1:v}).begin(), (${1:v}).end()$0',
  },
  {
    id: 'snip-fastio',
    name: 'Fast I/O',
    prefix: 'fastio',
    category: 'Template',
    description: 'Untie cin and disable stdio sync',
    body: 'ios::sync_with_stdio(false);\ncin.tie(nullptr);$0',
  },
  {
    id: 'snip-chmax',
    name: 'chmax / chmin',
    prefix: 'chminmax',
    category: 'Utility',
    description: 'Update max/min helper templates',
    body: 'template <class T>\nbool chmax(T& a, const T& b) {\n\tif (a < b) { a = b; return true; }\n\treturn false;\n}\ntemplate <class T>\nbool chmin(T& a, const T& b) {\n\tif (b < a) { a = b; return true; }\n\treturn false;\n}$0',
  },
  {
    id: 'snip-yesno',
    name: 'Yes / No Output',
    prefix: 'yesno',
    category: 'Output',
    description: 'Print Yes or No based on condition',
    body: 'cout << (${1:ok} ? "Yes" : "No") << \'\\n\';$0',
  },
];

export function clampLeftRatio(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_LAYOUT.leftRatio;
  return Math.min(78, Math.max(32, Math.round(value * 10) / 10));
}

export function clampBottomHeight(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_LAYOUT.bottomHeight;
  return Math.min(540, Math.max(150, Math.round(value)));
}

export function normalizeOutput(text: string, mode: CompareMode): string {
  const crlfNormalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (mode === 'exact') {
    return crlfNormalized;
  }
  if (mode === 'trim-lines') {
    return crlfNormalized
      .split('\n')
      .map((line) => line.replace(/[ \t]+$/g, ''))
      .join('\n')
      .replace(/\n+$/g, '');
  }
  // 'trim-trailing': remove trailing whitespace/newlines at the end of output and trailing spaces on lines
  return crlfNormalized
    .split('\n')
    .map((line) => line.replace(/[ \t]+$/g, ''))
    .join('\n')
    .replace(/[ \t\n]+$/g, '');
}

export function compareOutputs(
  actual: string,
  expected: string,
  mode: CompareMode,
): boolean {
  return normalizeOutput(actual, mode) === normalizeOutput(expected, mode);
}

export function computeLineDiff(
  expectedRaw: string,
  actualRaw: string,
  mode: CompareMode,
): DiffLine[] {
  const expText = normalizeOutput(expectedRaw, mode);
  const actText = normalizeOutput(actualRaw, mode);

  const expLines = expText === '' ? [] : expText.split('\n');
  const actLines = actText === '' ? [] : actText.split('\n');

  const n = expLines.length;
  const m = actLines.length;

  // Guard huge outputs with simple line-by-line diff to stay O(N)
  if (n * m > 40000) {
    const maxLen = Math.max(n, m);
    const lines: DiffLine[] = [];
    for (let i = 0; i < maxLen; i++) {
      const e = expLines[i];
      const a = actLines[i];
      if (e !== undefined && a !== undefined && e === a) {
        lines.push({ type: 'same', text: e, expectedLine: i + 1, actualLine: i + 1 });
      } else {
        if (e !== undefined) {
          lines.push({ type: 'expected', text: e, expectedLine: i + 1 });
        }
        if (a !== undefined) {
          lines.push({ type: 'actual', text: a, actualLine: i + 1 });
        }
      }
    }
    return lines;
  }

  // Standard LCS DP for clean line diff
  const dp: number[][] = Array.from({ length: n + 1 }, () =>
    new Array<number>(m + 1).fill(0),
  );
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      if (expLines[i] === actLines[j]) {
        dp[i][j] = dp[i + 1][j + 1] + 1;
      } else {
        dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
      }
    }
  }

  const result: DiffLine[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (expLines[i] === actLines[j]) {
      result.push({
        type: 'same',
        text: expLines[i],
        expectedLine: i + 1,
        actualLine: j + 1,
      });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      result.push({
        type: 'expected',
        text: expLines[i],
        expectedLine: i + 1,
      });
      i++;
    } else {
      result.push({
        type: 'actual',
        text: actLines[j],
        actualLine: j + 1,
      });
      j++;
    }
  }
  while (i < n) {
    result.push({ type: 'expected', text: expLines[i], expectedLine: i + 1 });
    i++;
  }
  while (j < m) {
    result.push({ type: 'actual', text: actLines[j], actualLine: j + 1 });
    j++;
  }
  return result;
}

export function stripSnippetPlaceholders(body: string): string {
  return body
    .replace(/\$\{\d+:([^}]*)\}/g, '$1')
    .replace(/\$\{\d+\}/g, '')
    .replace(/\$\d+/g, '');
}

export function generateId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

export function sanitizeSettings(raw: unknown): EditorSettings {
  if (!raw || typeof raw !== 'object') return { ...DEFAULT_SETTINGS };
  const obj = raw as Record<string, unknown>;
  const validStandards: CppStandard[] = ['c++17', 'c++20', 'c++23'];
  const validStyles: ClangFormatStyle[] = [
    'LLVM',
    'Google',
    'Chromium',
    'Mozilla',
    'WebKit',
    'Microsoft',
    'GNU',
  ];
  const validCompare: CompareMode[] = ['trim-trailing', 'trim-lines', 'exact'];
  const validFonts: FontFamilyOption[] = [
    'JetBrains Mono',
    'IBM Plex Mono',
    'Fira Code',
    'monospace',
  ];

  return {
    theme: obj.theme === 'light' ? 'light' : 'dark',
    cppStandard: validStandards.includes(obj.cppStandard as CppStandard)
      ? (obj.cppStandard as CppStandard)
      : DEFAULT_SETTINGS.cppStandard,
    fontSize:
      typeof obj.fontSize === 'number' && obj.fontSize >= 10 && obj.fontSize <= 26
        ? Math.round(obj.fontSize)
        : DEFAULT_SETTINGS.fontSize,
    fontFamily: validFonts.includes(obj.fontFamily as FontFamilyOption)
      ? (obj.fontFamily as FontFamilyOption)
      : DEFAULT_SETTINGS.fontFamily,
    indentWidth:
      obj.indentWidth === 2 || obj.indentWidth === 4 || obj.indentWidth === 8
        ? obj.indentWidth
        : DEFAULT_SETTINGS.indentWidth,
    minimap: typeof obj.minimap === 'boolean' ? obj.minimap : DEFAULT_SETTINGS.minimap,
    autoSave: typeof obj.autoSave === 'boolean' ? obj.autoSave : DEFAULT_SETTINGS.autoSave,
    wordWrap: typeof obj.wordWrap === 'boolean' ? obj.wordWrap : DEFAULT_SETTINGS.wordWrap,
    lineNumbers: obj.lineNumbers === 'off' ? 'off' : 'on',
    renderWhitespace:
      obj.renderWhitespace === 'none' ||
      obj.renderWhitespace === 'boundary' ||
      obj.renderWhitespace === 'all'
        ? obj.renderWhitespace
        : DEFAULT_SETTINGS.renderWhitespace,
    clangFormatStyle: validStyles.includes(obj.clangFormatStyle as ClangFormatStyle)
      ? (obj.clangFormatStyle as ClangFormatStyle)
      : DEFAULT_SETTINGS.clangFormatStyle,
    compareMode: validCompare.includes(obj.compareMode as CompareMode)
      ? (obj.compareMode as CompareMode)
      : DEFAULT_SETTINGS.compareMode,
  };
}

export function parseTestCasesImport(raw: unknown): TestCase[] {
  if (!Array.isArray(raw)) {
    throw new Error('Test cases JSON must be an array.');
  }
  return raw.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`Invalid test case at index ${idx}.`);
    }
    const obj = item as Record<string, unknown>;
    return {
      id:
        typeof obj.id === 'string' && obj.id.trim().length > 0
          ? obj.id
          : generateId('tc'),
      name:
        typeof obj.name === 'string' && obj.name.trim().length > 0
          ? obj.name.trim()
          : `Case ${idx + 1}`,
      input: typeof obj.input === 'string' ? obj.input : '',
      expectedOutput:
        typeof obj.expectedOutput === 'string'
          ? obj.expectedOutput
          : typeof obj.expected === 'string'
            ? obj.expected
            : '',
    };
  });
}

export function parseSnippetsImport(raw: unknown): Snippet[] {
  if (!Array.isArray(raw)) {
    throw new Error('Snippets JSON must be an array.');
  }
  return raw.map((item, idx) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`Invalid snippet at index ${idx}.`);
    }
    const obj = item as Record<string, unknown>;
    const prefix = typeof obj.prefix === 'string' ? obj.prefix.trim() : '';
    const body = typeof obj.body === 'string' ? obj.body : '';
    if (!prefix) {
      throw new Error(`Snippet at index ${idx} is missing a trigger prefix.`);
    }
    return {
      id:
        typeof obj.id === 'string' && obj.id.trim().length > 0
          ? obj.id
          : generateId('snip'),
      name:
        typeof obj.name === 'string' && obj.name.trim().length > 0
          ? obj.name.trim()
          : prefix,
      prefix,
      category:
        typeof obj.category === 'string' && obj.category.trim().length > 0
          ? obj.category.trim()
          : 'Custom',
      description: typeof obj.description === 'string' ? obj.description : '',
      body,
    };
  });
}

export function parseWorkspaceBackup(raw: unknown): WorkspaceBackup {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Invalid workspace backup JSON.');
  }
  const obj = raw as Record<string, unknown>;
  const layoutObj = (obj.layout && typeof obj.layout === 'object'
    ? obj.layout
    : {}) as Record<string, unknown>;

  return {
    version: 1,
    code: typeof obj.code === 'string' ? obj.code : DEFAULT_CODE,
    stdin: typeof obj.stdin === 'string' ? obj.stdin : DEFAULT_STDIN,
    settings: sanitizeSettings(obj.settings),
    testCases: Array.isArray(obj.testCases)
      ? parseTestCasesImport(obj.testCases)
      : DEFAULT_TEST_CASES,
    snippets: Array.isArray(obj.snippets)
      ? parseSnippetsImport(obj.snippets)
      : DEFAULT_SNIPPETS,
    layout: {
      leftRatio: clampLeftRatio(
        typeof layoutObj.leftRatio === 'number'
          ? layoutObj.leftRatio
          : DEFAULT_LAYOUT.leftRatio,
      ),
      bottomHeight: clampBottomHeight(
        typeof layoutObj.bottomHeight === 'number'
          ? layoutObj.bottomHeight
          : DEFAULT_LAYOUT.bottomHeight,
      ),
      bottomOpen:
        typeof layoutObj.bottomOpen === 'boolean'
          ? layoutObj.bottomOpen
          : DEFAULT_LAYOUT.bottomOpen,
    },
  };
}
