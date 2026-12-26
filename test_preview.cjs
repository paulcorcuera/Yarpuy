// Run on Windows with node test_preview.cjs. All edits happen in a disposable copy.
const assert = require('node:assert/strict');
const {execFileSync, spawn} = require('node:child_process');
const fs = require('node:fs');
const {tmpdir} = require('node:os');
const path = require('node:path');
const {setTimeout: delay} = require('node:timers/promises');

const port = '18767';
const markdown = ['hechos/es.md', 'hechos/en.md', 'textos/es.md', 'textos/en.md'];

async function check(dir, live, lanAddress) {
  const address = (lanAddress || '127.0.0.1') + ':' + port;
  const base = 'http://' + address + '/';
  const request = (route, method = 'GET') => fetch(base + route, {
    method, redirect: 'error', signal: AbortSignal.timeout(5000)
  });
  async function read(route, type) {
    const response = await request(route);
    assert.equal(response.status, 200, route);
    if (type) assert.match(response.headers.get('content-type'), type, route);
    return Buffer.from(await response.arrayBuffer());
  }
  const file = name => path.join(dir, 'public', name);
  const server = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass',
    '-File', 'serve.ps1', '-NoBrowser', '-Port', port,
    ...(lanAddress ? ['-Lan', '-LanAddress', lanAddress] : live ? ['-Live'] : [])],
    {cwd: dir, windowsHide: true});
  const closed = new Promise(resolve => server.once('close', resolve));
  let output = '';
  server.on('error', error => { output += error.message; });
  for (const stream of [server.stdout, server.stderr]) stream.on('data', chunk => { output += chunk; });
  try {
    for (let i = 0; i < 100 && !output.includes(base) && server.exitCode === null; i++) await delay(100);
    assert(output.includes(base), output || 'Preview startup timed out');
    const sockets = execFileSync('netstat.exe', ['-ano'], {encoding:'utf8', windowsHide:true})
      .split('\n').map(line => line.trim().split(/\s+/))
      .filter(([proto, , remote, , pid]) => proto === 'TCP' && remote.endsWith(':0') && +pid === server.pid);
    assert.deepEqual(sockets.map(row => row[1]), [address]);

    for (const route of ['serve.ps1', 'preview.js', 'hechos/draft.md', 'textos/draft.md', 'textos/ES.md', '..%2fserve.ps1']) {
      assert.equal((await request(route)).status, 404, route);
    }
    for (const route of markdown) {
      assert([404, 405].includes((await request(route, 'POST')).status), route);
      assert.deepEqual(await read(route, /^text\/markdown; charset=utf-8$/), fs.readFileSync(file(route)), route);
    }
    assert.deepEqual(await read('pageCopy.js', /^text\/javascript; charset=utf-8$/), fs.readFileSync(file('pageCopy.js')));
    if (!live) {
      for (const route of ['', 'index.html', 'style.css', 'app.js', 'favicon.svg']) {
        assert.deepEqual(await read(route), fs.readFileSync(file(route || 'index.html')), route);
      }
      for (const route of ['__preview.js', '__preview-version']) assert.equal((await request(route)).status, 404);
      return;
    }

    assert.match((await read('')).toString(), /<script\b[^>]*\bsrc=["']\.?\/__preview\.js["']/);
    assert.match((await read('__preview.js', /javascript/)).toString(), /__preview-version/);
    const version = async () => (await read('__preview-version', /^text\/plain\b/)).toString().trim();
    for (const route of ['style.css', 'pageCopy.js', ...markdown]) {
      const initial = await version();
      assert(initial);
      assert.equal(await version(), initial);
      assert.deepEqual(await read(route), fs.readFileSync(file(route)), route);
      fs.appendFileSync(file(route), '\n\n');
      assert.deepEqual(await read(route), fs.readFileSync(file(route)), route);
      // On loopback both sets of Markdown update in place. LAN clients need a page reload.
      assert.equal(await version() !== initial, !!lanAddress || !markdown.includes(route), route);
    }
    if (lanAddress) {
      execFileSync('powershell.exe', ['-NoProfile','-ExecutionPolicy','Bypass','-File',
        'serve.ps1','-StopPreview','-Port',port], {cwd:dir, windowsHide:true});
      for (let i = 0; i < 20 && server.exitCode === null; i++) await delay(100);
      assert.equal(server.exitCode, 0, 'StopPreview');
    }
  } finally {
    if (server.exitCode === null) server.kill();
    await closed;
  }
}

async function test() {
  const dir = fs.mkdtempSync(path.join(tmpdir(), 'yarpuy-preview-'));
  try {
    for (const name of ['serve.ps1', 'preview.js', 'public']) {
      fs.cpSync(path.join(__dirname, name), path.join(dir, name), {recursive: true});
    }
    for (const folder of ['hechos', 'textos']) {
      fs.writeFileSync(path.join(dir, 'public', folder, 'draft.md'), 'Private draft');
    }
    await check(dir, false);
    await check(dir, true);
    // LAN tests expose the preview temporarily and require explicit opt-in.
    if (process.argv[2] === '--lan') {
      assert(process.argv[3], 'Usage: node test_preview.cjs --lan <private IPv4>');
      await check(dir, true, process.argv[3]);
    }
    console.log('OK: local server and live preview');
  } finally {
    fs.rmSync(dir, {recursive: true, force: true, maxRetries: 3});
  }
}

test().catch(error => { console.error(error); process.exitCode = 1; });
