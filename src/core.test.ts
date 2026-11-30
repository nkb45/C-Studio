import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampBottomHeight,
  clampLeftRatio,
  compareOutputs,
  computeLineDiff,
  normalizeOutput,
  parseSnippetsImport,
  parseTestCasesImport,
  parseWorkspaceBackup,
  stripSnippetPlaceholders,
} from './core';

test('normalizeOutput and compareOutputs respect whitespace comparison modes', () => {
  assert.equal(compareOutputs('8 \r\n\n', '8\n', 'trim-trailing'), true);
  assert.equal(compareOutputs('1 2  \n3 4\n\n', '1 2\n3 4', 'trim-lines'), true);
  assert.equal(compareOutputs('8\n', '8', 'exact'), false);
  assert.equal(compareOutputs('8\n', '8\n', 'exact'), true);
  assert.equal(normalizeOutput('a  \r\nb \r\n\r\n', 'trim-trailing'), 'a\nb');
});

test('computeLineDiff identifies matching, expected, and actual lines', () => {
  const diff = computeLineDiff('1\n2\n3\n', '1\n9\n3\n', 'trim-trailing');
  assert.deepEqual(
    diff.map((d) => ({ type: d.type, text: d.text })),
    [
      { type: 'same', text: '1' },
      { type: 'expected', text: '2' },
      { type: 'actual', text: '9' },
      { type: 'same', text: '3' },
    ],
  );
});

test('stripSnippetPlaceholders removes Monaco snippet syntax cleanly', () => {
  const raw = 'for (int ${1:i} = 0; ${1:i} < ${2:n}; ++${1:i}) {\n\t$0\n}';
  assert.equal(
    stripSnippetPlaceholders(raw),
    'for (int i = 0; i < n; ++i) {\n\t\n}',
  );
});

test('parseTestCasesImport and parseSnippetsImport validate inputs and assign defaults', () => {
  const cases = parseTestCasesImport([{ name: 'Edge', input: '0 0', expected: '0' }]);
  assert.equal(cases.length, 1);
  assert.equal(cases[0].name, 'Edge');
  assert.equal(cases[0].expectedOutput, '0');

  assert.throws(() => parseTestCasesImport({ not: 'array' }));

  const snippets = parseSnippetsImport([
    { prefix: 'dbg', body: 'cerr << $1 << endl;$0', category: 'Debug' },
  ]);
  assert.equal(snippets[0].prefix, 'dbg');
  assert.equal(snippets[0].name, 'dbg');
  assert.throws(() => parseSnippetsImport([{ name: 'NoPrefix', body: 'x' }]));
});

test('parseWorkspaceBackup restores valid fields and clamps layout values', () => {
  assert.equal(clampLeftRatio(10), 32);
  assert.equal(clampLeftRatio(95), 78);
  assert.equal(clampBottomHeight(50), 150);
  assert.equal(clampBottomHeight(999), 540);

  const backup = parseWorkspaceBackup({
    code: 'int main() {}',
    stdin: '42',
    settings: { theme: 'light', cppStandard: 'c++23', indentWidth: 2 },
    testCases: [{ name: 'T1', input: '1', expectedOutput: '1' }],
    snippets: [{ prefix: 'hi', body: 'cout << "hi";' }],
    layout: { leftRatio: 55, bottomHeight: 300, bottomOpen: false },
  });

  assert.equal(backup.settings.theme, 'light');
  assert.equal(backup.settings.cppStandard, 'c++23');
  assert.equal(backup.settings.indentWidth, 2);
  assert.equal(backup.layout.leftRatio, 55);
  assert.equal(backup.layout.bottomOpen, false);
});
