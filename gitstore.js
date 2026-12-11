// Durable store for the hub's own files, kept in the private hub-memory repo.
// Uses git over HTTPS instead of the GitHub contents API: the API has a per-token rate limit
// that was silently breaking every save (403 rate limit), while git push is not part of it.
import { execFile } from 'node:child_process'; import fs from 'node:fs'; import path from 'node:path';
const REPO = 'example-org/hub-memory';
const DATA = () => process.env.HUB_DATA || '/home/container/data';
const DIR = () => path.join(DATA(), 'hubmem');
const pat = () => globalThis.__HUBPAT || '';
const url = () => `https://x-access-token:${pat()}@github.com/${REPO}.git`;
const run1 = (args, timeout = 60000) => new Promise((res, rej) => {
  execFile('git', args, { timeout, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', GIT_ASKPASS: '/bin/true' } }, (e, so, se) => (e ? rej(new Error(String(se || e.message).replace(/\s+/g, ' ').slice(0, 200))) : res(String(so).trim())));
});
const git = (args, timeout) => run1(['-C', DIR(), ...args], timeout);
let q = Promise.resolve();
const run = (fn) => { const p = q.then(fn, fn); q = p.catch(() => {}); return p; };
async function ensure() {
  if (!pat()) throw new Error('no git token');
  const d = DIR();
  if (!fs.existsSync(path.join(d, '.git'))) {
    fs.mkdirSync(path.dirname(d), { recursive: true });
    await run1(['clone', '--depth', '1', url(), d]);
  }
  await git(['remote', 'set-url', 'origin', url()]);
  await git(['config', 'user.email', 'hub@local']);
  await git(['config', 'user.name', 'aihub']);
}
async function syncDown() {
  try {
    await git(['fetch', 'origin', 'main', '--depth', '1'], 40000);
    const dirty = (await git(['status', '--porcelain'])).length > 0;
    if (dirty) await git(['stash', '--include-untracked']);
    await git(['reset', '--hard', 'origin/main']);
    if (dirty) await git(['stash', 'pop']).catch(() => {});
  } catch (e) { console.log('gitstore sync err', String(e.message).slice(0, 120)); }
}
export function read(name) {
  return run(async () => {
    await ensure(); await syncDown();
    const f = path.join(DIR(), name);
    return fs.existsSync(f) ? fs.readFileSync(f, 'utf8') : null;
  });
}
export function write(files, msg = 'update') {
  return run(async () => {
    await ensure(); await syncDown();
    for (const [n, c] of Object.entries(files)) fs.writeFileSync(path.join(DIR(), n), c);
    await git(['add', '-A']);
    if (!(await git(['status', '--porcelain'])).length) return true;
    await git(['commit', '-m', msg], 40000);
    await git(['push', 'origin', 'HEAD:main'], 60000);
    return true;
  });
}
