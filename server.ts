import { execFile, spawn } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

const ALLOWED_STANDARDS = new Set(['c++17', 'c++20', 'c++23']);
const ALLOWED_FORMAT_STYLES = new Set([
  'LLVM',
  'Google',
  'Chromium',
  'Mozilla',
  'WebKit',
  'Microsoft',
  'GNU',
]);
const ALLOWED_INDENT_WIDTHS = new Set([2, 4, 8]);

const MAX_CODE_BYTES = 256 * 1024;
const MAX_STDIN_BYTES = 2 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 256 * 1024;
const COMPILE_TIMEOUT_MS = 10000;
const RUN_WALL_TIMEOUT_MS = 3500;
const RUN_CPU_LIMIT_SEC = 3;
const RUN_MEMORY_LIMIT_BYTES = 512 * 1024 * 1024; // 512 MiB virtual memory cap
const FORMAT_TIMEOUT_MS = 5000;

interface RunBinaryResult {
  status: 'OK' | 'RE' | 'TLE';
  stdout: string;
  stderr: string;
}

interface CompileBinaryResult {
  success: boolean;
  stderr: string;
  binaryPath: string;
}

function sanitizeDiagnostics(stderr: string, workDir: string): string {
  if (!stderr) return '';
  const escaped = workDir.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return stderr.replace(new RegExp(`${escaped}/main\\.cpp`, 'g'), 'main.cpp');
}

function execFileAsync(
  cmd: string,
  args: string[],
  options: { timeout: number; maxBuffer: number; input?: string },
): Promise<{ stdout: string; stderr: string; code: number | null; signal: NodeJS.Signals | null; killed: boolean }> {
  return new Promise((resolve) => {
    const child = execFile(
      cmd,
      args,
      {
        timeout: options.timeout,
        maxBuffer: options.maxBuffer,
        shell: false,
        encoding: 'utf8',
      },
      (error, stdout, stderr) => {
        if (!error) {
          resolve({ stdout: stdout ?? '', stderr: stderr ?? '', code: 0, signal: null, killed: false });
          return;
        }
        const errObj = error as NodeJS.ErrnoException & {
          killed?: boolean;
          signal?: NodeJS.Signals | null;
          code?: number | string | null;
        };
        resolve({
          stdout: stdout ?? '',
          stderr: stderr ?? '',
          code: typeof errObj.code === 'number' ? errObj.code : 1,
          signal: errObj.signal ?? null,
          killed: Boolean(errObj.killed),
        });
      },
    );
    if (options.input !== undefined && child.stdin) {
      child.stdin.write(options.input);
      child.stdin.end();
    }
  });
}

async function compileCpp(
  workDir: string,
  code: string,
  standard: string,
): Promise<CompileBinaryResult> {
  const sourcePath = path.join(workDir, 'main.cpp');
  const binaryPath = path.join(workDir, 'main');
  await fs.writeFile(sourcePath, code, 'utf8');

  const result = await execFileAsync(
    'g++',
    [
      `-std=${standard}`,
      '-O2',
      '-Wall',
      '-Wextra',
      '-pipe',
      sourcePath,
      '-o',
      binaryPath,
    ],
    {
      timeout: COMPILE_TIMEOUT_MS,
      maxBuffer: MAX_OUTPUT_BYTES,
    },
  );

  const cleanStderr = sanitizeDiagnostics(result.stderr, workDir);
  if (result.code !== 0) {
    return {
      success: false,
      stderr: cleanStderr || (result.killed ? 'Compilation timed out.' : 'Compilation failed.'),
      binaryPath,
    };
  }

  return {
    success: true,
    stderr: cleanStderr,
    binaryPath,
  };
}

function runCompiledBinary(
  binaryPath: string,
  workDir: string,
  stdinData: string,
): Promise<RunBinaryResult> {
  return new Promise((resolve) => {
    const child = spawn(
      'prlimit',
      [
        `--as=${RUN_MEMORY_LIMIT_BYTES}`,
        `--cpu=${RUN_CPU_LIMIT_SEC}`,
        '--',
        binaryPath,
      ],
      {
        cwd: workDir,
        shell: false,
        stdio: ['pipe', 'pipe', 'pipe'],
      },
    );

    let stdout = '';
    let stderr = '';
    let outputBytes = 0;
    let truncated = false;
    let timedOut = false;
    let settled = false;

    const finish = (res: RunBinaryResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(res);
    };

    const timer = setTimeout(() => {
      timedOut = true;
      child.kill('SIGKILL');
    }, RUN_WALL_TIMEOUT_MS);

    child.stdout.on('data', (chunk: Buffer) => {
      if (truncated) return;
      outputBytes += chunk.length;
      if (outputBytes > MAX_OUTPUT_BYTES) {
        truncated = true;
        const remaining = Math.max(0, MAX_OUTPUT_BYTES - (outputBytes - chunk.length));
        stdout += chunk.subarray(0, remaining).toString('utf8');
        stderr += '\n[Output truncated: exceeded maximum output limit]';
        child.kill('SIGKILL');
        return;
      }
      stdout += chunk.toString('utf8');
    });

    child.stderr.on('data', (chunk: Buffer) => {
      if (truncated) return;
      outputBytes += chunk.length;
      if (outputBytes > MAX_OUTPUT_BYTES) {
        truncated = true;
        const remaining = Math.max(0, MAX_OUTPUT_BYTES - (outputBytes - chunk.length));
        stderr += chunk.subarray(0, remaining).toString('utf8');
        stderr += '\n[Output truncated: exceeded maximum output limit]';
        child.kill('SIGKILL');
        return;
      }
      stderr += chunk.toString('utf8');
    });

    child.on('error', (err) => {
      finish({
        status: 'RE',
        stdout,
        stderr: stderr ? `${stderr}\n${err.message}` : err.message,
      });
    });

    child.on('close', (code, signal) => {
      if (timedOut || signal === 'SIGXCPU') {
        finish({
          status: 'TLE',
          stdout,
          stderr: stderr || 'Time Limit Exceeded (internal server execution limit reached).',
        });
        return;
      }
      if (code !== 0 || signal !== null) {
        const reason = signal
          ? `Process terminated by signal ${signal}.`
          : `Process exited with code ${code}.`;
        finish({
          status: 'RE',
          stdout,
          stderr: stderr ? `${stderr}\n${reason}` : reason,
        });
        return;
      }
      finish({
        status: 'OK',
        stdout,
        stderr,
      });
    });

    child.stdin.on('error', () => {
      // Ignore EPIPE if program exits before reading all stdin
    });
    child.stdin.write(stdinData);
    child.stdin.end();
  });
}

function validateCodeAndStandard(
  body: unknown,
): { code: string; standard: string } | { error: string } {
  if (!body || typeof body !== 'object') {
    return { error: 'Invalid request body.' };
  }
  const obj = body as Record<string, unknown>;
  if (typeof obj.code !== 'string') {
    return { error: 'Missing C++ source code.' };
  }
  if (Buffer.byteLength(obj.code, 'utf8') > MAX_CODE_BYTES) {
    return { error: 'Source code exceeds 256 KB limit.' };
  }
  const standard = typeof obj.standard === 'string' ? obj.standard : 'c++20';
  if (!ALLOWED_STANDARDS.has(standard)) {
    return { error: 'Unsupported C++ standard. Allowed: c++17, c++20, c++23.' };
  }
  return { code: obj.code, standard };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '4mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/compile', async (req: Request, res: Response) => {
    const validated = validateCodeAndStandard(req.body);
    if ('error' in validated) {
      res.status(400).json({ error: validated.error });
      return;
    }

    let workDir = '';
    try {
      workDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cpp-studio-'));
      const result = await compileCpp(workDir, validated.code, validated.standard);
      res.json({
        success: result.success,
        status: result.success ? 'OK' : 'CE',
        stderr: result.stderr,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Internal compiler error.';
      res.status(500).json({ error: message });
    } finally {
      if (workDir) {
        await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
      }
    }
  });

  app.post('/api/run', async (req: Request, res: Response) => {
    const validated = validateCodeAndStandard(req.body);
    if ('error' in validated) {
      res.status(400).json({ error: validated.error });
      return;
    }
    const stdin = typeof req.body?.stdin === 'string' ? req.body.stdin : '';
    if (Buffer.byteLength(stdin, 'utf8') > MAX_STDIN_BYTES) {
      res.status(400).json({ error: 'Standard input exceeds 2 MB limit.' });
      return;
    }

    let workDir = '';
    try {
      workDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cpp-studio-'));
      const compiled = await compileCpp(workDir, validated.code, validated.standard);
      if (!compiled.success) {
        res.json({
          status: 'CE',
          stdout: '',
          stderr: compiled.stderr,
          compileStderr: compiled.stderr,
        });
        return;
      }

      const runRes = await runCompiledBinary(compiled.binaryPath, workDir, stdin);
      res.json({
        status: runRes.status,
        stdout: runRes.stdout,
        stderr: runRes.stderr,
        compileStderr: compiled.stderr,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Execution failed.';
      res.status(500).json({ error: message });
    } finally {
      if (workDir) {
        await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
      }
    }
  });

  app.post('/api/testcases/run', async (req: Request, res: Response) => {
    const validated = validateCodeAndStandard(req.body);
    if ('error' in validated) {
      res.status(400).json({ error: validated.error });
      return;
    }
    const rawCases = req.body?.cases;
    if (!Array.isArray(rawCases) || rawCases.length === 0) {
      res.status(400).json({ error: 'Test cases array is required.' });
      return;
    }
    if (rawCases.length > 50) {
      res.status(400).json({ error: 'Maximum 50 test cases per batch run.' });
      return;
    }

    const cases: Array<{ id: string; input: string }> = [];
    for (const item of rawCases) {
      if (!item || typeof item !== 'object' || typeof item.id !== 'string') {
        res.status(400).json({ error: 'Each test case must include a string id.' });
        return;
      }
      const input = typeof item.input === 'string' ? item.input : '';
      if (Buffer.byteLength(input, 'utf8') > MAX_STDIN_BYTES) {
        res.status(400).json({ error: 'Test case input exceeds 2 MB limit.' });
        return;
      }
      cases.push({ id: item.id, input });
    }

    let workDir = '';
    try {
      workDir = await fs.mkdtemp(path.join(os.tmpdir(), 'cpp-studio-'));
      const compiled = await compileCpp(workDir, validated.code, validated.standard);
      if (!compiled.success) {
        res.json({
          compiled: false,
          compileStderr: compiled.stderr,
          results: cases.map((c) => ({
            id: c.id,
            status: 'CE' as const,
            stdout: '',
            stderr: compiled.stderr,
          })),
        });
        return;
      }

      const results = [];
      for (const tc of cases) {
        const runRes = await runCompiledBinary(compiled.binaryPath, workDir, tc.input);
        results.push({
          id: tc.id,
          status: runRes.status,
          stdout: runRes.stdout,
          stderr: runRes.stderr,
        });
      }

      res.json({
        compiled: true,
        compileStderr: compiled.stderr,
        results,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Batch execution failed.';
      res.status(500).json({ error: message });
    } finally {
      if (workDir) {
        await fs.rm(workDir, { recursive: true, force: true }).catch(() => {});
      }
    }
  });

  app.post('/api/format', async (req: Request, res: Response) => {
    const code = req.body?.code;
    if (typeof code !== 'string') {
      res.status(400).json({ error: 'Missing source code to format.' });
      return;
    }
    if (Buffer.byteLength(code, 'utf8') > MAX_CODE_BYTES) {
      res.status(400).json({ error: 'Source code exceeds 256 KB limit.' });
      return;
    }
    const style =
      typeof req.body?.style === 'string' && ALLOWED_FORMAT_STYLES.has(req.body.style)
        ? req.body.style
        : 'LLVM';
    const indentWidth =
      typeof req.body?.indentWidth === 'number' && ALLOWED_INDENT_WIDTHS.has(req.body.indentWidth)
        ? req.body.indentWidth
        : 4;

    const styleArg = `--style={BasedOnStyle: ${style}, IndentWidth: ${indentWidth}, TabWidth: ${indentWidth}}`;

    const result = await execFileAsync(
      'clang-format',
      ['--assume-filename=main.cpp', styleArg],
      {
        timeout: FORMAT_TIMEOUT_MS,
        maxBuffer: MAX_CODE_BYTES * 2,
        input: code,
      },
    );

    if (result.code !== 0) {
      res.status(500).json({ error: result.stderr || 'clang-format failed.' });
      return;
    }

    res.json({ formattedCode: result.stdout });
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`C++ Studio listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start C++ Studio server:', err);
  process.exit(1);
});
