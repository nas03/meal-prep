#!/usr/bin/env node
/**
 * `meal-prep` launcher.
 *
 * Boots the Meal Prep app (Express server serving the built React client on a
 * single port) and opens it in the default browser. On first run it installs
 * deps, generates the Prisma client, applies migrations, and builds the client
 * + server as needed; subsequent runs start instantly.
 *
 *   meal-prep            # start the app and open the browser
 *   meal-prep --rebuild  # force a fresh client + server build first
 *   meal-prep --no-open  # start without opening a browser
 */

import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SERVER = path.join(ROOT, 'server');
const CLIENT = path.join(ROOT, 'client');
const PORT = Number(process.env.PORT) || 3001;
const URL = `http://localhost:${PORT}`;
const HEALTH = `${URL}/api/meal-plans`;

const argv = process.argv.slice(2);
const FORCE_REBUILD = argv.includes('--rebuild');
const NO_OPEN = argv.includes('--no-open') || process.env.MEAL_PREP_NO_OPEN === '1';

const log = (msg) => console.log(`\x1b[36m▸ meal-prep:\x1b[0m ${msg}`);
const die = (msg) => { console.error(`\x1b[31m✗ meal-prep:\x1b[0m ${msg}`); process.exit(1); };

/** Run a command to completion, inheriting stdio. Rejects on non-zero exit. */
function run(cmd, args, cwd) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { cwd, stdio: 'inherit', env: process.env });
    child.on('error', reject);
    child.on('exit', (code) =>
      code === 0 ? resolve() : reject(new Error(`\`${cmd} ${args.join(' ')}\` exited with code ${code}`)));
  });
}

/** Is the app already serving on PORT? */
async function isRunning() {
  try {
    const res = await fetch(HEALTH, { signal: AbortSignal.timeout(1500) });
    return res.ok;
  } catch {
    return false;
  }
}

/** Poll the health endpoint until it answers (or time out). */
async function waitForReady(timeoutMs = 30_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (await isRunning()) return true;
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}

function openBrowser() {
  if (NO_OPEN) return;
  // macOS `open`; harmless no-op message elsewhere.
  spawn('open', [URL], { stdio: 'ignore', detached: true }).on('error', () => {
    log(`Open ${URL} in your browser.`);
  });
}

async function ensureDeps() {
  if (!existsSync(path.join(SERVER, 'node_modules'))) {
    log('Installing server dependencies…');
    await run('npm', ['install'], SERVER);
  }
  if (!existsSync(path.join(CLIENT, 'node_modules'))) {
    log('Installing client dependencies…');
    await run('npm', ['install'], CLIENT);
  }
}

async function ensureDatabase() {
  log('Preparing database…');
  await run('npx', ['prisma', 'generate'], SERVER);
  // migrate deploy is non-interactive and a no-op when nothing is pending.
  await run('npx', ['prisma', 'migrate', 'deploy'], SERVER);
}

async function ensureBuilds() {
  const clientBuilt = existsSync(path.join(CLIENT, 'dist', 'index.html'));
  const serverBuilt = existsSync(path.join(SERVER, 'dist', 'index.js'));

  if (FORCE_REBUILD || !clientBuilt) {
    log('Building client…');
    await run('npm', ['run', 'build'], CLIENT);
  }
  if (FORCE_REBUILD || !serverBuilt) {
    log('Building server…');
    await run('npm', ['run', 'build'], SERVER);
  }
}

async function main() {
  if (await isRunning()) {
    log(`Already running at ${URL} — opening browser.`);
    openBrowser();
    return;
  }

  await ensureDeps();
  await ensureDatabase();
  await ensureBuilds();

  log(`Starting server on ${URL} …`);
  const server = spawn('node', [path.join(SERVER, 'dist', 'index.js')], {
    cwd: SERVER, // so Prisma finds .env + prisma/dev.db
    stdio: 'inherit',
    env: { ...process.env, NODE_ENV: 'production', PORT: String(PORT) },
  });

  const shutdown = () => { if (!server.killed) server.kill('SIGTERM'); };
  process.on('SIGINT', () => { shutdown(); process.exit(0); });
  process.on('SIGTERM', () => { shutdown(); process.exit(0); });
  server.on('exit', (code) => process.exit(code ?? 0));

  if (await waitForReady()) {
    log(`Ready! Opening ${URL}`);
    openBrowser();
    log('Press Ctrl+C to stop.');
  } else {
    die('Server did not become ready in time. Check the output above.');
  }
}

main().catch((err) => die(err.message));
