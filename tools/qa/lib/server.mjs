// Starts and stops the vite preview a QA run tests (07 §13.1), and runs the optional build.
// The preview is started as `node node_modules/vite/bin/vite.js preview --port <n> --strictPort` with
// BUILD_DIR pointing at the build, so it serves that folder with vercel.json's headers and redirects
// (tools/vite/preview.mjs). It is stopped by its own process id (and only its own child processes).
import fs from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { ROOT } from './options.mjs';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** True when something accepts connections on localhost:port (IPv4 or IPv6). */
export async function portInUse(port) {
  const tryHost = (host) => new Promise((resolve) => {
    const s = net.connect({ host, port });
    s.once('connect', () => { s.destroy(); resolve(true); });
    s.once('error', () => resolve(false));
    s.setTimeout(800, () => { s.destroy(); resolve(false); });
  });
  return (await tryHost('127.0.0.1')) || (await tryHost('::1'));
}

/** Resolves when GET base/ answers with any status, or rejects after timeoutMs. */
export async function waitForHttp(base, timeoutMs = 30000, isDead = () => false) {
  const until = Date.now() + timeoutMs;
  let last;
  while (Date.now() < until) {
    if (isDead()) throw new Error('the server process exited');
    try {
      const res = await fetch(`${base}/`, { redirect: 'manual', signal: AbortSignal.timeout(2000) });
      await res.arrayBuffer();
      return res.status;
    } catch (err) {
      last = err;
      await sleep(250);
    }
  }
  throw new Error(`${base} did not answer within ${Math.round(timeoutMs / 1000)} s (${last?.message ?? 'no answer'})`);
}

/** Stops a process and its children by process id. Windows: taskkill /T; elsewhere SIGTERM. */
export function stopProcess(pid) {
  if (!pid) return;
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore', windowsHide: true });
  } else {
    try { process.kill(pid, 'SIGTERM'); } catch { /* already gone */ }
  }
}

/**
 * Starts `vite preview` for buildDir on port. Returns { base, pid, stop }.
 * Refuses when the folder has no index.html or the port is taken (it never touches a server it did not start).
 */
export async function startPreview({ buildDir, port, log = console.log }) {
  if (!fs.existsSync(path.join(buildDir, 'index.html'))) {
    throw new Error(`No build in ${buildDir} (no index.html). Build one first: BUILD_DIR="${buildDir}" npm run build, or pass --build.`);
  }
  if (await portInUse(port)) {
    throw new Error(`Port ${port} is already in use. To test the server running there, pass --base http://localhost:${port}; otherwise choose another --port.`);
  }
  const vite = path.join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js');
  const child = spawn(process.execPath, [vite, 'preview', '--port', String(port), '--strictPort'], {
    cwd: ROOT,
    env: { ...process.env, BUILD_DIR: buildDir },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  let output = '';
  let exited = false;
  child.stdout.on('data', (d) => { output += d; });
  child.stderr.on('data', (d) => { output += d; });
  child.on('exit', () => { exited = true; });
  const base = `http://localhost:${port}`;
  try {
    await waitForHttp(base, 30000, () => exited);
  } catch (err) {
    stopProcess(child.pid);
    throw new Error(`vite preview did not start on port ${port}: ${err.message}\n${output.trim()}`);
  }
  log(`Started vite preview of ${buildDir} at ${base} (process ${child.pid}).`);
  let stopped = false;
  return {
    base,
    pid: child.pid,
    async stop() {
      if (stopped) return;
      stopped = true;
      stopProcess(child.pid);
      for (let i = 0; i < 40 && !exited; i += 1) await sleep(100);
      log(`Stopped vite preview (process ${child.pid})${exited ? '' : ', which had not exited yet'}.`);
    },
  };
}

/**
 * Runs `npm run build` with BUILD_DIR=buildDir from the repo root, writing its output to logFile.
 * Throws when the build fails. The command string is fixed; the folder travels in the environment.
 */
export async function buildSite({ buildDir, logFile, log = console.log, env = {} }) {
  log(`Building into ${buildDir} (npm run build; log: ${logFile}) ...`);
  fs.mkdirSync(path.dirname(logFile), { recursive: true });
  const out = fs.createWriteStream(logFile);
  const started = Date.now();
  const code = await new Promise((resolve) => {
    const child = spawn('npm run build', {
      cwd: ROOT,
      env: { ...process.env, ...env, BUILD_DIR: buildDir },
      shell: true,
      stdio: ['ignore', 'pipe', 'pipe'],
      windowsHide: true,
    });
    child.stdout.pipe(out, { end: false });
    child.stderr.pipe(out, { end: false });
    child.on('exit', (c) => resolve(c ?? 1));
    child.on('error', () => resolve(1));
  });
  out.end();
  const secs = ((Date.now() - started) / 1000).toFixed(1);
  if (code !== 0) throw new Error(`npm run build failed (exit ${code}, ${secs} s). See ${logFile}.`);
  log(`Build finished in ${secs} s.`);
}
