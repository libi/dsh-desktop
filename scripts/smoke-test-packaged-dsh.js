/**
 * Start the backend from the packaged Windows application and verify that its
 * web UI responds. A successful electron-builder run alone cannot detect
 * missing peer dependencies or package-owned runtime assets.
 */

const { spawn } = require('child_process');
const { once } = require('events');
const fs = require('fs');
const os = require('os');
const path = require('path');

const projectRoot = path.join(__dirname, '..');
const appDir = path.resolve(
  process.argv[2] || path.join(projectRoot, 'out', 'win-unpacked'),
);
const executable = path.join(appDir, 'DeepSeek Harness.exe');
const nodeModules = path.join(
  appDir,
  'resources',
  'app.asar.unpacked',
  'node_modules',
);
const dshBin = path.join(nodeModules, '@deepseek-ai', 'dsh', 'lib', 'bin.js');
const smokeHome = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-desktop-smoke-'));

const requiredFiles = [
  executable,
  dshBin,
  path.join(nodeModules, '@deepseek-ai', 'cordis-plugin-group', 'package.json'),
  path.join(nodeModules, '@deepseek-ai', 'dsh-web-frontend', 'dist', 'index.html'),
  path.join(
    nodeModules,
    '@deepseek-ai',
    'dsh-skill-badge',
    'assets',
    'dsh-badge.md',
  ),
];

let child;
let stdout = '';
let stderr = '';

function tail(text, maxLength = 8000) {
  return text.slice(-maxLength);
}

async function stopChild() {
  if (!child || child.exitCode !== null || child.signalCode !== null) return;

  child.kill('SIGTERM');
  await Promise.race([
    once(child, 'exit'),
    new Promise((resolve) => setTimeout(resolve, 5000)),
  ]);
}

async function runSmokeTest() {
  const missing = requiredFiles.filter((file) => !fs.existsSync(file));
  if (missing.length > 0) {
    throw new Error(`Packaged runtime files are missing:\n${missing.join('\n')}`);
  }

  const env = {
    ...process.env,
    DSH_HOME: smokeHome,
    ELECTRON_RUN_AS_NODE: '1',
    NODE_ENV: 'production',
    NODE_PATH: process.env.NODE_PATH
      ? `${nodeModules}${path.delimiter}${process.env.NODE_PATH}`
      : nodeModules,
  };

  child = spawn(
    executable,
    ['--expose-internals', dshBin, 'web', '--port', '0'],
    {
      cwd: smokeHome,
      env,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    },
  );

  const url = await new Promise((resolve, reject) => {
    let settled = false;
    const finish = (callback, value) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      callback(value);
    };

    const timeout = setTimeout(() => {
      finish(
        reject,
        new Error(
          `Packaged DSH service did not become ready within 90 seconds.\n` +
            `stdout:\n${tail(stdout)}\n\nstderr:\n${tail(stderr)}`,
        ),
      );
    }, 90_000);

    child.stdout.on('data', (chunk) => {
      stdout += chunk.toString();
      const match = stdout.match(/dsh web: (http:\/\/127\.0\.0\.1:\d+)/);
      if (match) finish(resolve, match[1]);
    });

    child.stderr.on('data', (chunk) => {
      stderr += chunk.toString();
    });

    child.once('error', (error) => finish(reject, error));
    child.once('exit', (code, signal) => {
      finish(
        reject,
        new Error(
          `Packaged DSH service exited before it became ready ` +
            `(code=${code}, signal=${signal}).\n` +
            `stdout:\n${tail(stdout)}\n\nstderr:\n${tail(stderr)}`,
        ),
      );
    });
  });

  const response = await fetch(`${url}/`);
  const html = await response.text();
  if (!response.ok || !/<!doctype html/i.test(html)) {
    throw new Error(
      `Packaged DSH web UI verification failed: ` +
        `status=${response.status}, bytes=${html.length}`,
    );
  }

  console.log(
    `Packaged DSH smoke test passed: ${url} ` +
      `(${response.status}, ${html.length} bytes)`,
  );
}

runSmokeTest()
  .catch((error) => {
    console.error(error.stack || error.message || error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await stopChild();
    fs.rmSync(smokeHome, { recursive: true, force: true });
  });
